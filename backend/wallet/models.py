"""
Unified Wallet Models

Single wallet system that works across all games.
Tracks all financial transactions.
"""
from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator
from django.utils import timezone
from django.db import transaction
from decimal import Decimal
import uuid
import logging

logger = logging.getLogger(__name__)


class UnifiedWallet(models.Model):
    """Single wallet for each user across all games"""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='wallet'
    )

    main_balance = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))]
    )

    bonus_balance = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))]
    )

    reserved_balance = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal('0.00'),
        validators=[MinValueValidator(Decimal('0.00'))]
    )

    total_deposited = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    total_withdrawn = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    total_wagered = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    total_winnings = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))

    is_locked = models.BooleanField(default=False)
    lock_reason = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Unified Wallet"
        verbose_name_plural = "Unified Wallets"

    def __str__(self):
        return f"Wallet: {self.user.email}"

    @property
    def total_balance(self):
        return self.main_balance + self.bonus_balance

    def deposit(self, amount, transaction_type='deposit', **metadata):
        from .transactions import WalletTransaction
        if amount <= 0:
            raise ValueError("Deposit amount must be positive")
        if self.is_locked:
            raise Exception("Wallet is locked")

        self.main_balance += amount
        self.total_deposited += amount
        self.save()
        return WalletTransaction.objects.create(
            wallet=self,
            transaction_type=transaction_type,
            amount=amount,
            balance_before=self.main_balance - amount,
            balance_after=self.main_balance,
            status='completed',
            metadata=metadata
        )

    def withdraw(self, amount, transaction_type='withdrawal', **metadata):
        from .transactions import WalletTransaction
        if amount <= 0:
            raise ValueError("Withdrawal amount must be positive")
        if self.main_balance < amount:
            raise ValueError("Insufficient balance")
        if self.is_locked:
            raise Exception("Wallet is locked")

        self.main_balance -= amount
        self.total_withdrawn += amount
        self.save()
        return WalletTransaction.objects.create(
            wallet=self,
            transaction_type=transaction_type,
            amount=-amount,
            balance_before=self.main_balance + amount,
            balance_after=self.main_balance,
            status='completed',
            metadata=metadata
        )
