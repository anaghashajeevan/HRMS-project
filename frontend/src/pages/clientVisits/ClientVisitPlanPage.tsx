import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, Loader2, MapPin, Plus, Search, X, XCircle, LocateFixed, UserCheck, Play } from 'lucide-react';
import toast from 'react-hot-toast';
import Sidebar from '../../components/Sidebar';
import Topbar from '../../components/Topbar';
import { clientVisitsApi, type ClientVisit, type ClientVisitEmployee, type ClientVisitLocationStatus } from '../../api/clientVisits';
import { useAuth } from '../../context/AuthContext';
import { MeetingOutcomePanel, NotesBadge } from './MeetingOutcome';

const initialForm = { company: '', address: '', location: '', meeting_with: '', meeting_contact: '', date: '', start: '', end: '', agenda: '', notes: '', attendees: [] as string[] };
const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const phoneCountries = [
  { region: 'IN', label: 'India', dial: '+91' }, { region: 'US', label: 'United States', dial: '+1' },
  { region: 'GB', label: 'United Kingdom', dial: '+44' }, { region: 'AE', label: 'United Arab Emirates', dial: '+971' },
  { region: 'AU', label: 'Australia', dial: '+61' }, { region: 'CA', label: 'Canada', dial: '+1' },
  { region: 'SG', label: 'Singapore', dial: '+65' }, { region: 'SA', label: 'Saudi Arabia', dial: '+966' },
  { region: 'QA', label: 'Qatar', dial: '+974' }, { region: 'OM', label: 'Oman', dial: '+968' },
  { region: 'NZ', label: 'New Zealand', dial: '+64' }, { region: 'ZA', label: 'South Africa', dial: '+27' },
  { region: 'DE', label: 'Germany', dial: '+49' }, { region: 'FR', label: 'France', dial: '+33' },
  { region: 'JP', label: 'Japan', dial: '+81' }, { region: 'CN', label: 'China', dial: '+86' },
  { region: 'LK', label: 'Sri Lanka', dial: '+94' }, { region: 'NP', label: 'Nepal', dial: '+977' },
  { region: 'BD', label: 'Bangladesh', dial: '+880' }, { region: 'PK', label: 'Pakistan', dial: '+92' },
];

