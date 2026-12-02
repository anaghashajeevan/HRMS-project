from django.conf import settings
from django.db import models

from HRMSapp.models import Employee


class ClientVisit(models.Model):
    STATUS_PENDING = "PENDING"
    STATUS_APPROVED = "APPROVED"
    STATUS_REJECTED = "REJECTED"
    STATUS_CHOICES = [(STATUS_PENDING, "Pending"), (STATUS_APPROVED, "Approved"), (STATUS_REJECTED, "Rejected")]

    project_management_project_id = models.PositiveBigIntegerField(null=True, blank=True, db_index=True)
    customer_company = models.CharField(max_length=255)
    customer_address = models.CharField(max_length=500)
    customer_location = models.CharField(max_length=500)
    meeting_with = models.CharField(max_length=255)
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
    attendees = models.ManyToManyField(Employee, blank=True, related_name="attended_client_visits")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["meeting_date", "start_time"]

    def __str__(self):
        return f"{self.customer_company} — {self.meeting_date} ({self.owner})"
