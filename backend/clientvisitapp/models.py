from django.conf import settings
from django.db import models
from django.utils import timezone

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


class ClientVisitMeetingOutcome(models.Model):
    NOTES_DRAFT = "DRAFT"        # notes started / being revised in Scribe
    NOTES_APPROVED = "APPROVED"  # approved in Scribe, content is final
    NOTES_STATUS_CHOICES = [(NOTES_DRAFT, "Draft"), (NOTES_APPROVED, "Approved")]

    visit = models.OneToOneField(ClientVisit, on_delete=models.CASCADE, related_name="scribe_outcome")
    scribe_meeting_id = models.CharField(max_length=50)
    scribe_url = models.URLField(max_length=500, blank=True)
    notes_status = models.CharField(max_length=10, choices=NOTES_STATUS_CHOICES, default=NOTES_DRAFT)

    title = models.CharField(max_length=255, blank=True)
    summary = models.TextField(blank=True)
    narrative = models.TextField(blank=True)
    decisions = models.JSONField(default=list, blank=True)          # list[str]
    action_items = models.JSONField(default=list, blank=True)       # list[{"text","owner","due"}]
    attendees_present = models.JSONField(default=list, blank=True)  # list[str]
    overall_confidence = models.FloatField(null=True, blank=True)

    approved_by_name = models.CharField(max_length=255, blank=True)
    approved_by_email = models.CharField(max_length=255, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)       # Scribe approval time
    has_content = models.BooleanField(default=False)                # True once any APPROVED push landed

    raw_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Outcome for visit {self.visit_id} ({self.notes_status})"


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


class SalesActivity(models.Model):
    ACTION_CHOICES = [
        ("new_companies_identified", "New companies identified"),
        ("customer_visits", "New company visits"),
        ("decision_maker_meetings", "Decision-maker meetings"),
        ("new_decision_maker_contact", "New contacts"),
        ("telecalling", "Telecalls"),
        ("product_presentations", "Product presentations"),
        ("qualified_leads", "Qualified leads"),
        ("demos_scheduled", "Technical demonstrations scheduled"),
        ("quotations", "RFQ opportunities"),
        ("follow_ups", "Same-day CRM updates"),
    ]

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="sales_activities")
    visit = models.ForeignKey(ClientVisit, on_delete=models.CASCADE, related_name="sales_activities")
    business = models.TextField(blank=True)
    requirement = models.TextField(blank=True)
    next_action = models.CharField(max_length=100)
    action_category = models.CharField(max_length=40, choices=ACTION_CHOICES, blank=True)
    due_date = models.CharField(max_length=80, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class SalesActivityTarget(models.Model):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="sales_activity_targets")
    action_category = models.CharField(max_length=40, choices=SalesActivity.ACTION_CHOICES)
    target_date = models.DateField(default=timezone.localdate)
    target = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["employee", "action_category", "target_date"], name="unique_sales_activity_daily_target")]
