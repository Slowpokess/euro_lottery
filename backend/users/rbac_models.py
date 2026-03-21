"""
User Role-Based Access Control (RBAC) Models

This module implements a comprehensive permission system with:
- Super Admin (full access)
- Admin (assignable permissions)
- Support (chat only)
- Player (basic user)
"""
from django.db import models
from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.validators import MinValueValidator, MaxValueValidator
from django.utils import timezone
import uuid


class UserRole(models.Model):
    """
    Defines user roles in the system.

    Roles:
    - super_admin: Full system access, can manage admins
    - admin: Configurable permissions assigned by super_admin
    - support: Chat access only, can view user profiles
    - player: Regular player (default)
    """

    ROLE_CHOICES = [
        ('super_admin', 'Super Admin - Управляющий'),
        ('admin', 'Admin - Администратор'),
        ('support', 'Support - Служба поддержки'),
        ('player', 'Player - Игрок'),
    ]

    # Primary fields
    role_type = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        unique=True,
        help_text="Unique role identifier"
    )
    name = models.CharField(
        max_length=100,
        unique=True,
        help_text="Human-readable role name"
    )
    description = models.TextField(
        blank=True,
        help_text="Detailed description of the role"
    )

    # Configuration
    is_system_role = models.BooleanField(
        default=False,
        help_text="System roles cannot be deleted (super_admin, player, etc.)"
    )
    is_active = models.BooleanField(
        default=True,
        help_text="Whether this role is currently active"
    )

    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "User Role"
        verbose_name_plural = "User Roles"
        ordering = ['role_type']
        indexes = [
            models.Index(fields=['role_type']),
            models.Index(fields=['is_active']),
        ]

    def __str__(self):
        return self.get_role_type_display()

    @property
    def is_super_admin(self):
        """Check if this is the super admin role"""
        return self.role_type == 'super_admin'

    @property
    def is_admin_role(self):
        """Check if this is an admin role"""
        return self.role_type == 'admin'

    @property
    def is_support_role(self):
        """Check if this is a support role"""
        return self.role_type == 'support'


class Permission(models.Model):
    """
    Discrete permissions for fine-grained access control.

    Each permission is a combination of:
    - resource: What can be accessed (lottery, users, payments, etc.)
    - action: What can be done (view, create, edit, delete, etc.)
    """

    RESOURCE_CHOICES = [
        # Games
        ('lottery', 'Лотереи'),
        ('slots', 'Слоты'),
        ('poker', 'Покер'),
        ('blackjack', 'Блэкджек'),
        ('roulette', 'Рулетка'),
        ('scratch', 'Скретч-карты'),
        ('all_games', 'Все игры'),

        # User Management
        ('users', 'Пользователи'),
        ('user_profile', 'Профили пользователей'),
        ('user_balance', 'Балансы пользователей'),

        # Financial
        ('payments', 'Платежи'),
        ('deposits', 'Депозиты'),
        ('withdrawals', 'Выводы средств'),
        ('transactions', 'Транзакции'),
        ('wallet', 'Кошелек'),

        # Administration
        ('admin_management', 'Управление админами'),
        ('roles', 'Роли и права'),
        ('permissions', 'Разрешения'),

        # Content
        ('games_config', 'Конфигурация игр'),
        ('content', 'Контент'),
        ('banners', 'Баннеры'),

        # Analytics
        ('analytics', 'Аналитика'),
        ('reports', 'Отчеты'),
        ('statistics', 'Статистика'),

        # Support
        ('support_chat', 'Чат поддержки'),
        ('support_tickets', 'Тикеты поддержки'),

        # System
        ('settings', 'Настройки системы'),
        ('logs', 'Логи системы'),
        ('audit_log', 'Журнал аудита'),
    ]

    ACTION_CHOICES = [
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

    # Resource and action
    resource = models.CharField(
        max_length=50,
        choices=RESOURCE_CHOICES,
        help_text="Resource this permission applies to"
    )
    action = models.CharField(
        max_length=20,
        choices=ACTION_CHOICES,
        help_text="Action that can be performed"
    )

    # Description
    name = models.CharField(
        max_length=255,
        help_text="Human-readable permission name"
    )
    description = models.TextField(
        blank=True,
        help_text="Detailed description of what this permission allows"
    )

    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Permission"
        verbose_name_plural = "Permissions"
        unique_together = ('resource', 'action')
        ordering = ['resource', 'action']
        indexes = [
            models.Index(fields=['resource']),
            models.Index(fields=['action']),
        ]

    def __str__(self):
        return f"{self.get_resource_display()} - {self.get_action_display()}"

    @property
    def full_name(self):
        """Get full permission name"""
        return f"{self.resource}.{self.action}"


class RolePermission(models.Model):
    """
    Links roles to permissions.
    Tracks who assigned which permissions to which roles.
    """

    role = models.ForeignKey(
        UserRole,
        on_delete=models.CASCADE,
        related_name='role_permissions'
    )
    permission = models.ForeignKey(
        Permission,
        on_delete=models.CASCADE,
        related_name='role_permissions'
    )

    # Audit trail
    granted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='granted_permissions',
        help_text="User who granted this permission"
    )
    granted_at = models.DateTimeField(
        auto_now_add=True,
        help_text="When this permission was granted"
    )

    # Notes
    notes = models.TextField(
        blank=True,
        help_text="Notes about this permission assignment"
    )

    class Meta:
        verbose_name = "Role Permission"
        verbose_name_plural = "Role Permissions"
        unique_together = ('role', 'permission')
        ordering = ['role', 'permission']
        indexes = [
            models.Index(fields=['role']),
            models.Index(fields=['permission']),
        ]

    def __str__(self):
        return f"{self.role} - {self.permission}"


