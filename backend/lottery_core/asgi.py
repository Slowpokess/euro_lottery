import os

from channels.auth import AuthMiddlewareStack
from channels.routing import ProtocolTypeRouter, URLRouter
from django.core.asgi import get_asgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'lottery_core.settings')

django_asgi_app = get_asgi_application()

from support.routing import websocket_urlpatterns as support_websocket_urlpatterns
from users.routing import websocket_urlpatterns as user_websocket_urlpatterns

application = ProtocolTypeRouter(
    {
        'http': django_asgi_app,
        'websocket': AuthMiddlewareStack(
            URLRouter(user_websocket_urlpatterns + support_websocket_urlpatterns)
        ),
    }
)
