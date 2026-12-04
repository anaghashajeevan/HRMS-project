from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils import timezone
from django.db import transaction
from django.db.models import Count, Q
from django.conf import settings
from django.core.cache import cache
import re
import hashlib
import logging
import requests
from math import asin, cos, radians, sin, sqrt
from urllib.parse import parse_qs, unquote, urlencode, urljoin, urlparse
from urllib.error import URLError
from urllib.request import Request, build_opener
import json
from datetime import date, timedelta

from HRMSapp.models import Employee, Notification
from .models import ClientVisit, ClientVisitCheckIn, SalesActivity
from .serializers import ClientVisitSerializer

logger = logging.getLogger(__name__)

STATIC_SALES_DAILY_TARGETS = (
    ("new_companies_identified", "New companies identified", "20", "new_companies_identified"),
    ("customer_visits", "New company visits", "4–5", "customer_visits"),
    ("decision_maker_meetings", "Decision-maker meetings", "3–4", "decision_maker_meetings"),
    ("new_decision_maker_contact", "New contacts", "6–8", "new_decision_maker_contact"),
    ("telecalling", "Telecalls", "10", "telecalling"),
    ("product_presentations", "Product presentations", "2", "product_presentations"),
    ("qualified_leads", "Qualified leads", "1–2", "qualified_leads"),
    ("demos_scheduled", "Technical demonstrations scheduled", "1", "demos_scheduled"),
    ("quotations", "RFQ opportunities", "1–2", "quotations"),
    ("follow_ups", "Same-day CRM updates", "20%", "follow_ups"),
)


def employee_is_sales(employee):
    if not employee:
        return False
    department = employee.department or employee.structure_location
    return bool(department and "sales" in department.name.casefold())


def is_sales_employee(user):
    return employee_is_sales(getattr(user, "employee", None))


def can_plan_client_visits(user):
    return (is_sales_employee(user) or user.has_role("HOD") or
            user.has_role("SYSTEM_ADMIN") or user.has_role("HR_ADMIN"))


def can_view_visit_locations(user):
    return bool(user.has_role("SYSTEM_ADMIN") or user.has_role("HR_ADMIN") or
                (user.has_role("HOD") and is_sales_employee(user)))


def distance_meters(lat1, lon1, lat2, lon2):
    radius = 6371000
    dlat, dlon = radians(lat2 - lat1), radians(lon2 - lon1)
    value = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2
    return 2 * radius * asin(sqrt(value))


def extract_map_coordinates(value):
    # Maps URLs are often copied with percent-encoded separators (and some short
    # links encode them twice), so decode before inspecting the URL components.
    value = unquote(unquote(str(value or "")))
    # Google short links redirect to exact coordinates in a path such as
    # /maps/search/11.292022,+75.848485. Parse that destination before any
    # viewport or data-layer markers.
    path_match = re.search(
        r"/maps/search/(-?\d{1,2}(?:\.\d+)?)[,;+%20]+(-?\d{1,3}(?:\.\d+)?)(?:[,/?&]|$)",
        value,
        re.IGNORECASE,
    )
    if path_match:
        lat, lon = map(float, path_match.groups())
        if -90 <= lat <= 90 and -180 <= lon <= 180:
            return lat, lon
    # Explicit coordinate query parameters also take precedence over page data.
    query_match = re.search(
        r"[?&](?:query|q|destination)=\s*(-?\d+(?:\.\d+)?)[,;+%20\s]+(-?\d+(?:\.\d+)?)(?:[&]|$)",
        value,
        re.IGNORECASE,
    )
    if query_match:
        lat, lon = map(float, query_match.groups())
        if -90 <= lat <= 90 and -180 <= lon <= 180:
            return lat, lon
    # Google sometimes separates the data markers with other !-fields.
    marker_patterns = [
        (r"!3d(-?\d+(?:\.\d+)?)(?:(?!!3d|!4d|!2d).){0,160}!4d(-?\d+(?:\.\d+)?)", False),
        (r"!4d(-?\d+(?:\.\d+)?)(?:(?!!4d|!3d|!2d).){0,160}!3d(-?\d+(?:\.\d+)?)", True),
        (r"!2d(-?\d+(?:\.\d+)?)(?:(?!!2d|!3d|!4d).){0,160}!3d(-?\d+(?:\.\d+)?)", True),
    ]
    for pattern, swap in marker_patterns:
        match = re.search(pattern, value, re.IGNORECASE)
        if match:
            first, second = map(float, match.groups())
            lat, lon = (second, first) if swap else (first, second)
            if -90 <= lat <= 90 and -180 <= lon <= 180:
                return lat, lon
    patterns = [
        r"!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)",
        r"!4d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)",  # Google data links may reverse longitude/latitude markers
        r"!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)",  # Some Google links encode longitude before latitude
        r"!3d(-?\d+(?:\.\d+)?)!2d(-?\d+(?:\.\d+)?)",
        r"(?:query|q|destination)=\s*(-?\d+(?:\.\d+)?)[,;\s]+(-?\d+(?:\.\d+)?)",
        r"(?:ll|center|sll)=\s*(-?\d+(?:\.\d+)?)[,;\s]+(-?\d+(?:\.\d+)?)",
        r"@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)",  # Viewport center is less precise than a pin
    ]
    for pattern in patterns:
        match = re.search(pattern, value, re.IGNORECASE)
        if match:
            lat, lon = map(float, match.groups())
            # !3d is latitude and !4d is longitude in Google's standard pin URL.
            # Swap only for the alternate patterns that deliberately capture lon first.
            if pattern.startswith(r"!4d") or pattern.startswith(r"!2d"):
                lat, lon = lon, lat
            if -90 <= lat <= 90 and -180 <= lon <= 180:
                return lat, lon
    # Also allow coordinates copied directly from Maps, e.g. "12.9716, 77.5946".
    match = re.search(r"(?<![\d.])(-?\d{1,2}(?:\.\d+)?)[,;\s]+(-?\d{1,3}(?:\.\d+)?)(?![\d.])", value)
    if match and not re.match(r"^https?://", value, re.IGNORECASE):
        lat, lon = map(float, match.groups())
        if -90 <= lat <= 90 and -180 <= lon <= 180:
            return lat, lon
    return None, None


