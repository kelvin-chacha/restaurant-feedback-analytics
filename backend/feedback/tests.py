"""Tests for feedback permissions, rating limits and version conflicts."""
from django.test import TestCase
from django.conf import settings
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from accounts.models import User
from unittest.mock import patch
from .models import Feedback


class FeedbackPermissionsTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.manager = User.objects.create_user(
            email='mgr@test.com', password='pass1234A', full_name='Manager',
            role=User.MANAGER, must_change_password=False,
        )
        self.waiter = User.objects.create_user(
            email='waiter@test.com', password='pass1234A', full_name='Waiter',
            role=User.WAITER, must_change_password=False,
        )
        self.mgr_token = Token.objects.create(user=self.manager)
        self.waiter_token = Token.objects.create(user=self.waiter)

    def _auth(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')

    def test_public_feedback_allowed(self):
        resp = self.client.post('/api/public/feedback/', {
            'feedback_type': 'FEEDBACK', 'category': 'TASTE',
            'description': 'Great food', 'rating': 5,
        })
        self.assertEqual(resp.status_code, 201)

    @patch('feedback.views.send_email')
    def test_public_contact_form_sends_email(self, send_email_mock):
        response = self.client.post('/api/contact/', {
            'full_name': 'Guest Example',
            'email': 'guest@example.com',
            'subject': 'Booking question',
            'message': 'Could you confirm the reservation time?',
        }, format='json')

        self.assertEqual(response.status_code, 201)
        send_email_mock.assert_called_once()
        recipient, subject, body = send_email_mock.call_args.args
        self.assertEqual(recipient, settings.DEFAULT_FROM_EMAIL)
        self.assertEqual(subject, 'Restaurant contact form message')
        self.assertIn('guest@example.com', body)
        self.assertIn('Could you confirm the reservation time?', body)

    @patch('feedback.views.send_email', return_value=False)
    def test_public_contact_form_reports_email_failure(self, send_email_mock):
        response = self.client.post('/api/contact/', {
            'full_name': 'Guest Example',
            'email': 'guest@example.com',
            'message': 'Could you confirm the reservation time?',
        }, format='json')

        self.assertEqual(response.status_code, 503)
        send_email_mock.assert_called_once()

    def test_rating_above_5_rejected(self):
        self.client.credentials()
        resp = self.client.post('/api/public/feedback/', {
            'feedback_type': 'FEEDBACK', 'category': 'TASTE',
            'description': 'Too good', 'rating': 6,
        })
        self.assertEqual(resp.status_code, 400)

    def test_dashboard_requires_manager(self):
        self._auth(self.waiter_token)
        resp = self.client.get('/api/dashboard/')
        self.assertEqual(resp.status_code, 403)

    def test_dashboard_accessible_by_manager(self):
        self._auth(self.mgr_token)
        resp = self.client.get('/api/dashboard/')
        self.assertEqual(resp.status_code, 200)

    def test_version_conflict(self):
        # Create a complaint
        fb = Feedback.objects.create(
            feedback_type='COMPLAINT', category='TASTE', description='Cold',
            rating=2, source='WEBSITE', status='OPEN', version=1,
        )
        self._auth(self.mgr_token)
        # Update with correct version - should work
        resp = self.client.patch(f'/api/feedback/{fb.id}/', {
            'status': 'IN_PROGRESS', 'version': 1,
        }, format='json')
        self.assertEqual(resp.status_code, 200)
        # Now version is 2, trying with old version 1 should conflict
        resp2 = self.client.patch(f'/api/feedback/{fb.id}/', {
            'status': 'RESOLVED', 'version': 1,
        }, format='json')
        self.assertEqual(resp2.status_code, 409)
