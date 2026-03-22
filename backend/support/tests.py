from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from support.models import SupportTicket
from users.rbac_models import SupportAgent, UserRole

User = get_user_model()


class SupportChatApiTests(APITestCase):
    def setUp(self):
        self.player = User.objects.create_user(
            username='player',
            email='player@example.com',
            password='strongpass123',
            is_verified=True,
        )
        self.other_player = User.objects.create_user(
            username='other',
            email='other@example.com',
            password='strongpass123',
            is_verified=True,
        )
        self.agent = User.objects.create_user(
            username='agent',
            email='agent@example.com',
            password='strongpass123',
            is_verified=True,
        )
        SupportAgent.objects.create(
            user=self.agent,
            status='online',
            specialization='payments',
            languages=['en'],
        )

    def test_player_can_create_ticket_with_initial_message(self):
        self.client.force_authenticate(self.player)

        response = self.client.post(
            '/api/support/tickets/',
            {
                'subject': 'Payment issue',
                'category': 'payment',
                'priority': 'high',
                'initial_message': 'Deposit is missing.',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        ticket = SupportTicket.objects.get(subject='Payment issue')
        self.assertEqual(ticket.user, self.player)
        self.assertEqual(ticket.messages.count(), 1)

    def test_player_sees_only_own_tickets(self):
        own_ticket = SupportTicket.objects.create(user=self.player, subject='Own ticket')
        other_ticket = SupportTicket.objects.create(user=self.other_player, subject='Other ticket')

        self.client.force_authenticate(self.player)
        response = self.client.get('/api/support/tickets/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        subjects = {item['subject'] for item in response.data['results']}
        self.assertIn(own_ticket.subject, subjects)
        self.assertNotIn(other_ticket.subject, subjects)

    def test_support_agent_can_reply_and_get_unassigned_tickets(self):
        ticket = SupportTicket.objects.create(user=self.player, subject='Need help')

        self.client.force_authenticate(self.agent)
        list_response = self.client.get('/api/support/tickets/?assigned=unassigned')
        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        self.assertEqual(list_response.data['results'][0]['subject'], 'Need help')

        message_response = self.client.post(
            f'/api/support/tickets/{ticket.id}/messages/',
            {'message': 'I am checking this now.'},
            format='json',
        )

        self.assertEqual(message_response.status_code, status.HTTP_201_CREATED)
        ticket.refresh_from_db()
        self.assertEqual(ticket.assigned_agent, self.agent)
        self.assertEqual(ticket.messages.count(), 1)

    def test_agent_status_endpoint_returns_online_agents(self):
        self.client.force_authenticate(self.player)

        response = self.client.get('/api/support/agents/status/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['results'][0]['email'], 'agent@example.com')
