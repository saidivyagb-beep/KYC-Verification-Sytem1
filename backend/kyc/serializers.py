from datetime import timedelta

from django.contrib.auth import authenticate
from django.utils import timezone
from rest_framework import serializers

from .models import KYCSubmission, User


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "role", "first_name", "last_name"]


class SignupSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "password",
            "role",
            "first_name",
            "last_name",
        ]
        read_only_fields = ["id"]

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User.objects.create_user(password=password, **validated_data)
        return user


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = authenticate(username=attrs["username"], password=attrs["password"])
        if not user:
            raise serializers.ValidationError("Invalid username or password.")
        attrs["user"] = user
        return attrs


class KYCSubmissionSerializer(serializers.ModelSerializer):
    merchant_id = serializers.IntegerField(source="merchant.id", read_only=True)

    class Meta:
        model = KYCSubmission
        fields = [
            "id",
            "merchant_id",
            "state",
            "personal_name",
            "personal_email",
            "personal_phone",
            "business_name",
            "business_type",
            "monthly_volume",
            "pan_document",
            "aadhaar_document",
            "bank_statement",
            "reviewer_comment",
            "submitted_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "merchant_id",
            "state",
            "reviewer_comment",
            "submitted_at",
            "created_at",
            "updated_at",
        ]


class ReviewerDashboardSerializer(serializers.ModelSerializer):
    merchant_id = serializers.IntegerField(source="merchant.id", read_only=True)
    at_risk = serializers.SerializerMethodField()

    class Meta:
        model = KYCSubmission
        fields = [
            "id",
            "merchant_id",
            "personal_name",
            "personal_email",
            "personal_phone",
            "business_name",
            "business_type",
            "monthly_volume",
            "pan_document",
            "aadhaar_document",
            "bank_statement",
            "state",
            "submitted_at",
            "at_risk",
        ]

    def get_at_risk(self, obj):
        if not obj.submitted_at:
            return False
        return obj.submitted_at <= timezone.now() - timedelta(hours=24)


class ReviewerActionSerializer(serializers.Serializer):
    reason = serializers.CharField(required=True, allow_blank=False)


class ReviewerMetricsSerializer(serializers.Serializer):
    submissions_in_queue = serializers.IntegerField()
    average_time_in_queue_hours = serializers.FloatField()
    approval_rate_last_7_days = serializers.FloatField()
