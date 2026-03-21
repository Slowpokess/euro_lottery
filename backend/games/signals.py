"""
Game auto-discovery and registration
Imports all game modules to trigger registration
"""
from logging import getLogger

logger = getLogger(__name__)


def register_all_games():
    """
    Import all game modules to trigger their registration.
    Called when the app is ready.
    """
    try:
        # Import lottery game when it's ready
        # import lottery.game  # noqa

        # Import future games here
        # import slots.game
        # import poker.game

        logger.info("Game registration completed")
    except ImportError as e:
        logger.warning(f"Could not import some games: {e}")
