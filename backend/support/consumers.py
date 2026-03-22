import json
import logging

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import AccessToken

from users.permissions import PermissionChecker

from .models import ChatSession, SupportMessage, SupportTicket

User = get_user_model()
logger = logging.getLogger(__name__)


class SupportChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        try:
            token = self._extract_token()
            if not token:
                await self.close()
                return

            access_token = AccessToken(token)
            self.user = await self.get_user(access_token['user_id'])
            self.ticket_id = int(self.scope['url_route']['kwargs']['ticket_id'])
            self.ticket = await self.get_ticket(self.ticket_id)

            if not self.user or not self.ticket:
                await self.close()
                return

            if not await self.can_access_ticket():
                await self.close()
                return

            self.room_group_name = f'support_ticket_{self.ticket_id}'
            await self.channel_layer.group_add(self.room_group_name, self.channel_name)
            await self.accept()
            await self.send(text_data=json.dumps({'type': 'connection_established', 'ticket_id': self.ticket_id}))
        except (InvalidToken, TokenError, ValueError):
            await self.close()
        except Exception as exc:
            logger.error('Support chat connect error: %s', exc)
            await self.close()

    async def disconnect(self, close_code):
        if hasattr(self, 'room_group_name'):
            await self.channel_layer.group_discard(self.room_group_name, self.channel_name)

    async def receive(self, text_data):
        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            await self.send(text_data=json.dumps({'type': 'error', 'detail': 'Invalid JSON'}))
            return

        if data.get('type') == 'ping':
            await self.send(text_data=json.dumps({'type': 'pong'}))
            return

        message_text = (data.get('message') or '').strip()
        if not message_text:
            await self.send(text_data=json.dumps({'type': 'error', 'detail': 'Message is required'}))
            return

        message = await self.create_message(message_text, bool(data.get('is_internal', False)))
        await self.channel_layer.group_send(
            self.room_group_name,
            {'type': 'support.message', 'message': message},
        )

    async def support_message(self, event):
        await self.send(text_data=json.dumps({'type': 'message', 'payload': event['message']}))

    def _extract_token(self):
        query_string = self.scope.get('query_string', b'').decode()
        for part in query_string.split('&'):
            if part.startswith('token='):
                return part.split('=', 1)[1]
        return None

    @database_sync_to_async
    def get_user(self, user_id):
        try:
            return User.objects.get(id=user_id)
        except User.DoesNotExist:
            return None

    @database_sync_to_async
    def get_ticket(self, ticket_id):
        try:
            return SupportTicket.objects.select_related('user', 'assigned_agent').get(id=ticket_id)
        except SupportTicket.DoesNotExist:
            return None

    @database_sync_to_async
    def can_access_ticket(self):
        if self.ticket.user_id == self.user.id:
            return True
        return PermissionChecker.is_support(self.user) or PermissionChecker.is_super_admin(self.user)

    @database_sync_to_async
    def create_message(self, message_text, is_internal):
        is_support = PermissionChecker.is_support(self.user) or PermissionChecker.is_super_admin(self.user)
        if is_internal and not is_support:
            raise ValueError('Internal notes are only available to support agents')

        session, _ = ChatSession.objects.get_or_create(ticket=self.ticket, defaults={'is_active': True})
        if is_support and self.ticket.assigned_agent_id is None:
            self.ticket.assigned_agent = self.user
        self.ticket.status = 'waiting_user' if is_support else 'open'
        self.ticket.last_message_at = timezone.now()
        self.ticket.save(update_fields=['assigned_agent', 'status', 'last_message_at', 'updated_at'])

        message = SupportMessage.objects.create(
            ticket=self.ticket,
            session=session,
            sender=self.user,
            sender_type='support' if is_support else 'player',
            message=message_text,
            is_internal=is_internal,
        )

        return {
            'id': message.id,
            'ticket': self.ticket.id,
            'sender': self.user.id,
            'sender_email': self.user.email,
            'sender_type': message.sender_type,
            'message': message.message,
            'is_internal': message.is_internal,
            'created_at': message.created_at.isoformat(),
        }
