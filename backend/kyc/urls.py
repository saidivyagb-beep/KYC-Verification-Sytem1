from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    LoginAPIView,
    ReviewerDashboardAPIView,
    ReviewerMetricsAPIView,
    SignupAPIView,
    SubmissionViewSet,
)

router = DefaultRouter()
router.register("submissions", SubmissionViewSet, basename="submission")

urlpatterns = [
    path("auth/signup/", SignupAPIView.as_view(), name="signup"),
    path("auth/login/", LoginAPIView.as_view(), name="login"),
    path("reviewer/dashboard/", ReviewerDashboardAPIView.as_view(), name="reviewer-dashboard"),
    path("reviewer/metrics/", ReviewerMetricsAPIView.as_view(), name="reviewer-metrics"),
    path("", include(router.urls)),
]
