"""Basic tests for accounts."""
from django.test import TestCase
from accounts.models import User


class AccountsTestCase(TestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            email='manager@test.com', password='testpass123', full_name='Test Manager',
            role=User.MANAGER, must_change_password=False,
        )
        self.waiter = User.objects.create_user(
            email='waiter@test.com', password='testpass123', full_name='Test Waiter',
            role=User.WAITER, must_change_password=False,
        )

    def test_manager_role(self):
        self.assertEqual(self.manager.role, 'MANAGER')

    def test_waiter_role(self):
        self.assertEqual(self.waiter.role, 'WAITER')

    def test_email_is_username(self):
        self.assertEqual(User.USERNAME_FIELD, 'email')
