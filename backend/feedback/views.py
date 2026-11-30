"""Feedback API views with dashboard and reports."""
import csv

from django.conf import settings
from django.db import connection, transaction
from django.http import StreamingHttpResponse

from rest_framework import status, generics
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.pagination import PageNumberPagination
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
from .services import clear_dashboard_cache, get_dashboard_data


class StandardPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


FEEDBACK_LIST_FIELDS = (
    'id', 'feedback_type', 'category', 'description', 'rating', 'source',
    'customer_name', 'recorded_by', 'recorded_by__full_name', 'recorded_by_name',
    'status', 'action_taken', 'version', 'created_at', 'updated_at', 'resolved_at',
)


def _feedback_queryset():
    return Feedback.objects.select_related('recorded_by').only(*FEEDBACK_LIST_FIELDS)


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
    transaction.on_commit(clear_dashboard_cache)
    return Response({'detail': 'Thank you for your feedback!'}, status=status.HTTP_201_CREATED)


class FeedbackListCreateView(generics.ListCreateAPIView):
    """Waiter and manager: list all feedback, create waiter-recorded feedback."""
    permission_classes = [IsAuthenticated, NotMustChangePassword, IsWaiterOrManager]
    pagination_class = StandardPagination

    def get_queryset(self):
        return _feedback_queryset()

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return WaiterFeedbackCreateSerializer
        return FeedbackSerializer

    def create(self, request, *args, **kwargs):
        serializer = WaiterFeedbackCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        transaction.on_commit(clear_dashboard_cache)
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
        transaction.on_commit(clear_dashboard_cache)

    return Response(FeedbackSerializer(locked).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsManager])
def dashboard_view(request):
    """Aggregated stats for the manager dashboard."""
    return Response(get_dashboard_data())


@api_view(['GET'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsManager])
def reports_view(request):
    """Filtered report with pagination."""
    qs = _feedback_queryset()
    qs = _apply_report_filters(request, qs)
    paginator = StandardPagination()
    page = paginator.paginate_queryset(qs, request)
    return paginator.get_paginated_response(FeedbackSerializer(page, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated, NotMustChangePassword, IsManager])
def reports_export_view(request):
    """Export filtered report as CSV."""
    qs = _feedback_queryset()
    qs = _apply_report_filters(request, qs)

    response = StreamingHttpResponse(_stream_csv(qs), content_type='text/csv')
    response['Content-Disposition'] = 'attachment; filename="feedback_report.csv"'
    return response


def _stream_csv(queryset):
    writer = csv.writer(_CsvEcho())
    yield writer.writerow([
        'ID', 'Type', 'Category', 'Description', 'Rating', 'Source',
        'Customer Name', 'Recorded By', 'Status', 'Action Taken',
        'Version', 'Created At', 'Updated At', 'Resolved At',
    ])
    for feedback in queryset.iterator(chunk_size=2000):
        yield writer.writerow([_safe_csv_cell(value) for value in [
            feedback.id, feedback.feedback_type, feedback.category,
            feedback.description, feedback.rating, feedback.source,
            feedback.customer_name,
            feedback.recorded_by.full_name if feedback.recorded_by else feedback.recorded_by_name,
            feedback.status, feedback.action_taken, feedback.version,
            feedback.created_at.strftime('%Y-%m-%d %H:%M'),
            feedback.updated_at.strftime('%Y-%m-%d %H:%M'),
            feedback.resolved_at.strftime('%Y-%m-%d %H:%M') if feedback.resolved_at else '',
        ]])


class _CsvEcho:
    def write(self, value):
        return value


@api_view(['GET'])
@permission_classes([AllowAny])
def health_view(request):
    with connection.cursor() as cursor:
        cursor.execute('SELECT 1')
        cursor.fetchone()
    return Response({'status': 'ok'})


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
