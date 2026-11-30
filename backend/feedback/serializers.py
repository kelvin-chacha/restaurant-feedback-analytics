"""Serializers for feedback."""
from rest_framework import serializers
from .models import Feedback


class FeedbackSerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.CharField(source='recorded_by.full_name', read_only=True, default=None)

    class Meta:
        model = Feedback
        fields = [
            'id', 'feedback_type', 'category', 'description', 'rating',
            'source', 'customer_name', 'recorded_by', 'recorded_by_name',
            'status', 'action_taken', 'version', 'created_at', 'updated_at', 'resolved_at',
        ]
        read_only_fields = ['id', 'recorded_by', 'version', 'created_at', 'updated_at', 'resolved_at']


class PublicFeedbackSerializer(serializers.ModelSerializer):
    """For public submissions - source forced to WEBSITE."""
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

    class Meta:
        model = Feedback
        fields = ['status', 'action_taken', 'version']


class ContactMessageSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255)
    email = serializers.EmailField()
    subject = serializers.CharField(max_length=255, required=False, allow_blank=True)
    message = serializers.CharField(max_length=5000)
