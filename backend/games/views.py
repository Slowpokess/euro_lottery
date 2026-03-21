"""
Unified Game Controller
Provides universal API endpoints for all games
"""
from rest_framework import views, status, permissions
from rest_framework.response import Response
from rest_framework.decorators import api_view, permission_classes
from django.views.decorators.csrf import csrf_exempt
from django.utils import timezone
import logging

from .registry import GameRegistry
from .models import GameType, GameSession, GameTransaction
from .engine.base_game import GameError, InvalidBetError, InsufficientFundsError

logger = logging.getLogger(__name__)


class UnifiedGameController(views.APIView):
    """
    Universal controller for all games.
    Routes requests to appropriate game implementations.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, game_type=None, action=None):
        """
        Handle GET requests (read-only operations).

        URL patterns:
            GET /api/games/ - List all games
            GET /api/games/{game_type}/ - Get game info
            GET /api/games/{game_type}/state/ - Get current state
        """
        if not game_type:
            return self.list_games(request)
        elif action == 'state':
            return self.get_game_state(request, game_type)
        else:
            return self.get_game_info(request, game_type)

    def post(self, request, game_type, action):
        """
        Handle POST requests (game actions).

        URL patterns:
            POST /api/games/{game_type}/start - Start new session
            POST /api/games/{game_type}/play - Process action
            POST /api/games/{game_type}/end - End session
        """
        # Map actions to methods
        action_map = {
            'start': self.start_session,
            'play': self.process_action,
            'end': self.end_session,
        }

        handler = action_map.get(action)
        if not handler:
            return Response(
                {'error': f"Unknown action: {action}"},
                status=status.HTTP_400_BAD_REQUEST
            )

        return handler(request, game_type)

    def list_games(self, request):
        """List all available games"""
        # Get games from database
        game_types = GameType.objects.filter(is_active=True)

        # Get games from registry
        registered_games = GameRegistry.list_games()
        registered_types = {g['game_type'] for g in registered_games}

        games_data = []
        for game in game_types:
            if game.game_type in registered_types:
                games_data.append({
                    'game_type': game.game_type,
                    'name': game.name,
                    'description': game.description,
                    'slug': game.slug,
                    'min_bet': str(game.min_bet),
                    'max_bet': str(game.max_bet),
                    'rtp': str(game.rtp),
                    'risk_level': game.risk_level,
                    'icon': game.icon.url if game.icon else None,
                })

        return Response({'games': games_data})

    def get_game_info(self, request, game_type):
        """Get detailed info about a specific game"""
        try:
            game = GameType.objects.get(game_type=game_type, is_active=True)
        except GameType.DoesNotExist:
            return Response(
                {'error': 'Game not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Get game instance
        game_instance = GameRegistry.get_game_instance(game_type)
        if not game_instance:
            return Response(
                {'error': 'Game not available'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        return Response({
            'game_type': game.game_type,
            'name': game.name,
            'description': game.description,
            'min_bet': str(game.min_bet),
            'max_bet': str(game.max_bet),
            'rtp': str(game.rtp),
            'risk_level': game.risk_level,
            'config': game.config,
        })

    def get_game_state(self, request, game_type):
        """Get current game state"""
        session_id = request.query_params.get('session_id')

        if not session_id:
            return Response(
                {'error': 'session_id required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            session = GameSession.objects.get(
                session_id=session_id,
                user=request.user
            )
        except GameSession.DoesNotExist:
            return Response(
                {'error': 'Session not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Get game instance
        game_instance = GameRegistry.get_game_instance(game_type)
        if not game_instance:
            return Response(
                {'error': 'Game not available'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        # Get game state
        state = game_instance.get_game_state(session)

        return Response({
            'session_id': str(session.session_id),
            'status': session.status,
            'bet_amount': str(session.bet_amount),
            'win_amount': str(session.win_amount),
            'game_data': session.game_data,
            'state': state,
        })

    def start_session(self, request, game_type):
        """Start a new game session"""
        # Get game instance
        game_instance = GameRegistry.get_game_instance(game_type)
        if not game_instance:
            return Response(
                {'error': 'Game not available'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        # Validate bet amount
        try:
            from decimal import Decimal
            bet_amount = Decimal(request.data.get('bet_amount', 0))
        except:
            return Response(
                {'error': 'Invalid bet amount'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Start session
        try:
            result = game_instance.start_session(
                user=request.user,
                bet_amount=bet_amount,
                **request.data
            )
            return Response(result, status=status.HTTP_201_CREATED)

        except (InvalidBetError, InsufficientFundsError) as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            logger.exception(f"Error starting session: {e}")
            return Response(
                {'error': 'Failed to start session'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def process_action(self, request, game_type):
        """Process an in-game action"""
        # Get game instance
        game_instance = GameRegistry.get_game_instance(game_type)
        if not game_instance:
            return Response(
                {'error': 'Game not available'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        # Get session
        session_id = request.data.get('session_id')
        if not session_id:
            return Response(
                {'error': 'session_id required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            session = GameSession.objects.get(
                session_id=session_id,
                user=request.user
            )
        except GameSession.DoesNotExist:
            return Response(
                {'error': 'Session not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Get action
        action = request.data.get('action')
        action_data = request.data.get('data', {})

        if not action:
            return Response(
                {'error': 'action required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Process action
        try:
            result = game_instance.process_action(session, action, action_data)
            return Response(result)

        except GameError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            logger.exception(f"Error processing action: {e}")
            return Response(
                {'error': 'Failed to process action'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def end_session(self, request, game_type):
        """End a game session"""
        # Get game instance
        game_instance = GameRegistry.get_game_instance(game_type)
        if not game_instance:
            return Response(
                {'error': 'Game not available'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        # Get session
        session_id = request.data.get('session_id')
        if not session_id:
            return Response(
                {'error': 'session_id required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            session = GameSession.objects.get(
                session_id=session_id,
                user=request.user
            )
        except GameSession.DoesNotExist:
            return Response(
                {'error': 'Session not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        # End session
        try:
            result = game_instance.end_session(session)
            return Response(result)

        except Exception as e:
            logger.exception(f"Error ending session: {e}")
            return Response(
                {'error': 'Failed to end session'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
