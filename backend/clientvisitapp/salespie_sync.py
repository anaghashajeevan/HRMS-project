"""Push completed client visit outcomes to SalesPie."""

import logging

import requests
from django.conf import settings
from django.utils import timezone

from .models import ClientVisit

logger = logging.getLogger(__name__)


def sync_client_visit_to_salespie(visit_id):
    visit = ClientVisit.objects.select_related("owner", "owner__user_account").get(pk=visit_id)
    if visit.meeting_outcome not in (ClientVisit.MEETING_INTERESTED, ClientVisit.MEETING_NOT_INTERESTED) or not visit.checked_out_at:
        return visit
    if visit.salespie_sync_status == "SYNCED":
        return visit

    base_url = str(getattr(settings, "SALESPIE_BACKEND_URL", "") or "").rstrip("/")
    token = str(getattr(settings, "HRMS_BUDGET_FEED_TOKEN", "") or "").strip()
    owner_email = str(
        getattr(visit.owner, "official_email", "")
        or getattr(getattr(visit.owner, "user_account", None), "email", "")
        or ""
    ).strip()
    tenant_id = getattr(settings, "SALESPIE_CLIENT_VISIT_TENANT_ID", 1)
    if not base_url or not token:
        return _mark_failed(visit, "SalesPie integration is missing its backend URL or shared integration token.")
    if not owner_email:
        return _mark_failed(visit, "The visit owner has no HRMS email address to match to a SalesPie user.")

    visit.salespie_sync_status = "SYNCING"
    visit.salespie_sync_error = ""
    visit.save(update_fields=["salespie_sync_status", "salespie_sync_error", "updated_at"])
    path = str(getattr(settings, "SALESPIE_CLIENT_VISIT_PATH", "api/hrms/client-visits/")).strip("/")
    interested = visit.meeting_outcome == ClientVisit.MEETING_INTERESTED
    payload = {
        "source_visit_id": visit.pk,
        "tenant_company_id": tenant_id,
        "owner_email": owner_email,
        "owner_name": visit.owner.full_name,
        "outcome": "interested" if interested else "not_interested",
        "account": {
            "name": visit.customer_company,
            "address": visit.customer_address,
            "location": visit.customer_location,
            "contact_name": visit.meeting_with,
            "contact_phone": visit.meeting_contact,
        },
    }
    # A Not Interested outcome still creates the client account, but it must
    # not create a contact or opportunity in SalesPie.
    if interested:
        payload["opportunity"] = {
            "meeting_date": visit.meeting_date.isoformat(),
            "start_time": visit.start_time.isoformat(),
            "end_time": visit.end_time.isoformat(),
            "meeting_started_at": visit.meeting_started_at.isoformat() if visit.meeting_started_at else "",
            "checked_out_at": visit.checked_out_at.isoformat(),
            "agenda": visit.agenda,
            "meeting_notes": visit.meeting_notes,
            "customer_pic": visit.meeting_with,
            "customer_pic_phone": visit.meeting_contact,
            "outcome": "interested" if interested else "not_interested",
            "rank": "Rank E",
        }
    try:
        response = requests.post(
            f"{base_url}/{path}/",
            json=payload,
            headers={"X-HRMS-ClientVisit-Token": token},
            timeout=getattr(settings, "SALESPIE_CLIENT_VISIT_TIMEOUT_SECONDS", 15),
        )
        response.raise_for_status()
        result = response.json()
        if not isinstance(result, dict) or result.get("success") is False:
            raise ValueError("SalesPie did not confirm successful processing.")
        account_id = _required_id(result, "account_id")
        opportunity_id = contact_id = None
        if interested:
            opportunity_id = _required_id(result, "opportunity_id")
    except (requests.RequestException, ValueError, TypeError, KeyError) as exc:
        error_response = getattr(exc, "response", None)
        upstream_status = getattr(error_response, "status_code", None)
        upstream_detail = _safe_upstream_detail(error_response)
        if upstream_status:
            message = f"SalesPie sync failed (HTTP {upstream_status})"
            if upstream_detail:
                message += f": {upstream_detail}"
            else:
                message += ". Check SalesPie integration logs."
        else:
            message = "Could not connect to SalesPie or read its response. Check the SalesPie service and integration logs."
        logger.warning(
            "Client visit %s SalesPie sync failed (http_status=%s, error_type=%s, upstream_detail=%s)",
            visit.pk, upstream_status, type(exc).__name__, upstream_detail or "unavailable",
        )
        return _mark_failed(visit, message)

    visit.salespie_sync_status = "SYNCED"
    visit.salespie_sync_error = ""
    visit.salespie_account_id = account_id
    visit.salespie_opportunity_id = opportunity_id
    visit.salespie_contact_id = contact_id
    visit.salespie_synced_at = timezone.now()
    visit.save(update_fields=[
        "salespie_sync_status", "salespie_sync_error", "salespie_account_id",
        "salespie_opportunity_id", "salespie_contact_id", "salespie_synced_at", "updated_at",
    ])
    return visit


def _mark_failed(visit, message):
    visit.salespie_sync_status = "FAILED"
    visit.salespie_sync_error = message
    visit.save(update_fields=["salespie_sync_status", "salespie_sync_error", "updated_at"])
    return visit


def _required_id(result, key):
    value = int(result[key])
    if value < 1:
        raise ValueError(f"SalesPie returned an invalid {key}.")
    return value


def _safe_upstream_detail(response):
    """Extract a brief API error without logging HTML or request credentials."""
    if response is None:
        return ""
    try:
        body = response.json()
    except (ValueError, TypeError):
        return ""
    if not isinstance(body, dict):
        return ""
    detail = next((body.get(key) for key in ("detail", "message", "error") if body.get(key)), "")
    if isinstance(detail, (dict, list)):
        detail = str(detail)
    return " ".join(str(detail).split())[:300]