class AdminProfile(models.Model):
    """
    Extended profile for administrative users.
    Tracks admin status, department, and security settings.
    """

    STATUS_CHOICES = [
        ('active', 'Активен'),
        ('suspended', 'Приостановлен'),
        ('terminated', 'Уволен'),
        ('on_leave', 'В отпуске'),
    ]

    # Link to user
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='admin_profile'
    )

    # Role assignment
    role = models.ForeignKey(
        UserRole,
        on_delete=models.PROTECT,
        related_name='admin_profiles',
        limit_choices_to={'role_type__in': ['super_admin', 'admin']},
        help_text="Admin role"
    )

    # Status
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='active',
        help_text="Current employment status"
    )

    # Employment details
    employee_id = models.CharField(
        max_length=50,
        unique=True,
        blank=True,
        null=True,
        help_text="Employee ID number"
    )
    department = models.CharField(
        max_length=100,
        blank=True,
        help_text="Department (e.g., Support, Compliance, IT)"
    )
    position = models.CharField(
        max_length=100,
        blank=True,
        help_text="Job title"
    )
    hire_date = models.DateField(
        null=True,
        blank=True,
        help_text="Date hired"
    )

    # Manager/assignment tracking
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_admins',
        help_text="Super Admin who created this admin"
    )
    assigned_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="When this admin was assigned"
    )

    # Security settings
    require_2fa = models.BooleanField(
        default=True,
        help_text="Whether 2FA is required for this admin"
    )
    two_factor_enabled = models.BooleanField(
        default=False,
        help_text="Whether 2FA is currently enabled"
    )

    # IP restrictions (optional)
    allowed_ips = models.TextField(
        blank=True,
        help_text="Comma-separated list of allowed IP addresses (optional)"
    )

    # Session tracking
    last_login_ip = models.GenericIPAddressField(
        null=True,
        blank=True,
        help_text="IP address of last login"
    )
    last_login_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Last login timestamp"
    )

    # Notes
    notes = models.TextField(
        blank=True,
        help_text="Additional notes about this admin"
    )

    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Admin Profile"
        verbose_name_plural = "Admin Profiles"
        ordering = ['-created_at']
        permissions = [
            ('manage_admins', 'Can manage admin accounts'),
        ]
        indexes = [
            models.Index(fields=['user']),
            models.Index(fields=['role']),
            models.Index(fields=['status']),
        ]

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username} - {self.role}"

    @property
    def is_super_admin(self):
        """Check if this is a super admin"""
        return self.role.role_type == 'super_admin'

    @property
    def is_active_admin(self):
        """Check if admin is active"""
        return self.status == 'active' and self.user.is_active

    @property
    def has_2fa(self):
        """Check if 2FA is enabled"""
        return self.two_factor_enabled

    def get_permissions(self):
        """Get all permissions for this admin's role"""
        if self.is_super_admin:
            # Super admin has all permissions
            return Permission.objects.all()

        # Get role permissions
        role_perms = RolePermission.objects.filter(role=self.role)
        return Permission.objects.filter(
            id__in=role_perms.values_list('permission', flat=True)
        )

    def has_permission(self, resource: str, action: str) -> bool:
        """
        Check if admin has a specific permission.

        Args:
            resource: Resource type (e.g., 'users', 'payments')
            action: Action type (e.g., 'view', 'edit')

        Returns:
            True if has permission, False otherwise
        """
        if self.is_super_admin:
            return True

        if not self.is_active_admin:
            return False

        return Permission.objects.filter(
            role_permissions__role=self.role,
            resource=resource,
            action=action
        ).exists()


