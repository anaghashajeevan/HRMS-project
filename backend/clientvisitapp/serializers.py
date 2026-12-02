from rest_framework import serializers

from HRMSapp.models import Employee
from .models import ClientVisit


class ClientVisitSerializer(serializers.ModelSerializer):
    attendees = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Employee.objects.filter(status__in=["ACTIVE", "PROBATION", "NOTICE_PERIOD"], is_deleted=False),
        required=False,
    )
    owner_name = serializers.CharField(source="owner.full_name", read_only=True)
    approver_name = serializers.CharField(source="approved_by.full_name", read_only=True, allow_null=True)
    attendee_details = serializers.SerializerMethodField()

    class Meta:
        model = ClientVisit
        fields = [
            "id", "project_management_project_id", "customer_company", "customer_address", "customer_location",
            "meeting_with", "meeting_date", "start_time", "end_time", "agenda", "notes",
            "owner", "owner_name", "attendees", "attendee_details", "status", "approval_notes",
            "approved_by", "approver_name", "approved_at", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "owner", "owner_name", "attendee_details", "status", "approval_notes", "approved_by", "approver_name", "approved_at", "created_at", "updated_at"]

    def get_attendee_details(self, obj):
        return [
            {"id": str(employee.id), "full_name": employee.full_name, "employee_id": employee.employee_id}
            for employee in obj.attendees.all()
        ]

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
