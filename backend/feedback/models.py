"""Feedback and complaint model."""
from django.db import models
from django.conf import settings
from django.utils import timezone


class Feedback(models.Model):
    """Stores customer feedback and complaints."""

    # feedback_type choices
    FEEDBACK = 'FEEDBACK'
    COMPLAINT = 'COMPLAINT'
    TYPE_CHOICES = [(FEEDBACK, 'Feedback'), (COMPLAINT, 'Complaint')]

    # category choices
    DELAYED_FOOD = 'DELAYED_FOOD'
    COLD_FOOD = 'COLD_FOOD'
    TASTE = 'TASTE'
    WAITER_SERVICE = 'WAITER_SERVICE'
    CLEANLINESS = 'CLEANLINESS'
    PRICE = 'PRICE'
    OTHER = 'OTHER'
    CATEGORY_CHOICES = [
        (DELAYED_FOOD, 'Delayed Food'),
        (COLD_FOOD, 'Cold Food'),
        (TASTE, 'Taste'),
        (WAITER_SERVICE, 'Waiter Service'),
        (CLEANLINESS, 'Cleanliness'),
        (PRICE, 'Price'),
        (OTHER, 'Other'),
    ]

    # source choices
    WEBSITE = 'WEBSITE'
    WAITER = 'WAITER'
    SOURCE_CHOICES = [(WEBSITE, 'Website'), (WAITER, 'Waiter')]

    # status choices (for complaints only)
    OPEN = 'OPEN'
    IN_PROGRESS = 'IN_PROGRESS'
    RESOLVED = 'RESOLVED'
    STATUS_CHOICES = [(OPEN, 'Open'), (IN_PROGRESS, 'In Progress'), (RESOLVED, 'Resolved')]

    feedback_type = models.CharField(max_length=10, choices=TYPE_CHOICES)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    description = models.TextField()
    rating = models.PositiveSmallIntegerField()  # 1-5, enforced by DB constraint
    source = models.CharField(max_length=10, choices=SOURCE_CHOICES)
    customer_name = models.CharField(max_length=255, blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='recorded_feedbacks',
    )
    recorded_by_name = models.TextField(blank=True, default='')
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, blank=True)
    action_taken = models.TextField(blank=True)
    version = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['created_at']),
            models.Index(fields=['category']),
            models.Index(fields=['status']),
            models.Index(fields=['created_at', 'category']),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(rating__gte=1) & models.Q(rating__lte=5),
                name='feedback_rating_1_to_5',
            )
        ]

    def save(self, *args, **kwargs):
        # Set initial status for complaints
        if self.feedback_type == self.COMPLAINT and not self.status:
            self.status = self.OPEN
        # Clear status for plain feedback
        if self.feedback_type == self.FEEDBACK:
            self.status = ''
        # Set resolved_at timestamp
        if self.status == self.RESOLVED and not self.resolved_at:
            self.resolved_at = timezone.now()
        elif self.status != self.RESOLVED:
            self.resolved_at = None
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.feedback_type} - {self.category} ({self.created_at.date()})'