class SupportAgent(models.Model):
    """
    Profile for support agents.
    Tracks availability, workload, and performance.
    """

    STATUS_CHOICES = [
        ('online', 'В сети'),
        ('away', 'Отошел'),
        ('busy', 'Занят'),
        ('offline', 'Не в сети'),
        ('in_call', 'В звонке'),
    ]

    # Link to user
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='support_profile'
    )

    # Availability status
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='offline',
        help_text="Current availability status"
    )

    # Chat capacity
    max_concurrent_chats = models.IntegerField(
        default=5,
        validators=[MinValueValidator(1), MaxValueValidator(20)],
        help_text="Maximum number of simultaneous chats"
    )
    current_chats = models.IntegerField(
        default=0,
        validators=[MinValueValidator(0)],
        help_text="Current number of active chats"
    )

    # Skills and languages
    languages = models.JSONField(
        default=list,
        help_text="List of supported languages (e.g., ['en', 'ru', 'es'])"
    )
    specialization = models.CharField(
        max_length=100,
        blank=True,
        help_text="Area of specialization (e.g., payments, technical)"
    )

    # Performance metrics
    total_chats_handled = models.IntegerField(
        default=0,
        help_text="Total number of chats handled"
    )
    average_rating = models.DecimalField(
        max_digits=3,
        decimal_places=2,
        default=0.00,
        validators=[MinValueValidator(0), MaxValueValidator(5)],
        help_text="Average customer rating (0-5)"
    )
    total_ratings = models.IntegerField(
        default=0,
        help_text="Total number of ratings received"
    )

    # Response time tracking
    average_response_time = models.IntegerField(
        default=0,
        help_text="Average response time in seconds"
    )

    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Support Agent"
        verbose_name_plural = "Support Agents"
        ordering = ['-average_rating', 'user__username']
        indexes = [
            models.Index(fields=['user']),
            models.Index(fields=['status']),
        ]

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username} ({self.get_status_display()})"

    @property
    def is_available(self):
        """Check if agent is available for new chats"""
        return self.status == 'online' and self.current_chats < self.max_concurrent_chats

    @property
    def can_take_chat(self):
        """Check if agent can take another chat"""
        return self.current_chats < self.max_concurrent_chats

    @property
    def utilization(self):
        """Calculate chat utilization (0-100%)"""
        if self.max_concurrent_chats == 0:
            return 0
        return (self.current_chats / self.max_concurrent_chats) * 100

    def increment_chats(self):
        """Increment current chat count"""
        self.current_chats += 1
        self.save(update_fields=['current_chats'])

    def decrement_chats(self):
        """Decrement current chat count"""
        if self.current_chats > 0:
            self.current_chats -= 1
            self.save(update_fields=['current_chats'])

    def add_rating(self, rating: int):
        """Add a new rating and update average"""
        if not 1 <= rating <= 5:
            raise ValueError("Rating must be between 1 and 5")

        # Calculate new average
        total_score = self.average_rating * self.total_ratings + rating
        self.total_ratings += 1
        self.average_rating = total_score / self.total_ratings

        self.save(update_fields=['average_rating', 'total_ratings'])


class PermissionChangeLog(models.Model):
    """
    Audit log for all permission changes.
    Tracks who changed what and when.
    """

    ACTION_CHOICES = [
        ('granted', 'Granted'),
        ('revoked', 'Revoked'),
        ('modified', 'Modified'),
    ]

    # What changed
    action = models.CharField(
        max_length=20,
        choices=ACTION_CHOICES,
        help_text="Type of action performed"
    )

    # Target
    target_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='permission_changes',
        help_text="User whose permissions were changed"
    )
    role = models.ForeignKey(
        UserRole,
        on_delete=models.SET_NULL,
        null=True,
        related_name='permission_changes',
        help_text="Role that was affected"
    )
    permission = models.ForeignKey(
        Permission,
        on_delete=models.SET_NULL,
        null=True,
        related_name='permission_changes',
        help_text="Permission that was affected"
    )

    # Who made the change
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='permission_changes_made',
        help_text="Admin who made the change"
    )

    # Details
    reason = models.TextField(
        blank=True,
        help_text="Reason for the change"
    )
    previous_value = models.JSONField(
        null=True,
        blank=True,
        help_text="Previous value (for modifications)"
    )
    new_value = models.JSONField(
        null=True,
        blank=True,
        help_text="New value (for modifications)"
    )

    # Metadata
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Permission Change Log"
        verbose_name_plural = "Permission Change Logs"
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['target_user']),
            models.Index(fields=['changed_by']),
            models.Index(fields=['created_at']),
        ]

    def __str__(self):
        return f"{self.action} - {self.target_user} by {self.changed_by}"
