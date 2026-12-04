import api from './axios';

export interface ClientVisitEmployee {
  id: string;
  full_name: string;
  employee_id: string;
}

export interface ClientVisitActionItem {
  text: string;
  owner?: string;
  due?: string;
}

export interface ClientVisitMeetingOutcome {
  notes_status: 'DRAFT' | 'APPROVED';
  has_content: boolean;
  title: string;
  summary: string;
  narrative: string;
  decisions: string[];
  action_items: ClientVisitActionItem[];
  attendees_present: string[];
  approved_by_name: string;
  approved_at: string | null;
  scribe_url: string;
  updated_at: string;
}

export interface ClientVisit {
  id: number;
  project_management_project_id: number | string | null;
  customer_company: string;
  customer_address: string;
  customer_location: string;
  meeting_with: string;
  meeting_contact: string;
  meeting_date: string;
  start_time: string;
  end_time: string;
  agenda: string;
  notes: string;
  owner: string;
  owner_name: string;
  attendees: string[];
  attendee_details: ClientVisitEmployee[];
  location_coordinates_available: boolean;
  has_check_in: boolean;
  current_employee_checked_in: boolean;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  approval_notes: string;
  approver_name: string | null;
  approved_at: string | null;
  meeting_started_at: string | null;
  meeting_started_by: string | null;
  meeting_started_by_name: string | null;
  checked_out_at: string | null;
  checked_out_by: string | null;
  checked_out_by_name: string | null;
  meeting_outcome: 'INTERESTED' | 'NOT_INTERESTED' | '';
  meeting_notes: string;
  scribe_outcome: ClientVisitMeetingOutcome | null;
  salespie_sync_status: '' | 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';
  salespie_sync_error: string;
  salespie_account_id: number | null;
  salespie_opportunity_id: number | null;
  salespie_contact_id: number | null;
  salespie_synced_at: string | null;
}

export interface ClientVisitLocationStatus {
  visit_id: number;
  radius_meters: number;
  company: { latitude: number | null; longitude: number | null };
  employees: Array<{ employee_id: string; name: string; distance_meters: number; accuracy_meters: number; is_within_geofence: boolean; checked_in_at: string; latitude: number; longitude: number }>;
  expected_employees: Array<{ employee_id: string; name: string }>;
}

export interface SalesActivityEmployeeDashboard {
  date_from: string;
  date_to: string;
  employee: { id: string; name: string; employee_id: string };
  visits: Array<{ id: number; customer_company: string; meeting_date: string; agenda: string }>;
  activities: Array<{ id: number; visit_id: number; customer_company: string; business: string; requirement: string; next_action: string; action_category: string; due_date: string; created_at: string; meeting: { meeting_date: string; start_time: string; end_time: string; customer_address: string; customer_location: string; meeting_with: string; meeting_contact: string; agenda: string; notes: string; status: string; outcome: string; meeting_notes: string; owner: string; attendees: string[]; checked_out_at: string | null } }>;
  summary: { new_prospects: number; unique_visits: number; dojo_leads: number; order_value: number | null };
  rows: Array<{ category: string; label: string; target: string; actual: number }>;
}

export type SalesActivityPeriod = 'today' | 'yesterday' | 'week' | 'month' | 'date';
export type SalesActivityFilters = { period?: SalesActivityPeriod; date?: string };

export type SalesActivityDashboard =
  | ({ view: 'employee'; period: SalesActivityPeriod } & SalesActivityEmployeeDashboard)
  | ({ view: 'hod'; period: SalesActivityPeriod } & Pick<SalesActivityEmployeeDashboard, 'date_from' | 'date_to'> & { team: SalesActivityEmployeeDashboard[] });

const BASE = '/client-visits/';

export const clientVisitsApi = {
  options: async (): Promise<{ employees: ClientVisitEmployee[] }> =>
    (await api.get(`${BASE}options/`)).data,
  salesActivity: async (filters?: SalesActivityFilters): Promise<SalesActivityDashboard> =>
    (await api.get(`${BASE}sales-activity/`, { params: filters })).data,
  saveSalesActivity: async (payload: Record<string, unknown>) =>
    (await api.post(`${BASE}sales-activity/`, payload)).data,
  list: async (): Promise<ClientVisit[]> => {
    const { data } = await api.get(BASE);
    return Array.isArray(data) ? data : data.results || [];
  },
  create: async (payload: Record<string, unknown>): Promise<ClientVisit> =>
    (await api.post(BASE, payload)).data,
  approvals: async (): Promise<ClientVisit[]> =>
    (await api.get(`${BASE}approvals/`)).data,
  decide: async (id: number, action: 'approve' | 'reject', notes = ''): Promise<ClientVisit> =>
    (await api.post(`${BASE}approvals/${id}/`, { action, notes })).data,
  checkIn: async (id: number, coords: { latitude: number; longitude: number; accuracy: number }) =>
    (await api.post(`${BASE}${id}/check-in/`, coords)).data as { checked_in_at: string; distance_meters: number; is_within_geofence: boolean; radius_meters: number; employee_latitude: number; employee_longitude: number; client_latitude: number; client_longitude: number; accuracy_meters: number },
  startMeeting: async (id: number): Promise<ClientVisit> =>
    (await api.post(`${BASE}${id}/start-meeting/`)).data,
  checkOut: async (id: number, report: { meeting_outcome: 'INTERESTED' | 'NOT_INTERESTED'; meeting_notes: string }): Promise<ClientVisit> =>
    (await api.post(`${BASE}${id}/check-out/`, report)).data,
  retrySalesPieSync: async (id: number): Promise<ClientVisit> =>
    (await api.post(`${BASE}${id}/salespie-sync/retry/`)).data,
  locations: async (id: number): Promise<ClientVisitLocationStatus> =>
    (await api.get(`${BASE}${id}/locations/`)).data,
  updateLocation: async (id: number, customer_location: string) =>
    (await api.patch(`${BASE}${id}/location/`, { customer_location })).data,
};
