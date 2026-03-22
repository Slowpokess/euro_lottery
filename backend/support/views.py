from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.response import Response
from rest_framework.views import APIView
from api.throttling import SupportChatThrottle

from users.permissions import PermissionChecker
from users.rbac_models import SupportAgent

from .models import SupportMessage, SupportTicket
from .serializers import (
    SupportAgentStatusSerializer,
    SupportMessageCreateSerializer,
    SupportMessageSerializer,
    SupportTicketCreateSerializer,
    SupportTicketDetailSerializer,
    SupportTicketListSerializer,
)


class IsSupportOrSuperAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return PermissionChecker.is_support(user) or PermissionChecker.is_super_admin(user)


class SupportTicketListCreateView(generics.ListCreateAPIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'support_chat'

    def get_queryset(self):
        queryset = SupportTicket.objects.select_related('user', 'assigned_agent').prefetch_related('messages')
        user = self.request.user

        if PermissionChecker.is_support(user) or PermissionChecker.is_super_admin(user):
            status_filter = self.request.query_params.get('status')
            assigned = self.request.query_params.get('assigned')
            if status_filter:
                queryset = queryset.filter(status=status_filter)
            if assigned == 'me':
                queryset = queryset.filter(assigned_agent=user)
            elif assigned == 'unassigned':
                queryset = queryset.filter(assigned_agent__isnull=True)
            return queryset

        return queryset.filter(user=user)

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return SupportTicketCreateSerializer
        return SupportTicketListSerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [permissions.IsAuthenticated()]
        return [permissions.IsAuthenticated()]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ticket = serializer.save()
        return Response(
            SupportTicketDetailSerializer(ticket, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class SupportTicketDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = SupportTicketDetailSerializer
    queryset = SupportTicket.objects.select_related('user', 'assigned_agent').prefetch_related('messages__sender')
    http_method_names = ['get', 'patch']
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'support_chat'

    def get_permissions(self):
        return [permissions.IsAuthenticated()]

    def get_object(self):
        ticket = super().get_object()
        user = self.request.user
        if (
            ticket.user_id != user.id
            and not PermissionChecker.is_support(user)
            and not PermissionChecker.is_super_admin(user)
        ):
            self.permission_denied(self.request, message='You do not have access to this ticket.')
        return ticket

    def patch(self, request, *args, **kwargs):
        ticket = self.get_object()
        if not (PermissionChecker.is_support(request.user) or PermissionChecker.is_super_admin(request.user)):
            return Response({'detail': 'Only support agents can update tickets.'}, status=status.HTTP_403_FORBIDDEN)

        allowed_fields = {'status', 'priority'}
        for field, value in request.data.items():
            if field in allowed_fields:
                setattr(ticket, field, value)

        if ticket.status in {'resolved', 'closed'} and ticket.resolved_at is None:
            ticket.resolved_at = timezone.now()
        ticket.save()
        return Response(self.get_serializer(ticket).data)


class SupportMessageCreateView(APIView):
    permission_classes = (permissions.IsAuthenticated,)
    throttle_classes = [SupportChatThrottle]

    def post(self, request, pk):
        ticket = get_object_or_404(
            SupportTicket.objects.select_related('user', 'assigned_agent').prefetch_related('messages'),
            pk=pk,
        )

        if (
            ticket.user_id != request.user.id
            and not PermissionChecker.is_support(request.user)
            and not PermissionChecker.is_super_admin(request.user)
        ):
            return Response({'detail': 'You do not have access to this ticket.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = SupportMessageCreateSerializer(
            data=request.data,
            context={'request': request, 'ticket': ticket},
        )
        serializer.is_valid(raise_exception=True)
        message = serializer.save()

        payload = SupportMessageSerializer(message).data
        channel_layer = get_channel_layer()
        if channel_layer is not None:
            async_to_sync(channel_layer.group_send)(
                f'support_ticket_{ticket.id}',
                {'type': 'support.message', 'message': payload},
            )

        return Response(payload, status=status.HTTP_201_CREATED)


class SupportAgentStatusView(generics.ListAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = SupportAgentStatusSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'support_chat'

    def get_queryset(self):
        return SupportAgent.objects.select_related('user').filter(status__in=['online', 'away', 'busy'])
