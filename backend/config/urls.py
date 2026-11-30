"""Main URL configuration."""
from django.contrib import admin
from django.conf import settings
from django.urls import path, include

urlpatterns = [
    path(settings.ADMIN_URL, admin.site.urls),
    path('api/auth/', include('accounts.urls')),
    path('api/', include('feedback.urls')),
]
