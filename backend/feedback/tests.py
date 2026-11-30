"""Tests for feedback permissions, rating limits and version conflicts."""
import csv
import io
import os

from django.core.management import call_command, CommandError
from django.test import TestCase
from django.test import override_settings
from django.conf import settings
from django.core.cache import cache
from rest_framework.test import APIClient
from accounts.models import User
from unittest.mock import patch
from .models import Feedback
from .services import DASHBOARD_CACHE_KEY


class FeedbackPermissionsTest(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient(enforce_csrf_checks=True)
        self.manager = User.objects.create_user(
            email='mgr@test.com', password='pass1234A', full_name='Manager',
            role=User.MANAGER, must_change_password=False,
        )
        self.waiter = User.objects.create_user(
            email='waiter@test.com', password='pass1234A', full_name='Waiter',
            role=User.WAITER, must_change_password=False,
        )
        self.refresh_csrf()

    def refresh_csrf(self):
        response = self.client.get('/api/auth/csrf/')
        self.assertEqual(response.status_code, 200)
        self.client.credentials(
            HTTP_X_CSRFTOKEN=self.client.cookies[settings.CSRF_COOKIE_NAME].value,
        )

    def _auth(self, user):
        self.refresh_csrf()
        response = self.client.post(
            '/api/auth/login/',
            {'email': user.email, 'password': 'pass1234A'},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.refresh_csrf()

    def test_public_feedback_allowed(self):
        resp = self.client.post('/api/public/feedback/', {
            'feedback_type': 'FEEDBACK', 'category': 'TASTE',
            'description': 'Great food', 'rating': 5,
        })
        self.assertEqual(resp.status_code, 201)

    @patch('feedback.views.send_email')
    def test_public_contact_form_sends_email(self, send_email_mock):
        self._auth(self.manager)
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
        self._auth(self.manager)
        response = self.client.post('/api/contact/', {
            'full_name': 'Guest Example',
            'email': 'guest@example.com',
            'message': 'Could you confirm the reservation time?',
        }, format='json')

        self.assertEqual(response.status_code, 503)
        send_email_mock.assert_called_once()

    def test_contact_form_requires_authentication(self):
        response = self.client.post('/api/contact/', {
            'full_name': 'Guest Example',
            'email': 'guest@example.com',
            'message': 'Could you confirm the reservation time?',
        }, format='json')

        self.assertEqual(response.status_code, 401)

    def test_rating_above_5_rejected(self):
        self.client.credentials()
        self.refresh_csrf()
        resp = self.client.post('/api/public/feedback/', {
            'feedback_type': 'FEEDBACK', 'category': 'TASTE',
            'description': 'Too good', 'rating': 6,
        })
        self.assertEqual(resp.status_code, 400)

    def test_dashboard_requires_manager(self):
        self._auth(self.waiter)
        resp = self.client.get('/api/dashboard/')
        self.assertEqual(resp.status_code, 403)

    def test_dashboard_accessible_by_manager(self):
        self._auth(self.manager)
        resp = self.client.get('/api/dashboard/')
        self.assertEqual(resp.status_code, 200)

    def test_feedback_create_and_update_clear_dashboard_cache(self):
        self._auth(self.manager)
        cache.set(DASHBOARD_CACHE_KEY, {'stale': True}, timeout=60)
        with self.captureOnCommitCallbacks(execute=True):
            created = self.client.post('/api/public/feedback/', {
                'feedback_type': 'COMPLAINT',
                'category': 'TASTE',
                'description': 'Cold meal',
                'rating': 2,
            }, format='json')
        self.assertEqual(created.status_code, 201)
        self.assertIsNone(cache.get(DASHBOARD_CACHE_KEY))

        complaint = Feedback.objects.latest('id')
        cache.set(DASHBOARD_CACHE_KEY, {'stale': True}, timeout=60)
        with self.captureOnCommitCallbacks(execute=True):
            updated = self.client.patch(
                f'/api/feedback/{complaint.pk}/',
                {'status': Feedback.RESOLVED, 'version': complaint.version},
                format='json',
            )
        self.assertEqual(updated.status_code, 200)
        self.assertIsNone(cache.get(DASHBOARD_CACHE_KEY))

    def test_health_endpoint_returns_only_ok_status(self):
        response = self.client.get('/api/health/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {'status': 'ok'})

    def test_feedback_list_has_fixed_query_count_and_caps_page_size(self):
        Feedback.objects.bulk_create([
            Feedback(
                feedback_type=Feedback.FEEDBACK,
                category=Feedback.TASTE,
                description=f'Feedback {index}',
                rating=5,
                source=Feedback.WEBSITE,
            )
            for index in range(101)
        ])
        self._auth(self.waiter)

        with self.assertNumQueries(7):
            response = self.client.get('/api/feedback/?page_size=101')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['results']), 100)

    def test_complaint_list_has_fixed_query_count(self):
        Feedback.objects.create(
            feedback_type=Feedback.COMPLAINT,
            category=Feedback.TASTE,
            description='Cold meal',
            rating=2,
            source=Feedback.WEBSITE,
            status=Feedback.OPEN,
        )
        self._auth(self.waiter)

        with self.assertNumQueries(7):
            response = self.client.get('/api/feedback/?feedback_type=COMPLAINT')

        self.assertEqual(response.status_code, 200)

    def test_reports_list_has_fixed_query_count(self):
        Feedback.objects.create(
            feedback_type=Feedback.FEEDBACK,
            category=Feedback.TASTE,
            description='Fresh meal',
            rating=5,
            source=Feedback.WEBSITE,
        )
        self._auth(self.manager)

        with self.assertNumQueries(7):
            response = self.client.get('/api/reports/')

        self.assertEqual(response.status_code, 200)

    def test_waiter_cannot_access_manager_data_or_exports(self):
        self._auth(self.waiter)
        for path in (
            '/api/dashboard/',
            '/api/reports/',
            '/api/reports/export/',
            '/api/users/',
        ):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 403)

    def test_must_change_password_blocks_private_endpoints(self):
        self.manager.must_change_password = True
        self.manager.save(update_fields=['must_change_password'])
        self._auth(self.manager)

        for path in (
            '/api/dashboard/',
            '/api/reports/',
            '/api/reports/export/',
            '/api/users/',
            '/api/feedback/',
        ):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 403)

        self.assertEqual(self.client.get('/api/auth/me/').status_code, 200)

    def test_version_conflict(self):
        # Create a complaint
        fb = Feedback.objects.create(
            feedback_type='COMPLAINT', category='TASTE', description='Cold',
            rating=2, source='WEBSITE', status='OPEN', version=1,
        )
        self._auth(self.manager)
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

    def test_only_complaints_can_be_updated_and_extra_fields_are_rejected(self):
        feedback = Feedback.objects.create(
            feedback_type='FEEDBACK', category='TASTE', description='Good',
            rating=5, source='WEBSITE',
        )
        complaint = Feedback.objects.create(
            feedback_type='COMPLAINT', category='TASTE', description='Cold',
            rating=2, source='WEBSITE', status='OPEN', version=1,
        )
        self._auth(self.waiter)

        plain_feedback_response = self.client.patch(
            f'/api/feedback/{feedback.id}/',
            {'status': 'RESOLVED', 'version': 1},
            format='json',
        )
        extra_field_response = self.client.patch(
            f'/api/feedback/{complaint.id}/',
            {'status': 'RESOLVED', 'version': 1, 'description': 'Changed'},
            format='json',
        )
        valid_response = self.client.patch(
            f'/api/feedback/{complaint.id}/',
            {'status': 'RESOLVED', 'action_taken': 'Refunded.', 'version': 1},
            format='json',
        )

        self.assertEqual(plain_feedback_response.status_code, 404)
        self.assertEqual(extra_field_response.status_code, 400)
        self.assertEqual(valid_response.status_code, 200)

    def test_text_length_limits_and_control_character_stripping(self):
        too_long_description = self.client.post('/api/public/feedback/', {
            'feedback_type': 'FEEDBACK',
            'category': 'TASTE',
            'description': 'x' * 1001,
            'rating': 5,
        }, format='json')
        too_long_name = self.client.post('/api/public/feedback/', {
            'feedback_type': 'FEEDBACK',
            'category': 'TASTE',
            'description': 'Good food',
            'customer_name': 'x' * 101,
            'rating': 5,
        }, format='json')
        self.assertEqual(too_long_description.status_code, 400)
        self.assertEqual(too_long_name.status_code, 400)

        sanitized = self.client.post('/api/public/feedback/', {
            'feedback_type': 'FEEDBACK',
            'category': 'TASTE',
            'description': 'Great\u0000 food',
            'rating': 5,
        }, format='json')
        self.assertEqual(sanitized.status_code, 201)
        self.assertEqual(Feedback.objects.get().description, 'Great food')

    def test_action_taken_length_limit(self):
        complaint = Feedback.objects.create(
            feedback_type='COMPLAINT', category='TASTE', description='Cold',
            rating=2, source='WEBSITE', status='OPEN', version=1,
        )
        self._auth(self.manager)

        response = self.client.patch(
            f'/api/feedback/{complaint.id}/',
            {'action_taken': 'x' * 1001, 'version': 1},
            format='json',
        )

        self.assertEqual(response.status_code, 400)

    def test_report_filters_validate_choices_and_date_range(self):
        self._auth(self.manager)
        invalid_category = self.client.get('/api/reports/?category=INVALID')
        invalid_date = self.client.get('/api/reports/?date_from=2026-99-99')
        invalid_dates = self.client.get(
            '/api/reports/?date_from=2026-02-01&date_to=2026-01-01',
        )

        self.assertEqual(invalid_category.status_code, 400)
        self.assertEqual(invalid_date.status_code, 400)
        self.assertEqual(invalid_dates.status_code, 400)

    def test_csv_export_escapes_formula_cells(self):
        Feedback.objects.create(
            feedback_type='COMPLAINT',
            category='OTHER',
            description='=1+1',
            rating=1,
            source='WEBSITE',
            customer_name='@SUM(1,2)',
            action_taken='+cmd',
        )
        Feedback.objects.create(
            feedback_type='COMPLAINT',
            category='OTHER',
            description='-1+1',
            rating=1,
            source='WEBSITE',
            customer_name='-SUM(1,2)',
            action_taken='-cmd',
        )
        self._auth(self.manager)

        response = self.client.get('/api/reports/export/')

        self.assertEqual(response.status_code, 200)
        rows = list(csv.reader(io.StringIO(b''.join(response.streaming_content).decode('utf-8'))))
        rows_by_description = {row[3]: row for row in rows[1:]}
        self.assertEqual(rows_by_description["'=1+1"][6], "'@SUM(1,2)")
        self.assertEqual(rows_by_description["'=1+1"][9], "'+cmd")
        self.assertEqual(rows_by_description["'-1+1"][6], "'-SUM(1,2)")
        self.assertEqual(rows_by_description["'-1+1"][9], "'-cmd")

    @override_settings(DEBUG=False)
    def test_seed_demo_refuses_to_run_in_production(self):
        with self.assertRaises(CommandError):
            call_command('seed_demo')

    @override_settings(DEBUG=True)
    def test_seed_demo_generates_and_prints_password_when_unset(self):
        self.waiter.delete()
        output = io.StringIO()
        with patch.dict(os.environ, {'DEMO_WAITER_PASSWORD': ''}):
            call_command('seed_demo', stdout=output)
        self.assertEqual(output.getvalue().count('Demo waiter temporary password:'), 1)
        self.assertTrue(User.objects.filter(email='demo-waiter@example.invalid').exists())
