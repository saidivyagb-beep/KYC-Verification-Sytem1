from decimal import Decimal

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from rest_framework.authtoken.models import Token

from kyc.models import KYCSubmission, User
from kyc.state_machine import KYCStateMachine


class Command(BaseCommand):
    help = "Seed demo data: 2 merchants (draft + under_review) and 1 reviewer."

    def handle(self, *args, **options):
        reviewer = self._upsert_user(
            username="reviewer_demo",
            email="reviewer_demo@example.com",
            role=User.Roles.REVIEWER,
            password="Reviewer@12345",
            first_name="Demo",
            last_name="Reviewer",
        )
        merchant_draft = self._upsert_user(
            username="merchant_draft",
            email="merchant_draft@example.com",
            role=User.Roles.MERCHANT,
            password="Merchant@12345",
            first_name="Draft",
            last_name="Merchant",
        )
        merchant_under_review = self._upsert_user(
            username="merchant_under_review",
            email="merchant_under_review@example.com",
            role=User.Roles.MERCHANT,
            password="Merchant@12345",
            first_name="Under",
            last_name="Review",
        )

        # Keep seed idempotent by removing previous submissions for these users.
        KYCSubmission.objects.filter(merchant=merchant_draft).delete()
        KYCSubmission.objects.filter(merchant=merchant_under_review).delete()

        draft_submission = KYCSubmission.objects.create(
            merchant=merchant_draft,
            state=KYCSubmission.States.DRAFT,
            personal_name="Draft Merchant",
            personal_email="merchant_draft@example.com",
            personal_phone="9000000001",
            business_name="Draft Biz LLP",
            business_type="Services",
            monthly_volume=Decimal("120000.00"),
        )

        under_review_submission = KYCSubmission.objects.create(
            merchant=merchant_under_review,
            state=KYCSubmission.States.DRAFT,
            personal_name="Under Review Merchant",
            personal_email="merchant_under_review@example.com",
            personal_phone="9000000002",
            business_name="Review Biz Pvt Ltd",
            business_type="Retail",
            monthly_volume=Decimal("250000.00"),
        )
        self._attach_demo_docs(under_review_submission)

        # Move state via centralized state machine (draft -> submitted -> under_review).
        KYCStateMachine.transition(
            submission=under_review_submission,
            to_state=KYCSubmission.States.SUBMITTED,
            actor=merchant_under_review,
        )
        KYCStateMachine.transition(
            submission=under_review_submission,
            to_state=KYCSubmission.States.UNDER_REVIEW,
            actor=reviewer,
        )

        reviewer_token = Token.objects.get_or_create(user=reviewer)[0]
        draft_token = Token.objects.get_or_create(user=merchant_draft)[0]
        under_review_token = Token.objects.get_or_create(user=merchant_under_review)[0]

        self.stdout.write(self.style.SUCCESS("Seed completed successfully."))
        self.stdout.write("Created/updated users:")
        self.stdout.write(
            "- reviewer_demo / Reviewer@12345"
            f" (token: {reviewer_token.key})"
        )
        self.stdout.write(
            "- merchant_draft / Merchant@12345"
            f" (token: {draft_token.key})"
        )
        self.stdout.write(
            "- merchant_under_review / Merchant@12345"
            f" (token: {under_review_token.key})"
        )
        self.stdout.write("Submission states:")
        self.stdout.write(f"- merchant_draft submission #{draft_submission.id}: draft")
        self.stdout.write(
            f"- merchant_under_review submission #{under_review_submission.id}: under_review"
        )

    def _upsert_user(self, username, email, role, password, first_name, last_name):
        user, _ = User.objects.update_or_create(
            username=username,
            defaults={
                "email": email,
                "role": role,
                "first_name": first_name,
                "last_name": last_name,
            },
        )
        user.set_password(password)
        user.save(update_fields=["password"])
        return user

    def _attach_demo_docs(self, submission):
        pdf_bytes = (
            b"%PDF-1.4\n"
            b"1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n"
            b"2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n"
            b"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n"
            b"trailer<</Root 1 0 R>>\n%%EOF"
        )

        submission.pan_document.save("seed_pan.pdf", ContentFile(pdf_bytes), save=False)
        submission.aadhaar_document.save(
            "seed_aadhaar.pdf",
            ContentFile(pdf_bytes),
            save=False,
        )
        submission.bank_statement.save(
            "seed_bank_statement.pdf",
            ContentFile(pdf_bytes),
            save=False,
        )
        submission.save(update_fields=["pan_document", "aadhaar_document", "bank_statement"])