def expand_google_maps_url(value):
    value = str(value or "").strip()
    if not re.match(r"^https?://", value, re.IGNORECASE) and re.match(
        r"^(?:(?:www\.)?google\.[a-z.]+/maps|maps\.google\.[a-z.]+/|maps\.app\.goo\.gl/|goo\.gl/maps/|g\.co/maps/)",
        value,
        re.IGNORECASE,
    ):
        value = "https://" + value
    parsed = urlparse(value)
    if parsed.scheme not in ("http", "https") or not _is_google_maps_host(parsed.hostname):
        return value
    current_url = value
    headers = {"User-Agent": "Mozilla/5.0 (compatible; HRMS-ClientVisit/1.0)", "Accept": "text/html,application/xhtml+xml"}
    # Follow only Google-owned Maps redirects so a pasted URL cannot make the server
    # request arbitrary internal or third-party addresses.
    for _ in range(8):
        current = urlparse(current_url)
        if current.scheme not in ("http", "https") or not _is_google_maps_host(current.hostname):
            return value
        try:
            response = requests.get(current_url, headers=headers, timeout=8, allow_redirects=False, stream=True)
            try:
                if response.is_redirect or response.is_permanent_redirect:
                    next_url = urljoin(current_url, response.headers.get("Location", ""))
                    if not _is_google_maps_host(urlparse(next_url).hostname):
                        return value
                    # The short-link redirect itself often contains the exact
                    # pin. Parse it before requesting the destination page; that
                    # page can be slow or unavailable even though its Location
                    # header already gave us the coordinates.
                    coordinates = extract_map_coordinates(next_url)
                    if coordinates[0] is not None:
                        latitude, longitude = coordinates
                        return f"https://www.google.com/maps/@{latitude},{longitude}"
                    current_url = next_url
                    continue
                # Page HTML contains unrelated nearby and viewport coordinates.
                # Only resolve from the redirect URL itself.
                coordinates = extract_map_coordinates(response.url)
                if coordinates[0] is not None:
                    latitude, longitude = coordinates
                    return f"https://www.google.com/maps/@{latitude},{longitude}"
                return response.url
            finally:
                response.close()
        except requests.RequestException:
            return value
    return current_url


