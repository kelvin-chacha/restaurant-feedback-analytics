"""Centralised email sending. Change provider here when needed."""
from django.core.mail import send_mail
from django.conf import settings


def send_email(to_email, subject, body):
    """Send a plain text email."""
    send_mail(
        subject=subject,
        message=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[to_email],
        fail_silently=True,
    )
