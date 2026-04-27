import shutil
import tempfile

from django.test import override_settings
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase
from django.core.files.uploadedfile import SimpleUploadedFile

from .models import KYCSubmission, User


TEST_MEDIA_ROOT = tempfile.mkdtemp()


def _dummy_file(name):
    return SimpleUploadedFile(name, b"dummy-content", content_type="application/pdf")


@override_settings(MEDIA_ROOT=TEST_MEDIA_ROOT)
class InvalidTransitionAPITest(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEST_MEDIA_ROOT, ignore_errors=True)

    def setUp(self):
        self.merchant = User.objects.create_user(
            username="merchant_user",
            email="merchant@example.com",
            password="merchantpass123",
            role=User.Roles.MERCHANT,
        )
        self.reviewer = User.objects.create_user(
            username="reviewer_user",
            email="reviewer@example.com",
            password="reviewerpass123",
            role=User.Roles.REVIEWER,
        )

        token = Token.objects.create(user=self.reviewer)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        self.submission = KYCSubmission.objects.create(
            merchant=self.merchant,
            state=KYCSubmission.States.DRAFT,
            personal_name="John Doe",
            personal_email="john@example.com",
            personal_phone="9999999999",
            business_name="Doe Ventures",
            business_type="Retail",
            monthly_volume="12000.50",
            pan_document=_dummy_file("pan.pdf"),
            aadhaar_document=_dummy_file("aadhaar.pdf"),
            bank_statement=_dummy_file("statement.pdf"),
        )

    def test_invalid_transition_from_draft_to_approved_returns_400(self):
        response = self.client.post(
            f"/api/v1/submissions/{self.submission.id}/approve/",
            {},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("state", response.data)
