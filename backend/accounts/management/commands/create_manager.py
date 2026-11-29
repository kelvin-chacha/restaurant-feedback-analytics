"""Management command to create a manager account."""
from django.core.management.base import BaseCommand
from accounts.models import User


class Command(BaseCommand):
    help = 'Create a manager account'

    def add_arguments(self, parser):
        parser.add_argument('--email', required=True, help='Manager email')
        parser.add_argument('--full-name', required=True, dest='full_name', help='Full name')
        parser.add_argument('--password', required=True, help='Temporary password')

    def handle(self, *args, **options):
        email = options['email']
        if User.objects.filter(email=email).exists():
            self.stdout.write(self.style.WARNING(f'User {email} already exists.'))
            return
        User.objects.create_user(
            email=email,
            password=options['password'],
            full_name=options['full_name'],
            role=User.MANAGER,
            must_change_password=True,
            is_staff=True,
        )
        self.stdout.write(self.style.SUCCESS(f'Manager {email} created successfully.'))
