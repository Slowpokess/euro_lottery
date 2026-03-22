from django.urls import path

from . import admin_views

urlpatterns = [
    path('permissions/', admin_views.PermissionCatalogView.as_view(), name='admin-permissions'),
    path('roles/', admin_views.RoleListCreateView.as_view(), name='admin-roles'),
    path('roles/<int:pk>/permissions/', admin_views.RolePermissionUpdateView.as_view(), name='admin-role-permissions'),
    path('admins/', admin_views.AdminUserListCreateView.as_view(), name='admin-admins'),
    path('admins/<int:pk>/', admin_views.AdminUserDetailView.as_view(), name='admin-admin-detail'),
    path('users/', admin_views.ManagedUserListView.as_view(), name='admin-users'),
    path('users/<int:pk>/', admin_views.ManagedUserDetailView.as_view(), name='admin-user-detail'),
]
