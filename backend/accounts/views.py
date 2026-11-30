"""Auth and user management views."""
import secrets
import string
import hashlib
import time
from datetime import timedelta
from django.contrib.auth import login as auth_login, logout as auth_logout, update_session_auth_hash
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core import signing
from django.db import transaction
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from django.utils import timezone
from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from .models import User
from feedback.models import Feedback
from .serializers import (
    LoginSerializer, UserSerializer, CreateWaiterSerializer,
    ChangePasswordSerializer, ForgotPasswordSerializer, VerifyOTPSerializer,
    ResetPasswordSerializer,
    UpdateUserSerializer,
)
from .permissions import IsManager, IsWaiterOrManager, NotMustChangePassword
from .emails import send_email


class LoginThrottle(AnonRateThrottle):
    scope = 'login'


class ForgotPasswordThrottle(AnonRateThrottle):
    scope = 'forgot_password'


PASSWORD_RESET_SIGNING_SALT = 'accounts.password_reset'
PASSWORD_RESET_TOKEN_MAX_AGE = 10 * 60
PASSWORD_RESET_OTP_MAX_ATTEMPTS = 5
PASSWORD_RESET_GENERIC_ERROR = 'Invalid or expired reset code.'
LOGIN_FAILURE_LIMIT = 5
LOGIN_LOCKOUT_SECONDS = 15 * 60
LOGIN_GENERIC_ERROR = 'Invalid email or password.'


def _clear_reset_otp(user):
    user.reset_otp_hash = ''
    user.reset_otp_expires = None
    user.reset_otp_attempts = 0
    user.reset_otp_verified = False


