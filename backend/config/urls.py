from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.generic import TemplateView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("kyc.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# React SPA fallback routes.
urlpatterns += [
    path("", TemplateView.as_view(template_name="index.html"), name="frontend-home"),
    re_path(
        r"^(?!api/|admin/|media/|static/).*$",
        TemplateView.as_view(template_name="index.html"),
        name="frontend-catchall",
    ),
]
