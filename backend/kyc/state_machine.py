from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from .models import KYCSubmission, NotificationLog


class KYCStateMachine:
    ALLOWED_TRANSITIONS = {
        KYCSubmission.States.DRAFT: {KYCSubmission.States.SUBMITTED},
        KYCSubmission.States.SUBMITTED: {KYCSubmission.States.UNDER_REVIEW},
        KYCSubmission.States.UNDER_REVIEW: {
            KYCSubmission.States.APPROVED,
            KYCSubmission.States.REJECTED,
            KYCSubmission.States.MORE_INFO_REQUESTED,
        },
        KYCSubmission.States.MORE_INFO_REQUESTED: {KYCSubmission.States.SUBMITTED},
        KYCSubmission.States.APPROVED: set(),
        KYCSubmission.States.REJECTED: set(),
    }

    @classmethod
    def can_transition(cls, from_state, to_state):
        return to_state in cls.ALLOWED_TRANSITIONS.get(from_state, set())

    @classmethod
    @transaction.atomic
    def transition(cls, submission, to_state, actor, reviewer_comment=""):
        from_state = submission.state
        if not cls.can_transition(from_state, to_state):
            raise ValidationError(
                {"state": f"Invalid transition: {from_state} -> {to_state}"}
            )

        submission.state = to_state

        update_fields = ["state", "updated_at"]
        if to_state == KYCSubmission.States.SUBMITTED:
            submission.submitted_at = timezone.now()
            update_fields.append("submitted_at")

        if reviewer_comment:
            submission.reviewer_comment = reviewer_comment
            update_fields.append("reviewer_comment")

        submission.save(update_fields=update_fields)

        NotificationLog.objects.create(
            merchant=submission.merchant,
            submission=submission,
            event_type=f"state_changed_to_{to_state}",
            payload={
                "from_state": from_state,
                "to_state": to_state,
                "actor_id": actor.id,
                "actor_role": actor.role,
                "reviewer_comment": reviewer_comment,
            },
        )

        return submission
