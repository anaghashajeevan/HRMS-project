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
  meeting_date: string;
  start_time: string;
  end_time: string;
  agenda: string;
  notes: string;
  owner: string;
  owner_name: string;
  attendees: string[];
  attendee_details: ClientVisitEmployee[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  approval_notes: string;
  approver_name: string | null;
  approved_at: string | null;
  meeting_outcome: ClientVisitMeetingOutcome | null;
}

const BASE = '/client-visits/';

export const clientVisitsApi = {
  options: async (): Promise<{ employees: ClientVisitEmployee[] }> =>
    (await api.get(`${BASE}options/`)).data,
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
};
