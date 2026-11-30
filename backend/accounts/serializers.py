"""Serializers for accounts."""
import re

from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from .models import User

CONTROL_CHARACTERS = re.compile(r'[\x00-\x1f\x7f-\x9f]')


class StripControlCharactersMixin:
    def to_internal_value(self, data):
        value = super().to_internal_value(data)
        return CONTROL_CHARACTERS.sub('', value)


class SafeCharField(StripControlCharactersMixin, serializers.CharField):
    pass


class SafeEmailField(StripControlCharactersMixin, serializers.EmailField):
    pass


class LoginSerializer(serializers.Serializer):
    email = SafeEmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, data):
        user = authenticate(username=data['email'], password=data['password'])
        if not user:
            raise serializers.ValidationError('Invalid email or password.')
        data['user'] = user
        return data


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'email', 'full_name', 'role', 'must_change_password', 'is_active', 'created_at']
        read_only_fields = ['id', 'email', 'role', 'must_change_password', 'created_at']


class CreateWaiterSerializer(serializers.ModelSerializer):
    full_name = SafeCharField(max_length=100)
    email = SafeEmailField()
    role = serializers.ChoiceField(choices=User.ROLE_CHOICES, required=False, default=User.WAITER)

    class Meta:
        model = User
        fields = ['full_name', 'email', 'role']

    def create(self, validated_data):
        import secrets
        import string
        # Generate a random temporary password
        alphabet = string.ascii_letters + string.digits
        temp_password = ''.join(secrets.choice(alphabet) for _ in range(12))
        user = User.objects.create_user(
            email=validated_data['email'],
            full_name=validated_data['full_name'],
            password=temp_password,
            role=validated_data['role'],
            must_change_password=True,
        )
        # Attach temp password so the view can return/email it
        user._temp_password = temp_password
        return user


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, required=False)
    old_password = serializers.CharField(write_only=True, required=False)
    new_password = serializers.CharField(write_only=True)

    def validate_new_password(self, value):
        try:
            validate_password(value, user=self.context['request'].user)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages) from error
        return value

    def validate(self, data):
        user = self.context['request'].user
        current_password = data.get('current_password') or data.get('old_password')
        if not current_password:
            raise serializers.ValidationError({'current_password': 'This field is required.'})
        if not user.check_password(current_password):
            raise serializers.ValidationError({'current_password': 'Invalid credentials.'})
        return data


class ForgotPasswordSerializer(serializers.Serializer):
    email = SafeEmailField()


class VerifyOTPSerializer(serializers.Serializer):
    email = SafeEmailField()
    otp = SafeCharField(max_length=64)


class ResetPasswordSerializer(serializers.Serializer):
    email = SafeEmailField()
    token = SafeCharField()
    new_password = serializers.CharField(write_only=True)


class UpdateUserSerializer(serializers.ModelSerializer):
    """Partial update for activation and staff role."""
    class Meta:
        model = User
        fields = ['is_active', 'role']
