"""
Unified Models for Game Engine
Supports multiple game types: lottery, slots, poker, etc.
"""
from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator, MaxValueValidator
from django.utils import timezone
import uuid


class GameType(models.Model):
    """
    Defines a type of game available on the platform.
    Each game (lottery, slots, etc.) must have a GameType record.
    """
    GAME_TYPE_CHOICES = [
        ('lottery', 'Lottery'),
        ('slots', 'Slot Machine'),
        ('poker', 'Poker'),
        ('blackjack', 'Blackjack'),
        ('roulette', 'Roulette'),
        ('scratch', 'Scratch Cards'),
        ('bingo', 'Bingo'),
    ]

    # Basic information
    game_type = models.CharField(
        max_length=50,
        choices=GAME_TYPE_CHOICES,
        unique=True,
        help_text="Unique identifier for this game type"
    )
    name = models.CharField(
        max_length=100,
        help_text="Display name for the game"
    )
    description = models.TextField(
        blank=True,
        help_text="Description of the game"
    )
    slug = models.SlugField(
        unique=True,
        help_text="URL-friendly identifier"
    )

    # Game configuration
    is_active = models.BooleanField(
        default=True,
        help_text="Whether this game is currently available"
    )
    min_bet = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0.01)],
        help_text="Minimum bet amount"
    )
    max_bet = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0.01)],
        help_text="Maximum bet amount"
    )
    rtp = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        help_text="Return to Player percentage (e.g., 95.00 = 95%)"
    )

    # Volatility/Risk level
    RISK_CHOICES = [
        ('low', 'Low Risk'),
        ('medium', 'Medium Risk'),
        ('high', 'High Risk'),
    ]
    risk_level = models.CharField(
        max_length=20,
        choices=RISK_CHOICES,
        default='medium',
        help_text="Volatility of the game"
    )

    # Visual assets
    icon = models.ImageField(
        upload_to='games/icons/',
        null=True,
        blank=True,
        help_text="Game icon (thumbnail)"
    )
    banner = models.ImageField(
        upload_to='games/banners/',
        null=True,
        blank=True,
        help_text="Game banner image"
    )

    # Game-specific configuration (JSON)
    config = models.JSONField(
        default=dict,
        blank=True,
        help_text="Game-specific configuration (rules, paytable, etc.)"
    )

    # Metadata
    sort_order = models.IntegerField(
        default=0,
        help_text="Display order (lower = first)"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Game Type"
        verbose_name_plural = "Game Types"
        ordering = ['sort_order', 'name']
        indexes = [
            models.Index(fields=['is_active']),
            models.Index(fields=['game_type']),
            models.Index(fields=['slug']),
        ]

    def __str__(self):
        return self.name

    @property
    def display_name(self):
        """Return formatted display name"""
        return f"{self.name} ({self.get_risk_level_display()})"


class GameSession(models.Model):
    """
    Universal session model for all game types.
    Tracks a single play session from start to finish.
    """
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
        ('expired', 'Expired'),
        ('failed', 'Failed'),
    ]

    # Primary identifier
    session_id = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )

    # User and Game
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='game_sessions'
    )
    game_type = models.ForeignKey(
        GameType,
        on_delete=models.CASCADE,
        related_name='sessions'
    )

    # Financial data
    bet_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(0)],
        help_text="Amount wagered in this session"
    )
    win_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        help_text="Amount won (0 if lost)"
    )

    # Status tracking
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='active'
    )

    # Game-specific data (JSON)
    game_data = models.JSONField(
        default=dict,
        blank=True,
        help_text="Stores game-specific state (numbers drawn, cards dealt, etc.)"
    )

    # Result data
    result_data = models.JSONField(
        null=True,
        blank=True,
        help_text="Stores result details (winning combination, etc.)"
    )

    # Verification data
    verification_hash = models.CharField(
        max_length=255,
        blank=True,
        help_text="Hash for verifying game integrity"
    )

    # Metadata
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.IntegerField(null=True, blank=True)

    class Meta:
        verbose_name = "Game Session"
        verbose_name_plural = "Game Sessions"
        ordering = ['-started_at']
        indexes = [
            models.Index(fields=['user', 'status']),
            models.Index(fields=['game_type']),
            models.Index(fields=['status']),
            models.Index(fields=['started_at']),
            models.Index(fields=['session_id']),
        ]

    def __str__(self):
        return f"Session {self.session_id} - {self.game_type.name}"

    def end_session(self, win_amount=0, result_data=None, verification_hash=None):
        """
        Mark the session as completed.
        Called by game implementations when play finishes.
        """
        self.status = 'completed'
        self.win_amount = win_amount
        self.result_data = result_data or {}
        self.verification_hash = verification_hash or ''
        self.completed_at = timezone.now()

        # Calculate duration
        if self.completed_at:
            delta = self.completed_at - self.started_at
            self.duration_seconds = int(delta.total_seconds())

        self.save()

    @property
    def profit(self):
        """Calculate profit/loss for this session"""
        return self.win_amount - self.bet_amount

    @property
    def is_winning(self):
        """Check if this session resulted in a win"""
        return self.win_amount > self.bet_amount

    @property
    def is_completed(self):
        """Check if session is completed"""
        return self.status == 'completed'


class GameTransaction(models.Model):
    """
    Tracks all financial transactions related to games.
    Links game sessions to wallet movements.
    """
    TRANSACTION_TYPES = [
        ('wager', 'Wager - Bet placed'),
        ('win', 'Win - Payout'),
        ('refund', 'Refund - Cancelled session'),
        ('bonus', 'Bonus - Free credits'),
        ('jackpot', 'Jackpot - Progressive win'),
    ]

    transaction = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )
    session = models.ForeignKey(
        GameSession,
        on_delete=models.CASCADE,
        related_name='transactions',
        null=True,
        blank=True
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='game_transactions'
    )
    transaction_type = models.CharField(
        max_length=20,
        choices=TRANSACTION_TYPES
    )
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )
    balance_before = models.DecimalField(
        max_digits=14,
        decimal_places=2
    )
    balance_after = models.DecimalField(
        max_digits=14,
        decimal_places=2
    )

    # Additional data
    description = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Game Transaction"
        verbose_name_plural = "Game Transactions"
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user']),
            models.Index(fields=['session']),
            models.Index(fields=['transaction_type']),
            models.Index(fields=['created_at']),
        ]

    def __str__(self):
        return f"{self.get_transaction_type_display()} - {self.amount}"
