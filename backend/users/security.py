from django.core.cache import cache
from django.utils import timezone


LOGIN_FAILURE_WINDOW_SECONDS = 15 * 60
LOGIN_LOCKOUT_WINDOW_SECONDS = 15 * 60
LOGIN_MAX_FAILURES_PER_IP = 10
LOGIN_MAX_FAILURES_PER_EMAIL = 5


def get_client_ip(request):
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


def _failure_key(prefix, identifier):
    return f'security:login_failure:{prefix}:{identifier}'


def _lock_key(prefix, identifier):
    return f'security:login_lock:{prefix}:{identifier}'


def _increment_failures(prefix, identifier, limit):
    failure_key = _failure_key(prefix, identifier)
    lock_key = _lock_key(prefix, identifier)

    failures = cache.get(failure_key, 0) + 1
    cache.set(failure_key, failures, timeout=LOGIN_FAILURE_WINDOW_SECONDS)

    if failures >= limit:
        locked_until = timezone.now().timestamp() + LOGIN_LOCKOUT_WINDOW_SECONDS
        cache.set(lock_key, locked_until, timeout=LOGIN_LOCKOUT_WINDOW_SECONDS)


def record_failed_login(email, ip_address):
    if email:
        _increment_failures('email', email.lower(), LOGIN_MAX_FAILURES_PER_EMAIL)
    if ip_address:
        _increment_failures('ip', ip_address, LOGIN_MAX_FAILURES_PER_IP)


def clear_login_failures(email, ip_address):
    keys = []
    if email:
        keys.extend([_failure_key('email', email.lower()), _lock_key('email', email.lower())])
    if ip_address:
        keys.extend([_failure_key('ip', ip_address), _lock_key('ip', ip_address)])
    if keys:
        cache.delete_many(keys)


def get_login_lockout_message(email, ip_address):
    checks = []
    if email:
        checks.append(_lock_key('email', email.lower()))
    if ip_address:
        checks.append(_lock_key('ip', ip_address))

    now_ts = timezone.now().timestamp()
    for key in checks:
        locked_until = cache.get(key)
        if locked_until and locked_until > now_ts:
            return 'Too many failed login attempts. Please wait 15 minutes before trying again.'
    return None
