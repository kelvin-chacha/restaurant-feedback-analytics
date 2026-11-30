"""Serializers for feedback."""
from rest_framework import serializers
from accounts.serializers import SafeCharField, SafeEmailField
from .models import Feedback


class FeedbackSerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.SerializerMethodField()
    description = SafeCharField(max_length=1000)
    customer_name = SafeCharField(max_length=100, allow_blank=True, required=False)
    action_taken = SafeCharField(max_length=1000, allow_blank=True, required=False)

    class Meta:
        model = Feedback
        fields = [
            'id', 'feedback_type', 'category', 'description', 'rating',
            'source', 'customer_name', 'recorded_by', 'recorded_by_name',
            'status', 'action_taken', 'version', 'created_at', 'updated_at', 'resolved_at',
        ]
        read_only_fields = ['id', 'recorded_by', 'version', 'created_at', 'updated_at', 'resolved_at']

    def get_recorded_by_name(self, obj):
        return obj.recorded_by.full_name if obj.recorded_by_id else obj.recorded_by_name


class PublicFeedbackSerializer(serializers.ModelSerializer):
    """For public submissions - source forced to WEBSITE."""
    description = SafeCharField(max_length=1000)
    customer_name = SafeCharField(max_length=100, allow_blank=True, required=False)

    class Meta:
        model = Feedback
        fields = ['feedback_type', 'category', 'description', 'rating', 'customer_name']

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError('Rating must be between 1 and 5.')
        return value

    def create(self, validated_data):
        validated_data['source'] = Feedback.WEBSITE
        return super().create(validated_data)


class WaiterFeedbackCreateSerializer(serializers.ModelSerializer):
    """For waiter-recorded feedback - source forced to WAITER."""
    description = SafeCharField(max_length=1000)
    customer_name = SafeCharField(max_length=100, allow_blank=True, required=False)

    class Meta:
        model = Feedback
        fields = ['feedback_type', 'category', 'description', 'rating', 'customer_name']

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError('Rating must be between 1 and 5.')
        return value

    def create(self, validated_data):
        validated_data['source'] = Feedback.WAITER
        validated_data['recorded_by'] = self.context['request'].user
        return super().create(validated_data)


class FeedbackUpdateSerializer(serializers.ModelSerializer):
    """Partial update for status/action_taken with optimistic locking."""
    version = serializers.IntegerField()  # Required for conflict detection
    action_taken = SafeCharField(max_length=1000, allow_blank=True, required=False)

    class Meta:
        model = Feedback
        fields = ['status', 'action_taken', 'version']

    def to_internal_value(self, data):
        if hasattr(data, 'keys'):
            extra_fields = set(data.keys()) - set(self.fields)
            if extra_fields:
                raise serializers.ValidationError({
                    'non_field_errors': ['Only status, action_taken, and version can be updated.'],
                })
        return super().to_internal_value(data)


class ContactMessageSerializer(serializers.Serializer):
    full_name = SafeCharField(max_length=100)
    email = SafeEmailField()
    subject = SafeCharField(max_length=100, required=False, allow_blank=True)
    message = SafeCharField(max_length=1000)


class ReportFilterSerializer(serializers.Serializer):
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)
    category = serializers.ChoiceField(choices=Feedback.CATEGORY_CHOICES, required=False)
    status = serializers.ChoiceField(choices=Feedback.STATUS_CHOICES, required=False)
    feedback_type = serializers.ChoiceField(choices=Feedback.TYPE_CHOICES, required=False)
    source = serializers.ChoiceField(choices=Feedback.SOURCE_CHOICES, required=False)
    page = serializers.IntegerField(min_value=1, required=False)

    def validate(self, attrs):
        date_from = attrs.get('date_from')
        date_to = attrs.get('date_to')
        if date_from and date_to and date_from > date_to:
            raise serializers.ValidationError('The start date must be on or before the end date.')
        return attrs
