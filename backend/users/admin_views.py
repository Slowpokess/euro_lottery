from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView
from api.throttling import AdminActionThrottle

from .admin_serializers import (
    AdminProfileCreateSerializer,
    AdminProfileListSerializer,
    AdminProfileUpdateSerializer,
    ManagedUserSerializer,
    ManagedUserUpdateSerializer,
    PermissionSerializer,
    RolePermissionUpdateSerializer,
    UserRoleSerializer,
)
from .permissions import IsSuperAdmin, PermissionChecker
from .rbac_models import AdminProfile, Permission, PermissionChangeLog, RolePermission, UserRole

User = get_user_model()


class AdminAuditMixin:
    def get_client_ip(self):
        x_forwarded_for = self.request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            return x_forwarded_for.split(',')[0]
        return self.request.META.get('REMOTE_ADDR')

    def log_permission_change(self, action, target_user, role=None, permission=None, reason=''):
        PermissionChangeLog.objects.create(
            action=action,
            target_user=target_user,
            role=role,
            permission=permission,
            changed_by=self.request.user,
            reason=reason,
            ip_address=self.get_client_ip(),
            user_agent=self.request.META.get('HTTP_USER_AGENT', ''),
        )


class PermissionCatalogView(generics.ListAPIView):
    permission_classes = (IsSuperAdmin,)
    serializer_class = PermissionSerializer
    queryset = Permission.objects.all().order_by('resource', 'action')
    throttle_classes = [AdminActionThrottle]


class RoleListCreateView(generics.ListCreateAPIView):
    permission_classes = (IsSuperAdmin,)
    serializer_class = UserRoleSerializer
    queryset = UserRole.objects.all().order_by('role_type', 'name')
    throttle_classes = [AdminActionThrottle]


class RolePermissionUpdateView(AdminAuditMixin, APIView):
    permission_classes = (IsSuperAdmin,)
    throttle_classes = [AdminActionThrottle]

    def put(self, request, pk):
        role = generics.get_object_or_404(UserRole, pk=pk)
        serializer = RolePermissionUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        permission_ids = serializer.validated_data['permission_ids']
        permissions = list(Permission.objects.filter(id__in=permission_ids))
        notes = serializer.validated_data.get('notes', '')

        with transaction.atomic():
            current_ids = set(
                RolePermission.objects.filter(role=role).values_list('permission_id', flat=True)
            )
            new_ids = {permission.id for permission in permissions}

            for permission in permissions:
                if permission.id not in current_ids:
                    RolePermission.objects.create(
                        role=role,
                        permission=permission,
                        granted_by=request.user,
                        notes=notes,
                    )

            removed_links = RolePermission.objects.filter(role=role).exclude(permission_id__in=new_ids)
            removed_permissions = list(removed_links.select_related('permission'))
            removed_links.delete()

        for permission in permissions:
            if permission.id not in current_ids:
                self.log_permission_change('granted', request.user, role=role, permission=permission, reason=notes)

        for removed in removed_permissions:
            self.log_permission_change(
                'revoked',
                request.user,
                role=role,
                permission=removed.permission,
                reason=notes,
            )

        return Response(UserRoleSerializer(role, context={'request': request}).data)


class AdminUserListCreateView(generics.ListCreateAPIView):
    permission_classes = (IsSuperAdmin,)
    throttle_classes = [AdminActionThrottle]

    def get_queryset(self):
        queryset = AdminProfile.objects.select_related('user', 'role', 'assigned_by').order_by('-created_at')
        status_filter = self.request.query_params.get('status')
        role_type = self.request.query_params.get('role_type')
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        if role_type:
            queryset = queryset.filter(role__role_type=role_type)
        return queryset

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return AdminProfileCreateSerializer
        return AdminProfileListSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        PermissionChecker.clear_permission_cache(profile.user)
        return Response(
            AdminProfileListSerializer(profile).data,
            status=status.HTTP_201_CREATED,
        )


class AdminUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = (IsSuperAdmin,)
    queryset = AdminProfile.objects.select_related('user', 'role', 'assigned_by')
    throttle_classes = [AdminActionThrottle]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return AdminProfileUpdateSerializer
        return AdminProfileListSerializer

    def destroy(self, request, *args, **kwargs):
        profile = self.get_object()
        profile.status = 'terminated'
        profile.user.is_active = False
        profile.user.is_staff = False
        profile.user.is_superuser = False
        profile.user.save(update_fields=['is_active', 'is_staff', 'is_superuser'])
        profile.save(update_fields=['status', 'updated_at'])
        PermissionChecker.clear_permission_cache(profile.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ManagedUserListView(generics.ListAPIView):
    permission_classes = (IsSuperAdmin,)
    serializer_class = ManagedUserSerializer
    throttle_classes = [AdminActionThrottle]

    def get_queryset(self):
        queryset = User.objects.select_related('admin_profile__role', 'support_profile').order_by('-date_joined')
        search = self.request.query_params.get('search')
        role_type = self.request.query_params.get('role_type')
        if search:
            queryset = queryset.filter(
                Q(email__icontains=search)
                | Q(username__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
            )
        if role_type == 'player':
            queryset = queryset.filter(admin_profile__isnull=True, support_profile__isnull=True)
        elif role_type == 'support':
            queryset = queryset.filter(support_profile__isnull=False)
        elif role_type in {'admin', 'super_admin'}:
            queryset = queryset.filter(admin_profile__role__role_type=role_type)
        return queryset


class ManagedUserDetailView(generics.RetrieveUpdateAPIView):
    permission_classes = (IsSuperAdmin,)
    queryset = User.objects.select_related('admin_profile__role', 'support_profile')
    throttle_classes = [AdminActionThrottle]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return ManagedUserUpdateSerializer
        return ManagedUserSerializer

    def perform_update(self, serializer):
        user = serializer.save()
        PermissionChecker.clear_permission_cache(user)
