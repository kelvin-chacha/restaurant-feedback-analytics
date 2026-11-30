"""Basic tests for accounts."""
import json
import re
import time
from datetime import timedelta
from io import StringIO
from unittest.mock import patch
from urllib.error import URLError

from django.contrib.auth.hashers import check_password
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.core.management import call_command
from django.core import mail
from django.core.cache import cache
from django.contrib.sessions.models import Session
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from accounts.emails import send_email
from accounts.models import User
from accounts.serializers import LoginSerializer, ResetPasswordSerializer, UserSerializer
from feedback.models import Feedback
from feedback.serializers import FeedbackSerializer
from config.settings import _get_host_cors_settings


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    BREVO_API_KEY='',
)
class AccountsTestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.manager = User.objects.create_user(
            email='manager@test.com', password='testpass123', full_name='Test Manager',
            role=User.MANAGER, must_change_password=False,
        )
        self.waiter = User.objects.create_user(
            email='waiter@test.com', password='testpass123', full_name='Test Waiter',
            role=User.WAITER, must_change_password=False,
        )
        self.client = APIClient(enforce_csrf_checks=True)
        self.refresh_csrf()
        email_thread_patch = patch(
            'accounts.emails.threading.Thread.start',
            autospec=True,
            side_effect=lambda thread: thread.run(),
        )
        email_thread_patch.start()
        self.addCleanup(email_thread_patch.stop)

    def refresh_csrf(self, client=None):
        client = client or self.client
        response = client.get('/api/auth/csrf/')
        self.assertEqual(response.status_code, 200)
        csrf_cookie = client.cookies[settings.CSRF_COOKIE_NAME].value
        client.credentials(HTTP_X_CSRFTOKEN=csrf_cookie)

    def login_as(self, user, client=None):
        client = client or self.client
        self.refresh_csrf(client)
        response = client.post(
            '/api/auth/login/',
            {'email': user.email, 'password': 'testpass123'},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.refresh_csrf(client)
        return response

    def request_otp(self, email='waiter@test.com'):
        response = self.client.post('/api/auth/forgot-password/', {'email': email}, format='json')
        return response

    def otp_from_email(self):
        match = re.search(r'\b(\d{6})\b', mail.outbox[-1].body)
        self.assertIsNotNone(match)
        return match.group(1)

    def verify_otp(self, otp):
        return self.client.post(
            '/api/auth/verify-otp/',
            {'email': self.waiter.email, 'otp': otp},
            format='json',
        )

    def test_manager_role(self):
        self.assertEqual(self.manager.role, 'MANAGER')

    def test_waiter_role(self):
        self.assertEqual(self.waiter.role, 'WAITER')

    def test_email_is_username(self):
        self.assertEqual(User.USERNAME_FIELD, 'email')

    @override_settings(DEBUG=False)
    def test_production_host_and_cors_settings_never_allow_all(self):
        hosts, origins, origin_regexes = _get_host_cors_settings(False, {
            'ALLOWED_HOSTS': 'api.example.com',
            'CORS_ALLOWED_ORIGINS': 'https://app.example.com',
        })

        self.assertEqual(hosts, ['api.example.com'])
        self.assertEqual(origins, ['https://app.example.com'])
        self.assertEqual(origin_regexes, [])
        self.assertNotIn('*', hosts)
        self.assertNotIn('*', origins)
        self.assertFalse(settings.CORS_ALLOW_ALL_ORIGINS)

        with self.assertRaises(ImproperlyConfigured):
            _get_host_cors_settings(False, {
                'ALLOWED_HOSTS': '*',
                'CORS_ALLOWED_ORIGINS': '*',
            })

    def test_debug_cors_regexes_match_requested_private_networks(self):
        hosts, origins, origin_regexes = _get_host_cors_settings(True, {})
        allowed = (
            'http://localhost:5173',
            'http://127.0.0.1:5173',
            'http://192.168.1.125:5173',
            'http://10.2.3.4:5173',
            'http://172.16.0.1:5173',
            'http://172.31.255.255:5173',
        )
        rejected = (
            'https://192.168.1.125:5173',
            'http://192.168.1.125:5174',
            'http://172.15.0.1:5173',
            'http://172.32.0.1:5173',
        )

        self.assertEqual(hosts, ['*'])
        self.assertEqual(origins, [])
        for origin in allowed:
            with self.subTest(origin=origin):
                self.assertTrue(any(
                    re.fullmatch(pattern, origin)
                    for pattern in origin_regexes
                ))
        for origin in rejected:
            with self.subTest(origin=origin):
                self.assertFalse(any(
                    re.fullmatch(pattern, origin)
                    for pattern in origin_regexes
                ))

    def test_login_errors_are_generic_and_lock_out_after_five_failures(self):
        unknown = self.client.post(
            '/api/auth/login/',
            {'email': 'missing@test.com', 'password': 'wrong'},
            format='json',
        )
        wrong_password = self.client.post(
            '/api/auth/login/',
            {'email': self.waiter.email, 'password': 'wrong'},
            format='json',
        )
        self.assertEqual(unknown.status_code, 401)
        self.assertEqual(unknown.data, wrong_password.data)

        for _ in range(4):
            wrong_password = self.client.post(
                '/api/auth/login/',
                {'email': self.waiter.email, 'password': 'wrong'},
                format='json',
            )
        blocked_valid_password = self.client.post(
            '/api/auth/login/',
            {'email': self.waiter.email, 'password': 'testpass123'},
            format='json',
        )
        self.assertEqual(wrong_password.status_code, 401)
        self.assertEqual(blocked_valid_password.status_code, 401)
        self.assertEqual(wrong_password.data, blocked_valid_password.data)
        self.waiter.refresh_from_db()
        self.assertEqual(self.waiter.failed_logins, 5)
        self.assertGreater(self.waiter.locked_until, timezone.now())

        manager_login = self.client.post(
            '/api/auth/login/',
            {'email': self.manager.email, 'password': 'testpass123'},
            format='json',
        )
        self.assertEqual(manager_login.status_code, 200)
        self.assertNotIn('token', manager_login.data)

    def test_login_sets_httponly_session_without_token(self):
        response = self.client.post(
            '/api/auth/login/',
            {'email': self.manager.email, 'password': 'testpass123'},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertNotIn('token', response.data)
        self.assertTrue(response.cookies[settings.SESSION_COOKIE_NAME]['httponly'])
        self.assertEqual(
            int(response.cookies[settings.SESSION_COOKIE_NAME]['max-age']),
            settings.SESSION_COOKIE_AGE,
        )

    def test_idle_expired_session_is_rejected(self):
        self.login_as(self.manager)
        session = self.client.session
        session.set_expiry(-1)
        session.save()

        response = self.client.get('/api/auth/me/')

        self.assertEqual(response.status_code, 401)
        self.assertEqual(settings.SESSION_COOKIE_AGE, settings.SESSION_IDLE_MINUTES * 60)
        self.assertTrue(settings.SESSION_SAVE_EVERY_REQUEST)

    def test_sessions_older_than_twelve_hours_are_flushed(self):
        self.login_as(self.manager)
        session_key = self.client.cookies[settings.SESSION_COOKIE_NAME].value
        session = self.client.session
        session['login_at'] = time.time() - (12 * 60 * 60) - 1
        session.save()

        response = self.client.get('/api/auth/me/')

        self.assertEqual(response.status_code, 401)
        self.assertFalse(Session.objects.filter(session_key=session_key).exists())

    def test_deactivated_users_existing_sessions_are_rejected(self):
        self.login_as(self.waiter)
        session_key = self.client.cookies[settings.SESSION_COOKIE_NAME].value
        self.waiter.is_active = False
        self.waiter.save(update_fields=['is_active'])

        response = self.client.get('/api/feedback/')

        self.assertEqual(response.status_code, 401)
        self.assertFalse(Session.objects.filter(session_key=session_key).exists())

    def test_csrf_is_required_for_writes(self):
        client = APIClient(enforce_csrf_checks=True)
        response = client.post(
            '/api/auth/login/',
            {'email': self.manager.email, 'password': 'testpass123'},
            format='json',
        )
        self.assertEqual(response.status_code, 403)

        self.login_as(self.manager)
        self.client.credentials()
        response = self.client.post('/api/auth/logout/', {}, format='json')
        self.assertEqual(response.status_code, 403)

    def test_password_change_keeps_current_session_and_invalidates_others(self):
        other_client = APIClient(enforce_csrf_checks=True)
        self.login_as(self.waiter, other_client)
        self.login_as(self.waiter)

        response = self.client.post(
            '/api/auth/change-password/',
            {
                'current_password': 'testpass123',
                'new_password': 'Updated-Password!2026',
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 200)
        self.assertEqual(other_client.get('/api/auth/me/').status_code, 401)

    def test_inactive_users_cannot_log_in_with_generic_error(self):
        self.waiter.is_active = False
        self.waiter.save(update_fields=['is_active'])

        response = self.client.post(
            '/api/auth/login/',
            {'email': self.waiter.email, 'password': 'testpass123'},
            format='json',
        )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.data, {'detail': 'Invalid email or password.'})

    def test_manager_cannot_deactivate_himself(self):
        self.login_as(self.manager)

        response = self.client.patch(
            f'/api/users/{self.manager.pk}/',
            {'is_active': False},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.manager.refresh_from_db()
        self.assertTrue(self.manager.is_active)

    def test_manager_can_create_and_change_user_roles(self):
        self.login_as(self.manager)
        invalid_role = self.client.post(
            '/api/users/',
            {'full_name': 'Invalid Role', 'email': 'invalid-role@test.com', 'role': 'CHEF'},
            format='json',
        )
        self.assertEqual(invalid_role.status_code, 400)

        created = self.client.post(
            '/api/users/',
            {'full_name': 'New Manager', 'email': 'new-manager@test.com', 'role': User.MANAGER},
            format='json',
        )
        self.assertEqual(created.status_code, 201)
        new_user = User.objects.get(email='new-manager@test.com')
        self.assertEqual(new_user.role, User.MANAGER)
        self.assertTrue(new_user.must_change_password)

        response = self.client.patch(
            f'/api/users/{self.waiter.pk}/',
            {'role': User.MANAGER},
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.waiter.refresh_from_db()
        self.assertEqual(self.waiter.role, User.MANAGER)

    def test_delete_keeps_feedback_and_preserves_recorded_name(self):
        feedback = Feedback.objects.create(
            feedback_type=Feedback.COMPLAINT,
            category=Feedback.OTHER,
            description='Service feedback',
            rating=4,
            source=Feedback.WAITER,
            recorded_by=self.waiter,
        )
        self.login_as(self.manager)

        response = self.client.delete(f'/api/users/{self.waiter.pk}/')

        self.assertEqual(response.status_code, 204)
        self.assertFalse(User.objects.filter(pk=self.waiter.pk).exists())
        feedback.refresh_from_db()
        self.assertIsNone(feedback.recorded_by)
        self.assertEqual(feedback.recorded_by_name, self.waiter.full_name)
        self.assertEqual(FeedbackSerializer(feedback).data['recorded_by_name'], self.waiter.full_name)

    def test_manager_cannot_demote_or_delete_himself(self):
        self.login_as(self.manager)
        demotion = self.client.patch(
            f'/api/users/{self.manager.pk}/',
            {'role': User.WAITER},
            format='json',
        )
        deletion = self.client.delete(f'/api/users/{self.manager.pk}/')

        self.assertEqual(demotion.status_code, 400)
        self.assertEqual(deletion.status_code, 400)
        self.manager.refresh_from_db()
        self.assertEqual(self.manager.role, User.MANAGER)
        self.assertTrue(self.manager.is_active)

    def test_last_active_manager_cannot_be_deleted_deactivated_or_demoted(self):
        self.waiter.delete()
        self.login_as(self.manager)

        deletion = self.client.delete(f'/api/users/{self.manager.pk}/')
        deactivation = self.client.patch(
            f'/api/users/{self.manager.pk}/',
            {'is_active': False},
            format='json',
        )
        demotion = self.client.patch(
            f'/api/users/{self.manager.pk}/',
            {'role': User.WAITER},
            format='json',
        )

        self.assertEqual(deletion.status_code, 400)
        self.assertEqual(deactivation.status_code, 400)
        self.assertEqual(demotion.status_code, 400)
        self.manager.refresh_from_db()
        self.assertTrue(self.manager.is_active)
        self.assertEqual(self.manager.role, User.MANAGER)

    def test_waiter_cannot_use_user_management_endpoints(self):
        self.login_as(self.waiter)

        update = self.client.patch(
            f'/api/users/{self.manager.pk}/',
            {'role': User.WAITER},
            format='json',
        )
        deletion = self.client.delete(f'/api/users/{self.manager.pk}/')

        self.assertEqual(update.status_code, 403)
        self.assertEqual(deletion.status_code, 403)

    def test_must_change_password_blocks_admin_access(self):
        self.manager.is_staff = True
        self.manager.must_change_password = True
        self.manager.save(update_fields=['is_staff', 'must_change_password'])
        self.client.force_login(self.manager)

        response = self.client.get(f'/{settings.ADMIN_URL}')

        self.assertEqual(response.status_code, 403)

    def test_user_output_serializers_exclude_credentials_and_reset_fields(self):
        sensitive_fields = {
            'password', 'reset_otp_hash', 'reset_otp_expires',
            'reset_otp_attempts', 'reset_otp_verified',
        }
        self.assertTrue(sensitive_fields.isdisjoint(UserSerializer().fields))
        self.assertTrue(sensitive_fields.isdisjoint(FeedbackSerializer().fields))
        self.assertTrue(LoginSerializer().fields['password'].write_only)
        self.assertTrue(ResetPasswordSerializer().fields['new_password'].write_only)

    def test_forgot_password_response_is_generic_and_resend_is_limited(self):
        existing_response = self.request_otp()
        missing_response = self.request_otp('missing@test.com')
        resend_response = self.request_otp()

        self.assertEqual(existing_response.status_code, 200)
        self.assertEqual(existing_response.data, missing_response.data)
        self.assertEqual(existing_response.data, resend_response.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn('expires in 10 minutes', mail.outbox[0].body)
        otp = self.otp_from_email()
        self.waiter.refresh_from_db()
        self.assertNotEqual(self.waiter.reset_otp_hash, otp)
        self.assertTrue(check_password(otp, self.waiter.reset_otp_hash))

    def test_expired_otp_is_cleared(self):
        self.request_otp()
        otp = self.otp_from_email()
        self.waiter.refresh_from_db()
        self.waiter.reset_otp_expires = timezone.now() - timedelta(seconds=1)
        self.waiter.save(update_fields=['reset_otp_expires'])

        response = self.verify_otp(otp)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['detail'], 'Invalid or expired reset code.')
        self.waiter.refresh_from_db()
        self.assertEqual(self.waiter.reset_otp_hash, '')
        self.assertIsNone(self.waiter.reset_otp_expires)

    def test_wrong_otp_increments_attempt_count(self):
        self.request_otp()
        actual_otp = self.otp_from_email()
        wrong_otp = '000000' if actual_otp != '000000' else '000001'

        response = self.verify_otp(wrong_otp)

        self.assertEqual(response.status_code, 400)
        self.waiter.refresh_from_db()
        self.assertEqual(self.waiter.reset_otp_attempts, 1)

    def test_non_numeric_otp_attempts_are_counted(self):
        self.request_otp()

        response = self.verify_otp('abc123')

        self.assertEqual(response.status_code, 400)
        self.waiter.refresh_from_db()
        self.assertEqual(self.waiter.reset_otp_attempts, 1)

    def test_fifth_wrong_otp_clears_the_code(self):
        self.request_otp()
        actual_otp = self.otp_from_email()
        wrong_otp = '000000' if actual_otp != '000000' else '000001'

        for _ in range(5):
            response = self.verify_otp(wrong_otp)
            self.assertEqual(response.status_code, 400)

        self.waiter.refresh_from_db()
        self.assertEqual(self.waiter.reset_otp_hash, '')
        self.assertEqual(self.waiter.reset_otp_attempts, 0)
        self.assertFalse(self.waiter.reset_otp_verified)

    def test_verified_reset_token_can_only_be_used_once_and_invalidates_old_sessions(self):
        self.request_otp()
        otp = self.otp_from_email()
        verification = self.verify_otp(otp)
        self.assertEqual(verification.status_code, 200)
        reset_token = verification.data['token']
        old_client = APIClient(enforce_csrf_checks=True)
        self.login_as(self.waiter, old_client)
        new_password = 'Reset-Password!2026-Valid'
        payload = {
            'email': self.waiter.email,
            'token': reset_token,
            'new_password': new_password,
        }

        response = self.client.post('/api/auth/reset-password/', payload, format='json')
        reused_response = self.client.post('/api/auth/reset-password/', payload, format='json')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(reused_response.status_code, 400)
        self.assertEqual(old_client.get('/api/auth/me/').status_code, 401)
        self.waiter.refresh_from_db()
        self.assertTrue(self.waiter.check_password(new_password))
        self.assertFalse(self.waiter.must_change_password)
        self.assertEqual(self.waiter.reset_otp_hash, '')
        self.assertFalse(self.waiter.reset_otp_verified)

    def test_signed_reset_token_expires_after_ten_minutes(self):
        self.request_otp()
        otp = self.otp_from_email()
        verification = self.verify_otp(otp)
        payload = {
            'email': self.waiter.email,
            'token': verification.data['token'],
            'new_password': 'Reset-Password!2026-Valid',
        }

        with patch('django.core.signing.time.time', return_value=time.time() + 601):
            response = self.client.post('/api/auth/reset-password/', payload, format='json')

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data['detail'], 'Invalid or expired password reset request.')

    def test_waiter_temporary_password_is_sent_through_email_helper(self):
        self.login_as(self.manager)

        response = self.client.post(
            '/api/users/',
            {'full_name': 'New Waiter', 'email': 'new-waiter@test.com'},
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(response.data['temp_password'], mail.outbox[0].body)

    @override_settings(BREVO_API_KEY='brevo-secret', DEFAULT_FROM_EMAIL='restaurant@example.com')
    @patch('accounts.emails.urlopen')
    def test_brevo_request_payload_and_failure_handling(self, mock_urlopen):
        mock_urlopen.return_value.__enter__.return_value.read.return_value = b''

        send_email('guest@example.com', 'A subject', 'Plain text body')

        request = mock_urlopen.call_args.args[0]
        self.assertEqual(request.full_url, 'https://api.brevo.com/v3/smtp/email')
        self.assertEqual(request.method, 'POST')
        self.assertEqual(request.get_header('Api-key'), 'brevo-secret')
        self.assertEqual(request.get_header('Content-type'), 'application/json')
        self.assertEqual(
            json.loads(request.data),
            {
                'sender': {'email': 'restaurant@example.com', 'name': 'Restaurant Feedback'},
                'to': [{'email': 'guest@example.com'}],
                'subject': 'A subject',
                'textContent': 'Plain text body',
            },
        )
        self.assertEqual(mock_urlopen.call_args.kwargs['timeout'], 10)

        mock_urlopen.side_effect = URLError('request failed')
        with self.assertLogs('accounts.emails', level='ERROR') as logged:
            sent = send_email('guest@example.com', 'A subject', 'Plain text body')
        self.assertTrue(sent)
        self.assertTrue(any('URLError' in message for message in logged.output))
        self.assertTrue(all('brevo-secret' not in message for message in logged.output))

    @patch('accounts.emails.threading.Thread')
    def test_email_delivery_uses_a_daemon_thread(self, thread_class):
        send_email('guest@example.com', 'A subject', 'Plain text body')

        self.assertTrue(thread_class.call_args.kwargs['daemon'])
        thread_class.return_value.start.assert_called_once()


class EnsureManagerCommandTests(TestCase):
    def test_command_requires_configuration_creates_once_and_never_prints_password(self):
        output = StringIO()
        with patch.dict('os.environ', {
            'MANAGER_EMAIL': '',
            'MANAGER_FULL_NAME': '',
            'MANAGER_PASSWORD': '',
        }):
            call_command('ensure_manager', stdout=output)
        self.assertEqual(User.objects.count(), 0)

        password = 'temporary-manager-pass'
        environment = {
            'MANAGER_EMAIL': 'new-manager@example.com',
            'MANAGER_FULL_NAME': 'New Manager',
            'MANAGER_PASSWORD': password,
        }
        output = StringIO()
        with patch.dict('os.environ', environment):
            call_command('ensure_manager', stdout=output)

        manager = User.objects.get(email=environment['MANAGER_EMAIL'])
        self.assertEqual(manager.role, User.MANAGER)
        self.assertTrue(manager.must_change_password)
        self.assertTrue(manager.check_password(password))
        self.assertNotIn(password, output.getvalue())

        output = StringIO()
        with patch.dict('os.environ', environment):
            call_command('ensure_manager', stdout=output)
        self.assertEqual(User.objects.filter(role=User.MANAGER, is_active=True).count(), 1)
        self.assertIn('already exists', output.getvalue())
