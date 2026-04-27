from rest_framework.permissions import BasePermission

from .models import User


class IsMerchant(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == User.Roles.MERCHANT


class IsReviewer(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == User.Roles.REVIEWER


class IsOwnerMerchantOrReviewer(BasePermission):
    def has_object_permission(self, request, view, obj):
        if not request.user.is_authenticated:
            return False
        if request.user.role == User.Roles.REVIEWER:
            return True
        return obj.merchant_id == request.user.id
