from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from users.permissions import PermissionChecker
from users.rbac_models import SupportAgent

from .models import ChatSession, SupportMessage, SupportTicket

User = get_user_model()


class SupportMessageSerializer(serializers.ModelSerializer):
    sender_email = serializers.EmailField(source='sender.email', read_only=True)
    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = SupportMessage
        fields = (
            'id',
            'ticket',
            'session',
            'sender',
            'sender_email',
            'sender_name',
            'sender_type',
            'message',
            'is_internal',
            'read_at',
            'created_at',
        )
        read_only_fields = (
            'id',
            'ticket',
            'session',
            'sender',
            'sender_email',
            'sender_name',
            'sender_type',
            'read_at',
            'created_at',
        )

    def get_sender_name(self, obj):
        full_name = obj.sender.get_full_name()
        return full_name or obj.sender.username or obj.sender.email


class SupportTicketListSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    assigned_agent_email = serializers.EmailField(source='assigned_agent.email', read_only=True)
    unread_messages = serializers.SerializerMethodField()

    class Meta:
        model = SupportTicket
        fields = (
            'id',
            'subject',
            'category',
            'priority',
            'status',
            'user',
            'user_email',
            'assigned_agent',
            'assigned_agent_email',
            'created_at',
            'updated_at',
            'resolved_at',
            'last_message_at',
            'unread_messages',
        )

    def get_unread_messages(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return 0
        return obj.messages.exclude(sender=request.user).filter(read_at__isnull=True).count()


class SupportTicketDetailSerializer(SupportTicketListSerializer):
    messages = SupportMessageSerializer(many=True, read_only=True)

    class Meta(SupportTicketListSerializer.Meta):
        fields = SupportTicketListSerializer.Meta.fields + ('messages',)


class SupportTicketCreateSerializer(serializers.ModelSerializer):
    initial_message = serializers.CharField(write_only=True)

    class Meta:
        model = SupportTicket
        fields = ('id', 'subject', 'category', 'priority', 'initial_message')
        read_only_fields = ('id',)

    @transaction.atomic
    def create(self, validated_data):
        initial_message = validated_data.pop('initial_message')
        user = self.context['request'].user
        ticket = SupportTicket.objects.create(user=user, **validated_data)
        session = ChatSession.objects.create(ticket=ticket)
        SupportMessage.objects.create(
            ticket=ticket,
            session=session,
            sender=user,
            sender_type='player',
            message=initial_message,
        )
        ticket.last_message_at = timezone.now()
        ticket.save(update_fields=['last_message_at'])
        return ticket


class SupportMessageCreateSerializer(serializers.Serializer):
    message = serializers.CharField()
    is_internal = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        request = self.context['request']
        ticket = self.context['ticket']
        is_internal = attrs.get('is_internal', False)

        if ticket.status in {'resolved', 'closed'}:
            raise serializers.ValidationError('Cannot send messages to a closed ticket.')

        is_support = PermissionChecker.is_support(request.user) or PermissionChecker.is_super_admin(request.user)
        if is_internal and not is_support:
            raise serializers.ValidationError('Internal notes are only available to support agents.')

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        request = self.context['request']
        ticket = self.context['ticket']
        is_support = PermissionChecker.is_support(request.user) or PermissionChecker.is_super_admin(request.user)

        if not hasattr(ticket, 'chat_session'):
            ticket.chat_session = ChatSession.objects.create(ticket=ticket)

        if is_support and ticket.assigned_agent_id is None:
            ticket.assigned_agent = request.user

        ticket.status = 'waiting_user' if is_support else 'open'
        ticket.last_message_at = timezone.now()
        ticket.save(update_fields=['assigned_agent', 'status', 'last_message_at', 'updated_at'])

        return SupportMessage.objects.create(
            ticket=ticket,
            session=ticket.chat_session,
            sender=request.user,
            sender_type='support' if is_support else 'player',
            message=validated_data['message'],
            is_internal=validated_data.get('is_internal', False),
        )


class SupportAgentStatusSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    full_name = serializers.SerializerMethodField()
    active_tickets = serializers.IntegerField(source='current_chats', read_only=True)

    class Meta:
        model = SupportAgent
        fields = (
            'id',
            'email',
            'full_name',
            'status',
            'specialization',
            'languages',
            'active_tickets',
            'max_concurrent_chats',
            'average_rating',
        )

    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.username or obj.user.email
