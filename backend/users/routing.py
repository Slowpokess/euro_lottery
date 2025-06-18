from django.urls import re_path
from . import consumers

# WebSocket URL patterns - должны соответствовать nginx proxy настройкам
# nginx проксирует /api/ws/ -> backend, поэтому здесь путь без /api/
websocket_urlpatterns = [
    re_path(r'ws/notifications/$', consumers.NotificationConsumer.as_asgi()),
]