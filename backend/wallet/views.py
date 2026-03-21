"""
Wallet API Views
"""
from rest_framework import views, status, permissions
from rest_framework.response import Response
from decimal import Decimal

from .models import UnifiedWallet


class WalletBalanceView(views.APIView):
    """Get wallet balance"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            wallet = UnifiedWallet.objects.get(user=request.user)
        except UnifiedWallet.DoesNotExist:
            wallet = UnifiedWallet.objects.create(user=request.user)

        return Response({
            'main_balance': str(wallet.main_balance),
            'bonus_balance': str(wallet.bonus_balance),
            'total_balance': str(wallet.total_balance),
            'reserved_balance': str(wallet.reserved_balance),
        })


class DepositView(views.APIView):
    """Deposit funds"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            amount = Decimal(request.data.get('amount'))
            wallet = UnifiedWallet.objects.get(user=request.user)

            txn = wallet.deposit(
                amount=amount,
                transaction_type='deposit',
                method=request.data.get('method', 'manual')
            )

            return Response({
                'transaction_id': str(txn.transaction),
                'new_balance': str(wallet.main_balance),
            })
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
