from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import generics
from django.utils import timezone
from datetime import timedelta

from .models import KYCSubmission, User
from .permissions import IsMerchant, IsOwnerMerchantOrReviewer, IsReviewer
from .serializers import (
    KYCSubmissionSerializer,
    LoginSerializer,
    ReviewerActionSerializer,
    ReviewerDashboardSerializer,
    ReviewerMetricsSerializer,
    SignupSerializer,
    UserSerializer,
)
from .state_machine import KYCStateMachine


class SignupAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = SignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        token, _ = Token.objects.get_or_create(user=user)

        return Response(
            {
                "token": token.key,
                "user": UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        token, _ = Token.objects.get_or_create(user=user)

        return Response(
            {
                "token": token.key,
                "user": UserSerializer(user).data,
            }
        )


class SubmissionViewSet(viewsets.ModelViewSet):
    serializer_class = KYCSubmissionSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    permission_classes = [IsOwnerMerchantOrReviewer]
    queryset = KYCSubmission.objects.select_related("merchant").all()

    def get_queryset(self):
        user = self.request.user
        queryset = self.queryset
        if user.role == User.Roles.REVIEWER:
            return queryset.order_by("-created_at")
        return queryset.filter(merchant=user).order_by("-created_at")

    def perform_create(self, serializer):
        if self.request.user.role != User.Roles.MERCHANT:
            raise PermissionDenied("Only merchants can create KYC submissions.")
        serializer.save(merchant=self.request.user, state=KYCSubmission.States.DRAFT)

    def perform_update(self, serializer):
        submission = self.get_object()
        if self.request.user.role != User.Roles.MERCHANT:
            raise PermissionDenied("Only merchants can edit KYC form fields.")
        if submission.state not in {
            KYCSubmission.States.DRAFT,
            KYCSubmission.States.MORE_INFO_REQUESTED,
        }:
            raise ValidationError(
                {
                    "state": (
                        "Only draft or more_info_requested submissions can be edited."
                    )
                }
            )
        serializer.save()

    @action(detail=True, methods=["post"], permission_classes=[IsMerchant])
    def submit(self, request, pk=None):
        submission = self.get_object()
        if submission.merchant_id != request.user.id:
            raise PermissionDenied("You can submit only your own KYC submission.")

        missing_fields = [
            field_name
            for field_name in [
                "personal_name",
                "personal_email",
                "personal_phone",
                "business_name",
                "business_type",
                "monthly_volume",
                "pan_document",
                "aadhaar_document",
                "bank_statement",
            ]
            if not getattr(submission, field_name)
        ]
        if missing_fields:
            return Response(
                {
                    "detail": "Cannot submit incomplete KYC details.",
                    "missing_fields": missing_fields,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        transitioned_submission = self._transition_submission(
            submission,
            KYCSubmission.States.SUBMITTED,
            request.user,
        )
        return Response(self.get_serializer(transitioned_submission).data)

    @action(
        detail=True,
        methods=["post"],
        permission_classes=[IsReviewer],
        url_path="start-review",
    )
    def start_review(self, request, pk=None):
        submission = self.get_object()
        transitioned_submission = self._transition_submission(
            submission,
            KYCSubmission.States.UNDER_REVIEW,
            request.user,
        )
        return Response(self.get_serializer(transitioned_submission).data)

    @action(detail=True, methods=["post"], permission_classes=[IsReviewer])
    def approve(self, request, pk=None):
        submission = self.get_object()
        transitioned_submission = self._transition_submission(
            submission,
            KYCSubmission.States.APPROVED,
            request.user,
        )
        return Response(self.get_serializer(transitioned_submission).data)

    @action(detail=True, methods=["post"], permission_classes=[IsReviewer])
    def reject(self, request, pk=None):
        reason_serializer = ReviewerActionSerializer(data=request.data)
        reason_serializer.is_valid(raise_exception=True)

        submission = self.get_object()
        transitioned_submission = self._transition_submission(
            submission,
            KYCSubmission.States.REJECTED,
            request.user,
            reviewer_comment=reason_serializer.validated_data["reason"],
        )
        return Response(self.get_serializer(transitioned_submission).data)

    @action(
        detail=True,
        methods=["post"],
        permission_classes=[IsReviewer],
        url_path="request-more-info",
    )
    def request_more_info(self, request, pk=None):
        reason_serializer = ReviewerActionSerializer(data=request.data)
        reason_serializer.is_valid(raise_exception=True)

        submission = self.get_object()
        transitioned_submission = self._transition_submission(
            submission,
            KYCSubmission.States.MORE_INFO_REQUESTED,
            request.user,
            reviewer_comment=reason_serializer.validated_data["reason"],
        )
        return Response(self.get_serializer(transitioned_submission).data)

    def _transition_submission(self, submission, new_state, actor, reviewer_comment=""):
        try:
            return KYCStateMachine.transition(
                submission=submission,
                to_state=new_state,
                actor=actor,
                reviewer_comment=reviewer_comment,
            )
        except DjangoValidationError as exc:
            if hasattr(exc, "message_dict"):
                raise ValidationError(exc.message_dict) from exc
            raise ValidationError({"state": exc.messages}) from exc


class ReviewerDashboardAPIView(generics.ListAPIView):
    serializer_class = ReviewerDashboardSerializer
    permission_classes = [IsReviewer]

    def get_queryset(self):
        return (
            KYCSubmission.objects.select_related("merchant")
            .filter(state=KYCSubmission.States.SUBMITTED)
            .order_by("submitted_at", "created_at")
        )


class ReviewerMetricsAPIView(APIView):
    permission_classes = [IsReviewer]

    def get(self, request):
        now = timezone.now()
        queue_queryset = KYCSubmission.objects.filter(state=KYCSubmission.States.SUBMITTED)
        submissions_in_queue = queue_queryset.count()

        if submissions_in_queue == 0:
            average_time_in_queue_hours = 0.0
        else:
            total_seconds = 0.0
            for submission in queue_queryset:
                start_time = submission.submitted_at or submission.created_at
                total_seconds += max((now - start_time).total_seconds(), 0.0)
            average_time_in_queue_hours = round(
                total_seconds / submissions_in_queue / 3600,
                2,
            )

        week_ago = now - timedelta(days=7)
        recent_decisions = KYCSubmission.objects.filter(
            state__in=[KYCSubmission.States.APPROVED, KYCSubmission.States.REJECTED],
            updated_at__gte=week_ago,
        )
        decision_count = recent_decisions.count()
        approved_count = recent_decisions.filter(state=KYCSubmission.States.APPROVED).count()
        approval_rate_last_7_days = (
            round((approved_count / decision_count) * 100, 2) if decision_count else 0.0
        )

        serializer = ReviewerMetricsSerializer(
            {
                "submissions_in_queue": submissions_in_queue,
                "average_time_in_queue_hours": average_time_in_queue_hours,
                "approval_rate_last_7_days": approval_rate_last_7_days,
            }
        )
        return Response(serializer.data)
