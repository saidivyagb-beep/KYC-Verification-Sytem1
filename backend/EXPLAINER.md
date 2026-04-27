# KYC EXPLAINER

This document answers the 5 required review questions with exact code references from this repository.

## 1) The State Machine
**Where it lives:** `backend/kyc/state_machine.py`  
**Class used:** `KYCStateMachine`

```python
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
```

**How illegal transitions are prevented:**
- Every review action (`submit/start-review/approve/reject/request-more-info`) goes through `KYCStateMachine.transition(...)`.
- If transition is illegal, a `ValidationError` is raised.
- In `backend/kyc/views.py`, that error is converted to DRF `ValidationError`, which returns **HTTP 400**.

```python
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
```

---

## 2) The Upload
**Where validation is implemented:** `backend/kyc/validators.py`

```python
ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}
ALLOWED_CONTENT_TYPES = {"application/pdf", "image/jpeg", "image/png"}
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024

def validate_document_file(file_obj):
    if file_obj.size > MAX_FILE_SIZE_BYTES:
        raise ValidationError("File size must be 5MB or less.")

    extension = Path(file_obj.name).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise ValidationError("Only PDF, JPG, and PNG files are allowed.")

    content_type = getattr(file_obj, "content_type", None)
    if content_type and content_type not in ALLOWED_CONTENT_TYPES:
        raise ValidationError("Invalid file content type.")
```

**Where it is applied:**
- `pan_document`
- `aadhaar_document`
- `bank_statement`  
in `backend/kyc/models.py` via `validators=[validate_document_file]`.

**If someone uploads 50MB file:**
- `validate_document_file` raises `ValidationError("File size must be 5MB or less.")`
- API returns **HTTP 400**
- file is rejected and not saved.

---

## 3) The Queue
**Query powering reviewer dashboard:** `backend/kyc/views.py`

```python
def get_queryset(self):
    return (
        KYCSubmission.objects.select_related("merchant")
        .filter(state=KYCSubmission.States.SUBMITTED)
        .order_by("submitted_at", "created_at")
    )
```

**SLA flag logic (`at_risk`) in serializer:** `backend/kyc/serializers.py`

```python
def get_at_risk(self, obj):
    if not obj.submitted_at:
        return False
    return obj.submitted_at <= timezone.now() - timedelta(hours=24)
```

**Reviewer metrics endpoint query logic:** `GET /api/v1/reviewer/metrics/` in `backend/kyc/views.py`

```python
queue_queryset = KYCSubmission.objects.filter(state=KYCSubmission.States.SUBMITTED)
submissions_in_queue = queue_queryset.count()

week_ago = now - timedelta(days=7)
recent_decisions = KYCSubmission.objects.filter(
    state__in=[KYCSubmission.States.APPROVED, KYCSubmission.States.REJECTED],
    updated_at__gte=week_ago,
)
approved_count = recent_decisions.filter(state=KYCSubmission.States.APPROVED).count()
decision_count = recent_decisions.count()
approval_rate_last_7_days = (approved_count / decision_count) * 100 if decision_count else 0
```

**Why this design:**
- `filter(state=submitted)` keeps queue focused on pending reviewer work only.
- `order_by("submitted_at", "created_at")` ensures oldest-first processing.
- SLA is computed per row at response time, so it always reflects current time.
- Metrics are computed dynamically from live records, so values do not go stale.

---

## 4) The Auth
**How Merchant A is blocked from seeing Merchant B data**

1. Queryset restriction in `backend/kyc/views.py`:
```python
def get_queryset(self):
    user = self.request.user
    queryset = self.queryset
    if user.role == User.Roles.REVIEWER:
        return queryset.order_by("-created_at")
    return queryset.filter(merchant=user).order_by("-created_at")
```

2. Object-level permission in `backend/kyc/permissions.py`:
```python
class IsOwnerMerchantOrReviewer(BasePermission):
    def has_object_permission(self, request, view, obj):
        if not request.user.is_authenticated:
            return False
        if request.user.role == User.Roles.REVIEWER:
            return True
        return obj.merchant_id == request.user.id
```

3. Extra explicit check for submit action:
```python
if submission.merchant_id != request.user.id:
    raise PermissionDenied("You can submit only your own KYC submission.")
```

---

## 5) The AI Audit
### Buggy AI-generated pattern (caught and rejected)
The initial AI draft used direct state mutation inside reviewer actions:

```python
# buggy
submission.state = "approved"
submission.save()
```

### What was wrong
- bypassed transition rules (`draft -> approved` could slip through)
- no centralized audit/notification on transition
- inconsistent behavior across endpoints

### Replacement used in this project
All transitions now go through `KYCStateMachine.transition(...)`:

```python
transitioned_submission = self._transition_submission(
    submission,
    KYCSubmission.States.APPROVED,
    request.user,
)
```

This guarantees:
- legal transitions only
- illegal transitions return **HTTP 400**
- every successful transition creates `NotificationLog` with payload metadata.

---

## Test Proof for Illegal Transition
File: `backend/kyc/tests.py`

```python
def test_invalid_transition_from_draft_to_approved_returns_400(self):
    response = self.client.post(
        f"/api/v1/submissions/{self.submission.id}/approve/",
        {},
        format="json",
    )

    self.assertEqual(response.status_code, 400)
    self.assertIn("state", response.data)
```
