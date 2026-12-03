from django.conf import settings
from django.db import models

from HRMSapp.models import Employee


class ClientVisit(models.Model):
    STATUS_PENDING = "PENDING"
    STATUS_APPROVED = "APPROVED"
    STATUS_REJECTED = "REJECTED"
    STATUS_CHOICES = [(STATUS_PENDING, "Pending"), (STATUS_APPROVED, "Approved"), (STATUS_REJECTED, "Rejected")]
    MEETING_INTERESTED = "INTERESTED"
    MEETING_NOT_INTERESTED = "NOT_INTERESTED"
    MEETING_OUTCOME_CHOICES = [
        (MEETING_INTERESTED, "Interested"),
        (MEETING_NOT_INTERESTED, "Not interested"),
    ]

    project_management_project_id = models.PositiveBigIntegerField(null=True, blank=True, db_index=True)
    customer_company = models.CharField(max_length=255)
    customer_address = models.CharField(max_length=500)
    customer_location = models.CharField(max_length=500)
    customer_latitude = models.FloatField(null=True, blank=True)
    customer_longitude = models.FloatField(null=True, blank=True)
    meeting_with = models.CharField(max_length=255)
    meeting_contact = models.CharField(max_length=50, blank=True, default="")
    meeting_date = models.DateField(db_index=True)
    start_time = models.TimeField()
    end_time = models.TimeField()
    agenda = models.TextField(blank=True)
    notes = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING, db_index=True)
    approval_notes = models.TextField(blank=True)
    owner = models.ForeignKey(Employee, on_delete=models.PROTECT, related_name="owned_client_visits")
    approved_by = models.ForeignKey(Employee, null=True, blank=True, on_delete=models.SET_NULL, related_name="approved_client_visits")
    approved_at = models.DateTimeField(null=True, blank=True)
    meeting_started_at = models.DateTimeField(null=True, blank=True)
    meeting_started_by = models.ForeignKey(Employee, null=True, blank=True, on_delete=models.SET_NULL, related_name="started_client_visit_meetings")
    checked_out_at = models.DateTimeField(null=True, blank=True)
    checked_out_by = models.ForeignKey(Employee, null=True, blank=True, on_delete=models.SET_NULL, related_name="checked_out_client_visits")
    meeting_outcome = models.CharField(max_length=20, choices=MEETING_OUTCOME_CHOICES, blank=True, default="")
    meeting_notes = models.TextField(blank=True)
    salespie_sync_status = models.CharField(max_length=16, blank=True, default="")
    salespie_sync_error = models.TextField(blank=True, default="")
    salespie_account_id = models.PositiveBigIntegerField(null=True, blank=True)
    salespie_opportunity_id = models.PositiveBigIntegerField(null=True, blank=True)
    salespie_contact_id = models.PositiveBigIntegerField(null=True, blank=True)
    salespie_synced_at = models.DateTimeField(null=True, blank=True)
    attendees = models.ManyToManyField(Employee, blank=True, related_name="attended_client_visits")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["meeting_date", "start_time"]

    def __str__(self):
        return f"{self.customer_company} — {self.meeting_date} ({self.owner})"


class ClientVisitCheckIn(models.Model):
    visit = models.ForeignKey(ClientVisit, on_delete=models.CASCADE, related_name="check_ins")
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="client_visit_check_ins")
    latitude = models.FloatField()
    longitude = models.FloatField()
    accuracy_meters = models.FloatField()
    distance_meters = models.FloatField()
    is_within_geofence = models.BooleanField(default=False)
    checked_in_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["visit", "employee"], name="unique_client_visit_employee_checkin")]
        ordering = ["checked_in_at"]
