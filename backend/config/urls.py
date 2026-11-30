"""Main URL configuration."""
from django.contrib import admin
from django.conf import settings
from django.urls import path, include
from feedback.views import health_view

urlpatterns = [
    path(settings.ADMIN_URL, admin.site.urls),
    path('api/health/', health_view, name='health'),
    path('api/auth/', include('accounts.urls')),
    path('api/', include('feedback.urls')),
]