def resolve_google_maps_coordinates(value, fallback_address=""):
    """Resolve Maps coordinates, then configured free geocoders and OSM fallbacks."""
    coordinates = extract_map_coordinates(value)
    if coordinates[0] is not None:
        return coordinates

    expanded_url = expand_google_maps_url(value)
    coordinates = extract_map_coordinates(expanded_url)
    if coordinates[0] is not None:
        return coordinates

    parsed = urlparse(expanded_url)
    if _is_google_maps_short_link(value):
        # Never replace an unresolved short-link pin with an approximate address
        # geocode; that can silently point to another place.
        return None, None
    query = parse_qs(parsed.query)
    map_query = (query.get("query") or query.get("q") or query.get("destination") or [""])[0]
    map_query = unquote(map_query).replace("+", " ").strip()
    if not map_query:
        path_parts = [unquote(part).replace("+", " ") for part in parsed.path.split("/") if part]
        if "place" in path_parts:
            place_index = path_parts.index("place")
            if place_index + 1 < len(path_parts):
                candidate = path_parts[place_index + 1]
                if not candidate.startswith(("data=", "@")):
                    map_query = map_query or candidate

    address = str(fallback_address or "").strip()
    search_queries = []
    # Search both the full address and the Maps place label. Some providers return
    # no match for a new company name but can resolve its street/city address.
    for candidate in (
        f"{map_query}, {address}" if map_query and address else "",
        address,
        map_query,
    ):
        candidate = candidate.strip(" ,")
        if candidate and candidate.casefold() not in {item.casefold() for item in search_queries}:
            search_queries.append(candidate)
    if not search_queries:
        return None, None

    def get_cache_key(candidate):
        digest = hashlib.sha256(candidate.casefold().encode("utf-8")).hexdigest()
        return "clientvisit_geocode_v6_" + digest

    def save_coordinates(candidate, latitude, longitude):
        coordinates = (float(latitude), float(longitude))
        if -90 <= coordinates[0] <= 90 and -180 <= coordinates[1] <= 180:
            cache.set(get_cache_key(candidate), coordinates, timeout=60 * 60 * 24 * 30)
            return coordinates
        return None

    for candidate in search_queries:
        cached_coordinates = cache.get(get_cache_key(candidate))
        if cached_coordinates:
            return cached_coordinates

    # Optional free-tier providers. Keys are read from environment settings and are
    # never included in logs or returned to the client. Either provider can be used
    # if the company server cannot reach the public OSM endpoints.
    locationiq_key = getattr(settings, "LOCATIONIQ_API_KEY", "")
    if locationiq_key:
        for candidate in search_queries:
            try:
                response = requests.get(
                    "https://us1.locationiq.com/v1/search",
                    params={"key": locationiq_key, "q": candidate, "format": "json", "limit": 1},
                    headers={"User-Agent": "HRMS-ClientVisit/1.0"},
                    timeout=8,
                )
                response.raise_for_status()
                payload = response.json()
                if payload:
                    coordinates = save_coordinates(candidate, payload[0]["lat"], payload[0]["lon"])
                    if coordinates:
                        return coordinates
                logger.info("LocationIQ returned no result for a client visit location query.")
            except (requests.RequestException, ValueError, KeyError, TypeError, IndexError) as error:
                status_code = getattr(getattr(error, "response", None), "status_code", None)
                if status_code == 404:
                    logger.info("LocationIQ returned no match for a client visit location candidate.")
                else:
                    logger.warning("LocationIQ lookup failed (http_status=%s, error_type=%s).", status_code, type(error).__name__)

    geoapify_key = getattr(settings, "GEOAPIFY_API_KEY", "")
    if geoapify_key:
        for candidate in search_queries:
            try:
                response = requests.get(
                    "https://api.geoapify.com/v1/geocode/search",
                    params={"apiKey": geoapify_key, "text": candidate, "limit": 1},
                    headers={"User-Agent": "HRMS-ClientVisit/1.0"},
                    timeout=8,
                )
                response.raise_for_status()
                features = response.json().get("features", [])
                if features:
                    longitude, latitude = features[0]["geometry"]["coordinates"]
                    coordinates = save_coordinates(candidate, latitude, longitude)
                    if coordinates:
                        return coordinates
                logger.info("Geoapify returned no result for a client visit location query.")
            except (requests.RequestException, ValueError, KeyError, TypeError, IndexError) as error:
                status_code = getattr(getattr(error, "response", None), "status_code", None)
                logger.warning("Geoapify lookup failed (http_status=%s, error_type=%s).", status_code, type(error).__name__)

    # Nominatim requires at most one request per second per application.
    if cache.add("clientvisit_nominatim_request_lock", True, timeout=1.2):
        params = urlencode({"format": "jsonv2", "limit": 1, "q": search_queries[0]})
        request = Request("https://nominatim.openstreetmap.org/search?" + params, headers={
            "User-Agent": f"HRMS-ClientVisit/1.0 (contact: {settings.DEFAULT_FROM_EMAIL})",
            "Accept": "application/json",
        })
        try:
            with build_opener().open(request, timeout=8) as response:
                payload = json.loads(response.read().decode("utf-8"))
            if payload:
                coordinates = save_coordinates(search_queries[0], payload[0]["lat"], payload[0]["lon"])
                if coordinates:
                    return coordinates
        except (URLError, TimeoutError, ValueError, KeyError, OSError) as error:
            logger.info("Nominatim lookup did not return a usable result (error_type=%s).", type(error).__name__)
    else:
        logger.info("Skipped Nominatim lookup because another client visit lookup is within the one-second rate limit.")

    # Photon is a second free OpenStreetMap-based geocoder if Nominatim has no result.
    if cache.add("clientvisit_photon_request_lock", True, timeout=1.2):
        for candidate in search_queries:
            request = Request(
                "https://photon.komoot.io/api/?" + urlencode({"q": candidate, "limit": 1, "lang": "en"}),
                headers={"User-Agent": f"HRMS-ClientVisit/1.0 (contact: {settings.DEFAULT_FROM_EMAIL})", "Accept": "application/json"},
            )
            try:
                with build_opener().open(request, timeout=8) as response:
                    payload = json.loads(response.read().decode("utf-8"))
                features = payload.get("features", [])
                if features:
                    longitude, latitude = features[0]["geometry"]["coordinates"]
                    coordinates = save_coordinates(candidate, latitude, longitude)
                    if coordinates:
                        return coordinates
            except (URLError, TimeoutError, ValueError, KeyError, OSError) as error:
                logger.info("Photon lookup failed (error_type=%s).", type(error).__name__)
    else:
        logger.info("Skipped Photon lookup because another client visit lookup is within the one-second rate limit.")
    return None, None


