"""Admin for feedback."""
from django.contrib import admin
from .models import Feedback


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    list_display = ['feedback_type', 'category', 'rating', 'source', 'status', 'created_at']
    list_filter = ['feedback_type', 'category', 'status', 'source']
    search_fields = ['description', 'customer_name']
    readonly_fields = ['version', 'created_at', 'updated_at', 'resolved_at']
