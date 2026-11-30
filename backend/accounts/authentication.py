"""Authentication using DRF tokens with a fixed maximum lifetime."""
from datetime import timedelta

from django.utils import timezone
from rest_framework.authentication import TokenAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.authtoken.models import Token

TOKEN_MAX_AGE = timedelta(hours=12)


class ExpiringTokenAuthentication(TokenAuthentication):
    """Reject tokens older than 12 hours and tokens belonging to inactive users."""

    def authenticate_credentials(self, key):
        try:
            token = Token.objects.select_related('user').get(key=key)
        except Token.DoesNotExist as error:
            raise AuthenticationFailed('Invalid authentication credentials.') from error

        if (
            token.created <= timezone.now() - TOKEN_MAX_AGE
            or not token.user.is_active
        ):
            token.delete()
            raise AuthenticationFailed('Invalid authentication credentials.')

        return token.user, token
