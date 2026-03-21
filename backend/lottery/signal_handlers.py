"""
Lottery signal handlers

Auto-registers lottery game when app loads.
"""
from django.apps import AppConfig


def register_lottery_game():
    """Register lottery with GameRegistry"""
    try:
        from .game import LotteryGame
        from games.registry import GameRegistry

        GameRegistry.register(LotteryGame)
        print("✅ Lottery game registered with GameRegistry")
    except ImportError as e:
        print(f"⚠️  Could not register lottery game: {e}")
