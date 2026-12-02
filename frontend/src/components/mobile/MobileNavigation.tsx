import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  Calendar,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileText,
  Home,
  LayoutDashboard,
  MapPin,
  Menu,
  Package,
  Receipt,
  Shield,
  UserRound,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

type MobileLink = {
  label: string;
  to: string;
  icon: ComponentType<{ className?: string }>;
  roles: string[];
};

type MobileSection = {
  label: string;
  icon: ComponentType<{ className?: string }>;
  roles: string[];
  links: MobileLink[];
};

const allEmployeeRoles = ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE', 'REPORTING_MANAGER', 'HOD'];
const approverRoles = ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER', 'HOD'];

const sections: MobileSection[] = [
  {
    label: 'Leave', icon: ClipboardList, roles: allEmployeeRoles,
    links: [
      { label: 'My Leave', to: '/leave', icon: Calendar, roles: allEmployeeRoles },
      { label: 'My Calendar', to: '/leave/my-calendar', icon: CalendarDays, roles: allEmployeeRoles },
      { label: 'Apply Leave', to: '/leave/apply', icon: Calendar, roles: allEmployeeRoles },
      { label: 'Pending Approvals', to: '/leave/approvals', icon: CheckSquare, roles: approverRoles },
      { label: 'Team Calendar', to: '/leave/team-calendar', icon: Users, roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER'] },
      { label: 'Leave Types', to: '/leave/types', icon: FileText, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
      { label: 'Leave Balances', to: '/leave/balances', icon: ClipboardCheck, roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'REPORTING_MANAGER'] },
      { label: 'Comp-Off Logs', to: '/leave/compoff-logs', icon: Clock, roles: allEmployeeRoles },
    ],
  },
  {
    label: 'Attendance', icon: CalendarDays, roles: allEmployeeRoles,
    links: [
      { label: 'My Attendance', to: '/my-attendance', icon: Calendar, roles: allEmployeeRoles },
      { label: 'Team Attendance', to: '/team-attendance', icon: Users, roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER'] },
      { label: 'All Employees', to: '/all-attendance', icon: UsersRound, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
      { label: 'Live Dashboard', to: '/attendance/live', icon: Activity, roles: allEmployeeRoles },
      { label: 'HR Dashboard', to: '/attendance', icon: LayoutDashboard, roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE', 'REPORTING_MANAGER'] },
    ],
  },
  {
    label: 'Assets', icon: Package, roles: allEmployeeRoles,
    links: [
      { label: 'My Assets', to: '/assets/my-assets', icon: Package, roles: allEmployeeRoles },
      { label: 'Asset Dashboard', to: '/assets/dashboard', icon: LayoutDashboard, roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'REPORTING_MANAGER'] },
      { label: 'Asset Directory', to: '/assets', icon: ClipboardList, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
      { label: 'Categories', to: '/assets/categories', icon: FileText, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
      { label: 'Receipt Reviews', to: '/assets/receipt-reviews', icon: ClipboardCheck, roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER', 'HOD'] },
    ],
  },
  {
    label: 'Policies', icon: Shield, roles: allEmployeeRoles,
    links: [
      { label: 'Policy Library', to: '/policies/library', icon: FileText, roles: allEmployeeRoles },
      { label: 'My Acknowledgments', to: '/policies/my-acknowledgments', icon: CheckSquare, roles: allEmployeeRoles },
      { label: 'Pending Approvals', to: '/policies/pending-approvals', icon: Clock, roles: approverRoles },
      { label: 'Manage Policies', to: '/policies', icon: Shield, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
    ],
  },
  {
    label: 'Reimbursements', icon: Receipt,
    roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE', 'REPORTING_MANAGER', 'HOD'],
    links: [
      { label: 'Smart Upload', to: '/reimbursements/smart-upload', icon: Receipt, roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE', 'REPORTING_MANAGER', 'HOD'] },
      { label: 'My Claims', to: '/reimbursements/my-claims', icon: ClipboardList, roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE', 'REPORTING_MANAGER', 'HOD'] },
      { label: 'Reimbursement Profile', to: '/reimbursements/profile', icon: UserRound, roles: ['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE', 'REPORTING_MANAGER'] },
      { label: 'Dashboard', to: '/reimbursements/dashboard', icon: LayoutDashboard, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
      { label: 'Claim Monitor', to: '/reimbursements/claims', icon: ClipboardCheck, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
      { label: 'Finance Review', to: '/reimbursements/finance-review', icon: CheckSquare, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
      { label: 'Reports', to: '/reimbursements/reports', icon: FileText, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
      { label: 'Email Control', to: '/reimbursements/email-control', icon: FileText, roles: ['SYSTEM_ADMIN', 'HR_ADMIN'] },
      { label: 'Settings', to: '/reimbursements/settings', icon: Shield, roles: ['SYSTEM_ADMIN'] },
    ],
  },
];

function linkIsActive(pathname: string, target: string) {
  return pathname === target || pathname.startsWith(`${target}/`);
}

export default function MobileNavigation() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const userRoles = useMemo(() => new Set((user?.role_codes || []).map((role) => role.toUpperCase())), [user?.role_codes]);
  const isSales = user?.employee?.department_name?.toLocaleLowerCase().includes('sales') ?? false;
  const canSeeClientVisits = isSales || ['SYSTEM_ADMIN', 'HR_ADMIN'].some((role) => userRoles.has(role));
  const canSeeApprovals = approverRoles.some((role) => userRoles.has(role));

  const canSee = (roles: string[]) => roles.some((role) => userRoles.has(role));
  const visibleSections = sections
    .filter((section) => canSee(section.roles))
    .map((section) => ({ ...section, links: section.links.filter((link) => canSee(link.roles)) }))
    .filter((section) => section.links.length > 0);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [drawerOpen]);

  if (isLoading || !isAuthenticated || !user || ['/login', '/forgot-password'].includes(location.pathname)) return null;

  const renderDrawerLink = (link: MobileLink) => {
    const Icon = link.icon;
    const active = linkIsActive(location.pathname, link.to);
    return (
      <NavLink
        key={link.to}
        to={link.to}
        onClick={() => setDrawerOpen(false)}
        aria-current={active ? 'page' : undefined}
        className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${active ? 'bg-indigo-50 font-semibold text-indigo-800' : 'text-slate-700 hover:bg-slate-100'}`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span>{link.label}</span>
      </NavLink>
    );
  };

  return (
    <>
      {drawerOpen && (
        <div className="fixed inset-0 z-[60] md:hidden" role="presentation">
          <button
            type="button"
            aria-label="Close modules menu"
            className="absolute inset-0 bg-slate-950/50"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile modules menu"
            className="absolute inset-y-0 left-0 flex w-[min(21rem,88vw)] flex-col bg-white shadow-2xl"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">HRMS</p>
                <h2 className="text-base font-bold text-slate-900">Modules</h2>
              </div>
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close modules menu" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="Mobile module navigation" className="flex-1 overflow-y-auto px-4 py-3 pb-8">
              {canSeeApprovals && (
                <div className="mb-4">
                  <p className="px-2 pb-1.5 text-xs font-bold uppercase tracking-wide text-slate-400">Approvals</p>
                  {renderDrawerLink({ label: 'My Approvals', to: '/approvals', icon: CheckSquare, roles: approverRoles })}
                </div>
              )}
              {visibleSections.map((section) => {
                const SectionIcon = section.icon;
                return (
                  <section key={section.label} className="mb-4">
                    <h3 className="flex items-center gap-2 px-2 pb-1.5 text-xs font-bold uppercase tracking-wide text-slate-400">
                      <SectionIcon className="h-3.5 w-3.5" />{section.label}
                    </h3>
                    <div className="space-y-0.5">{section.links.map(renderDrawerLink)}</div>
                  </section>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <nav aria-label="Mobile bottom navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 pt-1.5 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur md:hidden" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.375rem)' }}>
        <div className="mx-auto flex max-w-lg items-stretch justify-around">
          <NavLink to="/dashboard" aria-current={linkIsActive(location.pathname, '/dashboard') ? 'page' : undefined} className={({ isActive }) => `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold ${isActive ? 'text-indigo-700' : 'text-slate-500'}`}>
            <Home className="h-5 w-5" /><span>Dashboard</span>
          </NavLink>
          <button type="button" onClick={() => setDrawerOpen(true)} aria-expanded={drawerOpen} aria-haspopup="dialog" className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold ${visibleSections.some((section) => section.links.some((link) => linkIsActive(location.pathname, link.to))) ? 'text-indigo-700' : 'text-slate-500'}`}>
            <Menu className="h-5 w-5" /><span>Modules</span>
          </button>
          {canSeeClientVisits && <NavLink to="/client-visits" aria-current={linkIsActive(location.pathname, '/client-visits') ? 'page' : undefined} className={({ isActive }) => `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold ${isActive ? 'text-indigo-700' : 'text-slate-500'}`}>
            <MapPin className="h-5 w-5" /><span>Client Visit</span>
          </NavLink>}
          <NavLink to="/profile" aria-current={linkIsActive(location.pathname, '/profile') ? 'page' : undefined} className={({ isActive }) => `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold ${isActive ? 'text-indigo-700' : 'text-slate-500'}`}>
            <UserRound className="h-5 w-5" /><span>Profile</span>
          </NavLink>
        </div>
      </nav>
      <div aria-hidden="true" className="md:hidden" style={{ height: 'calc(4.75rem + env(safe-area-inset-bottom))' }} />
    </>
  );
}
