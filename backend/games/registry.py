"""
Game Registry - Central registry for all games on the platform
"""
from typing import Dict, Type, Optional, List
import logging

from .engine.base_game import BaseGame

logger = logging.getLogger(__name__)


class GameRegistry:
    """
    Central registry for all game types.
    Games must be registered before they can be played.
    """

    # Class-level storage for registered games
    _games: Dict[str, Type[BaseGame]] = {}

    @classmethod
    def register(cls, game_class: Type[BaseGame]) -> None:
        """
        Register a game class.

        Args:
            game_class: Class inheriting from BaseGame

        Example:
            @GameRegistry.register
            class MyGame(BaseGame):
                game_type = 'my_game'
                ...

        Or:
            GameRegistry.register(MyGame)
        """
        if not game_class.game_type:
            raise ValueError(f"Game class {game_class.__name__} must define game_type")

        if game_class.game_type in cls._games:
            logger.warning(
                f"Game type '{game_class.game_type}' already registered. "
                f"Replacing {cls._games[game_class.game_type].__name__} "
                f"with {game_class.__name__}"
            )

        cls._games[game_class.game_type] = game_class
        logger.info(f"Registered game: {game_class.game_type} ({game_class.__name__})")

    @classmethod
    def unregister(cls, game_type: str) -> None:
        """
        Unregister a game type.

        Args:
            game_type: Game type identifier
        """
        if game_type in cls._games:
            del cls._games[game_type]
            logger.info(f"Unregistered game: {game_type}")
        else:
            logger.warning(f"Game type '{game_type}' not registered")

    @classmethod
    def get_game(cls, game_type: str) -> Optional[Type[BaseGame]]:
        """
        Get a game class by type.

        Args:
            game_type: Game type identifier

        Returns:
            Game class or None if not found
        """
        game_class = cls._games.get(game_type)
        if not game_class:
            logger.error(f"Game type '{game_type}' not found in registry")
        return game_class

    @classmethod
    def get_game_instance(cls, game_type: str) -> Optional[BaseGame]:
        """
        Get an instance of a game.

        Args:
            game_type: Game type identifier

        Returns:
            Game instance or None if not found
        """
        game_class = cls.get_game(game_type)
        if game_class:
            return game_class()
        return None

    @classmethod
    def list_games(cls) -> List[Dict]:
        """
        List all registered games.

        Returns:
            List of dicts with game info
        """
        games = []
        for game_type, game_class in cls._games.items():
            games.append({
                'game_type': game_type,
                'name': game_class.name or game_type,
                'description': game_class.description or '',
                'class': game_class.__name__,
            })
        return games

    @classmethod
    def is_registered(cls, game_type: str) -> bool:
        """
        Check if a game type is registered.

        Args:
            game_type: Game type identifier

        Returns:
            True if registered, False otherwise
        """
        return game_type in cls._games

    @classmethod
    def clear(cls) -> None:
        """Clear all registered games (mainly for testing)"""
        cls._games.clear()
        logger.info("Cleared all registered games")


# Decorator for easy registration
def register_game(game_class: Type[BaseGame]) -> Type[BaseGame]:
    """
    Decorator to register a game class.

    Usage:
        @register_game
        class MyGame(BaseGame):
            game_type = 'my_game'
            ...
    """
    GameRegistry.register(game_class)
    return game_class
