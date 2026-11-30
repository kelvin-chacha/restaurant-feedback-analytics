import os

from django.core.management.base import BaseCommand

from accounts.models import User


class Command(BaseCommand):
    help = 'Create the initial manager from environment configuration.'

    def handle(self, *args, **options):
        email = os.environ.get('MANAGER_EMAIL', '').strip()
        full_name = os.environ.get('MANAGER_FULL_NAME', '').strip()
        password = os.environ.get('MANAGER_PASSWORD', '')

        if not email or not full_name or not password.strip():
            self.stdout.write('Manager creation skipped: configuration is incomplete.')
            return

        if User.objects.filter(role=User.MANAGER, is_active=True).exists():
            self.stdout.write('Manager creation skipped: an active manager already exists.')
            return

        User.objects.create_user(
            email=email,
            password=password,
            full_name=full_name,
            role=User.MANAGER,
            must_change_password=True,
        )
        self.stdout.write('Manager created.')
