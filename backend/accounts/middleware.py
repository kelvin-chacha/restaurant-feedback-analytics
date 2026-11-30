"""Prevent forced-password-change users from bypassing the API through admin."""
from django.conf import settings
from django.http import HttpResponseForbidden


class MustChangePasswordAdminMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        admin_prefix = f'/{settings.ADMIN_URL}'
        admin_logout = f'{admin_prefix}logout/'
        user = getattr(request, 'user', None)
        if (
            request.path_info.startswith(admin_prefix)
            and request.path_info != admin_logout
            and user
            and user.is_authenticated
            and user.must_change_password
        ):
            return HttpResponseForbidden('Change your password before accessing this resource.')
        return self.get_response(request)
