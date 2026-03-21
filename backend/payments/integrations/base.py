"""
Base Payment Processor Interface

Abstract class that all payment processors must implement.
"""
from abc import ABC, abstractmethod
from typing import Dict, Any, Optional


class BasePaymentProcessor(ABC):
    """
    Abstract base class for payment processors.
    
    All payment providers (Stripe, PayPal, etc.) must inherit from this
    and implement all abstract methods.
    """
    
    processor_type = None  # Must be defined by subclasses
    
    @abstractmethod
    def create_payment(self, amount: float, description: str, metadata: Dict = None) -> Dict[str, Any]:
        """
        Create a payment intent.
        
        Args:
            amount: Payment amount
            description: Description of the payment
            metadata: Additional metadata for the payment
        
        Returns:
            Dict with:
                - success: bool
                - id: str (payment/provider ID)
                - status: str (pending, requires_action, etc.)
                - client_secret: str (for frontend) - optional
                - redirect_url: str (for PayPal) - optional
                - error: str (if failed)
        """
        pass
    
    @abstractmethod
    def confirm_payment(self, payment_id: str, payment_data: Dict) -> Dict[str, Any]:
        """
        Confirm/complete a payment.
        
        Args:
            payment_id: Payment ID from create_payment
            payment_data: Additional payment data
        
        Returns:
            Dict with:
                - success: bool
                - status: str (succeeded, completed, failed)
                - amount: float
                - error: str (if failed)
        """
        pass
    
    @abstractmethod
    def cancel_payment(self, payment_id: str) -> Dict[str, Any]:
        """
        Cancel a payment.
        
        Args:
            payment_id: Payment ID to cancel
        
        Returns:
            Dict with:
                - success: bool
                - status: str (canceled, failed)
                - error: str (if failed)
        """
        pass
    
    @abstractmethod
    def get_payment_status(self, payment_id: str) -> Dict[str, Any]:
        """
        Get the current status of a payment.
        
        Args:
            payment_id: Payment ID
        
        Returns:
            Dict with:
                - status: str
                - amount: float
                - metadata: dict
        """
        pass
    
    @abstractmethod
    def parse_webhook(self, payload: Dict, headers: Dict) -> Dict[str, Any]:
        """
        Parse and validate webhook from payment provider.
        
        Args:
            payload: Webhook payload
            headers: HTTP headers
        
        Returns:
            Dict with:
                - success: bool
                - event_type: str (e.g., 'payment_intent.succeeded')
                - data: dict (event data)
                - error: str (if failed)
        """
        pass
    
    @abstractmethod
    def handle_webhook_event(self, event_type: str, event_data: Dict) -> bool:
        """
        Handle a webhook event.
        
        Args:
            event_type: Type of event
            event_data: Event data
        
        Returns:
            True if handled successfully, False otherwise
        """
        pass
    
    @abstractmethod
    def payout(self, amount: float, destination: str, metadata: Dict = None) -> Dict[str, Any]:
        """
        Send a payout (for withdrawals).
        
        Args:
            amount: Amount to payout
            destination: Destination (bank account, etc.)
            metadata: Additional metadata
        
        Returns:
            Dict with:
                - success: bool
                - payout_id: str
                - status: str
                - error: str (if failed)
        """
        pass
    
    def get_provider_info(self) -> Dict[str, Any]:
        """Get information about this processor"""
        return {
            'type': self.processor_type,
            'name': self.__class__.__name__,
        }
