from django.urls import path

from .integration import ScribeVisitDetailView, ScribeVisitListView, ScribeVisitOutcomeView
from .views import ClientVisitApprovalAPIView, ClientVisitListCreateAPIView, ClientVisitOptionsAPIView

urlpatterns = [
    path("options/", ClientVisitOptionsAPIView.as_view(), name="client-visit-options"),
    path("approvals/", ClientVisitApprovalAPIView.as_view(), name="client-visit-approvals"),
    path("approvals/<int:visit_id>/", ClientVisitApprovalAPIView.as_view(), name="client-visit-approval-action"),
    path("integrations/scribe/visits/", ScribeVisitListView.as_view(), name="scribe-visit-list"),
    path("integrations/scribe/visits/<int:visit_id>/", ScribeVisitDetailView.as_view(), name="scribe-visit-detail"),
    path("integrations/scribe/visits/<int:visit_id>/outcome/", ScribeVisitOutcomeView.as_view(), name="scribe-visit-outcome"),
    path("", ClientVisitListCreateAPIView.as_view(), name="client-visit-list-create"),
]
