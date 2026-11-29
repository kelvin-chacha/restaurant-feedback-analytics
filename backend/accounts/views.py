"""Auth and user management views."""
import secrets
import string
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.contrib.auth.tokens import default_token_generator
from django.conf import settings
from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle

from .models import User
from .serializers import (
    LoginSerializer, UserSerializer, CreateWaiterSerializer,
    ChangePasswordSerializer, ForgotPasswordSerializer, ResetPasswordSerializer,
    UpdateUserSerializer,
)
from .permissions import IsManager, IsWaiterOrManager, NotMustChangePassword
from .emails import send_email


class LoginThrottle(AnonRateThrottle):
    scope = 'login'


class ForgotPasswordThrottle(AnonRateThrottle):
    scope = 'forgot_password'


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginThrottle])
def login_view(request):
    """Authenticate and return a token."""
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.validated_data['user']
    token, _ = Token.objects.get_or_create(user=user)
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
    """Send a password reset link. Always returns the same message."""
    serializer = ForgotPasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    email = serializer.validated_data['email']
    try:
        user = User.objects.get(email=email, is_active=True)
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        reset_url = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
        send_email(
            to_email=email,
            subject='Password Reset Request',
            body=f'Click the link to reset your password:\n\n{reset_url}\n\nThis link expires in 24 hours.',
        )
    except User.DoesNotExist:
        pass  # Do not reveal whether email exists
    return Response({'detail': 'If the email is registered, a reset link has been sent.'})


@api_view(['POST'])
@permission_classes([AllowAny])
def reset_password_view(request):
    """Reset password using the token from the email."""
    serializer = ResetPasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        uid = force_str(urlsafe_base64_decode(serializer.validated_data['uid']))
        user = User.objects.get(pk=uid)
    except (User.DoesNotExist, ValueError, TypeError):
        return Response({'detail': 'Invalid link.'}, status=status.HTTP_400_BAD_REQUEST)
    if not default_token_generator.check_token(user, serializer.validated_data['token']):
        return Response({'detail': 'Link is invalid or expired.'}, status=status.HTTP_400_BAD_REQUEST)
    user.set_password(serializer.validated_data['new_password'])
    user.must_change_password = False
    user.save()
    return Response({'detail': 'Password reset successfully.'})


class UsersListCreateView(generics.ListCreateAPIView):
    """Manager only: list all users and create waiters."""
    permission_classes = [IsAuthenticated, IsManager]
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
@permission_classes([IsAuthenticated, IsManager])
def update_user_view(request, pk):
    """Activate or deactivate a user. Manager cannot deactivate himself."""
    try:
        user = User.objects.get(pk=pk)
    except User.DoesNotExist:
        return Response({'detail': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)
    if user == request.user and not request.data.get('is_active', True):
        return Response({'detail': 'You cannot deactivate your own account.'}, status=status.HTTP_400_BAD_REQUEST)
    serializer = UpdateUserSerializer(user, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(UserSerializer(user).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsManager])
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
