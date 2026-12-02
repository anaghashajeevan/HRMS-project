import datetime
import hmac

from django.conf import settings
from django.core.exceptions import ObjectDoesNotExist
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from HRMSapp.models import UserAccount
from .models import ClientVisit, ClientVisitMeetingOutcome


class ScribeNotConfigured(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Scribe integration is not configured."
    default_code = "scribe_not_configured"


class ScribeIntegrationToken(BasePermission):
    message = "Invalid or missing Scribe integration token."

    def has_permission(self, request, view):
        expected = getattr(settings, "SCRIBE_INTEGRATION_TOKEN", "")
        if not expected:
            return False
        provided = (request.headers.get("X-Scribe-Integration-Token") or "").strip()
        if not provided:
            return False
        return hmac.compare_digest(provided, expected)


class _BaseScribeIntegrationView(APIView):
    authentication_classes = []
    permission_classes = [ScribeIntegrationToken]

    def initial(self, request, *args, **kwargs):
        if not getattr(settings, "SCRIBE_INTEGRATION_TOKEN", ""):
            raise ScribeNotConfigured()
        super().initial(request, *args, **kwargs)


def resolve_employee(sso_user_id: str | None, email: str | None):
    sso = (sso_user_id or "").strip()
    em = (email or "").strip()

    if sso:
        account = UserAccount.objects.select_related("employee").filter(sso_user_id=sso).first()
        if account and account.employee:
            return account.employee

    if em:
        account = UserAccount.objects.select_related("employee").filter(email__iexact=em).first()
        if account and account.employee:
            return account.employee

    return None


def _identity_dict(employee, role: str) -> dict:
    try:
        account = employee.user_account
    except ObjectDoesNotExist:
        account = None

    email = ((account.email if account and account.email else "") or employee.official_email or "").strip().lower()
    sso_user_id = (account.sso_user_id or "") if account else ""
    return {
        "name": employee.full_name,
        "employee_id": employee.employee_id,
        "sso_user_id": sso_user_id,
        "email": email,
        "role": role,
    }


def participant_identities(visit: ClientVisit) -> list[dict]:
    participants = [_identity_dict(visit.owner, "OWNER")]
    for attendee in visit.attendees.all():
        if attendee.id == visit.owner_id:
            continue
        participants.append(_identity_dict(attendee, "ATTENDEE"))
    return participants


def visit_payload(visit: ClientVisit) -> dict:
    try:
        outcome_obj = visit.meeting_outcome
    except ClientVisitMeetingOutcome.DoesNotExist:
        outcome_obj = None

    outcome = None
    if outcome_obj is not None:
        outcome = {
            "notes_status": outcome_obj.notes_status,
            "scribe_meeting_id": outcome_obj.scribe_meeting_id,
            "has_content": outcome_obj.has_content,
            "updated_at": outcome_obj.updated_at.isoformat(),
        }

    return {
        "id": visit.id,
        "status": visit.status,
        "customer_company": visit.customer_company,
        "customer_address": visit.customer_address,
        "customer_location": visit.customer_location,
        "meeting_with": visit.meeting_with,
        "meeting_date": visit.meeting_date.isoformat(),
        "start_time": visit.start_time.strftime("%H:%M"),
        "end_time": visit.end_time.strftime("%H:%M"),
        "agenda": visit.agenda,
        "owner_name": visit.owner.full_name,
        "participants": participant_identities(visit),
        "outcome": outcome,
    }


def _sanitize_decisions(raw) -> list[str]:
    if not isinstance(raw, list):
        return []
    result = []
    for item in raw:
        if isinstance(item, str):
            text = item.strip()
            if text:
                result.append(text[:1000])
        if len(result) >= 50:
            break
    return result


def _sanitize_action_items(raw) -> list[dict]:
    if not isinstance(raw, list):
        return []
    result = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        text = str(item.get("text") or "").strip()
        if not text:
            continue
        entry = {"text": text[:1000]}
        owner = str(item.get("owner") or "").strip()
        due = str(item.get("due") or "").strip()
        if owner:
            entry["owner"] = owner[:255]
        if due:
            entry["due"] = due[:50]
        result.append(entry)
    return result


def _sanitize_attendees(raw) -> list[str]:
    if not isinstance(raw, list):
        return []
    result = []
    for item in raw:
        if isinstance(item, str):
            name = item.strip()
            if name:
                result.append(name[:255])
        if len(result) >= 100:
            break
    return result


class ScribeVisitListView(_BaseScribeIntegrationView):
    def get(self, request):
        from_raw = (request.query_params.get("from") or "").strip()
        if not from_raw:
            return Response({"detail": "Missing required 'from' query parameter (YYYY-MM-DD)."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            from_date = datetime.date.fromisoformat(from_raw)
        except ValueError:
            return Response({"detail": "Invalid 'from' date format. Expected YYYY-MM-DD."}, status=status.HTTP_400_BAD_REQUEST)

        sso_user_id = request.query_params.get("sso_user_id", "")
        email = request.query_params.get("email", "")
        employee = resolve_employee(sso_user_id, email)
        if not employee:
            return Response({"linked": False, "visits": []})

        visits = (
            ClientVisit.objects.filter(status=ClientVisit.STATUS_APPROVED, meeting_date__gte=from_date)
            .filter(Q(owner=employee) | Q(attendees=employee))
            .distinct()
            .select_related("owner__user_account", "meeting_outcome")
            .prefetch_related("attendees__user_account")
            .order_by("meeting_date", "start_time")[:200]
        )
        return Response({
            "linked": True,
            "employee_name": employee.full_name,
            "visits": [visit_payload(visit) for visit in visits],
        })


class ScribeVisitDetailView(_BaseScribeIntegrationView):
    def get(self, request, visit_id: int):
        visit = (
            ClientVisit.objects.select_related("owner__user_account", "meeting_outcome")
            .prefetch_related("attendees__user_account")
            .filter(pk=visit_id)
            .first()
        )
        if not visit:
            return Response({"detail": "Visit not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(visit_payload(visit))


class ScribeVisitOutcomeView(_BaseScribeIntegrationView):
    def post(self, request, visit_id: int):
        visit = ClientVisit.objects.filter(pk=visit_id).first()
        if not visit:
            return Response({"detail": "Visit not found."}, status=status.HTTP_404_NOT_FOUND)

        data = request.data if isinstance(request.data, dict) else {}
        notes_status = str(data.get("notes_status") or "").strip().upper()
        if notes_status not in (ClientVisitMeetingOutcome.NOTES_DRAFT, ClientVisitMeetingOutcome.NOTES_APPROVED):
            return Response({"detail": "notes_status must be DRAFT or APPROVED."}, status=status.HTTP_400_BAD_REQUEST)

        scribe_meeting_id = str(data.get("scribe_meeting_id") or "").strip()
        if not scribe_meeting_id:
            return Response({"detail": "scribe_meeting_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        if visit.status != ClientVisit.STATUS_APPROVED:
            return Response({"detail": "Visit is no longer approved in HRMS."}, status=status.HTTP_409_CONFLICT)

        outcome, _ = ClientVisitMeetingOutcome.objects.get_or_create(
            visit=visit,
            defaults={"scribe_meeting_id": scribe_meeting_id[:50]},
        )
        outcome.scribe_meeting_id = scribe_meeting_id[:50]
        outcome.scribe_url = str(data.get("scribe_url") or "").strip()[:500]
        outcome.notes_status = notes_status

        if notes_status == ClientVisitMeetingOutcome.NOTES_APPROVED:
            outcome.title = str(data.get("title") or "").strip()[:255]
            outcome.summary = str(data.get("summary") or "")
            outcome.narrative = str(data.get("narrative") or "")
            outcome.decisions = _sanitize_decisions(data.get("decisions"))
            outcome.action_items = _sanitize_action_items(data.get("action_items"))
            outcome.attendees_present = _sanitize_attendees(data.get("attendees_present"))

            raw_conf = data.get("overall_confidence")
            if raw_conf is not None and raw_conf != "":
                try:
                    outcome.overall_confidence = float(raw_conf)
                except (TypeError, ValueError):
                    outcome.overall_confidence = None
            else:
                outcome.overall_confidence = None

            approved_by_email = str(data.get("approved_by_email") or "").strip()[:255]
            approved_by_name = str(data.get("approved_by_name") or "").strip()[:255]
            if not approved_by_name or "@" in approved_by_name:
                if approved_by_email:
                    account = (
                        UserAccount.objects.select_related("employee")
                        .filter(email__iexact=approved_by_email)
                        .first()
                    )
                    emp = getattr(account, "employee", None) if account else None
                    approved_by_name = (emp.full_name or "").strip()[:255] if emp else ""
                else:
                    approved_by_name = ""

            outcome.approved_by_name = approved_by_name
            outcome.approved_by_email = approved_by_email

            approved_at_raw = data.get("approved_at")
            parsed_dt = parse_datetime(str(approved_at_raw)) if approved_at_raw else None
            if parsed_dt is not None and timezone.is_naive(parsed_dt):
                parsed_dt = timezone.make_aware(parsed_dt, timezone.get_current_timezone())
            outcome.approved_at = parsed_dt

            outcome.raw_payload = dict(data)
            outcome.has_content = True

        outcome.save()
        return Response({
            "ok": True,
            "notes_status": outcome.notes_status,
            "updated_at": outcome.updated_at.isoformat(),
        })
