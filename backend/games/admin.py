"""
Django Admin configuration for Game Engine
"""
from django.contrib import admin
from .models import GameType, GameSession, GameTransaction


@admin.register(GameType)
class GameTypeAdmin(admin.ModelAdmin):
    """Admin interface for Game Types"""
    list_display = ['name', 'game_type', 'is_active', 'min_bet', 'max_bet', 'rtp', 'sort_order']
    list_filter = ['is_active', 'risk_level', 'game_type']
    search_fields = ['name', 'description', 'game_type']
    list_editable = ['is_active', 'sort_order']
    readonly_fields = ['created_at', 'updated_at']

    fieldsets = (
        ('Basic Information', {
            'fields': ('game_type', 'name', 'description', 'slug')
        }),
        ('Configuration', {
            'fields': ('is_active', 'min_bet', 'max_bet', 'rtp', 'risk_level', 'sort_order')
        }),
        ('Assets', {
            'fields': ('icon', 'banner')
        }),
        ('Game Configuration', {
            'fields': ('config',)
        }),
        ('Metadata', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(GameSession)
class GameSessionAdmin(admin.ModelAdmin):
    """Admin interface for Game Sessions"""
    list_display = ['session_id', 'user', 'game_type', 'bet_amount', 'win_amount', 'status', 'profit', 'started_at']
    list_filter = ['status', 'game_type', 'started_at']
    search_fields = ['session_id', 'user__email', 'user__username']
    readonly_fields = ['session_id', 'started_at', 'completed_at', 'duration_seconds']

    fieldsets = (
        ('Session Information', {
            'fields': ('session_id', 'user', 'game_type', 'status')
        }),
        ('Financial Data', {
            'fields': ('bet_amount', 'win_amount')
        }),
        ('Game Data', {
            'fields': ('game_data', 'result_data', 'verification_hash')
        }),
        ('Metadata', {
            'fields': ('ip_address', 'user_agent', 'started_at', 'completed_at', 'duration_seconds'),
            'classes': ('collapse',)
        }),
    )

    def profit(self, obj):
        """Calculate profit/loss"""
        return obj.profit
    profit.short_description = 'Profit/Loss'


@admin.register(GameTransaction)
class GameTransactionAdmin(admin.ModelAdmin):
    """Admin interface for Game Transactions"""
    list_display = ['transaction', 'user', 'transaction_type', 'amount', 'balance_before', 'balance_after', 'created_at']
    list_filter = ['transaction_type', 'created_at']
    search_fields = ['transaction', 'user__email', 'user__username', 'description']
    readonly_fields = ['transaction', 'created_at']

    fieldsets = (
        ('Transaction Information', {
            'fields': ('transaction', 'user', 'session', 'transaction_type', 'amount')
        }),
        ('Balance', {
            'fields': ('balance_before', 'balance_after')
        }),
        ('Details', {
            'fields': ('description', 'metadata', 'created_at')
        }),
    )
