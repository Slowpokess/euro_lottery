from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from users.rbac_models import AdminProfile, Permission, RolePermission, UserRole

User = get_user_model()


@override_settings(
    DEBUG=False,
    REST_FRAMEWORK={
        'DEFAULT_AUTHENTICATION_CLASSES': [
            'rest_framework_simplejwt.authentication.JWTAuthentication',
        ],
        'DEFAULT_PERMISSION_CLASSES': [
            'rest_framework.permissions.IsAuthenticated',
        ],
        'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
        'PAGE_SIZE': 10,
        'DEFAULT_THROTTLE_CLASSES': [
            'api.throttling.AnonRateThrottle',
            'api.throttling.UserRateThrottle',
            'api.throttling.AuthRateThrottle',
        ],
        'DEFAULT_THROTTLE_RATES': {
            'anon': '100/hour',
            'user': '1000/hour',
            'auth': '20/minute',
            'payment': '2/minute',
            'game': '2/minute',
            'admin': '2/minute',
            'support_chat': '2/minute',
        },
    },
)
class SecurityHardeningTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            username='secure-user',
            email='secure@example.com',
            password='Strongpass123!',
            is_verified=True,
        )

    def test_login_lockout_after_repeated_failed_attempts(self):
        for _ in range(5):
            response = self.client.post(
                '/api/users/login/',
                {'email': 'secure@example.com', 'password': 'wrong-password'},
                format='json',
            )
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        locked_response = self.client.post(
            '/api/users/login/',
            {'email': 'secure@example.com', 'password': 'Strongpass123!'},
            format='json',
        )

        self.assertEqual(locked_response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertIn('Too many failed login attempts', locked_response.data['error'])

    def test_purchase_ticket_endpoint_is_rate_limited(self):
        self.client.force_authenticate(self.user)

        response_one = self.client.post('/api/lottery/tickets/purchase/', {}, format='json')
        response_two = self.client.post('/api/lottery/tickets/purchase/', {}, format='json')
        response_three = self.client.post('/api/lottery/tickets/purchase/', {}, format='json')

        self.assertEqual(response_one.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response_two.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response_three.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_security_headers_are_added_to_response(self):
        self.client.force_authenticate(self.user)
        response = self.client.get('/api/users/profile/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(response['X-Frame-Options'], 'DENY')
        self.assertEqual(response['Referrer-Policy'], 'strict-origin-when-cross-origin')
        self.assertIn('Content-Security-Policy', response)


class SuperAdminManagementTests(APITestCase):
    def setUp(self):
        self.super_admin_role = UserRole.objects.get(role_type='super_admin')
        self.admin_role = UserRole.objects.get(role_type='admin')

        self.super_admin = User.objects.create_user(
            username='root',
            email='root@example.com',
            password='strongpass123',
            is_verified=True,
            is_staff=True,
            is_superuser=True,
        )
        AdminProfile.objects.create(user=self.super_admin, role=self.super_admin_role, status='active')

        self.regular_user = User.objects.create_user(
            username='player1',
            email='player1@example.com',
            password='strongpass123',
            is_verified=True,
        )

    def test_regular_user_cannot_access_admin_endpoints(self):
        self.client.force_authenticate(self.regular_user)

        response = self.client.get('/api/admin/admins/')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_super_admin_can_create_admin_user(self):
        self.client.force_authenticate(self.super_admin)

        response = self.client.post(
            '/api/admin/admins/',
            {
                'email': 'admin2@example.com',
                'username': 'admin2',
                'password': 'strongpass123',
                'first_name': 'Admin',
                'last_name': 'User',
                'role_id': self.admin_role.id,
                'department': 'Operations',
                'position': 'Platform Admin',
                'require_2fa': True,
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        created_user = User.objects.get(email='admin2@example.com')
        profile = AdminProfile.objects.get(user=created_user)
        self.assertEqual(profile.role, self.admin_role)
        self.assertTrue(created_user.is_staff)
        self.assertFalse(created_user.is_superuser)

    def test_super_admin_can_replace_role_permissions(self):
        self.client.force_authenticate(self.super_admin)
        permissions = list(Permission.objects.filter(resource='users', action__in=['view', 'edit']).order_by('action'))
        self.assertEqual(len(permissions), 2)

        response = self.client.put(
            f'/api/admin/roles/{self.admin_role.id}/permissions/',
            {'permission_ids': [permission.id for permission in permissions], 'notes': 'Adjust admin scope'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        assigned = set(
            RolePermission.objects.filter(role=self.admin_role).values_list('permission__resource', 'permission__action')
        )
        self.assertEqual(assigned, {('users', 'view'), ('users', 'edit')})

    def test_super_admin_can_manage_regular_user_state(self):
        self.client.force_authenticate(self.super_admin)

        response = self.client.patch(
            f'/api/admin/users/{self.regular_user.id}/',
            {
                'is_active': False,
                'is_verified': True,
                'kyc_status': 'verified',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.regular_user.refresh_from_db()
        self.assertFalse(self.regular_user.is_active)
        self.assertEqual(self.regular_user.kyc_status, 'verified')
