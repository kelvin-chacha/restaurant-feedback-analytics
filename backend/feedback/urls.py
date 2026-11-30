"""Feedback URL patterns."""
from django.urls import path
from . import views
from accounts.views import UsersListCreateView, update_user_view, reset_user_password_view

urlpatterns = [
    path('contact/', views.public_contact_view, name='public-contact'),
    path('public/feedback/', views.public_feedback_view, name='public-feedback'),
    path('feedback/', views.FeedbackListCreateView.as_view(), name='feedback-list'),
    path('feedback/<int:pk>/', views.feedback_update_view, name='feedback-update'),
    path('dashboard/', views.dashboard_view, name='dashboard'),
    path('reports/', views.reports_view, name='reports'),
    path('reports/export/', views.reports_export_view, name='reports-export'),
    path('users/', UsersListCreateView.as_view(), name='users-list'),
    path('users/<int:pk>/', update_user_view, name='user-update'),
    path('users/<int:pk>/reset-password/', reset_user_password_view, name='user-reset-password'),
]
