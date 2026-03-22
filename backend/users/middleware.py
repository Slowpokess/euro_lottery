"""
Custom Middleware for Security and RBAC
"""
import logging
from django.conf import settings
from django.utils import timezone

from .permissions import PermissionChecker
from .security import get_client_ip

logger = logging.getLogger(__name__)


class RoleBasedAccessMiddleware:
    """
    Middleware to add role and permission info to requests.
    
    This middleware:
    - Adds user_role to request
    - Adds user_permissions to request
    - Logs admin actions
    - Tracks login IP addresses
    """
    
    def __init__(self, get_response):
        self.get_response = get_response
    
    def __call__(self, request):
        # Add role and permissions to request
        if request.user.is_authenticated:
            request.user_role = PermissionChecker.get_user_role(request.user)
            request.is_super_admin = PermissionChecker.is_super_admin(request.user)
            request.is_admin = PermissionChecker.is_admin(request.user)
            request.is_support = PermissionChecker.is_support(request.user)
            
            # Cache permissions for performance
            if hasattr(request, 'user_role') and request.user_role:
                request.user_permissions = PermissionChecker.get_all_permissions(request.user)
            else:
                request.user_permissions = []
        
        response = self.get_response(request)
        
        # Log admin actions
        if request.user.is_authenticated:
            self._log_admin_action(request, response)
        
        return response
    
    def _log_admin_action(self, request, response):
        """Log admin actions for audit trail"""
        # Only log admin requests
        if not hasattr(request, 'is_super_admin') and not hasattr(request, 'is_admin'):
            return
        
        # Log important admin actions
        if request.method in ['POST', 'PUT', 'DELETE', 'PATCH']:
            try:
                from users.models import UserActivity
                
                activity_type = f"admin_{request.method.lower()}"
                
                # Don't log get requests to reduce noise
                UserActivity.objects.create(
                    user=request.user,
                    activity_type=activity_type,
                    ip_address=self._get_client_ip(request),
                    user_agent=request.META.get('HTTP_USER_AGENT', ''),
                    request_method=request.method,
                    request_path=request.path,
                    metadata={
                        'status_code': response.status_code,
                    }
                )
            except Exception as e:
                # Never break the app due to logging errors
                logger.error(f"Failed to log admin action: {e}")
    
    def _get_client_ip(self, request):
        """Get client IP address, accounting for proxies"""
        return get_client_ip(request)


class SecurityHeadersMiddleware:
    """
    Add security headers to all responses.
    
    Adds:
    - X-Content-Type-Options: nosniff
    - X-Frame-Options: DENY
    - Strict-Transport-Security (if HTTPS)
    - Content-Security-Policy
    """
    
    def __init__(self, get_response):
        self.get_response = get_response
    
    def __call__(self, request):
        response = self.get_response(request)
        
        # Add security headers
        response['X-Content-Type-Options'] = 'nosniff'
        response['X-Frame-Options'] = 'DENY'
        response['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        response['Cross-Origin-Opener-Policy'] = 'same-origin'
        response['Cross-Origin-Resource-Policy'] = 'same-origin'
        response['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()'

        if not settings.DEBUG:
            response['Content-Security-Policy'] = (
                "default-src 'self'; "
                "img-src 'self' data: https:; "
                "style-src 'self' 'unsafe-inline'; "
                "script-src 'self'; "
                "font-src 'self' data:; "
                "connect-src 'self' https: wss:; "
                "frame-ancestors 'none'; "
                "base-uri 'self'; "
                "form-action 'self'"
            )
        
        # HSTS (only if using HTTPS)
        if request.is_secure():
            response['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
        
        return response


class RequestLoggingMiddleware:
    """
    Log all requests for security monitoring.
    
    Tracks:
    - IP addresses
    - User agents
    - Request paths
    - Response status codes
    """
    
    def __init__(self, get_response):
        self.get_response = get_response
    
    def __call__(self, request):
        start_time = timezone.now()
        
        response = self.get_response(request)
        
        # Calculate request duration
        duration = (timezone.now() - start_time).total_seconds()
        
        # Log slow requests (>1 second)
        if duration > 1.0:
            logger.warning(
                f"Slow request: {request.method} {request.path} "
                f"took {duration:.2f}s from {self._get_client_ip(request)}"
            )
        
        # Log failed requests
        if response.status_code >= 400:
            logger.warning(
                f"Failed request: {request.method} {request.path} "
                f"returned {response.status_code} for {self._get_client_ip(request)}"
            )
        
        return response
    
    def _get_client_ip(self, request):
        """Get client IP address"""
        return get_client_ip(request)