function browserPhoneCountry() {
  const region = typeof navigator === 'undefined' ? '' : navigator.language.split('-')[1]?.toUpperCase();
  return phoneCountries.find((country) => country.region === region) || phoneCountries[0];
}

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function ClientVisitPlanPage() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<ClientVisitEmployee[]>([]);
  const [visits, setVisits] = useState<ClientVisit[]>([]);
  const [form, setForm] = useState(initialForm);
  const [phoneCountryCode, setPhoneCountryCode] = useState(() => browserPhoneCountry().dial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isApprovalsOpen, setIsApprovalsOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [approvalItems, setApprovalItems] = useState<ClientVisit[]>([]);
  const [approvalLoading, setApprovalLoading] = useState(false);
  const [actioningId, setActioningId] = useState<number | null>(null);
  const [checkInId, setCheckInId] = useState<number | null>(null);
  const [startingMeetingId, setStartingMeetingId] = useState<number | null>(null);
  const [checkoutVisit, setCheckoutVisit] = useState<ClientVisit | null>(null);
  const [checkoutOutcome, setCheckoutOutcome] = useState<'INTERESTED' | 'NOT_INTERESTED'>('INTERESTED');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [checkoutSaving, setCheckoutSaving] = useState(false);
  const [salesPieRetryId, setSalesPieRetryId] = useState<number | null>(null);
  const [locationVisit, setLocationVisit] = useState<ClientVisit | null>(null);
  const [locationData, setLocationData] = useState<ClientVisitLocationStatus | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()));
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [attendeesOpen, setAttendeesOpen] = useState(false);
  const attendeePickerRef = useRef<HTMLDivElement>(null);
  const isSales = user?.employee?.department_name?.toLowerCase().includes('sales');
  const canPlanVisits = Boolean(isSales || user?.role_codes?.some((role) => ['SYSTEM_ADMIN', 'HR_ADMIN'].includes(role.toUpperCase())));
  const isSalesHod = Boolean(isSales && user?.role_codes?.some((role) => role.toUpperCase() === 'HOD'));
  const isAdmin = Boolean(user?.role_codes?.some((role) => ['SYSTEM_ADMIN', 'HR_ADMIN'].includes(role.toUpperCase())));
  const canApproveVisits = isAdmin || isSalesHod;
  const canViewLocations = Boolean(isAdmin || isSalesHod);
  const pendingApprovalItems = approvalItems.filter((visit) => visit.status === 'PENDING');
  const approvalHistoryItems = approvalItems.filter((visit) => visit.status !== 'PENDING');
  const visitsByDate = useMemo(() => {
    const grouped = new Map<string, ClientVisit[]>();
    visits.forEach((visit) => grouped.set(visit.meeting_date, [...(grouped.get(visit.meeting_date) || []), visit]));
    return grouped;
  }, [visits]);
  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekdayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(year, month, index - firstWeekdayOffset + 1);
      return { date, key: localDateKey(date), inCurrentMonth: date.getMonth() === month };
    });
  }, [calendarMonth]);
  const selectedDayVisits = visitsByDate.get(selectedDate) || [];

  const availableAttendees = useMemo(() => {
    const query = attendeeSearch.trim().toLocaleLowerCase();
    return employees
      .filter((employee) => employee.id !== user?.employee?.id)
      .filter((employee) => !query || `${employee.full_name} ${employee.employee_id}`.toLocaleLowerCase().includes(query));
  }, [attendeeSearch, employees, user?.employee?.id]);
  const selectedAttendees = employees.filter((employee) => form.attendees.includes(employee.id));

  const toggleAttendee = (employeeId: string) => {
    setForm((current) => ({
      ...current,
      attendees: current.attendees.includes(employeeId)
        ? current.attendees.filter((id) => id !== employeeId)
        : [...current.attendees, employeeId],
    }));
  };

  const reload = async () => {
    const [options, schedule] = await Promise.all([clientVisitsApi.options(), clientVisitsApi.list()]);
    setEmployees(options.employees);
    setVisits(schedule);
  };

  const openApprovals = async () => {
    setIsApprovalsOpen(true);
    setApprovalLoading(true);
    try { setApprovalItems(await clientVisitsApi.approvals()); }
    catch (error: any) { toast.error(error?.response?.data?.detail || 'Could not load client visit approvals'); }
    finally { setApprovalLoading(false); }
  };

  const decideApproval = async (visit: ClientVisit, action: 'approve' | 'reject') => {
    const notes = action === 'reject' ? window.prompt(`Reason for rejecting ${visit.customer_company}?`) : window.prompt(`Optional approval notes for ${visit.customer_company}:`);
    if (notes === null) return;
    if (action === 'reject' && notes.trim().length < 3) { toast.error('Please provide a rejection reason.'); return; }
    setActioningId(visit.id);
    try {
      await clientVisitsApi.decide(visit.id, action, notes.trim());
      toast.success(action === 'approve' ? 'Client visit plan approved' : 'Client visit plan rejected');
      const items = await clientVisitsApi.approvals();
      setApprovalItems(items);
      await reload();
    } catch (error: any) { toast.error(error?.response?.data?.detail || 'Could not update approval'); }
    finally { setActioningId(null); }
  };

  const checkIn = (visit: ClientVisit) => {
    if (!navigator.geolocation) { toast.error('This browser does not support location access.'); return; }
    setCheckInId(visit.id);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const result = await clientVisitsApi.checkIn(visit.id, { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy });
        await reload();
        toast.success(result.is_within_geofence ? `Checked in — within ${result.radius_meters} m of the client` : `Checked in — ${result.distance_meters} m from the client`);
      } catch (error: any) { toast.error(error?.response?.data?.detail || 'Could not check in'); }
      finally { setCheckInId(null); }
    }, (error) => {
      setCheckInId(null);
      toast.error(error.code === error.PERMISSION_DENIED ? 'Allow location access in your browser to check in.' : 'Could not get your location. Check GPS and try again.');
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  };

  const openLocations = async (visit: ClientVisit) => {
    setLocationVisit(visit); setLocationData(null); setLocationLoading(true);
    try { setLocationData(await clientVisitsApi.locations(visit.id)); }
    catch (error: any) { toast.error(error?.response?.data?.detail || 'Could not load employee locations'); setLocationVisit(null); }
    finally { setLocationLoading(false); }
  };

  const startMeeting = async (visit: ClientVisit) => {
    setStartingMeetingId(visit.id);
    try {
      await clientVisitsApi.startMeeting(visit.id);
      toast.success('Meeting started');
      await reload();
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Could not start the meeting');
    } finally { setStartingMeetingId(null); }
  };

  const updateVisitLocation = async (visit: ClientVisit) => {
    const location = window.prompt('Paste a Google Maps pin/share link or latitude, longitude pair:', visit.customer_location);
    if (location === null || !location.trim()) return;
    try {
      await clientVisitsApi.updateLocation(visit.id, location.trim());
      toast.success('Visit location pin updated');
      await reload();
      if (locationVisit?.id === visit.id) await openLocations({ ...visit, customer_location: location.trim() });
    } catch (error: any) {
      toast.error(error?.response?.data?.customer_location || error?.response?.data?.detail || 'Could not update the map pin');
    }
  };

  const submitCheckout = async (event: FormEvent) => {
    event.preventDefault();
    if (!checkoutVisit) return;
    if (checkoutNotes.trim().length < 3) { toast.error('Add a short meeting summary before checking out.'); return; }
    setCheckoutSaving(true);
    try {
      const completedVisit = await clientVisitsApi.checkOut(checkoutVisit.id, {
        meeting_outcome: checkoutOutcome,
        meeting_notes: checkoutNotes.trim(),
      });
      toast.success('Meeting checked out and report saved');
      if (completedVisit.salespie_sync_status === 'FAILED') {
        toast.error(`SalesPie sync failed: ${completedVisit.salespie_sync_error}`);
      } else if (completedVisit.salespie_sync_status === 'SYNCED') {
        toast.success(completedVisit.meeting_outcome === 'INTERESTED' ? 'SalesPie account and Rank E opportunity created' : 'SalesPie PIC contact created');
      }
      setCheckoutVisit(null);
      setCheckoutNotes('');
      await reload();
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || error?.response?.data?.meeting_notes || error?.response?.data?.meeting_outcome || 'Could not check out the meeting');
    } finally { setCheckoutSaving(false); }
  };

  const retrySalesPieSync = async (visit: ClientVisit) => {
    setSalesPieRetryId(visit.id);
    try {
      const updated = await clientVisitsApi.retrySalesPieSync(visit.id);
      setVisits((current) => current.map((item) => item.id === updated.id ? updated : item));
      if (updated.salespie_sync_status === 'SYNCED') toast.success(updated.meeting_outcome === 'INTERESTED' ? 'SalesPie account and Rank E opportunity created' : 'SalesPie PIC contact created');
      else toast.error(updated.salespie_sync_error || 'SalesPie sync is still pending');
    } catch (error: any) {
      const failedVisit = error?.response?.data;
      if (failedVisit?.id && failedVisit?.salespie_sync_status) {
        setVisits((current) => current.map((item) => item.id === failedVisit.id ? failedVisit : item));
      }
      toast.error(error?.response?.data?.detail || 'Could not retry the SalesPie sync');
    } finally { setSalesPieRetryId(null); }
  };

  useEffect(() => {
    if (!canPlanVisits) { setLoading(false); return; }
    reload().catch((error) => toast.error(error?.response?.data?.detail || 'Could not load client visit plans')).finally(() => setLoading(false));
  }, [canPlanVisits]);

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (attendeePickerRef.current && !attendeePickerRef.current.contains(event.target as Node)) {
        setAttendeesOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.company.trim()) return toast.error('Enter the customer company name');
    setSaving(true);
    try {
      const created = await clientVisitsApi.create({
        customer_company: form.company.trim(),
        customer_address: form.address.trim(),
        customer_location: form.location.trim(), meeting_with: form.meeting_with.trim(), meeting_contact: form.meeting_contact.trim() ? (form.meeting_contact.trim().startsWith('+') ? form.meeting_contact.trim() : `${phoneCountryCode} ${form.meeting_contact.trim()}`) : '',
        meeting_date: form.date, start_time: form.start, end_time: form.end,
        agenda: form.agenda.trim(), notes: form.notes.trim(), attendees: form.attendees,
      });
      toast.success('Client visit plan submitted for approval');
      if (!created.location_coordinates_available) {
        toast('Location was saved, but distance check-in is unavailable until its pin coordinates can be resolved.');
      }
      setForm(initialForm);
      setIsFormOpen(false);
      await reload();
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || Object.values(error?.response?.data || {}).flat().join(' ') || 'Could not schedule the visit');
    } finally { setSaving(false); }
  };

  if (!canPlanVisits) return <div className="flex min-h-screen bg-slate-50"><Sidebar /><main className="flex-1"><Topbar /><div className="p-8 text-slate-600">Client visit planning is available to Sales employees, HR Admins, and System Admins.</div></main></div>;

  return (
    <div className="flex min-h-screen bg-slate-50"><Sidebar /><main className="min-w-0 flex-1"><Topbar />
      <style>{`@keyframes clientVisitPlanEnter{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}.client-visit-plan-enter{animation:clientVisitPlanEnter .45s ease-out both}.client-visit-plan-card{animation:clientVisitPlanEnter .42s ease-out both}.client-visit-plan-card:nth-child(2){animation-delay:70ms}.client-visit-plan-card:nth-child(3){animation-delay:140ms}.client-visit-plan-card:nth-child(4){animation-delay:210ms}@media(prefers-reduced-motion:reduce){.client-visit-plan-enter,.client-visit-plan-card{animation:none}}`}</style>
      <div className="w-full space-y-6 p-4 md:p-8">
        <header className="client-visit-plan-enter relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-950 via-indigo-800 to-violet-700 px-5 py-7 text-white shadow-lg shadow-indigo-950/10 md:px-8 md:py-9">
          <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-white/5 blur-2xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4"><span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-inner"><CalendarDays className="h-7 w-7 text-indigo-100" /></span><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-200">Customer meetings</p><h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">Client Visit Plan</h1><p className="mt-1 text-sm text-indigo-100/80">Schedule a new customer visit and track its approval status.</p></div></div>
            <div className="flex flex-wrap items-center gap-2">
              {canApproveVisits && <button type="button" onClick={() => void openApprovals()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"><CheckCircle2 className="h-4 w-4" />My Approvals</button>}
              <button type="button" onClick={() => setIsFormOpen((open) => !open)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-800 shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"><Plus className="h-4 w-4" />{isFormOpen ? 'Close form' : 'New visit plan'}</button>
            </div>
          </div>
        </header>
        {isApprovalsOpen && <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6" role="presentation">
          <button type="button" aria-label="Close My Approvals" className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setIsApprovalsOpen(false)} />
          <section role="dialog" aria-modal="true" aria-labelledby="client-visit-approvals-title" className="client-visit-plan-enter relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-slate-50 shadow-2xl">
            <header className="flex items-center justify-between gap-4 bg-gradient-to-r from-indigo-950 via-indigo-800 to-violet-700 px-5 py-5 text-white sm:px-7">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-200">Sales · Client visits</p><h2 id="client-visit-approvals-title" className="mt-1 text-xl font-bold sm:text-2xl">My Approvals</h2><p className="mt-1 text-sm text-indigo-100/80">Pending requests and your approval history.</p></div>
              <button type="button" aria-label="Close My Approvals" onClick={() => setIsApprovalsOpen(false)} className="rounded-xl p-2 text-white/80 transition hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
            </header>
            <div className="flex-1 space-y-7 overflow-y-auto p-4 sm:p-6">
              {approvalLoading ? <div className="flex min-h-40 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-indigo-600" /></div> : <>
                <section><div className="mb-3 flex items-center justify-between"><h3 className="font-bold text-slate-900">Approval requests</h3><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">{pendingApprovalItems.length} pending</span></div>
                  {pendingApprovalItems.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">No client visit requests are waiting for your review.</p> : <div className="space-y-3">{pendingApprovalItems.map((visit) => <article key={visit.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="text-base font-bold text-slate-900">{visit.customer_company}</h4><p className="text-sm text-slate-500">Submitted by {visit.owner_name} · {visit.meeting_date} · {visit.start_time.slice(0, 5)}–{visit.end_time.slice(0, 5)}</p></div><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">Pending</span></div>
                    <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-indigo-700">View full request</summary><div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2"><p><strong>Company address:</strong> {visit.customer_address}</p><p><strong>Meeting with:</strong> {visit.meeting_with}</p>{visit.meeting_contact && <p><strong>Contact number:</strong> {visit.meeting_contact}</p>}<p className="sm:col-span-2"><strong>Attendees:</strong> {visit.attendee_details.map((person) => `${person.full_name} (${person.employee_id})`).join(', ') || 'None'}</p><p className="sm:col-span-2"><strong>Google Maps:</strong> <a className="text-indigo-700 hover:underline" target="_blank" rel="noreferrer" href={visit.customer_location.startsWith('http') ? visit.customer_location : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(visit.customer_location)}`}>{visit.customer_location}</a></p><p className="sm:col-span-2"><strong>Agenda:</strong> {visit.agenda || '—'}</p><p className="sm:col-span-2"><strong>Additional details:</strong> {visit.notes || '—'}</p></div></details>
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4"><button type="button" disabled={actioningId === visit.id} onClick={() => void decideApproval(visit, 'approve')} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{actioningId === visit.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}Approve</button><button type="button" disabled={actioningId === visit.id} onClick={() => void decideApproval(visit, 'reject')} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"><XCircle className="h-4 w-4" />Reject</button></div>
                  </article>)}</div>}
                </section>
                <section><h3 className="mb-3 font-bold text-slate-900">Approval history</h3>
                  {approvalHistoryItems.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">Approved and rejected requests will appear here.</p> : <div className="space-y-3">{approvalHistoryItems.map((visit) => <article key={visit.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="font-bold text-slate-900">{visit.customer_company}</h4><p className="text-sm text-slate-500">{visit.meeting_date} · {visit.start_time.slice(0, 5)}–{visit.end_time.slice(0, 5)} · Owner: {visit.owner_name}</p></div><div className="flex items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ${visit.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{visit.status}</span><NotesBadge visit={visit} /></div></div><details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-indigo-700">View decision details</summary><div className="mt-3 space-y-2 text-sm text-slate-600"><p><strong>Company address:</strong> {visit.customer_address}</p><p><strong>Meeting with:</strong> {visit.meeting_with}</p>{visit.meeting_contact && <p><strong>Contact number:</strong> {visit.meeting_contact}</p>}<p><strong>Attendees:</strong> {visit.attendee_details.map((person) => person.full_name).join(', ') || 'None'}</p><p><strong>Agenda:</strong> {visit.agenda || '—'}</p><p><strong>Additional details:</strong> {visit.notes || '—'}</p><p><strong>Reviewed by:</strong> {visit.approver_name || 'Sales HOD'}{visit.approved_at ? ` · ${new Date(visit.approved_at).toLocaleString()}` : ''}</p>{visit.approval_notes && <p><strong>Decision notes:</strong> {visit.approval_notes}</p>}<MeetingOutcomePanel visit={visit} /></div></details></article>)}</div>}
                </section>
              </>}
            </div>
          </section>
        </div>}
        {locationVisit && <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-6" role="presentation">
          <button type="button" aria-label="Close employee locations" className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setLocationVisit(null)} />
          <section role="dialog" aria-modal="true" aria-labelledby="visit-location-title" className="client-visit-plan-enter relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <header className="flex items-center justify-between gap-4 bg-gradient-to-r from-indigo-950 via-indigo-800 to-violet-700 px-5 py-5 text-white sm:px-7"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-200">Attendance geofence</p><h2 id="visit-location-title" className="mt-1 text-xl font-bold">{locationVisit.customer_company} · Employee locations</h2></div><button type="button" onClick={() => setLocationVisit(null)} aria-label="Close employee locations" className="rounded-xl p-2 hover:bg-white/10"><X className="h-5 w-5" /></button></header>
            <div className="space-y-4 p-4 sm:p-6">
              {locationLoading || !locationData ? <div className="flex min-h-32 items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-indigo-600" /></div> : <>
                <p className="text-sm text-slate-600">Geofence radius: <strong>{locationData.radius_meters} m</strong>. Employees are marked reached when their device reports a check-in inside this radius.</p>
                {locationData.expected_employees.map((person) => {
                  const entry = locationData.employees.find((item) => item.employee_id === person.employee_id);
                  return <article key={person.employee_id} className="rounded-2xl border border-slate-200 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className={`flex h-10 w-10 items-center justify-center rounded-full ${entry?.is_within_geofence ? 'bg-emerald-100 text-emerald-700' : entry ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}><UserCheck className="h-5 w-5" /></span><div><h3 className="font-semibold text-slate-900">{person.name}</h3><p className="text-sm text-slate-500">{entry ? `${entry.distance_meters} m from client · ±${entry.accuracy_meters} m accuracy` : 'Not checked in'}</p></div></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${entry?.is_within_geofence ? 'bg-emerald-50 text-emerald-700' : entry ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{entry?.is_within_geofence ? 'Reached' : entry ? 'Outside geofence' : 'Awaiting check-in'}</span></div>
                    {entry && <div className="mt-3 flex flex-wrap gap-2 text-xs"><a target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-rose-700 hover:bg-rose-50" href={`https://www.google.com/maps/search/?api=1&query=${locationData.company.latitude},${locationData.company.longitude}`}><MapPin className="h-3.5 w-3.5" />Client pin</a><a target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-2 text-emerald-700 hover:bg-emerald-50" href={`https://www.google.com/maps/search/?api=1&query=${entry.latitude},${entry.longitude}`}><LocateFixed className="h-3.5 w-3.5" />Employee pin</a><span className="self-center text-slate-500">Checked in {new Date(entry.checked_in_at).toLocaleString()}</span></div>}
                  </article>;
                })}
              </>}
            </div>
          </section>
        </div>}
        {checkoutVisit && <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6" role="presentation">
          <button type="button" aria-label="Close meeting checkout" className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => !checkoutSaving && setCheckoutVisit(null)} />
          <section role="dialog" aria-modal="true" aria-labelledby="visit-checkout-title" className="client-visit-plan-enter relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <header className="flex items-center justify-between gap-4 bg-gradient-to-r from-indigo-950 via-indigo-800 to-violet-700 px-5 py-5 text-white sm:px-7"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-200">Meeting complete</p><h2 id="visit-checkout-title" className="mt-1 text-xl font-bold">Check out · {checkoutVisit.customer_company}</h2></div><button type="button" disabled={checkoutSaving} onClick={() => setCheckoutVisit(null)} aria-label="Close meeting checkout" className="rounded-xl p-2 hover:bg-white/10 disabled:opacity-50"><X className="h-5 w-5" /></button></header>
            <form onSubmit={submitCheckout} className="space-y-5 p-5 sm:p-7">
              <fieldset><legend className="mb-2 text-sm font-semibold text-slate-800">Is the customer interested?</legend><div className="grid gap-3 sm:grid-cols-2"><label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${checkoutOutcome === 'INTERESTED' ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200'}`}><input type="radio" name="meeting-outcome" value="INTERESTED" checked={checkoutOutcome === 'INTERESTED'} onChange={() => setCheckoutOutcome('INTERESTED')} /><span className="font-semibold text-emerald-800">Interested</span></label><label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${checkoutOutcome === 'NOT_INTERESTED' ? 'border-rose-400 bg-rose-50' : 'border-slate-200'}`}><input type="radio" name="meeting-outcome" value="NOT_INTERESTED" checked={checkoutOutcome === 'NOT_INTERESTED'} onChange={() => setCheckoutOutcome('NOT_INTERESTED')} /><span className="font-semibold text-rose-800">Not interested</span></label></div></fieldset>
              <label className="block text-sm font-semibold text-slate-800">Meeting notes<textarea required minLength={3} rows={5} value={checkoutNotes} onChange={(event) => setCheckoutNotes(event.target.value)} placeholder="Summarize the discussion, customer feedback, and next steps" className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100" /></label>
              <div className="flex justify-end gap-2"><button type="button" disabled={checkoutSaving} onClick={() => setCheckoutVisit(null)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Cancel</button><button type="submit" disabled={checkoutSaving || checkoutNotes.trim().length < 3} className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50">{checkoutSaving && <Loader2 className="h-4 w-4 animate-spin" />}Save report & check out</button></div>
            </form>
          </section>
        </div>}
        <section className="space-y-6">
          {isFormOpen && <form onSubmit={submit} className="client-visit-plan-enter space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="flex items-center gap-2 text-lg font-semibold text-slate-800"><Plus className="h-5 w-5 text-indigo-600" /> Schedule a visit</div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2 text-sm font-medium text-slate-700">Customer company name<input required maxLength={255} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Enter the new customer company name" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <label className="sm:col-span-2 text-sm font-medium text-slate-700">Company address<input required maxLength={500} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Enter the company's full address" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <label className="sm:col-span-2 text-sm font-medium text-slate-700">Google Maps location <div className="mt-1.5 flex gap-2"><input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Paste a Google Maps place or pin link" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5" />{form.location && <a target="_blank" rel="noreferrer" href={form.location.startsWith('http') ? form.location : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(form.location)}`} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 text-sm text-indigo-700 hover:bg-indigo-50"><MapPin className="h-4 w-4" /><ExternalLink className="h-4 w-4" /></a>}</div><span className="mt-1 block text-xs font-normal text-slate-500">Coordinates are extracted from the pin link or looked up automatically. OpenStreetMap fallback data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap contributors</a>.</span></label>
              <label className="text-sm font-medium text-slate-700">Meeting with<input required value={form.meeting_with} onChange={(e) => setForm({ ...form, meeting_with: e.target.value })} placeholder="Name / contact" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <label className="text-sm font-medium text-slate-700">Contact number<div className="mt-1.5 flex gap-2"><select aria-label="Contact country code" value={phoneCountryCode} onChange={(event) => setPhoneCountryCode(event.target.value)} className="max-w-[9.5rem] rounded-lg border border-slate-300 bg-white px-2 py-2.5 text-sm">{phoneCountries.map((country) => <option key={country.region} value={country.dial}>{country.label} ({country.dial})</option>)}</select><input type="tel" maxLength={50} value={form.meeting_contact} onChange={(e) => setForm({ ...form, meeting_contact: e.target.value })} placeholder="Phone number" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2.5" /></div><span className="mt-1 block text-xs font-normal text-slate-500">Country code selected from your browser region; you can change it.</span></label>
              <label className="text-sm font-medium text-slate-700">Meeting date<input required type="date" min={new Date().toISOString().slice(0, 10)} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <label className="text-sm font-medium text-slate-700">Start time<input required type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <label className="text-sm font-medium text-slate-700">End time<input required type="time" min={form.start || undefined} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <div ref={attendeePickerRef} className="relative sm:col-span-2">
                <label htmlFor="attendee-search" className="text-sm font-medium text-slate-700">Attendees</label>
                <div className="relative mt-1.5">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="attendee-search"
                    type="search"
                    value={attendeeSearch}
                    onFocus={() => setAttendeesOpen(true)}
                    onChange={(e) => { setAttendeeSearch(e.target.value); setAttendeesOpen(true); }}
                    onKeyDown={(e) => { if (e.key === 'Escape') setAttendeesOpen(false); }}
                    placeholder="Search Sales employees by name or employee ID"
                    autoComplete="off"
                    aria-expanded={attendeesOpen}
                    aria-controls="attendee-options"
                    className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3"
                  />
                </div>
                {attendeesOpen && (
                  <>
                    <div id="attendee-options" role="listbox" aria-multiselectable="true" className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
                      {availableAttendees.length ? availableAttendees.map((employee) => {
                        const selected = form.attendees.includes(employee.id);
                        return <button type="button" role="option" aria-selected={selected} key={employee.id} onClick={() => toggleAttendee(employee.id)} className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left hover:bg-indigo-50">
                          <span><span className="block text-sm font-medium text-slate-800">{employee.full_name}</span><span className="text-xs text-slate-500">{employee.employee_id} · Sales</span></span>
                          {selected && <Check className="h-4 w-4 text-indigo-700" />}
                        </button>;
                      }) : <p className="px-3 py-4 text-sm text-slate-500">No Sales employees match that search.</p>}
                    </div>
                  </>
                )}
                {selectedAttendees.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{selectedAttendees.map((employee) => <span key={employee.id} className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-sm text-indigo-800">{employee.full_name}<button type="button" aria-label={`Remove ${employee.full_name}`} onClick={() => toggleAttendee(employee.id)} className="rounded-full p-0.5 hover:bg-indigo-100"><X className="h-3.5 w-3.5" /></button></span>)}</div>}
                <span className="mt-1 block text-xs font-normal text-slate-500">You are the visit owner. Search and select one or more Sales colleagues.</span>
              </div>
              <label className="sm:col-span-2 text-sm font-medium text-slate-700">Agenda / purpose <textarea rows={2} value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} placeholder="What will you discuss?" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
              <label className="sm:col-span-2 text-sm font-medium text-slate-700">Additional details <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Preparation, travel notes, or other details" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
            </div>
            <button disabled={saving || loading} className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-5 py-2.5 font-semibold text-white hover:bg-indigo-800 disabled:opacity-60">{saving && <Loader2 className="h-4 w-4 animate-spin" />} Schedule visit</button>
          </form>}
          {isCalendarOpen && <div className="fixed inset-0 z-[65] flex items-center justify-center p-3 sm:p-6" role="presentation">
          <button type="button" aria-label="Close visit calendar" onClick={() => setIsCalendarOpen(false)} className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" />
          <section role="dialog" aria-modal="true" aria-labelledby="visit-calendar-title" className="client-visit-plan-enter relative max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,.85fr)]">
              <div className="p-4 sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div><h2 id="visit-calendar-title" className="text-lg font-bold text-slate-900">Visit calendar</h2><p className="mt-1 text-sm text-slate-500">Select a date to see its scheduled meetings.</p></div>
                  <div className="flex items-center gap-2"><button type="button" aria-label="Previous month" onClick={() => { const next = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1); setCalendarMonth(next); setSelectedDate(localDateKey(next)); }} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><ChevronLeft className="h-4 w-4" /></button><button type="button" aria-label="Next month" onClick={() => { const next = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1); setCalendarMonth(next); setSelectedDate(localDateKey(next)); }} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><ChevronRight className="h-4 w-4" /></button><button type="button" aria-label="Close visit calendar" onClick={() => setIsCalendarOpen(false)} className="ml-1 rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
                </div>
                <div className="mb-3 text-center text-base font-bold text-slate-800">{calendarMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</div>
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {weekdayLabels.map((day) => <div key={day} className="pb-1 text-center text-[11px] font-bold uppercase tracking-wide text-slate-400">{day}</div>)}
                  {calendarCells.map(({ date, key, inCurrentMonth }) => {
                    const dayVisits = visitsByDate.get(key) || [];
                    const isSelected = key === selectedDate;
                    const hasVisits = dayVisits.length > 0;
                    return <button key={key} type="button" onClick={() => { setSelectedDate(key); setCalendarMonth(new Date(date.getFullYear(), date.getMonth(), 1)); }} aria-pressed={isSelected} className={`flex min-h-[3.8rem] flex-col items-center justify-center rounded-xl border p-1 transition sm:min-h-[4.5rem] ${isSelected ? 'border-indigo-600 bg-indigo-700 text-white shadow-md shadow-indigo-200' : hasVisits ? 'border-indigo-100 bg-indigo-50/70 text-indigo-900 hover:border-indigo-300' : 'border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-50'} ${!inCurrentMonth && !isSelected ? 'opacity-40' : ''}`}>
                      <span className="text-sm font-semibold">{date.getDate()}</span>
                      {hasVisits && <span className={`mt-0.5 rounded-full px-1.5 text-[9px] font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'}`}>{dayVisits.length} visit{dayVisits.length === 1 ? '' : 's'}</span>}
                    </button>;
                  })}
                </div>
              </div>
              <aside className="border-t border-slate-200 bg-slate-50/80 p-4 sm:p-6 lg:border-l lg:border-t-0">
                <div className="mb-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Selected date</p><h3 className="mt-1 text-lg font-bold text-slate-900">{new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3></div>
                {selectedDayVisits.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-sm text-slate-500">No visits scheduled for this date.</div> : <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">{selectedDayVisits.map((visit) => <article key={visit.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2"><div><h4 className="font-bold text-slate-900">{visit.customer_company}</h4><p className="mt-1 text-xs text-slate-500">{visit.start_time.slice(0, 5)}–{visit.end_time.slice(0, 5)} · {visit.meeting_with}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${visit.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : visit.status === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{visit.status}</span></div>
                  <details className="mt-3 border-t border-slate-100 pt-3"><summary className="cursor-pointer text-xs font-semibold text-indigo-700">Full meeting details</summary><div className="mt-2 space-y-1.5 text-xs text-slate-600"><p><strong>Address:</strong> {visit.customer_address}</p><p><strong>Meeting with:</strong> {visit.meeting_with}</p>{visit.meeting_contact && <p><strong>Contact number:</strong> {visit.meeting_contact}</p>}<p><strong>Owner:</strong> {visit.owner_name}</p><p><strong>Attendees:</strong> {visit.attendee_details.map((person) => person.full_name).join(', ') || 'None'}</p><a className="block break-words text-indigo-700 hover:underline" target="_blank" rel="noreferrer" href={visit.customer_location.startsWith('http') ? visit.customer_location : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(visit.customer_location)}`}>Google Maps: {visit.customer_location}</a><p><strong>Agenda:</strong> {visit.agenda || '—'}</p><p><strong>Additional details:</strong> {visit.notes || '—'}</p>{visit.approver_name && <p><strong>Reviewed by:</strong> {visit.approver_name}</p>}{visit.approval_notes && <p><strong>Approval notes:</strong> {visit.approval_notes}</p>}</div></details>
                </article>)}</div>}
              </aside>
            </div>
          </section>
          </div>}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-800">Scheduled visits</h2><p className="mt-1 text-sm text-slate-500">Your customer meetings and approval status.</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">{visits.length} visit{visits.length === 1 ? '' : 's'}</span><button type="button" onClick={() => setIsCalendarOpen(true)} aria-label="Open visit calendar" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"><CalendarDays className="h-4 w-4" /><span>Calendar</span></button></div></div>
            {loading ? <div className="flex items-center gap-2 py-10 text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> Loading schedule…</div> : visits.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">No client visits scheduled yet.</p> : <div className="space-y-3">{visits.map((visit) => (
              <article key={visit.id} className="client-visit-plan-card w-full rounded-2xl border border-slate-200 p-5 shadow-sm transition-shadow duration-200 hover:shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h3 className="font-semibold text-slate-900">{visit.customer_company}</h3><p className="mt-1 text-sm text-slate-500">{visit.meeting_with}</p></div>
                  <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${visit.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : visit.status === 'REJECTED' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{visit.status}</span>
                    <NotesBadge visit={visit} />
                    {visit.status === 'APPROVED' && visit.meeting_date === localDateKey(new Date()) && (visit.owner === user?.employee?.id || visit.attendees.includes(user?.employee?.id || '')) && <button type="button" disabled={checkInId === visit.id} onClick={() => checkIn(visit)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{checkInId === visit.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}Check in</button>}
                    {visit.status === 'APPROVED' && visit.current_employee_checked_in && !visit.meeting_started_at && !visit.checked_out_at && <button type="button" disabled={startingMeetingId === visit.id} onClick={() => void startMeeting(visit)} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-60">{startingMeetingId === visit.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}Start meeting</button>}
                    {visit.status === 'APPROVED' && visit.meeting_started_at && !visit.checked_out_at && (visit.owner === user?.employee?.id || visit.attendees.includes(user?.employee?.id || '')) && <button type="button" onClick={() => { setCheckoutVisit(visit); setCheckoutOutcome('INTERESTED'); setCheckoutNotes(''); }} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-800"><Check className="h-3.5 w-3.5" />Check out</button>}
                    {visit.checked_out_at && <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />Meeting completed</span>}
                    {(visit.owner === user?.employee?.id || canViewLocations) && <button type="button" onClick={() => void updateVisitLocation(visit)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><MapPin className="h-3.5 w-3.5" />Update pin</button>}
                    {canViewLocations && <button type="button" onClick={() => void openLocations(visit)} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"><MapPin className="h-3.5 w-3.5" />Location</button>}
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-600">{visit.meeting_date} · Planned {visit.start_time.slice(0, 5)}–{visit.end_time.slice(0, 5)} · Owner: {visit.owner_name}</p>
                {(visit.meeting_started_at || visit.checked_out_at) && <p className="mt-1 text-xs text-slate-500">{visit.meeting_started_at && <>Meeting started {new Date(visit.meeting_started_at).toLocaleString()}{visit.meeting_started_by_name ? ` by ${visit.meeting_started_by_name}` : ''}</>}{visit.meeting_started_at && visit.checked_out_at && ' · '}{visit.checked_out_at && <>Ended {new Date(visit.checked_out_at).toLocaleString()}</>}</p>}
                <details className="mt-3 border-t border-slate-100 pt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-indigo-700">View visit details</summary>
                  <div className="mt-3 space-y-2 text-sm text-slate-600">
                    <p><strong>Company address:</strong> {visit.customer_address}</p>
                    <a target="_blank" rel="noreferrer" href={visit.customer_location.startsWith('http') ? visit.customer_location : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(visit.customer_location)}`} className="flex items-start gap-2 text-indigo-700 hover:underline"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{visit.customer_location}<ExternalLink className="h-3.5 w-3.5 shrink-0" /></a>
                    <p><strong>Meeting with:</strong> {visit.meeting_with}</p>{visit.meeting_contact && <p><strong>Contact number:</strong> {visit.meeting_contact}</p>}
                    <p><strong>Attendees:</strong> {visit.attendee_details.length ? visit.attendee_details.map((a) => `${a.full_name} (${a.employee_id})`).join(', ') : 'No additional attendees'}</p>
                    <p><strong>Agenda:</strong> {visit.agenda || '—'}</p><p><strong>Additional details:</strong> {visit.notes || '—'}</p>
                    {visit.checked_out_at && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950"><p><strong>Meeting outcome:</strong> {visit.meeting_outcome === 'INTERESTED' ? 'Interested' : 'Not interested'}</p><p className="mt-1"><strong>Meeting notes:</strong> {visit.meeting_notes}</p><p className="mt-1 text-xs text-emerald-800">Submitted by {visit.checked_out_by_name || 'visit participant'}{` · ${new Date(visit.checked_out_at).toLocaleString()}`}</p></div>}
                    {visit.checked_out_at && <div className={`mt-3 rounded-xl border p-3 text-sm ${visit.salespie_sync_status === 'SYNCED' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : visit.salespie_sync_status === 'FAILED' ? 'border-rose-200 bg-rose-50 text-rose-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}><p className="font-semibold">SalesPie: {visit.salespie_sync_status || 'Pending'}</p>{visit.salespie_sync_status === 'SYNCED' ? <p className="mt-1 text-xs">{visit.meeting_outcome === 'INTERESTED' ? `Account #${visit.salespie_account_id} · Opportunity #${visit.salespie_opportunity_id}` : `PIC contact #${visit.salespie_contact_id}`}{visit.salespie_synced_at ? ` · ${new Date(visit.salespie_synced_at).toLocaleString()}` : ''}</p> : <><p className="mt-1 text-xs">{visit.salespie_sync_error || (visit.meeting_outcome === 'INTERESTED' ? 'Account and Rank E opportunity are being sent to SalesPie.' : 'PIC contact is being sent to SalesPie.')}</p>{visit.salespie_sync_status === 'FAILED' && (visit.owner === user?.employee?.id || visit.attendees.includes(user?.employee?.id || '') || canViewLocations) && <button type="button" disabled={salesPieRetryId === visit.id} onClick={() => void retrySalesPieSync(visit)} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-current px-3 py-1.5 text-xs font-semibold disabled:opacity-50">{salesPieRetryId === visit.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Retry SalesPie sync</button>}</>}</div>}
                    {visit.approver_name && <p><strong>Reviewed by:</strong> {visit.approver_name}{visit.approved_at ? ` · ${new Date(visit.approved_at).toLocaleString()}` : ''}</p>}
                    {visit.approval_notes && <p><strong>Approval notes:</strong> {visit.approval_notes}</p>}
                    <MeetingOutcomePanel visit={visit} />
                  </div>
                </details>
              </article>
            ))}</div>}
          </section>
        </section>
      </div>
    </main></div>
  );
}
