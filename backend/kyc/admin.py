from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from .models import KYCSubmission, NotificationLog, User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    fieldsets = DjangoUserAdmin.fieldsets + (("Role", {"fields": ("role",)}),)
    list_display = ("id", "username", "email", "role", "is_staff")


@admin.register(KYCSubmission)
class KYCSubmissionAdmin(admin.ModelAdmin):
    list_display = ("id", "merchant", "state", "submitted_at", "created_at")
    list_filter = ("state",)
    search_fields = ("merchant__username", "business_name", "personal_name")


@admin.register(NotificationLog)
class NotificationLogAdmin(admin.ModelAdmin):
    list_display = ("id", "submission", "merchant", "event_type", "timestamp")
    list_filter = ("event_type",)
