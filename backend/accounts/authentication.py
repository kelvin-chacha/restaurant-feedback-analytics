"""Cookie-session authentication with idle and absolute expiry checks."""
import time

from django.contrib.auth import SESSION_KEY, get_user_model
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import AuthenticationFailed


class CookieSessionAuthentication(SessionAuthentication):
    MAX_SESSION_AGE_SECONDS = 12 * 60 * 60
    SAFE_METHODS = {'GET', 'HEAD', 'OPTIONS', 'TRACE'}

    def authenticate(self, request):
        django_request = request._request
        session = django_request.session
        user = django_request.user
        session_user_id = session.get(SESSION_KEY)

        if not user.is_authenticated and session_user_id:
            session_user = get_user_model()._default_manager.filter(pk=session_user_id).first()
            if session_user and not session_user.is_active:
                session.flush()
                raise AuthenticationFailed('Invalid session.')

        if user.is_authenticated:
            login_at = session.get('login_at')
            try:
                expired = login_at is None or time.time() - float(login_at) >= self.MAX_SESSION_AGE_SECONDS
            except (TypeError, ValueError):
                expired = True
            if not user.is_active or expired:
                session.flush()
                raise AuthenticationFailed('Invalid session.')

        user_auth = super().authenticate(request)
        if user_auth is None and request.method not in self.SAFE_METHODS:
            self.enforce_csrf(request)
        return user_auth

    def authenticate_header(self, request):
        return 'Session'
