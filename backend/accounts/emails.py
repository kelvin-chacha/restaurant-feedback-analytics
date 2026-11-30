"""Centralised email sending. Change provider here when needed."""
import json
import logging
from http.client import HTTPException
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.core.mail import send_mail
from django.conf import settings

logger = logging.getLogger(__name__)
BREVO_EMAIL_URL = 'https://api.brevo.com/v3/smtp/email'


def send_email(to_email, subject, body):
    """Send plain text email via Brevo when configured, otherwise use Django mail."""
    api_key = settings.BREVO_API_KEY
    if api_key:
        message = {
            'sender': {
                'email': settings.DEFAULT_FROM_EMAIL,
                'name': 'Restaurant Feedback',
            },
            'to': [{'email': to_email}],
            'subject': subject,
            'textContent': body,
        }
        request = Request(
            BREVO_EMAIL_URL,
            data=json.dumps(message).encode('utf-8'),
            headers={
                'api-key': api_key,
                'Content-Type': 'application/json',
            },
            method='POST',
        )
        try:
            with urlopen(request, timeout=10) as response:
                response.read()
        except (HTTPError, URLError, HTTPException, TimeoutError, OSError) as error:
            detail = str(error).replace(api_key, '[redacted]')
            logger.error('Brevo email request failed: %s', detail)
            return False
        return True

    return bool(send_mail(
        subject=subject,
        message=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[to_email],
        fail_silently=True,
    ))