def _is_google_maps_host(hostname):
    if not hostname:
        return False
    hostname = hostname.lower().rstrip(".")
    return hostname in {"maps.app.goo.gl", "goo.gl", "g.co", "maps.google.com", "google.com", "www.google.com", "google.co.in"} or hostname.endswith((".google.com", ".google.co.in"))


def _is_google_maps_short_link(value):
    value = str(value or "").strip()
    if not re.match(r"^https?://", value, re.IGNORECASE):
        value = "https://" + value
    hostname = urlparse(value).hostname
    return bool(hostname and hostname.lower().rstrip(".") in {"maps.app.goo.gl", "goo.gl", "g.co"})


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


class SalesActivityAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def get(self, request):
        employee = getattr(request.user, "employee", None)
        is_admin = request.user.has_role("SYSTEM_ADMIN") or request.user.has_role("HR_ADMIN")
        is_sales_hod = request.user.has_role("HOD")
        if employee is None and not (is_admin or is_sales_hod):
            return Response({"detail": "Your account is not linked to an employee profile."}, status=400)
        today = timezone.localdate()
        if is_admin or is_sales_hod:
            period = request.query_params.get("period", "today")
            selected_date = request.query_params.get("date")
            if period == "yesterday":
                date_from = date_to = today - timedelta(days=1)
            elif period == "week":
                date_from, date_to = today - timedelta(days=today.weekday()), today
            elif period == "month":
                date_from, date_to = today.replace(day=1), today
            elif period == "date":
                try:
                    date_from = date_to = date.fromisoformat(selected_date or "")
                except ValueError:
                    return Response({"date": "Choose a valid date in YYYY-MM-DD format."}, status=400)
            elif period == "today":
                date_from = date_to = today
            else:
                return Response({"period": "Choose today, yesterday, week, month, or date."}, status=400)
            sales_employees = [item for item in Employee.objects.filter(
                is_deleted=False, status__in=["ACTIVE", "PROBATION", "NOTICE_PERIOD"]
            ).select_related("department", "structure_location", "user_account").order_by("first_name", "last_name") if employee_is_sales(item)]
            team = [self._employee_dashboard(item, date_from, date_to) for item in sales_employees]
            return Response({"view": "hod", "date_from": date_from.isoformat(), "date_to": date_to.isoformat(), "period": period, "team": team})

        return Response({"view": "employee", "date_from": today.isoformat(), "date_to": today.isoformat(), **self._employee_dashboard(employee, today, today)})

    def _employee_dashboard(self, employee, date_from, date_to):
        participant_visits = ClientVisit.objects.filter(Q(owner=employee) | Q(attendees=employee)).distinct()
        completed_visits = participant_visits.filter(status=ClientVisit.STATUS_APPROVED, checked_out_at__isnull=False).order_by("-meeting_date", "-start_time")
        activities = SalesActivity.objects.filter(employee=employee, created_at__date__range=(date_from, date_to)).select_related("visit", "visit__owner").prefetch_related("visit__attendees")
        actuals = {row["action_category"]: row["count"] for row in activities.exclude(action_category="").values("action_category").annotate(count=Count("id"))}
        # Visit totals use the scheduled meeting date. A prospect is created when
        # the employee submits the checkout outcome, so count Interested outcomes
        # by their checkout date instead of the scheduled date.
        period_visits = completed_visits.filter(meeting_date__range=(date_from, date_to))
        prospect_count = completed_visits.filter(
            checked_out_at__date__range=(date_from, date_to),
            meeting_outcome=ClientVisit.MEETING_INTERESTED,
        ).values("customer_company").distinct().count()
        rows = [{
            "category": category,
            "label": label,
            "target": target,
            "actual": actuals.get(actual_key, 0),
        } for category, label, target, actual_key in STATIC_SALES_DAILY_TARGETS]
        return {
            "date_from": date_from.isoformat(),
            "date_to": date_to.isoformat(),
            "employee": {"id": str(employee.id), "name": employee.full_name, "employee_id": employee.employee_id},
            "visits": [{"id": item.id, "customer_company": item.customer_company, "meeting_date": item.meeting_date.isoformat(), "agenda": item.agenda} for item in completed_visits],
            "activities": [{
                "id": item.id, "visit_id": item.visit_id, "customer_company": item.visit.customer_company,
                "business": item.business, "requirement": item.requirement, "next_action": item.next_action,
                "action_category": item.action_category, "due_date": item.due_date, "created_at": item.created_at.isoformat(),
                "meeting": {
                    "meeting_date": item.visit.meeting_date.isoformat(),
                    "start_time": item.visit.start_time.isoformat(), "end_time": item.visit.end_time.isoformat(),
                    "customer_address": item.visit.customer_address, "customer_location": item.visit.customer_location,
                    "meeting_with": item.visit.meeting_with, "meeting_contact": item.visit.meeting_contact,
                    "agenda": item.visit.agenda, "notes": item.visit.notes,
                    "status": item.visit.status, "outcome": item.visit.meeting_outcome,
                    "meeting_notes": item.visit.meeting_notes,
                    "owner": item.visit.owner.full_name,
                    "attendees": [person.full_name for person in item.visit.attendees.all()],
                    "checked_out_at": item.visit.checked_out_at.isoformat() if item.visit.checked_out_at else None,
                },
            } for item in activities],
            "summary": {"new_prospects": prospect_count, "unique_visits": period_visits.values("id").distinct().count(), "dojo_leads": actuals.get("qualified_leads", 0), "order_value": None},
            "rows": rows,
        }

    def post(self, request):
        employee = getattr(request.user, "employee", None)
        if "target" in request.data:
            return Response({"detail": "Daily sales targets are fixed and cannot be edited."}, status=403)

        if employee is None:
            return Response({"detail": "Your account is not linked to an employee profile."}, status=400)
        try:
            visit = ClientVisit.objects.get(pk=request.data.get("visit_id"), status=ClientVisit.STATUS_APPROVED, checked_out_at__isnull=False)
        except (ClientVisit.DoesNotExist, TypeError, ValueError):
            return Response({"visit_id": "Choose one of your completed, approved client visits."}, status=400)
        if visit.owner_id != employee.id and not visit.attendees.filter(pk=employee.pk).exists():
            return Response({"visit_id": "You can only add activities for visits where you were the owner or an attendee."}, status=403)
        next_action = str(request.data.get("next_action", "")).strip()
        if not next_action:
            return Response({"next_action": "Enter or select a next action."}, status=400)
        category = str(request.data.get("action_category", ""))
        if category not in dict(SalesActivity.ACTION_CHOICES):
            category = ""
        activity = SalesActivity.objects.create(
            employee=employee, visit=visit, business=str(request.data.get("business", "")).strip(),
            requirement=str(request.data.get("requirement", "")).strip(), next_action=next_action[:100],
            action_category=category, due_date=str(request.data.get("due_date", "")).strip()[:80],
        )
        hods = Employee.objects.filter(
            is_deleted=False, status__in=["ACTIVE", "PROBATION", "NOTICE_PERIOD"], user_account__roles__role_name="HOD"
        ).select_related("department", "structure_location").distinct()
        for hod in hods:
            if employee_is_sales(hod):
                Notification.objects.create(
                    recipient=hod, notification_type="SYSTEM", title="Sales activity submitted",
                    message=f"{employee.full_name} saved a sales activity for {visit.customer_company}.",
                    link="/client-visits", metadata={"module": "sales_activity", "activity_id": activity.id, "employee_id": str(employee.id)},
                )
        return Response({"id": activity.id}, status=status.HTTP_201_CREATED)


class ClientVisitListCreateAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def get(self, request):
        employee = getattr(request.user, "employee", None)
        if employee is None and not can_view_visit_locations(request.user):
            return Response([])
        visits = ClientVisit.objects.all() if can_view_visit_locations(request.user) else ClientVisit.objects.filter(
            Q(owner=employee) | Q(attendees=employee)
        )
        visits = visits.distinct().select_related(
            "owner", "approved_by", "meeting_started_by", "checked_out_by", "scribe_outcome"
        ).prefetch_related("attendees", "check_ins")
        return Response(ClientVisitSerializer(visits, many=True, context={"request": request}).data)

    def post(self, request):
        serializer = ClientVisitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not getattr(request.user, "employee", None):
            return Response({"detail": "Your user account must be linked to an employee profile to own a visit plan."}, status=400)
        attendees = serializer.validated_data.get("attendees", [])
        if any(not employee_is_sales(employee) for employee in attendees):
            return Response({"attendees": "Only Sales department employees can be added."}, status=400)
        lat, lon = resolve_google_maps_coordinates(serializer.validated_data["customer_location"], serializer.validated_data["customer_address"])
        visit = serializer.save(owner=request.user.employee, status=ClientVisit.STATUS_PENDING,
                                customer_latitude=lat, customer_longitude=lon)
        return Response(ClientVisitSerializer(visit).data, status=status.HTTP_201_CREATED)


