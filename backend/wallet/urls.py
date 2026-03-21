"""
Wallet URL configuration
"""
from django.urls import path
from . import views

urlpatterns = [
    path('balance/', views.WalletBalanceView.as_view(), name='wallet-balance'),
    path('deposit/', views.DepositView.as_view(), name='wallet-deposit'),
]
