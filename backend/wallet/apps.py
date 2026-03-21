default_app_config: str = str
"""
Unified Wallet Application

Provides a single wallet for all games on the platform.
Supports real money, bonus money, and transaction tracking.
"""
from django.apps import AppConfig


class WalletConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'wallet'
    verbose_name = 'Wallet System'
