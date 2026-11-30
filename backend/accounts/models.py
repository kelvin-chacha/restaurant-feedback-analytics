"""Custom user model with email login."""
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    """Manager that uses email as the login field."""

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email is required')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', User.MANAGER)
        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    """User with email login and role-based access."""

    MANAGER = 'MANAGER'
    WAITER = 'WAITER'
    ROLE_CHOICES = [(MANAGER, 'Manager'), (WAITER, 'Waiter')]

    username = None  # Remove username field
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=255)
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default=WAITER)
    must_change_password = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    reset_otp_hash = models.CharField(max_length=128, blank=True)
    reset_otp_expires = models.DateTimeField(null=True, blank=True)
    reset_otp_attempts = models.PositiveSmallIntegerField(default=0)
    reset_otp_verified = models.BooleanField(default=False)
    failed_logins = models.PositiveIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['full_name']

    objects = UserManager()

    def __str__(self):
        return f'{self.full_name} <{self.email}>'

    class Meta:
        verbose_name = 'User'
        verbose_name_plural = 'Users'
