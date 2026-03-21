"""
Rate Limiting Configuration for API endpoints

Implements throttling for different user types and actions.
"""
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle, SimpleRateThrottle


class AnonRateThrottle(AnonRateThrottle):
    """
    Throttle for anonymous users (not logged in).
    Limit: 100 requests per hour
    """
    scope = 'anon'
    rate = '100/hour'


class UserRateThrottle(UserRateThrottle):
    """
    Throttle for authenticated users.
    Limit: 1000 requests per hour
    """
    scope = 'user'
    rate = '1000/hour'


class AuthRateThrottle(SimpleRateThrottle):
    """
    Throttle for authentication endpoints (login, register).
    Limit: 5 attempts per minute
    """
    scope = 'auth'
    rate = '5/minute'


class PaymentRateThrottle(SimpleRateThrottle):
    """
    Throttle for payment operations.
    Limit: 10 requests per hour
    """
    scope = 'payment'
    rate = '10/hour'


class GameActionThrottle(SimpleRateThrottle):
    """
    Throttle for game actions (spins, bets, etc.).
    Limit: 60 requests per minute (1 per second)
    """
    scope = 'game'
    rate = '60/minute'


class AdminActionThrottle(SimpleRateThrottle):
    """
    Throttle for admin actions.
    More lenient for legitimate admin work.
    Limit: 200 requests per minute
    """
    scope = 'admin'
    rate = '200/minute'


class SupportChatThrottle(SimpleRateThrottle):
    """
    Throttle for support chat messages.
    Limit: 30 messages per minute
    """
    scope = 'support_chat'
    rate = '30/minute'
