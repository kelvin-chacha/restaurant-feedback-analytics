"""Seed ~200 demo records across the last 6 months. Refuses to run with DEBUG=False."""
import random
import os
import secrets
from datetime import timedelta
from django.core.management.base import BaseCommand, CommandError
from django.conf import settings
from django.utils import timezone
from feedback.models import Feedback
from accounts.models import User


CATEGORIES = ['DELAYED_FOOD', 'COLD_FOOD', 'TASTE', 'WAITER_SERVICE', 'CLEANLINESS', 'PRICE', 'OTHER']
FEEDBACK_TEXTS = [
    'The food was excellent, very fresh and tasty.',
    'Service was friendly and prompt.',
    'Nice ambiance and clean environment.',
    'Food arrived quickly and was hot.',
    'Great value for money.',
    'The dessert was outstanding.',
    'Waitstaff made us feel very welcome.',
    'Loved the pasta and wine selection.',
    'Exceptional hospitality from start to finish.',
]

COMPLAINT_TEXTS = [
    'The food was cold when it arrived.',
    'We waited over 40 minutes for our main course.',
    'The waiter was quite rude and unattentive.',
    'The table was not properly cleaned.',
    'The food was overpriced for the portion size.',
    'The taste was salty and not as expected.',
    'Our drink order was forgotten twice.',
    'Restroom was out of hand soap and paper towels.',
]

ACTION_TEXTS = [
    'Apologized to table, refunded drinks and issued 20% discount card.',
    'Discussed with kitchen supervisor to ensure order pacing on busy nights.',
    'Waiter coached on polite communication and attentiveness.',
    'Table recleaned immediately and complimentary dessert provided.',
    'Head chef reviewed recipe seasoning guidelines.',
    'Maintenance notified and cleaning schedule updated.',
]

NAMES = ['Alice Smith', 'Bob Jones', 'Carol White', 'David Brown', 'Emma Taylor',
         'Frank Miller', 'Grace Davis', 'Henry Wilson', 'Iris Moore', 'Jack Clark',
         'Elena Rostova', 'Marcus Brody', 'Sophia Chen', 'Oliver Wright', '']


class Command(BaseCommand):
    help = 'Seed demo records for analytics across the last 6 months'

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('seed_demo is available only when DEBUG is true.')

        now = timezone.now()

        # Find or create a demo waiter for waiter-sourced feedback
        waiter = User.objects.filter(role=User.WAITER).first()
        if not waiter:
            demo_password = os.environ.get('DEMO_WAITER_PASSWORD')
            if not demo_password:
                demo_password = secrets.token_urlsafe(24)
                self.stdout.write(
                    self.style.WARNING(f'Demo waiter temporary password: {demo_password}')
                )
            waiter = User.objects.create_user(
                email='demo-waiter@example.invalid',
                password=demo_password,
                full_name='Demo Waiter',
                role=User.WAITER,
                must_change_password=False,
            )
            self.stdout.write('Created demo waiter waiter.demo@restaurant.com')

        records = []
        for _ in range(200):
            days_ago = random.randint(0, 180)
            hours_ago = random.randint(0, 23)
            created_at = now - timedelta(days=days_ago, hours=hours_ago)

            # 70% feedback, 30% complaint
            is_complaint = random.random() < 0.35
            fb_type = Feedback.COMPLAINT if is_complaint else Feedback.FEEDBACK

            category = random.choice(CATEGORIES)
            source = random.choice([Feedback.WEBSITE, Feedback.WEBSITE, Feedback.WAITER])
            recorded_by = waiter if source == Feedback.WAITER else None
            customer_name = random.choice(NAMES)

            if is_complaint:
                rating = random.choices([1, 2, 3], weights=[0.4, 0.4, 0.2])[0]
                description = random.choice(COMPLAINT_TEXTS)
                status = random.choices(
                    [Feedback.RESOLVED, Feedback.IN_PROGRESS, Feedback.OPEN],
                    weights=[0.6, 0.2, 0.2]
                )[0]
                action_taken = random.choice(ACTION_TEXTS) if status in (Feedback.RESOLVED, Feedback.IN_PROGRESS) else ''
                resolved_at = created_at + timedelta(hours=random.randint(2, 72)) if status == Feedback.RESOLVED else None
            else:
                rating = random.choices([3, 4, 5], weights=[0.1, 0.3, 0.6])[0]
                description = random.choice(FEEDBACK_TEXTS)
                status = ''
                action_taken = ''
                resolved_at = None

            fb = Feedback(
                feedback_type=fb_type,
                category=category,
                description=description,
                rating=rating,
                source=source,
                customer_name=customer_name,
                recorded_by=recorded_by,
                status=status,
                action_taken=action_taken,
                version=1,
                resolved_at=resolved_at,
            )
            records.append((fb, created_at))

        # Save and backdate created_at
        count = 0
        for fb, dt in records:
            fb.save()
            Feedback.objects.filter(pk=fb.pk).update(created_at=dt, updated_at=dt)
            count += 1

        self.stdout.write(self.style.SUCCESS(f'Successfully seeded {count} demo feedback records.'))
