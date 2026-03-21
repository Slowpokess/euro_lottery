"""
Payment Processor Factory

Returns appropriate payment processor based on type.
"""
from typing import Dict, Optional

from .base import BasePaymentProcessor
from .stripe import StripePaymentProcessor


class PaymentProcessorFactory:
    """
    Factory for creating payment processor instances.
    """
    
    _processors: Dict[str, type] = {}
    
    @classmethod
    def register_processor(cls, processor_class: type):
        """
        Register a payment processor.
        
        Usage:
            PaymentProcessorFactory.register_processor(StripePaymentProcessor)
        """
        processor = processor_class()
        cls._processors[processor.processor_type] = processor_class
        logger.info(f"Registered payment processor: {processor.processor_type}")
    
    @classmethod
    def get_processor(cls, processor_type: str) -> Optional[BasePaymentProcessor]:
        """
        Get a payment processor instance by type.
        
        Args:
            processor_type: Type of processor ('stripe', 'paypal', etc.)
        
        Returns:
            Payment processor instance or None
        """
        processor_class = cls._processors.get(processor_type)
        if processor_class:
            return processor_class()
        
        logger.error(f"Payment processor not found: {processor_type}")
        return None
    
    @classmethod
    def get_available_processors(cls) -> Dict[str, str]:
        """Get all registered processor types"""
        return {
            pt: cls._processors[pt].processor_type
            for pt in cls._processors
        }


# Register processors
PaymentProcessorFactory.register_processor(StripePaymentProcessor)
