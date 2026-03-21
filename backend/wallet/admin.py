"""
Django Admin for Wallet
"""
from django.contrib import admin
from .models import UnifiedWallet


@admin.register(UnifiedWallet)
class UnifiedWalletAdmin(admin.ModelAdmin):
    list_display = ['user', 'main_balance', 'bonus_balance', 'total_balance', 'is_locked']
    list_filter = ['is_locked']
    search_fields = ['user__email']
    readonly_fields = ['created_at', 'updated_at']
