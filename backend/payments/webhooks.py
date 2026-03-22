"""
Webhook Handlers for Payment Providers

Processes webhooks from Stripe, PayPal, etc.
"""
import logging
from django.http import JsonResponse, HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
import json

logger = logging.getLogger(__name__)


@csrf_exempt  # Webhooks don't have CSRF token
@require_POST
def stripe_webhook(request):
    """
    Handle Stripe webhook events.
    
    Expects:
    - POST with JSON payload
    - Stripe-Signature header for verification
    """
    try:
        from .integrations.factory import get_payment_processor
        
        processor = get_payment_processor('stripe')
        if not processor:
            return HttpResponse(status=404)
        
        # Parse webhook
        payload = json.loads(request.body)
        headers = {
            'stripe-signature': request.META.get('HTTP_STRIPE_SIGNATURE'),
            'stripe-delivery-timestamp': request.META.get('HTTP_STRIPE_DELIVERY_TIMESTAMP'),
        }
        
        webhook_result = processor.parse_webhook(payload, headers)
        
        if not webhook_result.get('success'):
            return JsonResponse({'error': webhook_result.get('error')}, status=400)
        
        # Handle event
        event_type = webhook_result['event_type']
        event_data = webhook_result['data']
        
        handled = processor.handle_webhook_event(event_type, event_data)
        
        # Always return 200 OK to Stripe (even if we don't handle the event)
        # This prevents Stripe from resending
        return HttpResponse(status=200)
        
    except Exception as e:
        logger.exception("Error processing Stripe webhook")
        return HttpResponse(status=200)  # Still return 200


@csrf_exempt
@require_POST
def paypal_webhook(request):
    """
    Handle PayPal webhook events.
    """
    # TODO: Implement PayPal webhook handling
    return HttpResponse(status=501)  # Not implemented
