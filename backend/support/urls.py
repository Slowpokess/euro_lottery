from django.urls import path

from . import views

urlpatterns = [
    path('tickets/', views.SupportTicketListCreateView.as_view(), name='support-ticket-list'),
    path('tickets/<int:pk>/', views.SupportTicketDetailView.as_view(), name='support-ticket-detail'),
    path('tickets/<int:pk>/messages/', views.SupportMessageCreateView.as_view(), name='support-ticket-message-create'),
    path('agents/status/', views.SupportAgentStatusView.as_view(), name='support-agent-status'),
]

