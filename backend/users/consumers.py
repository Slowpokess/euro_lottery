import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import AccessToken
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

User = get_user_model()
logger = logging.getLogger(__name__)


class NotificationConsumer(AsyncWebsocketConsumer):
    """WebSocket consumer for real-time notifications"""
    
    async def connect(self):
        """Handle WebSocket connection"""
        try:
            # Get token from query string
            token = self.scope['query_string'].decode().split('token=')[1] if 'token=' in self.scope['query_string'].decode() else None
            
            if not token:
                logger.warning("WebSocket connection rejected: No token provided")
                await self.close()
                return
            
            # Validate JWT token
            try:
                access_token = AccessToken(token)
                user_id = access_token['user_id']
                self.user = await self.get_user(user_id)
                
                if not self.user:
                    logger.warning(f"WebSocket connection rejected: User {user_id} not found")
                    await self.close()
                    return
                    
            except (InvalidToken, TokenError) as e:
                logger.warning(f"WebSocket connection rejected: Invalid token - {str(e)}")
                await self.close()
                return
            
            # Join user-specific notification group
            self.room_group_name = f'notifications_user_{self.user.id}'
            
            await self.channel_layer.group_add(
                self.room_group_name,
                self.channel_name
            )
            
            await self.accept()
            logger.info(f"WebSocket connected for user {self.user.id}")
            
            # Send connection confirmation
            await self.send(text_data=json.dumps({
                'type': 'connection_established',
                'message': 'Connected to notifications'
            }))
            
        except Exception as e:
            logger.error(f"WebSocket connection error: {str(e)}")
            await self.close()
    
    async def disconnect(self, close_code):
        """Handle WebSocket disconnection"""
        if hasattr(self, 'room_group_name'):
            await self.channel_layer.group_discard(
                self.room_group_name,
                self.channel_name
            )
            # Правильная обработка Django User объекта
            user_id = getattr(self, 'user', None)
            if user_id and hasattr(user_id, 'id'):
                user_identifier = user_id.id
            else:
                user_identifier = 'unknown'
            logger.info(f"WebSocket disconnected for user {user_identifier}")
    
    async def receive(self, text_data):
        """Handle messages from WebSocket"""
        try:
            text_data_json = json.loads(text_data)
            message_type = text_data_json.get('type')
            
            if message_type == 'ping':
                # Respond to ping with pong
                await self.send(text_data=json.dumps({
                    'type': 'pong',
                    'timestamp': text_data_json.get('timestamp')
                }))
            
        except json.JSONDecodeError:
            logger.error("Invalid JSON received from WebSocket")
        except Exception as e:
            logger.error(f"WebSocket receive error: {str(e)}")
    
    async def notification_message(self, event):
        """Handle notification messages from group"""
        try:
            # Send notification to WebSocket
            await self.send(text_data=json.dumps({
                'type': 'notification',
                'notification': event['notification']
            }))
            
        except Exception as e:
            logger.error(f"Error sending notification: {str(e)}")
    
    @database_sync_to_async
    def get_user(self, user_id):
        """Get user from database"""
        try:
            return User.objects.get(id=user_id)
        except User.DoesNotExist:
            return None


# Utility function to send notifications to user groups
async def send_notification_to_user(user_id, notification_data):
    """Send notification to specific user via WebSocket"""
    from channels.layers import get_channel_layer
    
    channel_layer = get_channel_layer()
    room_group_name = f'notifications_user_{user_id}'
    
    await channel_layer.group_send(
        room_group_name,
        {
            'type': 'notification_message',
            'notification': notification_data
        }
    )