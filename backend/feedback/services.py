"""Aggregated feedback analytics services."""
from datetime import timedelta

from django.core.cache import cache
from django.db.models import Avg, Count, DurationField, ExpressionWrapper, F, Q
from django.db.models.functions import TruncMonth
from django.utils import timezone

from .models import Feedback


DASHBOARD_CACHE_KEY = 'feedback:dashboard'


def get_dashboard_data():
    cached = cache.get(DASHBOARD_CACHE_KEY)
    if cached is not None:
        return cached

    feedback = Feedback.objects.all()
    totals = feedback.aggregate(
        total_feedback=Count('id', filter=Q(feedback_type=Feedback.FEEDBACK)),
        total_complaints=Count('id', filter=Q(feedback_type=Feedback.COMPLAINT)),
        open_complaints=Count(
            'id',
            filter=Q(feedback_type=Feedback.COMPLAINT, status=Feedback.OPEN),
        ),
        avg_rating=Avg('rating'),
        satisfied=Count('id', filter=Q(rating__gte=4)),
        total_with_rating=Count('rating'),
    )
    complaints_by_category = list(
        feedback.filter(feedback_type=Feedback.COMPLAINT)
        .values('category')
        .annotate(count=Count('id'))
        .order_by('-count')
    )
    monthly = list(
        feedback.filter(created_at__gte=timezone.now() - timedelta(days=180))
        .annotate(month=TruncMonth('created_at'))
        .values('month')
        .annotate(count=Count('id'), avg_rating=Avg('rating'))
        .order_by('month')
    )
    for row in monthly:
        row['month'] = row['month'].strftime('%Y-%m') if row['month'] else None

    complaints_by_status = list(
        feedback.filter(feedback_type=Feedback.COMPLAINT)
        .values('status')
        .annotate(count=Count('id'))
    )
    average_resolution = feedback.filter(
        feedback_type=Feedback.COMPLAINT,
        status=Feedback.RESOLVED,
        resolved_at__isnull=False,
    ).aggregate(
        avg_hours=Avg(
            ExpressionWrapper(
                F('resolved_at') - F('created_at'),
                output_field=DurationField(),
            )
        )
    )['avg_hours']
    rated_count = totals['total_with_rating']
    result = {
        'total_feedback': totals['total_feedback'],
        'total_complaints': totals['total_complaints'],
        'open_complaints': totals['open_complaints'],
        'avg_rating': round(float(totals['avg_rating'] or 0), 2),
        'satisfaction_pct': round(
            totals['satisfied'] / rated_count * 100 if rated_count else 0,
            1,
        ),
        'complaints_by_category': complaints_by_category,
        'monthly_data': monthly,
        'complaints_by_status': complaints_by_status,
        'avg_resolution_hours': round(
            average_resolution.total_seconds() / 3600 if average_resolution else 0,
            1,
        ),
    }
    cache.set(DASHBOARD_CACHE_KEY, result, timeout=60)
    return result


def clear_dashboard_cache():
    cache.delete(DASHBOARD_CACHE_KEY)
