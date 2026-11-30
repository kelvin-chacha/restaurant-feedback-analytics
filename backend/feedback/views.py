"""Feedback API views with dashboard and reports."""
import csv
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import (
    Count, Avg, Q, F, ExpressionWrapper, DurationField,
    FloatField
)
from django.db.models.functions import TruncMonth
from django.utils import timezone
from django.http import HttpResponse

from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from accounts.emails import send_email
from accounts.permissions import IsManager, IsWaiterOrManager, NotMustChangePassword
from .models import Feedback
from .serializers import (
    ContactMessageSerializer, FeedbackSerializer, PublicFeedbackSerializer,
    WaiterFeedbackCreateSerializer, FeedbackUpdateSerializer, ReportFilterSerializer,
)


class PublicFeedbackThrottle(AnonRateThrottle):
    scope = 'public_feedback'


class PublicContactThrottle(AnonRateThrottle):
    scope = 'public_contact'


@api_view(['POST'])
@permission_classes([IsAuthenticated, NotMustChangePassword])
@throttle_classes([PublicContactThrottle])
def public_contact_view(request):
    serializer = ContactMessageSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    message = serializer.validated_data
    body = (
        f"Name: {message['full_name']}\n"
        f"Email: {message['email']}\n"
        f"Subject: {message.get('subject') or '(not provided)'}\n\n"
        f"{message['message']}"
    )
    if not send_email(settings.DEFAULT_FROM_EMAIL, 'Restaurant contact form message', body):
        return Response(
            {'detail': 'Unable to send your message right now. Please try again later.'},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response({'detail': 'Thank you. Your message has been sent.'}, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([PublicFeedbackThrottle])
def public_feedback_view(request):
    """Public endpoint - anyone can submit, source forced to WEBSITE."""
    serializer = PublicFeedbackSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response({'detail': 'Thank you for your feedback!'}, status=status.HTTP_201_CREATED)


class FeedbackListCreateView(generics.ListCreateAPIView):
    """Waiter and manager: list all feedback, create waiter-recorded feedback."""
    permission_classes = [IsAuthenticated, NotMustChangePassword, IsWaiterOrManager]

    def get_queryset(self):
        return Feedback.objects.select_related('recorded_by').all()

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return WaiterFeedbackCreateSerializer
        return FeedbackSerializer

    def create(self, request, *args, **kwargs):
        serializer = WaiterFeedbackCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(FeedbackSerializer(instance).data, status=status.HTTP_201_CREATED)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsWaiterOrManager])
def feedback_update_view(request, pk):
    """Update complaint status and action_taken with version conflict detection."""
    try:
        feedback = Feedback.objects.get(pk=pk)
    except Feedback.DoesNotExist:
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
    if feedback.feedback_type != Feedback.COMPLAINT:
        return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    serializer = FeedbackUpdateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    client_version = serializer.validated_data.get('version')

    with transaction.atomic():
        # Lock the row
        locked = Feedback.objects.select_for_update().get(pk=pk)
        if locked.feedback_type != Feedback.COMPLAINT:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        if locked.version != client_version:
            return Response(
                {'detail': 'Conflict: the record was modified by someone else. Please refresh.'},
                status=status.HTTP_409_CONFLICT,
            )
        # Apply update
        if 'status' in serializer.validated_data:
            locked.status = serializer.validated_data['status']
        if 'action_taken' in serializer.validated_data:
            locked.action_taken = serializer.validated_data['action_taken']
        locked.version += 1
        locked.save()

    return Response(FeedbackSerializer(locked).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsManager])
