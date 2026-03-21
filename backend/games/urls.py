"""
URL routing for Game Engine
"""
from django.urls import path
from .views import UnifiedGameController

urlpatterns = [
    # Unified game endpoints
    path('', UnifiedGameController.as_view(), name='games-list'),
    path('<str:game_type>/', UnifiedGameController.as_view(), name='game-info'),
    path('<str:game_type>/state/', UnifiedGameController.as_view(), name='game-state'),
    path('<str:game_type>/<str:action>/', UnifiedGameController.as_view(), name='game-action'),
]
