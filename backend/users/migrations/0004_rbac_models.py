# Generated manually for RBAC models and seed data.

import django.core.validators
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


def seed_rbac(apps, schema_editor):
    UserRole = apps.get_model('users', 'UserRole')
    Permission = apps.get_model('users', 'Permission')
    RolePermission = apps.get_model('users', 'RolePermission')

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

    resource_choices = [
        ('lottery', 'Лотереи'),
        ('slots', 'Слоты'),
        ('poker', 'Покер'),
        ('blackjack', 'Блэкджек'),
        ('roulette', 'Рулетка'),
        ('scratch', 'Скретч-карты'),
        ('all_games', 'Все игры'),
        ('users', 'Пользователи'),
        ('user_profile', 'Профили пользователей'),
        ('user_balance', 'Балансы пользователей'),
        ('payments', 'Платежи'),
        ('deposits', 'Депозиты'),
        ('withdrawals', 'Выводы средств'),
        ('transactions', 'Транзакции'),
        ('wallet', 'Кошелек'),
        ('admin_management', 'Управление админами'),
        ('roles', 'Роли и права'),
        ('permissions', 'Разрешения'),
        ('games_config', 'Конфигурация игр'),
        ('content', 'Контент'),
        ('banners', 'Баннеры'),
        ('analytics', 'Аналитика'),
        ('reports', 'Отчеты'),
        ('statistics', 'Статистика'),
        ('support_chat', 'Чат поддержки'),
        ('support_tickets', 'Тикеты поддержки'),
        ('settings', 'Настройки системы'),
        ('logs', 'Логи системы'),
        ('audit_log', 'Журнал аудита'),
    ]

    action_choices = [
        ('view', 'Просмотр'),
        ('create', 'Создание'),
        ('edit', 'Редактирование'),
        ('delete', 'Удаление'),
        ('approve', 'Одобрение'),
        ('reject', 'Отклонение'),
        ('export', 'Экспорт'),
        ('import', 'Импорт'),
        ('manage', 'Полное управление'),
    ]

    permission_map = {}
    for resource, resource_label in resource_choices:
        for action, action_label in action_choices:
            permission, _ = Permission.objects.get_or_create(
                resource=resource,
                action=action,
                defaults={
                    'name': f'{resource_label}: {action_label}',
                    'description': f'Allows {action} access for {resource_label}.',
                },
            )
            permission_map[(resource, action)] = permission

    for permission in permission_map.values():
        RolePermission.objects.get_or_create(role=roles['super_admin'], permission=permission)

    default_admin_permissions = {
        ('users', 'view'),
        ('users', 'edit'),
        ('withdrawals', 'approve'),
        ('withdrawals', 'reject'),
        ('payments', 'view'),
        ('lottery', 'view'),
        ('analytics', 'view'),
    }
    for key in default_admin_permissions:
        RolePermission.objects.get_or_create(role=roles['admin'], permission=permission_map[key])

    support_permissions = {
        ('support_chat', 'view'),
        ('support_chat', 'manage'),
        ('user_profile', 'view'),
    }
    for key in support_permissions:
        RolePermission.objects.get_or_create(role=roles['support'], permission=permission_map[key])


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0003_user_password_reset_token_and_more'),
    ]

    operations = [
        migrations.CreateModel(
            name='UserRole',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('role_type', models.CharField(choices=[('super_admin', 'Super Admin - Управляющий'), ('admin', 'Admin - Администратор'), ('support', 'Support - Служба поддержки'), ('player', 'Player - Игрок')], help_text='Unique role identifier', max_length=20, unique=True)),
                ('name', models.CharField(help_text='Human-readable role name', max_length=100, unique=True)),
                ('description', models.TextField(blank=True, help_text='Detailed description of the role')),
                ('is_system_role', models.BooleanField(default=False, help_text='System roles cannot be deleted (super_admin, player, etc.)')),
                ('is_active', models.BooleanField(default=True, help_text='Whether this role is currently active')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'verbose_name': 'User Role',
                'verbose_name_plural': 'User Roles',
                'ordering': ['role_type'],
                'indexes': [models.Index(fields=['role_type'], name='users_userr_role_ty_d725f9_idx'), models.Index(fields=['is_active'], name='users_userr_is_acti_6a964a_idx')],
            },
        ),
        migrations.CreateModel(
            name='Permission',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('resource', models.CharField(choices=[('lottery', 'Лотереи'), ('slots', 'Слоты'), ('poker', 'Покер'), ('blackjack', 'Блэкджек'), ('roulette', 'Рулетка'), ('scratch', 'Скретч-карты'), ('all_games', 'Все игры'), ('users', 'Пользователи'), ('user_profile', 'Профили пользователей'), ('user_balance', 'Балансы пользователей'), ('payments', 'Платежи'), ('deposits', 'Депозиты'), ('withdrawals', 'Выводы средств'), ('transactions', 'Транзакции'), ('wallet', 'Кошелек'), ('admin_management', 'Управление админами'), ('roles', 'Роли и права'), ('permissions', 'Разрешения'), ('games_config', 'Конфигурация игр'), ('content', 'Контент'), ('banners', 'Баннеры'), ('analytics', 'Аналитика'), ('reports', 'Отчеты'), ('statistics', 'Статистика'), ('support_chat', 'Чат поддержки'), ('support_tickets', 'Тикеты поддержки'), ('settings', 'Настройки системы'), ('logs', 'Логи системы'), ('audit_log', 'Журнал аудита')], help_text='Resource this permission applies to', max_length=50)),
                ('action', models.CharField(choices=[('view', 'Просмотр'), ('create', 'Создание'), ('edit', 'Редактирование'), ('delete', 'Удаление'), ('approve', 'Одобрение'), ('reject', 'Отклонение'), ('export', 'Экспорт'), ('import', 'Импорт'), ('manage', 'Полное управление')], help_text='Action that can be performed', max_length=20)),
                ('name', models.CharField(help_text='Human-readable permission name', max_length=255)),
                ('description', models.TextField(blank=True, help_text='Detailed description of what this permission allows')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
            ],
            options={
                'verbose_name': 'Permission',
                'verbose_name_plural': 'Permissions',
                'ordering': ['resource', 'action'],
                'unique_together': {('resource', 'action')},
                'indexes': [models.Index(fields=['resource'], name='users_perm_resource_a2ec1c_idx'), models.Index(fields=['action'], name='users_perm_action_b8a95b_idx')],
            },
        ),
        migrations.CreateModel(
            name='SupportAgent',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('status', models.CharField(choices=[('online', 'В сети'), ('away', 'Отошел'), ('busy', 'Занят'), ('offline', 'Не в сети'), ('in_call', 'В звонке')], default='offline', help_text='Current availability status', max_length=20)),
                ('max_concurrent_chats', models.IntegerField(default=5, help_text='Maximum number of simultaneous chats', validators=[django.core.validators.MinValueValidator(1), django.core.validators.MaxValueValidator(20)])),
                ('current_chats', models.IntegerField(default=0, help_text='Current number of active chats', validators=[django.core.validators.MinValueValidator(0)])),
                ('languages', models.JSONField(default=list, help_text="List of supported languages (e.g., ['en', 'ru', 'es'])")),
                ('specialization', models.CharField(blank=True, help_text='Area of specialization (e.g., payments, technical)', max_length=100)),
                ('total_chats_handled', models.IntegerField(default=0, help_text='Total number of chats handled')),
                ('average_rating', models.DecimalField(decimal_places=2, default=0.0, help_text='Average customer rating (0-5)', max_digits=3, validators=[django.core.validators.MinValueValidator(0), django.core.validators.MaxValueValidator(5)])),
                ('total_ratings', models.IntegerField(default=0, help_text='Total number of ratings received')),
                ('average_response_time', models.IntegerField(default=0, help_text='Average response time in seconds')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('user', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='support_profile', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'verbose_name': 'Support Agent',
                'verbose_name_plural': 'Support Agents',
                'ordering': ['-average_rating', 'user__username'],
                'indexes': [models.Index(fields=['user'], name='users_suppo_user_id_b9ff0b_idx'), models.Index(fields=['status'], name='users_suppo_status_666a34_idx')],
            },
        ),
        migrations.CreateModel(
            name='AdminProfile',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('status', models.CharField(choices=[('active', 'Активен'), ('suspended', 'Приостановлен'), ('terminated', 'Уволен'), ('on_leave', 'В отпуске')], default='active', help_text='Current employment status', max_length=20)),
                ('employee_id', models.CharField(blank=True, help_text='Employee ID number', max_length=50, null=True, unique=True)),
                ('department', models.CharField(blank=True, help_text='Department (e.g., Support, Compliance, IT)', max_length=100)),
                ('position', models.CharField(blank=True, help_text='Job title', max_length=100)),
                ('hire_date', models.DateField(blank=True, help_text='Date hired', null=True)),
                ('assigned_at', models.DateTimeField(blank=True, help_text='When this admin was assigned', null=True)),
                ('require_2fa', models.BooleanField(default=True, help_text='Whether 2FA is required for this admin')),
                ('two_factor_enabled', models.BooleanField(default=False, help_text='Whether 2FA is currently enabled')),
                ('allowed_ips', models.TextField(blank=True, help_text='Comma-separated list of allowed IP addresses (optional)')),
                ('last_login_ip', models.GenericIPAddressField(blank=True, help_text='IP address of last login', null=True)),
                ('last_login_at', models.DateTimeField(blank=True, help_text='Last login timestamp', null=True)),
                ('notes', models.TextField(blank=True, help_text='Additional notes about this admin')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('assigned_by', models.ForeignKey(blank=True, help_text='Super Admin who created this admin', null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='assigned_admins', to=settings.AUTH_USER_MODEL)),
                ('role', models.ForeignKey(help_text='Admin role', limit_choices_to={'role_type__in': ['super_admin', 'admin']}, on_delete=django.db.models.deletion.PROTECT, related_name='admin_profiles', to='users.userrole')),
                ('user', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='admin_profile', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'verbose_name': 'Admin Profile',
                'verbose_name_plural': 'Admin Profiles',
                'ordering': ['-created_at'],
                'permissions': [('manage_admins', 'Can manage admin accounts')],
                'indexes': [models.Index(fields=['user'], name='users_admin_user_id_1375ba_idx'), models.Index(fields=['role'], name='users_admin_role_id_8c9384_idx'), models.Index(fields=['status'], name='users_admin_status_d7a0df_idx')],
            },
        ),
        migrations.CreateModel(
            name='PermissionChangeLog',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('action', models.CharField(choices=[('granted', 'Granted'), ('revoked', 'Revoked'), ('modified', 'Modified')], help_text='Type of action performed', max_length=20)),
                ('reason', models.TextField(blank=True, help_text='Reason for the change')),
                ('previous_value', models.JSONField(blank=True, help_text='Previous value (for modifications)', null=True)),
                ('new_value', models.JSONField(blank=True, help_text='New value (for modifications)', null=True)),
                ('ip_address', models.GenericIPAddressField(blank=True, null=True)),
                ('user_agent', models.TextField(blank=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('changed_by', models.ForeignKey(help_text='Admin who made the change', null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='permission_changes_made', to=settings.AUTH_USER_MODEL)),
                ('permission', models.ForeignKey(help_text='Permission that was affected', null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='permission_changes', to='users.permission')),
                ('role', models.ForeignKey(help_text='Role that was affected', null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='permission_changes', to='users.userrole')),
                ('target_user', models.ForeignKey(help_text='User whose permissions were changed', on_delete=django.db.models.deletion.CASCADE, related_name='permission_changes', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'verbose_name': 'Permission Change Log',
                'verbose_name_plural': 'Permission Change Logs',
                'ordering': ['-created_at'],
                'indexes': [models.Index(fields=['target_user'], name='users_permch_target__50de55_idx'), models.Index(fields=['changed_by'], name='users_permch_changed_5007d8_idx'), models.Index(fields=['created_at'], name='users_permch_created_b0bfe5_idx')],
            },
        ),
        migrations.CreateModel(
            name='RolePermission',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('granted_at', models.DateTimeField(auto_now_add=True, help_text='When this permission was granted')),
                ('notes', models.TextField(blank=True, help_text='Notes about this permission assignment')),
                ('granted_by', models.ForeignKey(help_text='User who granted this permission', null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='granted_permissions', to=settings.AUTH_USER_MODEL)),
                ('permission', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='role_permissions', to='users.permission')),
                ('role', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='role_permissions', to='users.userrole')),
            ],
            options={
                'verbose_name': 'Role Permission',
                'verbose_name_plural': 'Role Permissions',
                'ordering': ['role', 'permission'],
                'unique_together': {('role', 'permission')},
                'indexes': [models.Index(fields=['role'], name='users_rolep_role_id_714289_idx'), models.Index(fields=['permission'], name='users_rolep_permiss_4a3201_idx')],
            },
        ),
        migrations.RunPython(seed_rbac, migrations.RunPython.noop),
    ]
