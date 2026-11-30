"""Custom DRF permissions for role-based access."""
from rest_framework.permissions import BasePermission


class IsManager(BasePermission):
    """Allow only users with MANAGER role."""
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == 'MANAGER'
        )


class IsWaiterOrManager(BasePermission):
    """Allow waiters and managers."""
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role in ('WAITER', 'MANAGER')
        )


class NotMustChangePassword(BasePermission):
    """Reject requests if user must change password first."""
    message = 'You must change your password before accessing this resource.'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return True  # Let auth handle unauthenticated
        return not request.user.must_change_password
