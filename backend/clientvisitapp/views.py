from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils import timezone

from HRMSapp.models import Employee
from .models import ClientVisit
from .serializers import ClientVisitSerializer


def employee_is_sales(employee):
    if not employee:
        return False
    department = employee.department or employee.structure_location
    return bool(department and "sales" in department.name.casefold())


def is_sales_employee(user):
    return employee_is_sales(getattr(user, "employee", None))


def can_plan_client_visits(user):
    return is_sales_employee(user) or user.has_role("SYSTEM_ADMIN") or user.has_role("HR_ADMIN")


class SalesDepartmentOnly(permissions.BasePermission):
    message = "Client visit planning is available to Sales employees, HR Admins, and System Admins."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and can_plan_client_visits(request.user))


class ClientVisitOptionsAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def get(self, request):
        employees = Employee.objects.filter(
            status__in=["ACTIVE", "PROBATION", "NOTICE_PERIOD"], is_deleted=False
        ).select_related("department", "structure_location").order_by("first_name", "last_name")
        sales_employees = [employee for employee in employees if employee_is_sales(employee)]
        return Response({
            "employees": [{"id": str(e.id), "full_name": e.full_name, "employee_id": e.employee_id} for e in sales_employees],
        })


class ClientVisitListCreateAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def get(self, request):
        visits = ClientVisit.objects.select_related("owner", "approved_by", "meeting_outcome").prefetch_related("attendees")
        return Response(ClientVisitSerializer(visits, many=True).data)

    def post(self, request):
        serializer = ClientVisitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not getattr(request.user, "employee", None):
            return Response({"detail": "Your user account must be linked to an employee profile to own a visit plan."}, status=400)
        attendees = serializer.validated_data.get("attendees", [])
        if any(not employee_is_sales(employee) for employee in attendees):
            return Response({"attendees": "Only Sales department employees can be added."}, status=400)
        visit = serializer.save(owner=request.user.employee, status=ClientVisit.STATUS_PENDING)
        return Response(ClientVisitSerializer(visit).data, status=status.HTTP_201_CREATED)


class SalesHODOnly(permissions.BasePermission):
    message = "Only the Sales department HOD can approve client visit plans."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.has_role("HOD") and is_sales_employee(request.user))


class ClientVisitApprovalAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesHODOnly]

    def get(self, request):
        visits = ClientVisit.objects.select_related("owner", "approved_by", "meeting_outcome").prefetch_related("attendees")
        return Response(ClientVisitSerializer(visits, many=True).data)

    def post(self, request, visit_id):
        try:
            visit = ClientVisit.objects.select_related("owner").get(pk=visit_id, status=ClientVisit.STATUS_PENDING)
        except ClientVisit.DoesNotExist:
            return Response({"detail": "Pending client visit plan not found."}, status=status.HTTP_404_NOT_FOUND)
        action = request.data.get("action")
        notes = str(request.data.get("notes", "")).strip()
        if action not in ("approve", "reject"):
            return Response({"action": "Choose approve or reject."}, status=status.HTTP_400_BAD_REQUEST)
        if action == "reject" and len(notes) < 3:
            return Response({"notes": "Please provide a reason for rejection."}, status=status.HTTP_400_BAD_REQUEST)
        visit.status = ClientVisit.STATUS_APPROVED if action == "approve" else ClientVisit.STATUS_REJECTED
        visit.approval_notes = notes
        visit.approved_by = getattr(request.user, "employee", None)
        visit.approved_at = timezone.now()
        visit.save(update_fields=["status", "approval_notes", "approved_by", "approved_at", "updated_at"])
        return Response(ClientVisitSerializer(visit).data)
