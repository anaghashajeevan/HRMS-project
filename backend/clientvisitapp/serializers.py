from rest_framework import serializers

from HRMSapp.models import Employee
from .models import ClientVisit, ClientVisitMeetingOutcome


class ClientVisitSerializer(serializers.ModelSerializer):
    attendees = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Employee.objects.filter(status__in=["ACTIVE", "PROBATION", "NOTICE_PERIOD"], is_deleted=False),
        required=False,
    )
    owner_name = serializers.CharField(source="owner.full_name", read_only=True)
    approver_name = serializers.CharField(source="approved_by.full_name", read_only=True, allow_null=True)
    meeting_started_by_name = serializers.CharField(source="meeting_started_by.full_name", read_only=True, allow_null=True)
    checked_out_by_name = serializers.CharField(source="checked_out_by.full_name", read_only=True, allow_null=True)
    attendee_details = serializers.SerializerMethodField()
    location_coordinates_available = serializers.SerializerMethodField()
    has_check_in = serializers.SerializerMethodField()
    current_employee_checked_in = serializers.SerializerMethodField()
    scribe_outcome = serializers.SerializerMethodField()

    class Meta:
        model = ClientVisit
        fields = [
            "id", "project_management_project_id", "customer_company", "customer_address", "customer_location",
            "meeting_with", "meeting_contact", "meeting_date", "start_time", "end_time", "agenda", "notes",
            "owner", "owner_name", "attendees", "attendee_details", "location_coordinates_available", "has_check_in", "current_employee_checked_in", "status", "approval_notes",
            "approved_by", "approver_name", "approved_at", "meeting_started_at", "meeting_started_by", "meeting_started_by_name", "checked_out_at", "checked_out_by", "checked_out_by_name",
            "meeting_outcome", "meeting_notes", "scribe_outcome",
            "salespie_sync_status", "salespie_sync_error", "salespie_account_id", "salespie_opportunity_id", "salespie_contact_id", "salespie_synced_at",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "owner", "owner_name", "attendee_details", "location_coordinates_available", "has_check_in",
            "current_employee_checked_in", "status", "approval_notes", "approved_by", "approver_name", "approved_at",
            "meeting_started_at", "meeting_started_by", "meeting_started_by_name", "checked_out_at", "checked_out_by",
            "checked_out_by_name", "meeting_outcome", "meeting_notes", "scribe_outcome",
            "salespie_sync_status", "salespie_sync_error", "salespie_account_id", "salespie_opportunity_id",
            "salespie_contact_id", "salespie_synced_at", "created_at", "updated_at",
        ]

    def get_attendee_details(self, obj):
        return [
            {"id": str(employee.id), "full_name": employee.full_name, "employee_id": employee.employee_id}
            for employee in obj.attendees.all()
        ]

    def get_scribe_outcome(self, obj):
        try:
            outcome = obj.scribe_outcome
        except ClientVisitMeetingOutcome.DoesNotExist:
            return None
        return {
            "notes_status": outcome.notes_status,
            "has_content": outcome.has_content,
            "title": outcome.title,
            "summary": outcome.summary,
            "narrative": outcome.narrative,
            "decisions": outcome.decisions,
            "action_items": outcome.action_items,
            "attendees_present": outcome.attendees_present,
            "approved_by_name": outcome.approved_by_name,
            "approved_at": outcome.approved_at.isoformat() if outcome.approved_at else None,
            "scribe_url": outcome.scribe_url,
            "updated_at": outcome.updated_at.isoformat(),
        }

    def get_location_coordinates_available(self, obj):
        return obj.customer_latitude is not None and obj.customer_longitude is not None

    def get_has_check_in(self, obj):
        if "check_ins" in getattr(obj, "_prefetched_objects_cache", {}):
            return bool(obj.check_ins.all())
        return obj.check_ins.exists()

    def get_current_employee_checked_in(self, obj):
        user = self.context.get("request")
        employee = getattr(getattr(user, "user", None), "employee", None)
        return bool(employee and obj.check_ins.filter(employee=employee, is_within_geofence=True).exists())

    def validate(self, attrs):
        start = attrs.get("start_time", getattr(self.instance, "start_time", None))
        end = attrs.get("end_time", getattr(self.instance, "end_time", None))
        if start and end and end <= start:
            raise serializers.ValidationError({"end_time": "End time must be after start time."})
        return attrs

    def create(self, validated_data):
        attendees = validated_data.pop("attendees", [])
        visit = ClientVisit.objects.create(**validated_data)
        visit.attendees.set(attendees)
        return visit
