"""
Lottery Game API Views

API endpoints for playing lottery through Game Engine.
"""
from rest_framework import views, status, permissions
from rest_framework.response import Response
from decimal import Decimal

from .game import LotteryGame


class BuyTicketView(views.APIView):
    """Buy a lottery ticket"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            amount = Decimal(request.data.get('amount'))
            main_numbers = request.data.get('main_numbers', [])
            extra_numbers = request.data.get('extra_numbers', [])
            is_quick_pick = request.data.get('is_quick_pick', False)
            draw_id = request.data.get('draw_id')

            # Start game session
            game = LotteryGame()
            result = game.start_session(
                user=request.user,
                bet_amount=amount,
                main_numbers=main_numbers,
                extra_numbers=extra_numbers,
                is_quick_pick=is_quick_pick,
                draw_id=draw_id
            )

            return Response(result, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )


class QuickPickView(views.APIView):
    """Get quick pick numbers"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        game = LotteryGame()
        lottery_config = game._get_lottery_config()

        main_numbers = game._generate_main_numbers()
        extra_numbers = game._generate_extra_numbers()

        return Response({
            'main_numbers': main_numbers,
            'extra_numbers': extra_numbers,
        })


class NextDrawView(views.APIView):
    """Get next draw information"""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        game = LotteryGame()
        try:
            lottery_config = game._get_lottery_config()
            draw = game._get_next_draw(lottery_config)

            return Response({
                'draw_id': draw.id,
                'draw_number': draw.draw_number,
                'draw_date': draw.draw_date.isoformat(),
                'jackpot_amount': str(draw.jackpot_amount),
                'ticket_price': str(lottery_config.ticket_price),
            })
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_404_NOT_FOUND
            )
