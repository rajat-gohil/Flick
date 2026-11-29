"""
URL configuration for backend project.
"""
from django.conf import settings
from django.contrib import admin
from django.urls import path, include
from core.views import HealthCheckView
from core.views_invite import SessionInvitePreviewView

urlpatterns = [
    path('healthz/', HealthCheckView.as_view(), name='root-healthz'),
    path('j/<str:code>/', SessionInvitePreviewView.as_view(), name='invite-preview-short'),
    path('join/<str:code>/', SessionInvitePreviewView.as_view(), name='invite-preview-long'),
    path('api/', include('core.urls')),
]

if getattr(settings, "ADMIN_ENABLED", False):
    admin_prefix = (getattr(settings, "ADMIN_URL_PATH", "admin/") or "admin/").strip().strip("/")
    if admin_prefix:
        urlpatterns.insert(1, path(f"{admin_prefix}/", admin.site.urls))
