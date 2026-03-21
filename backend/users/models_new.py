"""
User models with RBAC integration
"""
from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
from django.core.validators import MinValueValidator, MaxValueValidator
from decimal import Decimal

import uuid


class User(AbstractUser):
    """
    Extended User model with additional fields.
    Integrates with RBAC system.
    """

    # Additional personal info (for KYC)
    phone_number = models.CharField(max_length=20, blank=True, null=True)
    date_of_birth = models.DateField(blank=True, null=True)
    country = models.CharField(max_length=100, blank=True)
    city = models.CharField(max_length=100, blank=True)
    address = models.TextField(blank=True)

    # Wallet
    balance = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Main account balance"
    )
    bonus_balance = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Bonus balance (wagering requirements may apply)"
    )

    # Responsible gaming limits
    daily_deposit_limit = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Self-imposed daily deposit limit"
    )
    weekly_wager_limit = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text="Self-imposed weekly wager limit"
    )
    self_exclusion_until = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Self-exclusion period end date"
    )

    # Account status
    is_verified = models.BooleanField(
        default=False,
        help_text="Whether user has completed KYC verification"
    )
    is_active_player = models.BooleanField(
        default=True,
        help_text="Whether player can participate in games"
    )

    # Notification preferences
    email_notifications_enabled = models.BooleanField(default=True)
    sms_notifications_enabled = models.BooleanField(default=False)
    push_notifications_enabled = models.BooleanField(default=True)

    # Marketing
    accepts_marketing = models.BooleanField(default=False)
    referral_code = models.CharField(max_length=50, unique=True, blank=True, null=True)
    referred_by = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='referrals'
    )

    # Metadata
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    last_seen_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "User"
        verbose_name_plural = "Users"
        ordering = ['-date_joined']
        indexes = [
            models.Index(fields=['email']),
            models.Index(fields=['username']),
            models.Index(fields=['is_verified']),
            models.Index(fields=['is_active_player']),
        ]

    def __str__(self):
        return self.email or self.username

    @property
    def full_name(self):
        """Get user's full name"""
        return f"{self.first_name} {self.last_name}".strip() or self.username

    @property
    def is_admin_user(self):
        """Check if user is an admin"""
        try:
            return self.admin_profile is not None
        except:
            return False

    @property
    def is_support_agent(self):
        """Check if user is support"""
        try:
            return self.support_profile is not None
        except:
            return False

    @property
    def total_balance(self):
        """Get total balance (main + bonus)"""
        return self.balance + self.bonus_balance

    def can_afford(self, amount: Decimal) -> bool:
        """Check if user can afford a purchase"""
        return self.balance >= amount

    def deduct_balance(self, amount: Decimal, save: bool = True) -> None:
        """Deduct amount from main balance"""
        if not self.can_afford(amount):
            raise ValueError("Insufficient balance")
        self.balance -= amount
        if save:
            self.save(update_fields=['balance'])

    def add_balance(self, amount: Decimal, save: bool = True) -> None:
        """Add amount to main balance"""
        self.balance += amount
        if save:
            self.save(update_fields=['balance'])

    def record_activity(self):
        """Update last seen timestamp"""
        self.last_seen_at = timezone.now()
        self.save(update_fields=['last_seen_at'])

    def has_2fa_enabled(self) -> bool:
        """Check if user has 2FA enabled"""
        if self.is_admin_user:
            return self.admin_profile.two_factor_enabled
        return False


class UserActivity(models.Model):
    """
    Track user activities for security and analytics.
    """

    ACTIVITY_TYPES = [
        # Authentication
        ('login', 'Login'),
        ('logout', 'Logout'),
        ('failed_login', 'Failed Login'),
        ('password_change', 'Password Change'),
        ('password_reset', 'Password Reset'),

        # Profile
        ('profile_update', 'Profile Updated'),
        ('kyc_submitted', 'KYC Documents Submitted'),
        ('kyc_approved', 'KYC Approved'),
        ('kyc_rejected', 'KYC Rejected'),

        # Financial
        ('deposit', 'Deposit'),
        ('deposit_completed', 'Deposit Completed'),
        ('deposit_failed', 'Deposit Failed'),
        ('withdrawal_requested', 'Withdrawal Requested'),
        ('withdrawal_completed', 'Withdrawal Completed'),
        ('withdrawal_rejected', 'Withdrawal Rejected'),

        # Gaming
        ('ticket_purchased', 'Ticket Purchased'),
        ('game_played', 'Game Played'),
        ('win_occurred', 'Win'),

        # Admin actions
        ('admin_login', 'Admin Login'),
        ('permission_changed', 'Permission Changed'),
        ('user_banned', 'User Banned'),
        ('user_unbanned', 'User Unbanned'),

        # Support
        ('support_chat_started', 'Support Chat Started'),
        ('support_chat_ended', 'Support Chat Ended'),
    ]

    # Link to user
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='activities'
    )

    # Activity details
    activity_type = models.CharField(max_length=50, choices=ACTIVITY_TYPES)
    description = models.TextField(blank=True)

    # Request metadata
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    request_method = models.CharField(max_length=10, blank=True)
    request_path = models.CharField(max_length=255, blank=True)

    # Additional data
    metadata = models.JSONField(default=dict, blank=True)

    # Result
    success = models.BooleanField(default=True)
    error_message = models.TextField(blank=True)

    # Timestamp
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "User Activity"
        verbose_name_plural = "User Activities"
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at']),
            models.Index(fields=['activity_type']),
            models.Index(fields=['ip_address']),
            models.Index(fields=['-created_at']),
        ]

    def __str__(self):
        return f"{self.user} - {self.activity_type} at {self.created_at}"


class LoginAttempt(models.Model):
    """
    Track login attempts for security.
    Used for brute-force protection.
    """

    # Identifier (username or IP)
    identifier = models.CharField(
        max_length=255,
        help_text="Username or IP address"
    )
    identifier_type = models.CharField(
        max_length=20,
        choices=[('username', 'Username'), ('ip', 'IP Address')],
        help_text="Type of identifier"
    )

    # Attempt details
    successful = models.BooleanField(default=False)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)

    # Timestamp
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Login Attempt"
        verbose_name_plural = "Login Attempts"
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['identifier', '-created_at']),
            models.Index(fields=['ip_address']),
        ]

    def __str__(self):
        return f"{self.identifier} - {'Success' if self.successful else 'Failed'}"


class UserSession(models.Model):
    """
    Track active user sessions for security.
    """

    # Link to user
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='sessions'
    )

    # Session details
    session_token = models.CharField(max_length=255, unique=True)
    ip_address = models.GenericIPAddressField()
    user_agent = models.TextField()

    # Device info
    device_type = models.CharField(max_length=50, blank=True)
    browser = models.CharField(max_length=100, blank=True)
    os = models.CharField(max_length=100, blank=True)

    # Location (optional, from IP)
    country = models.CharField(max_length=100, blank=True)
    city = models.CharField(max_length=100, blank=True)

    # Status
    is_active = models.BooleanField(default=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    last_activity = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "User Session"
        verbose_name_plural = "User Sessions"
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_active']),
            models.Index(fields=['session_token']),
            models.Index(fields=['ip_address']),
        ]

    def __str__(self):
        return f"{self.user} - {self.ip_address}"
