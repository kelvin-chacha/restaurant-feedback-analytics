"""Auth and user management views."""
import secrets
import string
import hashlib
import re
from datetime import timedelta
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core import signing
from django.db import transaction
from django.utils import timezone
from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from rest_framework.throttling import AnonRateThrottle

from .models import User
from .serializers import (
    LoginSerializer, UserSerializer, CreateWaiterSerializer,
    ChangePasswordSerializer, ForgotPasswordSerializer, VerifyOTPSerializer,
    ResetPasswordSerializer,
    UpdateUserSerializer,
)
from .permissions import IsManager, IsWaiterOrManager, NotMustChangePassword
from .emails import send_email
from .authentication import TOKEN_MAX_AGE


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


def _login_cache_keys(email):
    normalized_email = re.sub(
        r'[\x00-\x1f\x7f-\x9f]',
        '',
        email,
    ).strip().lower() if isinstance(email, str) else ''
    email_hash = hashlib.sha256(normalized_email.encode('utf-8')).hexdigest()
    return (
        f'login-failures:{email_hash}',
        f'login-lockout:{email_hash}',
    )


def _record_failed_login(email):
    failures_key, lockout_key = _login_cache_keys(email)
    if not cache.add(failures_key, 1, timeout=LOGIN_LOCKOUT_SECONDS):
        try:
            failures = cache.incr(failures_key)
        except ValueError:
            cache.set(failures_key, 1, timeout=LOGIN_LOCKOUT_SECONDS)
            failures = 1
    else:
        failures = 1
    if failures >= LOGIN_FAILURE_LIMIT:
        cache.set(lockout_key, True, timeout=LOGIN_LOCKOUT_SECONDS)


def _clear_login_failures(email):
    failures_key, lockout_key = _login_cache_keys(email)
    cache.delete(failures_key)
    cache.delete(lockout_key)


def _clear_reset_otp(user):
    user.reset_otp_hash = ''
    user.reset_otp_expires = None
    user.reset_otp_attempts = 0
    user.reset_otp_verified = False


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def login_view(request):
    """Authenticate and return a token."""
    submitted_email = request.data.get('email', '') if hasattr(request.data, 'get') else ''
    _, lockout_key = _login_cache_keys(submitted_email)
    if cache.get(lockout_key):
        return Response({'detail': LOGIN_GENERIC_ERROR}, status=status.HTTP_401_UNAUTHORIZED)

    serializer = LoginSerializer(data=request.data)
    if not serializer.is_valid():
        _record_failed_login(submitted_email)
        return Response({'detail': LOGIN_GENERIC_ERROR}, status=status.HTTP_401_UNAUTHORIZED)

    user = serializer.validated_data['user']
    _clear_login_failures(submitted_email)
    token = Token.objects.filter(user=user).first()
    if token and token.created <= timezone.now() - TOKEN_MAX_AGE:
        token.delete()
        token = None
    if token is None:
        token = Token.objects.create(user=user)
    return Response({
        'token': token.key,
        'user': UserSerializer(user).data,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """Delete the user's token."""
    request.user.auth_token.delete()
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
    # Refresh token
    user.auth_token.delete()
    token, _ = Token.objects.get_or_create(user=user)
    return Response({'detail': 'Password changed.', 'token': token.key})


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
        Token.objects.filter(user=user).delete()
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
            subject='Your Waiter Account',
            body=f'Hello {user.full_name},\n\nYour account has been created.\nEmail: {user.email}\nTemporary Password: {temp_password}\n\nPlease change your password on first login.',
        )
        return Response({
            'user': UserSerializer(user).data,
            'temp_password': temp_password,
        }, status=status.HTTP_201_CREATED)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsManager])
def update_user_view(request, pk):
    """Activate or deactivate a user. Manager cannot deactivate himself."""
    try:
        user = User.objects.get(pk=pk)
    except User.DoesNotExist:
        return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)
    serializer = UpdateUserSerializer(user, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    if user == request.user and serializer.validated_data.get('is_active') is False:
        return Response({'detail': 'You cannot deactivate your own account.'}, status=status.HTTP_400_BAD_REQUEST)
    serializer.save()
    if not user.is_active:
        Token.objects.filter(user=user).delete()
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
