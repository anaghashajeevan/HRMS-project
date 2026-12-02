from django.urls import path

from .views import ClientVisitApprovalAPIView, ClientVisitListCreateAPIView, ClientVisitOptionsAPIView

urlpatterns = [
    path("options/", ClientVisitOptionsAPIView.as_view(), name="client-visit-options"),
    path("approvals/", ClientVisitApprovalAPIView.as_view(), name="client-visit-approvals"),
    path("approvals/<int:visit_id>/", ClientVisitApprovalAPIView.as_view(), name="client-visit-approval-action"),
    path("", ClientVisitListCreateAPIView.as_view(), name="client-visit-list-create"),
]
