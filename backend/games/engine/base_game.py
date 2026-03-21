"""
Base Game Abstract Class
All games must inherit from this class and implement its methods.
"""
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional
from decimal import Decimal
from django.db import transaction
from django.utils import timezone
import logging

logger = logging.getLogger(__name__)


class GameError(Exception):
    """Base exception for game errors"""
    pass


class InvalidBetError(GameError):
    """Raised when bet amount is invalid"""
    pass


class InsufficientFundsError(GameError):
    """Raised when user doesn't have enough balance"""
    pass


class GameInProgressError(GameError):
    """Raised when trying to start a new session while one is active"""
    pass


class BaseGame(ABC):
    """
    Abstract base class for all games on the platform.
    Provides a common interface that all games must implement.
    """

    # Game metadata (to be overridden by subclasses)
    game_type = None  # Must match GameType.game_type
    name = None
    description = None

    def __init__(self):
        """Initialize the game instance"""
        if not self.game_type:
            raise ValueError(f"{self.__class__.__name__} must define game_type")

    @abstractmethod
    def start_session(self, user, bet_amount: Decimal, **kwargs) -> Dict[str, Any]:
        """
        Start a new game session.

        Args:
            user: The User instance
            bet_amount: Amount wagered
            **kwargs: Game-specific parameters

        Returns:
            Dict containing:
                - session_id: UUID of the session
                - game_data: Initial game state
                - balance: Updated balance

        Raises:
            InvalidBetError: If bet amount is invalid
            InsufficientFundsError: If user lacks funds
            GameInProgressError: If user has active session
        """
        pass

    @abstractmethod
    def process_action(self, session, action: str, action_data: Dict) -> Dict[str, Any]:
        """
        Process an in-game action (spin, hit, stand, etc.).

        Args:
            session: GameSession instance
            action: Action name (e.g., 'spin', 'hit')
            action_data: Action parameters

        Returns:
            Dict containing:
                - game_data: Updated game state
                - result: Any intermediate results
                - is_complete: Whether session is finished

        Raises:
            GameError: If action is invalid
        """
        pass

    @abstractmethod
    def end_session(self, session) -> Dict[str, Any]:
        """
        Complete the game session and calculate winnings.

        Args:
            session: GameSession instance

        Returns:
            Dict containing:
                - win_amount: Amount won (0 if lost)
                - result_data: Final result details
                - verification_hash: For verifying game integrity
                - balance: Final balance
        """
        pass

    @abstractmethod
    def calculate_payout(self, session) -> Decimal:
        """
        Calculate the payout for a completed session.

        Args:
            session: GameSession instance

        Returns:
            Decimal: Amount to payout (0 if lost)
        """
        pass

    @abstractmethod
    def get_game_state(self, session) -> Dict[str, Any]:
        """
        Get the current game state for UI rendering.

        Args:
            session: GameSession instance

        Returns:
            Dict with game-specific state data
        """
        pass

    def validate_bet(self, bet_amount: Decimal, user) -> None:
        """
        Validate bet amount (common logic for all games).

        Raises:
            InvalidBetError: If bet is invalid
            InsufficientFundsError: If user lacks funds
        """
        from games.models import GameType

        # Get game config
        try:
            game_config = GameType.objects.get(game_type=self.game_type)
        except GameType.DoesNotExist:
            raise GameError(f"Game type {self.game_type} not configured")

        # Validate bet range
        if bet_amount < game_config.min_bet:
            raise InvalidBetError(
                f"Minimum bet is {game_config.min_bet}"
            )
        if bet_amount > game_config.max_bet:
            raise InvalidBetError(
                f"Maximum bet is {game_config.max_bet}"
            )

        # Check user balance
        user_balance = self._get_user_balance(user)
        if user_balance < bet_amount:
            raise InsufficientFundsError(
                f"Insufficient balance. You have {user_balance}, need {bet_amount}"
            )

    def _get_user_balance(self, user) -> Decimal:
        """
        Get user's current balance.
        TODO: Integrate with Unified Wallet
        """
        # For now, use User.balance (will be replaced with wallet)
        return user.balance

    def _reserve_funds(self, user, amount: Decimal) -> None:
        """
        Reserve funds for game session.
        TODO: Implement with Unified Wallet
        """
        # Placeholder - will be implemented with wallet
        pass

    def _release_funds(self, user, bet_amount: Decimal, win_amount: Decimal) -> None:
        """
        Release reserved funds and add winnings.
        TODO: Implement with Unified Wallet
        """
        # Placeholder - will be implemented with wallet
        pass

    def generate_verification_hash(self, session, result_data: Dict) -> str:
        """
        Generate hash for verifying game integrity.
        Games can override for custom verification.

        Args:
            session: GameSession instance
            result_data: Result data to hash

        Returns:
            str: Verification hash
        """
        import hashlib
        import json

        # Create hash data
        hash_data = {
            'session_id': str(session.session_id),
            'game_type': self.game_type,
            'bet_amount': str(session.bet_amount),
            'result': result_data,
            'timestamp': timezone.now().isoformat(),
        }

        # Generate SHA-256 hash
        hash_string = json.dumps(hash_data, sort_keys=True)
        return hashlib.sha256(hash_string.encode()).hexdigest()

    def log_event(self, event_type: str, data: Dict) -> None:
        """
        Log game events for analytics and debugging.

        Args:
            event_type: Type of event
            data: Event data
        """
        log_data = {
            'game': self.game_type,
            'event': event_type,
            'data': data,
        }
        logger.info(f"Game Event: {log_data}")
