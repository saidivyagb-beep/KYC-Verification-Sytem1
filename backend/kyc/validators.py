from pathlib import Path

from django.core.exceptions import ValidationError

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