@api_view(['GET'])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf_view(request):
    return Response({'detail': 'CSRF cookie set.'})


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def login_view(request):
    """Authenticate and create a cookie session."""
    submitted_email = request.data.get('email', '') if hasattr(request.data, 'get') else ''
    email = submitted_email.strip() if isinstance(submitted_email, str) else ''
    user = None
    if email and '\x00' not in email:
        user = User.objects.filter(email__iexact=email).first()

    if user:
        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=user.pk)
            now = timezone.now()
            if not user.is_active or (user.locked_until and user.locked_until > now):
                return Response({'detail': LOGIN_GENERIC_ERROR}, status=status.HTTP_401_UNAUTHORIZED)
            if user.locked_until:
                user.failed_logins = 0
                user.locked_until = None
                user.save(update_fields=['failed_logins', 'locked_until'])

    serializer = LoginSerializer(data=request.data)
    if not serializer.is_valid():
        if user and user.is_active:
            with transaction.atomic():
                user = User.objects.select_for_update().get(pk=user.pk)
                now = timezone.now()
                if user.locked_until and user.locked_until > now:
                    return Response({'detail': LOGIN_GENERIC_ERROR}, status=status.HTTP_401_UNAUTHORIZED)
                user.failed_logins += 1
                if user.failed_logins >= LOGIN_FAILURE_LIMIT:
                    user.locked_until = now + timedelta(seconds=LOGIN_LOCKOUT_SECONDS)
                user.save(update_fields=['failed_logins', 'locked_until'])
        return Response({'detail': LOGIN_GENERIC_ERROR}, status=status.HTTP_401_UNAUTHORIZED)

    authenticated_user = serializer.validated_data['user']
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=authenticated_user.pk)
        now = timezone.now()
        if not user.is_active or (user.locked_until and user.locked_until > now):
            return Response({'detail': LOGIN_GENERIC_ERROR}, status=status.HTTP_401_UNAUTHORIZED)
        user.failed_logins = 0
        user.locked_until = None
        user.save(update_fields=['failed_logins', 'locked_until'])

    auth_login(request._request, user)
    request.session['login_at'] = time.time()
    return Response({
        'user': UserSerializer(user).data,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """End the user's cookie session."""
    auth_logout(request._request)
    return Response({'detail': 'Logged out successfully.'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me_view(request):
    """Return current user info."""
    return Response(UserSerializer(request.user).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def change_password_view(request):
    """Change password and clear must_change_password flag."""
    serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
    serializer.is_valid(raise_exception=True)
    user = request.user
    user.set_password(serializer.validated_data['new_password'])
    user.must_change_password = False
    user.save()
    update_session_auth_hash(request._request, user)
    return Response({'detail': 'Password changed.'})


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([ForgotPasswordThrottle])
def forgot_password_view(request):
    """Email a short-lived OTP without revealing whether an account exists."""
    serializer = ForgotPasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    email = serializer.validated_data['email'].strip()
    email_key = hashlib.sha256(email.lower().encode('utf-8')).hexdigest()
    if cache.add(f'password-reset-otp:{email_key}', True, timeout=60):
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            otp = f'{secrets.randbelow(1_000_000):06d}'
            user.reset_otp_hash = make_password(otp)
            user.reset_otp_expires = timezone.now() + timedelta(minutes=10)
            user.reset_otp_attempts = 0
            user.reset_otp_verified = False
            user.save(update_fields=[
                'reset_otp_hash',
                'reset_otp_expires',
                'reset_otp_attempts',
                'reset_otp_verified',
            ])
            send_email(
                to_email=user.email,
                subject='Your password reset code',
                body=f'Your password reset code is {otp}.\n\nThis code expires in 10 minutes.',
            )
    return Response({'detail': 'If the email is registered, a reset code has been sent.'})


@api_view(['POST'])
@permission_classes([AllowAny])
def verify_otp_view(request):
    """Verify an emailed code and issue a short-lived signed reset token."""
    serializer = VerifyOTPSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    email = serializer.validated_data['email'].strip()
    otp = serializer.validated_data['otp']

    with transaction.atomic():
        user = User.objects.select_for_update().filter(email__iexact=email, is_active=True).first()
        if not user or not user.reset_otp_hash or not user.reset_otp_expires:
            return Response({'detail': PASSWORD_RESET_GENERIC_ERROR}, status=status.HTTP_400_BAD_REQUEST)
        if user.reset_otp_expires <= timezone.now() or user.reset_otp_attempts >= PASSWORD_RESET_OTP_MAX_ATTEMPTS:
            _clear_reset_otp(user)
            user.save(update_fields=[
                'reset_otp_hash',
                'reset_otp_expires',
                'reset_otp_attempts',
                'reset_otp_verified',
            ])
            return Response({'detail': PASSWORD_RESET_GENERIC_ERROR}, status=status.HTTP_400_BAD_REQUEST)
        if user.reset_otp_verified or not check_password(otp, user.reset_otp_hash):
            if not user.reset_otp_verified:
                user.reset_otp_attempts += 1
                if user.reset_otp_attempts >= PASSWORD_RESET_OTP_MAX_ATTEMPTS:
                    _clear_reset_otp(user)
                    user.save(update_fields=[
                        'reset_otp_hash',
                        'reset_otp_expires',
                        'reset_otp_attempts',
                        'reset_otp_verified',
                    ])
                else:
                    user.save(update_fields=['reset_otp_attempts'])
            return Response({'detail': PASSWORD_RESET_GENERIC_ERROR}, status=status.HTTP_400_BAD_REQUEST)

        user.reset_otp_verified = True
        user.save(update_fields=['reset_otp_verified'])
        token = signing.dumps(
            {'user_id': user.pk, 'purpose': 'password_reset'},
            salt=PASSWORD_RESET_SIGNING_SALT,
        )
    return Response({'token': token})


@api_view(['POST'])
@permission_classes([AllowAny])
def reset_password_view(request):
    """Set a new password once using a verified OTP's signed token."""
    serializer = ResetPasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    payload = serializer.validated_data
    try:
        token_data = signing.loads(
            payload['token'],
            salt=PASSWORD_RESET_SIGNING_SALT,
            max_age=PASSWORD_RESET_TOKEN_MAX_AGE,
        )
    except signing.BadSignature:
        return Response(
            {'detail': 'Invalid or expired password reset request.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not isinstance(token_data, dict) or token_data.get('purpose') != 'password_reset':
        return Response(
            {'detail': 'Invalid or expired password reset request.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        user = User.objects.select_for_update().filter(
            pk=token_data.get('user_id'),
            email__iexact=payload['email'].strip(),
            is_active=True,
        ).first()
        if not user or not user.reset_otp_verified:
            return Response(
                {'detail': 'Invalid or expired password reset request.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_password(payload['new_password'], user=user)
        except DjangoValidationError as error:
            raise ValidationError({'new_password': error.messages}) from error

        user.set_password(payload['new_password'])
        user.must_change_password = False
        _clear_reset_otp(user)
        user.save()
        if request.user.is_authenticated and request.user.pk == user.pk:
            update_session_auth_hash(request._request, user)
    return Response({'detail': 'Password reset successfully.'})


class UsersListCreateView(generics.ListCreateAPIView):
    """Manager only: list all users and create waiters."""
    permission_classes = [IsAuthenticated, NotMustChangePassword, IsManager]
    serializer_class = UserSerializer
    queryset = User.objects.all().order_by('full_name')

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CreateWaiterSerializer
        return UserSerializer

    def create(self, request, *args, **kwargs):
        serializer = CreateWaiterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        temp_password = user._temp_password
        # Send email with credentials
        send_email(
            to_email=user.email,
            subject='Your Restaurant Account',
            body=f'Hello {user.full_name},\n\nYour account has been created.\nEmail: {user.email}\nTemporary Password: {temp_password}\n\nPlease change your password on first login.',
        )
        return Response({
            'user': UserSerializer(user).data,
            'temp_password': temp_password,
        }, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsManager])
def update_user_view(request, pk):
    """Change a user's access or remove the account while preserving feedback."""
    with transaction.atomic():
        active_manager_ids = list(
            User.objects.select_for_update()
            .filter(role=User.MANAGER, is_active=True)
            .values_list('pk', flat=True)
        )
        try:
            user = User.objects.select_for_update().get(pk=pk)
        except User.DoesNotExist:
            return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'DELETE':
            if user.pk == request.user.pk:
                return Response(
                    {'detail': 'You cannot delete your own account.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if user.role == User.MANAGER and user.is_active and len(active_manager_ids) <= 1:
                return Response(
                    {'detail': 'The last active manager cannot be deleted.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            Feedback.objects.filter(recorded_by=user).update(
                recorded_by=None,
                recorded_by_name=user.full_name,
            )
            user.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)

        serializer = UpdateUserSerializer(user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        next_role = serializer.validated_data.get('role', user.role)
        next_active = serializer.validated_data.get('is_active', user.is_active)
        changing_manager_access = (
            user.role == User.MANAGER
            and user.is_active
            and (next_role != User.MANAGER or not next_active)
        )
        if user.pk == request.user.pk and changing_manager_access:
            return Response(
                {'detail': 'You cannot deactivate or demote your own account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if changing_manager_access and len(active_manager_ids) <= 1:
            return Response(
                {'detail': 'The last active manager cannot be deactivated or demoted.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer.save()
    return Response(UserSerializer(user).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsManager])
def reset_user_password_view(request, pk):
    """Generate a new temporary password for a waiter."""
    try:
        user = User.objects.get(pk=pk)
    except User.DoesNotExist:
        return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)
    alphabet = string.ascii_letters + string.digits
    temp_password = ''.join(secrets.choice(alphabet) for _ in range(12))
    user.set_password(temp_password)
    user.must_change_password = True
    user.save()
    send_email(
        to_email=user.email,
        subject='Password Reset by Manager',
        body=f'Hello {user.full_name},\n\nYour password has been reset.\nNew Temporary Password: {temp_password}\n\nPlease change it on next login.',
    )
    return Response({'temp_password': temp_password})
