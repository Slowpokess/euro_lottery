"""
Lottery Game Module

Implements Euro Lottery as a Game Engine module.
"""
from typing import Dict, Any
from decimal import Decimal
from datetime import datetime, timedelta
import logging

from django.db import transaction
from django.utils import timezone
from django.conf import settings

from games.engine.base_game import (
    BaseGame,
    GameError,
    InvalidBetError,
    InsufficientFundsError
)
from games.models import GameType, GameSession
from games.registry import register_game

from .models import (
    LotteryGame as LotteryGameModel,
    Draw,
    Ticket,
    PrizeCategory,
    WinningTicket
)
from .utils.rng import get_rng_provider
from .utils.verification import DrawVerification

logger = logging.getLogger(__name__)


@register_game
class LotteryGame(BaseGame):
    """
    Euro Lottery implementation using Game Engine.

    Game Type: Classic lottery (5/50 + 2/12)
    - Select 5 main numbers from 1-50
    - Select 2 extra numbers from 1-12
    - Win by matching numbers
    """

    game_type = 'lottery'
    name = 'Euro Lottery'
    description = 'Classic European lottery game'

    def __init__(self):
        super().__init__()
        self.lottery_config = None

    def _get_lottery_config(self) -> LotteryGameModel:
        """Get lottery game configuration from database"""
        if not self.lottery_config:
            try:
                self.lottery_config = LotteryGameModel.objects.get(
                    is_active=True
                )
            except LotteryGameModel.DoesNotExist:
                raise GameError("Lottery game not configured")
        return self.lottery_config

    def start_session(self, user, bet_amount: Decimal, **kwargs) -> Dict[str, Any]:
        """
        Start a new lottery session (buy a ticket).

        Args:
            user: The User instance
            bet_amount: Ticket price
            **kwargs:
                - main_numbers: List[int] - 5 numbers (1-50)
                - extra_numbers: List[int] - 2 numbers (1-12)
                - is_quick_pick: bool - Auto-generate numbers
                - draw_id: int - Specific draw to enter

        Returns:
            Dict with session info
        """
        from games.models import GameSession
        from wallet.models import UnifiedWallet

        # Validate bet
        self.validate_bet(bet_amount, user)

        # Get lottery config
        lottery_config = self._get_lottery_config()

        # Get or create draw
        draw_id = kwargs.get('draw_id')
        if draw_id:
            draw = Draw.objects.get(id=draw_id)
        else:
            draw = self._get_next_draw(lottery_config)

        # Generate or validate numbers
        is_quick_pick = kwargs.get('is_quick_pick', False)
        if is_quick_pick:
            main_numbers = self._generate_main_numbers()
            extra_numbers = self._generate_extra_numbers()
        else:
            main_numbers = kwargs.get('main_numbers', [])
            extra_numbers = kwargs.get('extra_numbers', [])
            self._validate_numbers(main_numbers, extra_numbers, lottery_config)

        # Reserve funds from wallet
        wallet = UnifiedWallet.objects.get(user=user)
        try:
            wallet_txn = wallet.reserve_for_game(
                amount=bet_amount,
                game_type=self.game_type,
                session_id='temp'  # Will be updated with actual session_id
            )
        except Exception as e:
            raise InsufficientFundsError(str(e))

        # Create game session
        with transaction.atomic():
            # Update game_session_id in transaction
            session = GameSession.objects.create(
                user=user,
                game_type=GameType.objects.get(game_type=self.game_type),
                bet_amount=bet_amount,
                status='active',
                game_data={
                    'main_numbers': main_numbers,
                    'extra_numbers': extra_numbers,
                    'lottery_id': lottery_config.id,
                    'draw_id': draw.id,
                }
            )

            # Update transaction with session_id
            from wallet.transactions import WalletTransaction
            wallet_txn.game_session_id = session.session_id
            wallet_txn.save(update_fields=['game_session_id'])

            # Create ticket
            ticket = Ticket.objects.create(
                user=user,
                draw=draw,
                main_numbers=main_numbers,
                extra_numbers=extra_numbers,
                price=bet_amount,
                is_quick_pick=is_quick_pick,
                transaction_id=str(wallet_txn.transaction),
            )

        logger.info(f"Lottery ticket created: {ticket.ticket_id} for user {user.email}")

        return {
            'session_id': str(session.session_id),
            'ticket_id': str(ticket.ticket_id),
            'main_numbers': main_numbers,
            'extra_numbers': extra_numbers,
            'draw_date': draw.draw_date.isoformat(),
            'jackpot_amount': str(draw.jackpot_amount),
            'balance': str(wallet.main_balance),
        }

    def process_action(self, session, action: str, action_data: Dict) -> Dict[str, Any]:
        """
        Process in-game actions.

        Lottery is mostly passive, but some actions exist:
        - quick_pick: Generate random numbers
        - save_combination: Save for later use

        Args:
            session: GameSession instance
            action: Action name
            action_data: Action parameters

        Returns:
            Dict with result
        """
        if action == 'quick_pick':
            lottery_config = self._get_lottery_config()
            main_numbers = self._generate_main_numbers()
            extra_numbers = self._generate_extra_numbers()

            return {
                'main_numbers': main_numbers,
                'extra_numbers': extra_numbers,
                'is_complete': False,
            }

        elif action == 'save_combination':
            # Save to user's favorites
            from .models import SavedNumberCombination
            from users.models import User

            name = action_data.get('name', 'My Numbers')
            main_numbers = action_data.get('main_numbers')
            extra_numbers = action_data.get('extra_numbers')

            SavedNumberCombination.objects.create(
                user=session.user,
                lottery_game=self._get_lottery_config(),
                name=name,
                main_numbers=main_numbers,
                extra_numbers=extra_numbers
            )

            return {'success': True, 'message': 'Combination saved'}

        else:
            raise GameError(f"Unknown action: {action}")

    def end_session(self, session) -> Dict[str, Any]:
        """
        End lottery session and calculate winnings.

        This is called after the draw completes.

        Args:
            session: GameSession instance

        Returns:
            Dict with results
        """
        # Lottery sessions don't "end" until the draw
        # They are resolved when the draw is conducted
        # This method is called when checking ticket results

        draw_id = session.game_data.get('draw_id')
        ticket_numbers = {
            'main': session.game_data.get('main_numbers'),
            'extra': session.game_data.get('extra_numbers'),
        }

        # Get draw results
        try:
            draw = Draw.objects.get(id=draw_id)
        except Draw.DoesNotExist:
            raise GameError("Draw not found")

        if draw.status != 'completed':
            raise GameError("Draw not completed yet")

        # Check matches
        main_matches = len(set(ticket_numbers['main']) & set(draw.main_numbers))
        extra_matches = len(set(ticket_numbers['extra']) & set(draw.extra_numbers))

        # Find prize category
        prize_category = PrizeCategory.objects.filter(
            lottery_game=self._get_lottery_config(),
            main_numbers_matched=main_matches,
            extra_numbers_matched=extra_matches
        ).first()

        # Calculate prize
        if prize_category:
            win_amount = prize_category.calculate_prize_amount(draw)
            result_status = 'winning'
        else:
            win_amount = Decimal('0')
            result_status = 'non_winning'

        # Update session
        session.win_amount = win_amount
        session.result_data = {
            'main_matches': main_matches,
            'extra_matches': extra_matches,
            'prize_category': prize_category.name if prize_category else None,
            'win_amount': str(win_amount),
        }

        # Release funds from wallet (with winnings)
        from wallet.models import UnifiedWallet
        wallet = UnifiedWallet.objects.get(user=session.user)
        wallet.release_from_game(
            bet_amount=session.bet_amount,
            win_amount=win_amount,
            game_type=self.game_type,
            session_id=session.session_id
        )

        return {
            'win_amount': str(win_amount),
            'is_winner': win_amount > 0,
            'main_matches': main_matches,
            'extra_matches': extra_matches,
            'prize_category': prize_category.name if prize_category else None,
            'balance': str(wallet.main_balance),
        }

    def calculate_payout(self, session) -> Decimal:
        """Calculate the payout for a completed session"""
        return Decimal(session.result_data.get('win_amount', '0'))

    def get_game_state(self, session) -> Dict[str, Any]:
        """Get current game state for UI rendering"""
        return {
            'session_id': str(session.session_id),
            'status': session.status,
            'bet_amount': str(session.bet_amount),
            'main_numbers': session.game_data.get('main_numbers'),
            'extra_numbers': session.game_data.get('extra_numbers'),
            'draw_date': session.game_data.get('draw_date'),
            'can_cancel': session.status == 'active',
        }

    # Helper methods

    def _get_next_draw(self, lottery_config) -> Draw:
        """Get or create next draw"""
        # Get upcoming draw
        draw = Draw.objects.filter(
            lottery_game=lottery_config,
            status='scheduled'
        ).order_by('draw_date').first()

        if not draw:
            # Create next draw
            draw = lottery_config.create_next_draw()

        return draw

    def _generate_main_numbers(self) -> list:
        """Generate random main numbers (5 from 1-50)"""
        rng = get_rng_provider()
        lottery_config = self._get_lottery_config()
        return rng.generate_numbers(
            count=lottery_config.main_numbers_count,
            range_max=lottery_config.main_numbers_range
        )

    def _generate_extra_numbers(self) -> list:
        """Generate random extra numbers (2 from 1-12)"""
        rng = get_rng_provider()
        lottery_config = self._get_lottery_config()
        return rng.generate_numbers(
            count=lottery_config.extra_numbers_count,
            range_max=lottery_config.extra_numbers_range
        )

    def _validate_numbers(self, main_numbers, extra_numbers, lottery_config):
        """Validate selected numbers"""
        if len(main_numbers) != lottery_config.main_numbers_count:
            raise InvalidBetError(
                f"Must select {lottery_config.main_numbers_count} main numbers"
            )

        if len(extra_numbers) != lottery_config.extra_numbers_count:
            raise InvalidBetError(
                f"Must select {lottery_config.extra_numbers_count} extra numbers"
            )

        # Check ranges
        for num in main_numbers:
            if num < 1 or num > lottery_config.main_numbers_range:
                raise InvalidBetError(
                    f"Main number {num} out of range (1-{lottery_config.main_numbers_range})"
                )

        for num in extra_numbers:
            if num < 1 or num > lottery_config.extra_numbers_range:
                raise InvalidBetError(
                    f"Extra number {num} out of range (1-{lottery_config.extra_numbers_range})"
                )

        # Check duplicates
        if len(set(main_numbers)) != len(main_numbers):
            raise InvalidBetError("Main numbers must be unique")

        if len(set(extra_numbers)) != len(extra_numbers):
            raise InvalidBetError("Extra numbers must be unique")
