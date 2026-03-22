from django.core.management.base import BaseCommand
from django.db import transaction

from users.rbac_models import Permission, RolePermission, UserRole


DEFAULT_ADMIN_PERMISSIONS = {
    ('users', 'view'),
    ('users', 'edit'),
    ('withdrawals', 'approve'),
    ('withdrawals', 'reject'),
    ('payments', 'view'),
    ('lottery', 'view'),
    ('analytics', 'view'),
}

SUPPORT_PERMISSIONS = {
    ('support_chat', 'view'),
    ('support_chat', 'manage'),
    ('user_profile', 'view'),
}


class Command(BaseCommand):
    help = 'Initialize RBAC roles and permissions for the platform.'

    @transaction.atomic
    def handle(self, *args, **options):
        permissions = self._create_permissions()
        roles = self._create_roles()

        self._assign_permissions(roles['super_admin'], permissions.values())
        self._assign_permissions(
            roles['admin'],
            [permissions[key] for key in DEFAULT_ADMIN_PERMISSIONS if key in permissions],
        )
        self._assign_permissions(
            roles['support'],
            [permissions[key] for key in SUPPORT_PERMISSIONS if key in permissions],
        )

        self.stdout.write(self.style.SUCCESS('RBAC roles and permissions initialized.'))

    def _create_permissions(self):
        permissions = {}
        for resource, resource_label in Permission.RESOURCE_CHOICES:
            for action, action_label in Permission.ACTION_CHOICES:
                permission, _ = Permission.objects.get_or_create(
                    resource=resource,
                    action=action,
                    defaults={
                        'name': f'{resource_label}: {action_label}',
                        'description': f'Allows {action} access for {resource_label}.',
                    },
                )
                permissions[(resource, action)] = permission
        return permissions

    def _create_roles(self):
        roles = {}
        for role_type, name, description in (
            ('super_admin', 'Super Admin', 'Full access to all administrative functions.'),
            ('admin', 'Admin', 'Administrative access with assignable permissions.'),
            ('support', 'Support', 'Support team member with chat-related access.'),
            ('player', 'Player', 'Default player role.'),
        ):
            role, _ = UserRole.objects.get_or_create(
                role_type=role_type,
                defaults={
                    'name': name,
                    'description': description,
                    'is_system_role': True,
                    'is_active': True,
                },
            )
            roles[role_type] = role
        return roles

    def _assign_permissions(self, role, permissions):
        for permission in permissions:
            RolePermission.objects.get_or_create(role=role, permission=permission)
