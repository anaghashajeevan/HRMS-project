from django.urls import path

from .integration import ScribeVisitDetailView, ScribeVisitListView, ScribeVisitOutcomeView
from .views import (
    ClientVisitApprovalAPIView,
    ClientVisitCheckInAPIView,
    ClientVisitCheckOutAPIView,
    ClientVisitListCreateAPIView,
    ClientVisitLocationUpdateAPIView,
    ClientVisitLocationsAPIView,
    ClientVisitOptionsAPIView,
    ClientVisitSalesPieRetryAPIView,
    ClientVisitStartAPIView,
    SalesActivityAPIView,
)

urlpatterns = [
    path("options/", ClientVisitOptionsAPIView.as_view(), name="client-visit-options"),
    path("sales-activity/", SalesActivityAPIView.as_view(), name="client-visit-sales-activity"),
    path("approvals/", ClientVisitApprovalAPIView.as_view(), name="client-visit-approvals"),
    path("approvals/<int:visit_id>/", ClientVisitApprovalAPIView.as_view(), name="client-visit-approval-action"),
    path("integrations/scribe/visits/", ScribeVisitListView.as_view(), name="scribe-visit-list"),
    path("integrations/scribe/visits/<int:visit_id>/", ScribeVisitDetailView.as_view(), name="scribe-visit-detail"),
    path("integrations/scribe/visits/<int:visit_id>/outcome/", ScribeVisitOutcomeView.as_view(), name="scribe-visit-outcome"),
    path("<int:visit_id>/check-in/", ClientVisitCheckInAPIView.as_view(), name="client-visit-check-in"),
    path("<int:visit_id>/start-meeting/", ClientVisitStartAPIView.as_view(), name="client-visit-start-meeting"),
    path("<int:visit_id>/check-out/", ClientVisitCheckOutAPIView.as_view(), name="client-visit-check-out"),
    path("<int:visit_id>/salespie-sync/retry/", ClientVisitSalesPieRetryAPIView.as_view(), name="client-visit-salespie-sync-retry"),
    path("<int:visit_id>/locations/", ClientVisitLocationsAPIView.as_view(), name="client-visit-locations"),
    path("<int:visit_id>/location/", ClientVisitLocationUpdateAPIView.as_view(), name="client-visit-location-update"),
    path("", ClientVisitListCreateAPIView.as_view(), name="client-visit-list-create"),
]
