from django.contrib.auth.models import AbstractUser
from django.db import models

from .validators import validate_document_file


class User(AbstractUser):
    class Roles(models.TextChoices):
        MERCHANT = "merchant", "Merchant"
        REVIEWER = "reviewer", "Reviewer"

    role = models.CharField(max_length=20, choices=Roles.choices)
    email = models.EmailField(unique=True)

    def __str__(self):
        return f"{self.username} ({self.role})"


class KYCSubmission(models.Model):
    class States(models.TextChoices):
        DRAFT = "draft", "Draft"
        SUBMITTED = "submitted", "Submitted"
        UNDER_REVIEW = "under_review", "Under Review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        MORE_INFO_REQUESTED = "more_info_requested", "More Info Requested"

    merchant = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="kyc_submissions",
    )
    state = models.CharField(
        max_length=32,
        choices=States.choices,
        default=States.DRAFT,
    )

    personal_name = models.CharField(max_length=120, blank=True, default="")
    personal_email = models.EmailField(blank=True, default="")
    personal_phone = models.CharField(max_length=20, blank=True, default="")

    business_name = models.CharField(max_length=150, blank=True, default="")
    business_type = models.CharField(max_length=80, blank=True, default="")
    monthly_volume = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
    )

    pan_document = models.FileField(
        upload_to="kyc_docs/pan/",
        validators=[validate_document_file],
        null=True,
        blank=True,
    )
    aadhaar_document = models.FileField(
        upload_to="kyc_docs/aadhaar/",
        validators=[validate_document_file],
        null=True,
        blank=True,
    )
    bank_statement = models.FileField(
        upload_to="kyc_docs/bank_statement/",
        validators=[validate_document_file],
        null=True,
        blank=True,
    )

    reviewer_comment = models.TextField(blank=True, default="")
    submitted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Submission #{self.pk} - {self.merchant_id} - {self.state}"


class NotificationLog(models.Model):
    merchant = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="notification_logs",
    )
    submission = models.ForeignKey(
        KYCSubmission,
        on_delete=models.CASCADE,
        related_name="event_logs",
    )
    event_type = models.CharField(max_length=120)
    timestamp = models.DateTimeField(auto_now_add=True)
    payload = models.JSONField(default=dict)

    class Meta:
        ordering = ["-timestamp"]

    def __str__(self):
        return f"{self.event_type} for submission {self.submission_id}"