class SalesHODOnly(permissions.BasePermission):
    message = "Only an HOD or an Admin can approve client visit plans."

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        is_admin = request.user.has_role("SYSTEM_ADMIN") or request.user.has_role("HR_ADMIN")
        is_sales_hod = request.user.has_role("HOD")
        return bool(is_admin or is_sales_hod)


class ClientVisitApprovalAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesHODOnly]

    def get(self, request):
        visits = ClientVisit.objects.select_related(
            "owner", "approved_by", "checked_out_by", "scribe_outcome"
        ).prefetch_related("attendees", "check_ins")
        return Response(ClientVisitSerializer(visits, many=True, context={"request": request}).data)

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


class ClientVisitCheckInAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def post(self, request, visit_id):
        employee = getattr(request.user, "employee", None)
        if employee is None:
            return Response({"detail": "Your account is not linked to an employee profile."}, status=400)
        try:
            visit = ClientVisit.objects.get(pk=visit_id)
        except ClientVisit.DoesNotExist:
            return Response({"detail": "Client visit not found."}, status=404)
        if employee != visit.owner and not visit.attendees.filter(pk=employee.pk).exists():
            return Response({"detail": "Only the visit owner or an attendee can check in."}, status=403)
        if visit.status != ClientVisit.STATUS_APPROVED:
            return Response({"detail": "Check-in is available after the visit is approved."}, status=400)
        if visit.meeting_date != timezone.localdate():
            return Response({"detail": "Check-in is available on the scheduled meeting date."}, status=400)
        try:
            latitude = float(request.data["latitude"])
            longitude = float(request.data["longitude"])
            accuracy = float(request.data.get("accuracy", 0))
            if not (-90 <= latitude <= 90 and -180 <= longitude <= 180 and accuracy >= 0):
                raise ValueError
        except (KeyError, TypeError, ValueError):
            return Response({"detail": "Valid device coordinates and accuracy are required."}, status=400)
        # A previously resolved pin can be wrong (for example, if an older
        # resolver scraped unrelated coordinates from the Maps page). Always
        # refresh short links before check-in instead of trusting stale DB values.
        if (_is_google_maps_short_link(visit.customer_location) or
                visit.customer_latitude is None or visit.customer_longitude is None):
            resolved_latitude, resolved_longitude = resolve_google_maps_coordinates(
                visit.customer_location, visit.customer_address
            )
            if resolved_latitude is None or resolved_longitude is None:
                return Response({"detail": "Could not resolve the exact pin from this Google Maps short link. Update the pin with a full Maps pin URL or latitude, longitude coordinates before checking in."}, status=400)
            if (visit.customer_latitude != resolved_latitude or
                    visit.customer_longitude != resolved_longitude):
                visit.customer_latitude = resolved_latitude
                visit.customer_longitude = resolved_longitude
                visit.save(update_fields=["customer_latitude", "customer_longitude"])
        if visit.customer_latitude is None or visit.customer_longitude is None:
            return Response({"detail": "The configured geocoders could not find this location. Check the Google Maps pin link and complete address, then review the backend log for the LocationIQ HTTP status and server connectivity. Use Update pin to retry."}, status=400)
        distance = distance_meters(latitude, longitude, visit.customer_latitude, visit.customer_longitude)
        radius = getattr(settings, "CLIENT_VISIT_GEOFENCE_RADIUS_METERS", 1000)
        checkin, _ = ClientVisitCheckIn.objects.update_or_create(
            visit=visit, employee=employee,
            defaults={"latitude": latitude, "longitude": longitude, "accuracy_meters": accuracy,
                      "distance_meters": distance, "is_within_geofence": distance <= radius},
        )
        return Response({"checked_in_at": checkin.checked_in_at, "distance_meters": round(distance),
                         "is_within_geofence": checkin.is_within_geofence, "radius_meters": radius,
                         "employee_latitude": latitude, "employee_longitude": longitude,
                         "client_latitude": visit.customer_latitude, "client_longitude": visit.customer_longitude,
                         "accuracy_meters": accuracy})


class ClientVisitCheckOutAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def post(self, request, visit_id):
        employee = getattr(request.user, "employee", None)
        if employee is None:
            return Response({"detail": "Your account is not linked to an employee profile."}, status=400)

        outcome = str(request.data.get("meeting_outcome", "")).strip().upper()
        notes = str(request.data.get("meeting_notes", "")).strip()
        if outcome not in (ClientVisit.MEETING_INTERESTED, ClientVisit.MEETING_NOT_INTERESTED):
            return Response({"meeting_outcome": "Choose Interested or Not interested."}, status=400)
        if len(notes) < 3:
            return Response({"meeting_notes": "Add a short summary of the meeting before checking out."}, status=400)

        with transaction.atomic():
            try:
                visit = ClientVisit.objects.select_for_update(of=("self",)).select_related("owner", "checked_out_by").get(pk=visit_id)
            except ClientVisit.DoesNotExist:
                return Response({"detail": "Client visit not found."}, status=404)
            if employee != visit.owner and not visit.attendees.filter(pk=employee.pk).exists():
                return Response({"detail": "Only the visit owner or an attendee can check out."}, status=403)
            if visit.status != ClientVisit.STATUS_APPROVED:
                return Response({"detail": "Only an approved visit can be checked out."}, status=400)
            if visit.meeting_started_at is None:
                return Response({"detail": "Start the meeting before checking out."}, status=400)
            if visit.checked_out_at is not None:
                return Response({"detail": "This visit has already been checked out."}, status=409)

            visit.checked_out_at = timezone.now()
            visit.checked_out_by = employee
            visit.meeting_outcome = outcome
            visit.meeting_notes = notes
            visit.salespie_sync_status = "PENDING"
            visit.salespie_sync_error = ""
            visit.save(update_fields=["checked_out_at", "checked_out_by", "meeting_outcome", "meeting_notes", "salespie_sync_status", "salespie_sync_error", "updated_at"])

        from .salespie_sync import sync_client_visit_to_salespie
        visit = sync_client_visit_to_salespie(visit.pk)
        return Response(ClientVisitSerializer(visit, context={"request": request}).data)


class ClientVisitSalesPieRetryAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def post(self, request, visit_id):
        employee = getattr(request.user, "employee", None)
        try:
            visit = ClientVisit.objects.get(pk=visit_id)
        except ClientVisit.DoesNotExist:
            return Response({"detail": "Client visit not found."}, status=404)
        if employee != visit.owner and not visit.attendees.filter(pk=employee.pk if employee else None).exists() and not can_view_visit_locations(request.user):
            return Response({"detail": "Only visit participants, Admins, or the Sales HOD can retry this sync."}, status=403)
        if visit.meeting_outcome not in (ClientVisit.MEETING_INTERESTED, ClientVisit.MEETING_NOT_INTERESTED) or not visit.checked_out_at:
            return Response({"detail": "Only completed visits with a saved outcome can be synced to SalesPie."}, status=400)
        if visit.salespie_sync_status == "SYNCED":
            return Response(ClientVisitSerializer(visit, context={"request": request}).data)

        from .salespie_sync import sync_client_visit_to_salespie
        visit = sync_client_visit_to_salespie(visit.pk)
        response_status = status.HTTP_200_OK if visit.salespie_sync_status == "SYNCED" else status.HTTP_502_BAD_GATEWAY
        return Response(ClientVisitSerializer(visit, context={"request": request}).data, status=response_status)


class ClientVisitStartAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def post(self, request, visit_id):
        employee = getattr(request.user, "employee", None)
        if employee is None:
            return Response({"detail": "Your account is not linked to an employee profile."}, status=400)
        with transaction.atomic():
            try:
                visit = ClientVisit.objects.select_for_update(of=("self",)).select_related("owner", "meeting_started_by").get(pk=visit_id)
            except ClientVisit.DoesNotExist:
                return Response({"detail": "Client visit not found."}, status=404)
            if employee != visit.owner and not visit.attendees.filter(pk=employee.pk).exists():
                return Response({"detail": "Only the visit owner or an attendee can start this meeting."}, status=403)
            if visit.status != ClientVisit.STATUS_APPROVED:
                return Response({"detail": "Only an approved visit can be started."}, status=400)
            if visit.meeting_date != timezone.localdate():
                return Response({"detail": "The meeting can only be started on its scheduled date."}, status=400)
            if not visit.check_ins.filter(employee=employee, is_within_geofence=True).exists():
                return Response({"detail": "Check in within the client geofence before starting the meeting."}, status=400)
            if visit.checked_out_at is not None:
                return Response({"detail": "This meeting has already been completed."}, status=409)
            if visit.meeting_started_at is not None:
                return Response({"detail": "This meeting has already been started."}, status=409)
            visit.meeting_started_at = timezone.now()
            visit.meeting_started_by = employee
            visit.save(update_fields=["meeting_started_at", "meeting_started_by", "updated_at"])
        return Response(ClientVisitSerializer(visit).data)


class ClientVisitLocationsAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def get(self, request, visit_id):
        if not can_view_visit_locations(request.user):
            return Response({"detail": "Only Admins and the Sales HOD can view employee check-in locations."}, status=403)
        try:
            visit = ClientVisit.objects.select_related().prefetch_related("attendees").get(pk=visit_id)
        except ClientVisit.DoesNotExist:
            return Response({"detail": "Client visit not found."}, status=404)
        if visit.customer_latitude is None or visit.customer_longitude is None:
            visit.customer_latitude, visit.customer_longitude = resolve_google_maps_coordinates(visit.customer_location, visit.customer_address)
            if visit.customer_latitude is not None and visit.customer_longitude is not None:
                visit.save(update_fields=["customer_latitude", "customer_longitude"])
        records = ClientVisitCheckIn.objects.filter(visit=visit).select_related("employee")
        return Response({
            "visit_id": visit.id,
            "radius_meters": getattr(settings, "CLIENT_VISIT_GEOFENCE_RADIUS_METERS", 1000),
            "company": {"latitude": visit.customer_latitude, "longitude": visit.customer_longitude},
            "employees": [{"employee_id": str(item.employee_id), "name": item.employee.full_name,
                           "distance_meters": round(item.distance_meters), "accuracy_meters": round(item.accuracy_meters),
                           "is_within_geofence": item.is_within_geofence, "checked_in_at": item.checked_in_at,
                           "latitude": item.latitude, "longitude": item.longitude} for item in records],
            "expected_employees": [{"employee_id": str(person.id), "name": person.full_name}
                                   for person in [visit.owner, *visit.attendees.all()]],
        })


class ClientVisitLocationUpdateAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, SalesDepartmentOnly]

    def patch(self, request, visit_id):
        employee = getattr(request.user, "employee", None)
        try:
            visit = ClientVisit.objects.get(pk=visit_id)
        except ClientVisit.DoesNotExist:
            return Response({"detail": "Client visit not found."}, status=404)
        if not can_view_visit_locations(request.user) and employee != visit.owner:
            return Response({"detail": "Only the visit owner, Admins, or the Sales HOD can update the visit pin."}, status=403)
        location = str(request.data.get("customer_location", "")).strip()
        if not location:
            return Response({"customer_location": "Paste a Google Maps pin link or a latitude, longitude pair."}, status=400)
        latitude, longitude = resolve_google_maps_coordinates(location, visit.customer_address)
        if latitude is None or longitude is None:
            return Response({"customer_location": "The configured geocoders could not find this location. Check the Google Maps pin link and complete address, then review the backend log for the LocationIQ HTTP status and server connectivity."}, status=400)
        visit.customer_location = location
        visit.customer_latitude = latitude
        visit.customer_longitude = longitude
        visit.save(update_fields=["customer_location", "customer_latitude", "customer_longitude", "updated_at"])
        return Response({"customer_location": visit.customer_location, "latitude": latitude, "longitude": longitude})