def dashboard_view(request):
    """Aggregated stats for the manager dashboard."""
    qs = Feedback.objects.all()

    total_feedback = qs.filter(feedback_type='FEEDBACK').count()
    total_complaints = qs.filter(feedback_type='COMPLAINT').count()
    open_complaints = qs.filter(feedback_type='COMPLAINT', status='OPEN').count()
    avg_rating = qs.aggregate(avg=Avg('rating'))['avg'] or 0
    satisfied = qs.filter(rating__gte=4).count()
    total_with_rating = qs.count()
    satisfaction_pct = (satisfied / total_with_rating * 100) if total_with_rating else 0

    # Complaints per category
    complaints_by_category = list(
        qs.filter(feedback_type='COMPLAINT')
        .values('category')
        .annotate(count=Count('id'))
        .order_by('-count')
    )

    # Records per month (last 6 months)
    six_months_ago = timezone.now() - timedelta(days=180)
    monthly = list(
        qs.filter(created_at__gte=six_months_ago)
        .annotate(month=TruncMonth('created_at'))
        .values('month')
        .annotate(count=Count('id'), avg_rating=Avg('rating'))
        .order_by('month')
    )
    # Format month as string
    for m in monthly:
        m['month'] = m['month'].strftime('%Y-%m') if m['month'] else None

    # Complaints by status
    complaints_by_status = list(
        qs.filter(feedback_type='COMPLAINT')
        .values('status')
        .annotate(count=Count('id'))
    )

    # Average resolution time in hours
    resolved = qs.filter(feedback_type='COMPLAINT', status='RESOLVED', resolved_at__isnull=False)
    avg_resolution = resolved.aggregate(
        avg_hours=Avg(
            ExpressionWrapper(F('resolved_at') - F('created_at'), output_field=DurationField())
        )
    )['avg_hours']
    avg_resolution_hours = avg_resolution.total_seconds() / 3600 if avg_resolution else 0

    return Response({
        'total_feedback': total_feedback,
        'total_complaints': total_complaints,
        'open_complaints': open_complaints,
        'avg_rating': round(float(avg_rating), 2),
        'satisfaction_pct': round(satisfaction_pct, 1),
        'complaints_by_category': complaints_by_category,
        'monthly_data': monthly,
        'complaints_by_status': complaints_by_status,
        'avg_resolution_hours': round(avg_resolution_hours, 1),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsManager])
def reports_view(request):
    """Filtered report with pagination."""
    qs = Feedback.objects.select_related('recorded_by').all()
    qs = _apply_report_filters(request, qs)
    # Paginate
    from rest_framework.pagination import PageNumberPagination
    paginator = PageNumberPagination()
    paginator.page_size = 20
    page = paginator.paginate_queryset(qs, request)
    return paginator.get_paginated_response(FeedbackSerializer(page, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsManager])
def reports_export_view(request):
    """Export filtered report as CSV."""
    qs = Feedback.objects.select_related('recorded_by').all()
    qs = _apply_report_filters(request, qs)

    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = 'attachment; filename="feedback_report.csv"'
    writer = csv.writer(response)
    writer.writerow(['ID', 'Type', 'Category', 'Description', 'Rating', 'Source',
                     'Customer Name', 'Recorded By', 'Status', 'Action Taken',
                     'Version', 'Created At', 'Updated At', 'Resolved At'])
    for f in qs:
        writer.writerow([_safe_csv_cell(value) for value in [
            f.id, f.feedback_type, f.category, f.description, f.rating,
            f.source, f.customer_name,
            f.recorded_by.full_name if f.recorded_by else '',
            f.status, f.action_taken, f.version,
            f.created_at.strftime('%Y-%m-%d %H:%M'),
            f.updated_at.strftime('%Y-%m-%d %H:%M'),
            f.resolved_at.strftime('%Y-%m-%d %H:%M') if f.resolved_at else '',
        ]])
    return response


def _apply_report_filters(request, qs):
    """Apply query param filters to a feedback queryset."""
    serializer = ReportFilterSerializer(data=request.query_params)
    serializer.is_valid(raise_exception=True)
    filters = serializer.validated_data
    if filters.get('date_from'):
        qs = qs.filter(created_at__date__gte=filters['date_from'])
    if filters.get('date_to'):
        qs = qs.filter(created_at__date__lte=filters['date_to'])
    if filters.get('category'):
        qs = qs.filter(category=filters['category'])
    if filters.get('status'):
        qs = qs.filter(status=filters['status'])
    if filters.get('feedback_type'):
        qs = qs.filter(feedback_type=filters['feedback_type'])
    if filters.get('source'):
        qs = qs.filter(source=filters['source'])
    return qs


def _safe_csv_cell(value):
    cell = '' if value is None else str(value)
    if cell.startswith(('=', '+', '-', '@')):
        return f"'{cell}"
    return cell
