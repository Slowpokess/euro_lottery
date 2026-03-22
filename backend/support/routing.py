from django.urls import re_path

from .consumers import SupportChatConsumer

websocket_urlpatterns = [
    re_path(r'ws/support/tickets/(?P<ticket_id>\d+)/$', SupportChatConsumer.as_asgi()),
]
