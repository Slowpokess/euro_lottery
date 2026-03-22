"""Permission checking utilities for RBAC."""
from typing import List

from django.core.cache import cache
from rest_framework.permissions import BasePermission

from .rbac_models import AdminProfile, Permission, SupportAgent, UserRole


class PermissionChecker:
    """
    Utility class for checking user permissions.
    Uses caching for performance.
    """

    @staticmethod
    def get_user_role(user):
        """
        Get the role for a user.

        Args:
            user: User instance

        Returns:
            UserRole instance or None
        """
        if not user or not user.is_authenticated:
            return None

        if getattr(user, 'is_superuser', False):
            role, _ = UserRole.objects.get_or_create(
                role_type='super_admin',
                defaults={
                    'name': 'Super Admin',
                    'description': 'System super administrator',
                    'is_system_role': True,
                },
            )
            return role

        # Check cache first
        cache_key = f'user_role:{user.id}'
        cached_role = cache.get(cache_key)
        if cached_role:
            return cached_role

        # Check for admin profile
        try:
            admin_profile = AdminProfile.objects.select_related('role').get(user=user)
            role = admin_profile.role
        except AdminProfile.DoesNotExist:
            # Check for support profile
            try:
                support_profile = SupportAgent.objects.get(user=user)
                role = UserRole.objects.get(role_type='support')
            except SupportAgent.DoesNotExist:
                # Default to player role
                role = UserRole.objects.get(role_type='player')

        # Cache for 5 minutes
        cache.set(cache_key, role, timeout=300)
        return role

    @staticmethod
    def has_permission(user, resource: str, action: str) -> bool:
        """
        Check if user has a specific permission.

        Args:
            user: User instance
            resource: Resource type (e.g., 'users', 'payments')
            action: Action type (e.g., 'view', 'edit')

        Returns:
            True if user has permission, False otherwise
        """
        if not user or not user.is_authenticated:
            return False

        # Super admins have all permissions
        role = PermissionChecker.get_user_role(user)
        if role and role.is_super_admin:
            return True

        # Check specific permission
        cache_key = f'user_perm:{user.id}:{resource}.{action}'
        cached_result = cache.get(cache_key)
        if cached_result is not None:
            return cached_result

        # Query database
        has_perm = Permission.objects.filter(
            role_permissions__role=role,
            resource=resource,
            action=action
        ).exists()

        # Cache for 5 minutes
        cache.set(cache_key, has_perm, timeout=300)
        return has_perm

    @staticmethod
    def get_all_permissions(user) -> List[Permission]:
        """
        Get all permissions for a user.

        Args:
            user: User instance

        Returns:
            List of Permission objects
        """
        if not user or not user.is_authenticated:
            return []

        role = PermissionChecker.get_user_role(user)

        if role.is_super_admin:
            # Super admin has all permissions
            return list(Permission.objects.all())

        # Get role permissions
        return list(Permission.objects.filter(role_permissions__role=role))

    @staticmethod
    def is_super_admin(user) -> bool:
        """Check if user is super admin"""
        if not user or not user.is_authenticated:
            return False
        role = PermissionChecker.get_user_role(user)
        return role is not None and role.is_super_admin

    @staticmethod
    def is_admin(user) -> bool:
        """Check if user is admin (not super admin)"""
        if not user or not user.is_authenticated:
            return False
        role = PermissionChecker.get_user_role(user)
        return role is not None and role.is_admin_role

    @staticmethod
    def is_support(user) -> bool:
        """Check if user is support agent"""
        if not user or not user.is_authenticated:
            return False
        return SupportAgent.objects.filter(user=user).exists()

    @staticmethod
    def clear_permission_cache(user):
        """
        Clear permission cache for a user.

        Args:
            user: User instance
        """
        cache.delete_many([
            f'user_role:{user.id}',
            f'user_perm:{user.id}:*',
        ])


class IsSuperAdmin(BasePermission):
    """DRF permission for Super Admin-only endpoints."""

    message = "This action requires Super Admin privileges."

    def has_permission(self, request, view):
        user = getattr(request, 'user', None)
        if not user or not user.is_authenticated:
            return False
        return bool(getattr(user, 'is_superuser', False) or PermissionChecker.is_super_admin(user))


def has_permission(resource: str, action: str):
    """
    Decorator factory for checking permissions.

    Usage:
        @has_permission('users', 'edit')
        def edit_user_view(request):
            ...

    Args:
        resource: Resource type
        action: Action type

    Returns:
        Decorator function
    """
    def decorator(view_func):
        def wrapper(request, *args, **kwargs):
            if not PermissionChecker.has_permission(request.user, resource, action):
                from django.http import HttpResponseForbidden
                return HttpResponseForbidden("You don't have permission to perform this action.")
            return view_func(request, *args, **kwargs)
        return wrapper
    return decorator


def require_super_admin(view_func):
    """
    Decorator requiring super admin access.

    Usage:
        @require_super_admin
        def admin_management_view(request):
            ...
    """
    def wrapper(request, *args, **kwargs):
        if not PermissionChecker.is_super_admin(request.user):
            from django.http import HttpResponseForbidden
            return HttpResponseForbidden("This action requires Super Admin privileges.")
        return view_func(request, *args, **kwargs)
    return wrapper


def get_accessible_resources(user) -> List[str]:
    """
    Get list of resources user can access.

    Args:
        user: User instance

    Returns:
        List of resource identifiers
    """
    if PermissionChecker.is_super_admin(user):
        # Super admin has access to all resources
        return [r[0] for r in Permission.RESOURCE_CHOICES]

    permissions = PermissionChecker.get_all_permissions(user)
    return list(set(p.resource for p in permissions))


def get_allowed_actions(user, resource: str) -> List[str]:
    """
    Get list of actions user can perform on a resource.

    Args:
        user: User instance
        resource: Resource type

    Returns:
        List of action identifiers
    """
    if PermissionChecker.is_super_admin(user):
        # Super admin can do all actions
        return [a[0] for a in Permission.ACTION_CHOICES]

    permissions = PermissionChecker.get_all_permissions(user)
    return [p.action for p in permissions if p.resource == resource]
