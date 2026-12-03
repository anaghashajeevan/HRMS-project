// import { useEffect, useState } from 'react';
// import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
// import {
//   ChevronLeft, ChevronRight, Loader2, ArrowLeft, Clock,
//   TrendingDown, TrendingUp, Calendar as CalIcon, CheckCircle2,
//   User, Briefcase, Building2,
// } from 'lucide-react';
// import toast from 'react-hot-toast';
// import Sidebar from '../../components/Sidebar';
// import Topbar from '../../components/Topbar';
// import { personalAttendanceApi } from '../../api/attendance';
// import type { MonthlyAttendanceData, DayEntry, DayStatus } from '../../types/attendance';

// const STATUS_STYLES: Record<DayStatus, { bg: string; text: string; label: string; dot: string }> = {
//   present: { bg: 'bg-green-50 border-green-200', text: 'text-green-700', label: 'Present', dot: 'bg-green-500' },
//   absent: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', label: 'Absent', dot: 'bg-red-500' },
//   missing_punch: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', label: 'Missing Punch', dot: 'bg-amber-500' },
//   weekend: { bg: 'bg-gray-50 border-gray-200', text: 'text-gray-500', label: 'Weekend', dot: 'bg-gray-400' },
//   weekend_present: { bg: 'bg-purple-50 border-purple-200', text: 'text-purple-700', label: 'Weekend Work', dot: 'bg-purple-500' },
//   holiday: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', label: 'Holiday', dot: 'bg-blue-500' },
//   future: { bg: 'bg-white border-gray-100', text: 'text-gray-300', label: '-', dot: 'bg-gray-200' },
// };

// export default function EmployeeAttendanceDetailPage() {
//   const { employeeId } = useParams<{ employeeId: string }>();
//   const [searchParams, setSearchParams] = useSearchParams();
//   const navigate = useNavigate();
//   const today = new Date();

//   const [year, setYear] = useState(
//     parseInt(searchParams.get('year') || String(today.getFullYear()))
//   );
//   const [month, setMonth] = useState(
//     parseInt(searchParams.get('month') || String(today.getMonth() + 1))
//   );
//   const [data, setData] = useState<MonthlyAttendanceData | null>(null);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     if (employeeId) loadData();
//   }, [employeeId, year, month]);

//   const loadData = async () => {
//     setLoading(true);
//     try {
//       const res = await personalAttendanceApi.getEmployeeMonth(
//         employeeId!,
//         year,
//         month
//       );
//       setData(res);
//     } catch (error: any) {
//       const msg =
//         error?.response?.status === 403
//           ? "You don't have permission to view this employee's attendance"
//           : error?.response?.data?.detail || 'Failed to load attendance';
//       toast.error(msg);
//       if (error?.response?.status === 403) {
//         navigate('/team-attendance');
//       }
//     } finally {
//       setLoading(false);
//     }
//   };

//   const navigateMonth = (direction: number) => {
//     let newMonth = month + direction;
//     let newYear = year;
//     if (newMonth === 0) { newMonth = 12; newYear -= 1; }
//     else if (newMonth === 13) { newMonth = 1; newYear += 1; }
//     setMonth(newMonth);
//     setYear(newYear);
//     setSearchParams({ year: String(newYear), month: String(newMonth) });
//   };

//   const firstDay = data ? new Date(year, month - 1, 1).getDay() : 0;
//   const location = useLocation();  // add to imports: import { useLocation } from 'react-router-dom';

// const isFromAllView = location.pathname.startsWith('/all-attendance');
// const backUrl = isFromAllView ? '/all-attendance' : '/team-attendance';
// const backLabel = isFromAllView ? 'Back to All Employees' : 'Back to Team Attendance';
//   return (
//     <div className="flex h-screen bg-gray-50">
//       <Sidebar />
//       <div className="flex flex-1 flex-col overflow-hidden">
//         <Topbar />
//         <main className="flex-1 overflow-y-auto p-6">

//           {/* Back button */}
//           <button
//   onClick={() => navigate(`${backUrl}?year=${year}&month=${month}`)}
//   className="mb-4 flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
// >
//   <ArrowLeft className="h-4 w-4" />
//   {backLabel}
// </button>

//           {loading || !data ? (
//             <div className="flex items-center justify-center py-16">
//               <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
//             </div>
//           ) : (
//             <>
//               {/* Employee Header */}
//               <div className="mb-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
//                 <div className="flex items-start gap-4">
//                   <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-lg font-bold text-white">
//                     {data.employee.full_name
//                       .split(' ')
//                       .map((n) => n[0])
//                       .slice(0, 2)
//                       .join('')
//                       .toUpperCase()}
//                   </div>
//                   <div className="flex-1">
//                     <h1 className="text-xl font-bold text-gray-900">
//                       {data.employee.full_name}
//                     </h1>
//                     <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-gray-500">
//                       <span className="flex items-center gap-1">
//                         <User className="h-3.5 w-3.5" />
//                         {data.employee.employee_id}
//                       </span>
//                       {data.employee.position && (
//                         <span className="flex items-center gap-1">
//                           <Briefcase className="h-3.5 w-3.5" />
//                           {data.employee.position}
//                         </span>
//                       )}
//                       {data.employee.department && (
//                         <span className="flex items-center gap-1">
//                           <Building2 className="h-3.5 w-3.5" />
//                           {data.employee.department}
//                         </span>
//                       )}
//                     </div>
//                   </div>
//                 </div>
//               </div>

//               {/* Month Navigation */}
//               <div className="mb-4 flex items-center justify-between rounded-xl bg-white p-3 shadow-sm ring-1 ring-gray-100">
//                 <button
//                   onClick={() => navigateMonth(-1)}
//                   className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
//                 >
//                   <ChevronLeft className="h-5 w-5" />
//                 </button>
//                 <h2 className="text-lg font-bold text-gray-900">
//                   {data.month_label}
//                 </h2>
//                 <button
//                   onClick={() => navigateMonth(1)}
//                   className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
//                 >
//                   <ChevronRight className="h-5 w-5" />
//                 </button>
//               </div>

//               {/* Stats Cards */}
//               <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
//                 <StatCard
//                   label="Total Worked"
//                   value={data.stats.total_worked_hours}
//                   helper={`${data.stats.total_worked_hours_decimal}h total`}
//                   icon={Clock}
//                   color="blue"
//                 />
//                 <StatCard
//                   label="Expected"
//                   value={`${data.stats.expected_hours}h`}
//                   helper={`${data.stats.working_days_elapsed} days × ${data.stats.full_day_hours}h`}
//                   icon={TrendingUp}
//                   color="green"
//                 />
//                 <StatCard
//                   label="Shortage"
//                   value={
//                     data.stats.shortage_hours > 0
//                       ? `${data.stats.shortage_hours}h`
//                       : '✅ None'
//                   }
//                   helper={
//                     data.stats.shortage_hours > 0
//                       ? 'Hours below expected'
//                       : 'On track!'
//                   }
//                   icon={TrendingDown}
//                   color={data.stats.shortage_hours > 0 ? 'red' : 'green'}
//                 />
//                 <StatCard
//                   label="Attendance %"
//                   value={`${data.stats.attendance_percent}%`}
//                   helper={`${data.stats.present_days} of ${data.stats.working_days_elapsed} days`}
//                   icon={CheckCircle2}
//                   color={data.stats.attendance_percent >= 90 ? 'green' : 'amber'}
//                 />
//               </div>

//               {/* Detailed breakdown */}
//               <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-4">
//                 <MiniStat label="Present" value={data.stats.present_days} color="green" />
//                 <MiniStat label="Absent" value={data.stats.absent_days} color="red" />
//                 <MiniStat label="Missing Punch" value={data.stats.missing_punch_days} color="amber" />
//                 <MiniStat label="Weekend Work" value={data.stats.weekend_worked_days} color="purple" />
//               </div>

//               {/* Progress Bar */}
//               {data.stats.expected_hours > 0 && (
//                 <div className="mb-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
//                   <div className="mb-2 flex items-center justify-between">
//                     <p className="text-sm font-semibold text-gray-900">
//                       Monthly Progress
//                     </p>
//                     <p className="text-xs text-gray-500">
//                       {data.stats.total_worked_hours_decimal}h / {data.stats.expected_hours}h
//                     </p>
//                   </div>
//                   <div className="h-3 overflow-hidden rounded-full bg-gray-100">
//                     <div
//                       className={`h-full transition-all ${
//                         data.stats.total_worked_hours_decimal >= data.stats.expected_hours
//                           ? 'bg-green-500'
//                           : data.stats.total_worked_hours_decimal / data.stats.expected_hours >= 0.9
//                           ? 'bg-blue-500'
//                           : data.stats.total_worked_hours_decimal / data.stats.expected_hours >= 0.7
//                           ? 'bg-amber-500'
//                           : 'bg-red-500'
//                       }`}
//                       style={{
//                         width: `${Math.min(
//                           100,
//                           (data.stats.total_worked_hours_decimal / data.stats.expected_hours) * 100
//                         )}%`,
//                       }}
//                     />
//                   </div>
//                 </div>
//               )}

//               {/* Calendar */}
//               <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
//                 <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-semibold uppercase text-gray-500">
//                   {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
//                     <div key={d} className="py-2">{d}</div>
//                   ))}
//                 </div>

//                 <div className="grid grid-cols-7 gap-2">
//                   {Array.from({ length: firstDay }).map((_, i) => (
//                     <div key={`empty-${i}`} className="aspect-square" />
//                   ))}
//                   {data.days.map((day) => (
//                     <DayCard key={day.date} day={day} />
//                   ))}
//                 </div>

//                 {/* Legend */}
//                 <div className="mt-6 border-t border-gray-100 pt-4">
//                   <p className="mb-2 text-xs font-semibold uppercase text-gray-500">Legend</p>
//                   <div className="flex flex-wrap gap-3">
//                     {Object.entries(STATUS_STYLES).slice(0, 6).map(([key, style]) => (
//                       <div key={key} className="flex items-center gap-2">
//                         <span className={`h-3 w-3 rounded-full ${style.dot}`} />
//                         <span className="text-xs text-gray-600">{style.label}</span>
//                       </div>
//                     ))}
//                   </div>
//                 </div>
//               </div>
//             </>
//           )}
//         </main>
//       </div>
//     </div>
//   );
// }

// function StatCard({ label, value, helper, icon: Icon, color }: any) {
//   const colorMap: any = {
//     blue: 'bg-blue-100 text-blue-700',
//     green: 'bg-green-100 text-green-700',
//     red: 'bg-red-100 text-red-700',
//     amber: 'bg-amber-100 text-amber-700',
//   };
//   return (
//     <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
//       <div className="flex items-start justify-between">
//         <div>
//           <p className="text-xs font-semibold uppercase text-gray-500">{label}</p>
//           <p className="mt-1 text-xl font-bold text-gray-900">{value}</p>
//           <p className="mt-1 text-xs text-gray-400">{helper}</p>
//         </div>
//         <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${colorMap[color]}`}>
//           <Icon className="h-4 w-4" />
//         </div>
//       </div>
//     </div>
//   );
// }

// function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
//   const colorMap: any = {
//     green: 'bg-green-50 text-green-700 border-green-200',
//     red: 'bg-red-50 text-red-700 border-red-200',
//     amber: 'bg-amber-50 text-amber-700 border-amber-200',
//     purple: 'bg-purple-50 text-purple-700 border-purple-200',
//   };
//   return (
//     <div className={`rounded-lg border p-3 ${colorMap[color]}`}>
//       <p className="text-xs font-semibold uppercase opacity-80">{label}</p>
//       <p className="mt-1 text-lg font-bold">{value}</p>
//     </div>
//   );
// }

// function DayCard({ day }: { day: DayEntry }) {
//   const style = STATUS_STYLES[day.status];

//   return (
//     <div
//       className={`
//         relative aspect-square rounded-lg border p-2
//         ${style.bg}
//         ${day.is_today ? 'ring-2 ring-blue-500' : ''}
//       `}
//     >
//       <div className="flex items-start justify-between">
//         <span className={`text-sm font-bold ${style.text}`}>
//           {day.day_number}
//         </span>
//         {day.status !== 'future' && day.status !== 'weekend' && day.status !== 'holiday' && (
//           <span className={`h-2 w-2 rounded-full ${style.dot}`} />
//         )}
//       </div>

//       {day.worked_hours !== '00:00' && !day.is_future && (
//         <div className="mt-1 flex flex-col">
//           <span className="text-[10px] font-bold text-gray-900">
//             {day.worked_hours}
//           </span>
//           {day.punch_in && day.punch_out && (
//             <span className="text-[9px] text-gray-500">
//               {day.punch_in}-{day.punch_out}
//             </span>
//           )}
//         </div>
//       )}

//       {day.is_late && (
//         <span className="absolute bottom-1 right-1 text-[8px] font-bold text-red-600">L</span>
//       )}
//     </div>
//   );
// }

// src/pages/attendance/EmployeeAttendanceDetailPage.tsx

// import { useEffect, useState } from 'react';
// import { useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
// import {
//   ChevronLeft, ChevronRight, Loader2, ArrowLeft, Clock,
//   TrendingDown, TrendingUp, Calendar as CalIcon, CheckCircle2,
//   User, Briefcase, Building2,
// } from 'lucide-react';
// import toast from 'react-hot-toast';
// import Sidebar from '../../components/Sidebar';
// import Topbar from '../../components/Topbar';
// import { personalAttendanceApi } from '../../api/attendance';
// import type { MonthlyAttendanceData, DayEntry, DayStatus } from '../../types/attendance';
// import { authApi } from '../../api/auth';
// import { isHrAdmin } from '../../utils/roles';


// const STATUS_STYLES: Record<DayStatus, { bg: string; text: string; label: string; dot: string }> = {
//   present: { bg: 'bg-green-50 border-green-200', text: 'text-green-700', label: 'Present', dot: 'bg-green-500' },
//   absent: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', label: 'Absent', dot: 'bg-red-500' },
//   missing_punch: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', label: 'Missing Punch', dot: 'bg-amber-500' },
//   weekend: { bg: 'bg-gray-50 border-gray-200', text: 'text-gray-500', label: 'Weekend', dot: 'bg-gray-400' },
//   weekend_present: { bg: 'bg-purple-50 border-purple-200', text: 'text-purple-700', label: 'Weekend Work', dot: 'bg-purple-500' },
//   holiday: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', label: 'Holiday', dot: 'bg-blue-500' },
//   future: { bg: 'bg-white border-gray-100', text: 'text-gray-300', label: '-', dot: 'bg-gray-200' },
//   on_leave: { bg: 'bg-cyan-50 border-cyan-200', text: 'text-cyan-700', label: 'On Leave', dot: 'bg-cyan-500' },
//   on_half_leave: { bg: 'bg-teal-50 border-teal-200', text: 'text-teal-700', label: 'Half Leave', dot: 'bg-teal-500' },
//   will_be_on_leave: { bg: 'bg-cyan-50/50 border-cyan-200 border-dashed', text: 'text-cyan-600', label: 'Will Be on Leave', dot: 'bg-cyan-300' },
//   will_be_on_half_leave: { bg: 'bg-teal-50/50 border-teal-200 border-dashed', text: 'text-teal-600', label: 'Will Be on Half Leave', dot: 'bg-teal-300' },
//   leave_but_present: { bg: 'bg-lime-50 border-lime-300', text: 'text-lime-800', label: 'Leave but Present', dot: 'bg-lime-500' },
//   leave_but_partial: { bg: 'bg-orange-50 border-orange-200', text: 'text-orange-700', label: 'Leave (Partial)', dot: 'bg-orange-500' },
//   half_leave_present: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', label: 'Half Leave + Present', dot: 'bg-emerald-500' },
//   wfh: { bg: 'bg-indigo-50 border-indigo-200', text: 'text-indigo-700', label: 'WFH', dot: 'bg-indigo-500' },
//   site_visit: { bg: 'bg-fuchsia-50 border-fuchsia-200', text: 'text-fuchsia-700', label: 'Site Visit', dot: 'bg-fuchsia-500' },
//   manual_present: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', label: 'Manual Present', dot: 'bg-emerald-500' },
//    before_joining: { bg: 'bg-slate-50 border-slate-200', text: 'text-slate-400', label: 'Not joined', dot: 'bg-slate-300' },
//   before_system_start: { bg: 'bg-slate-50 border-slate-100', text: 'text-slate-300', label: 'No data', dot: 'bg-slate-200' },
// };

// export default function EmployeeAttendanceDetailPage() {
//   const { employeeId } = useParams<{ employeeId: string }>();
//   const [searchParams, setSearchParams] = useSearchParams();
//   const navigate = useNavigate();
//   const location = useLocation();
//   const today = new Date();

//   // Smart back button — detect where user came from
//   const isFromAllView = location.pathname.startsWith('/all-attendance');
//   const backUrl = isFromAllView ? '/all-attendance' : '/team-attendance';
//   const backLabel = isFromAllView ? 'Back to All Employees' : 'Back to Team Attendance';

//   const [year, setYear] = useState(
//     parseInt(searchParams.get('year') || String(today.getFullYear()))
//   );
//   const [month, setMonth] = useState(
//     parseInt(searchParams.get('month') || String(today.getMonth() + 1))
//   );
//   const [data, setData] = useState<MonthlyAttendanceData | null>(null);
//   const [loading, setLoading] = useState(true);
  
//   const [modalOpen, setModalOpen] = useState(false);
//   const [selectedDate, setSelectedDate] = useState('');
//   const [manualForm, setManualForm] = useState({ status: 'WFH', punch_in: '09:30', punch_out: '18:30', reason: '' });
//   const [savingManual, setSavingManual] = useState(false);
//   const [canAddManual, setCanAddManual] = useState(false);
  
//   useEffect(() => {
//     let cancelled = false;

//     authApi.me()
//       .then((profile) => {
//         if (!cancelled) {
//           setCanAddManual(isHrAdmin(profile));
//         }
//       })
//       .catch(() => {
//         if (!cancelled) {
//           setCanAddManual(false);
//         }
//       });

//     return () => {
//       cancelled = true;
//     };
//   }, []);


//   useEffect(() => {
//     if (employeeId) loadData();
//   }, [employeeId, year, month]);

//   const loadData = async () => {
//     setLoading(true);
//     try {
//       const res = await personalAttendanceApi.getEmployeeMonth(
//         employeeId!,
//         year,
//         month
//       );
//       setData(res);
//     } catch (error: any) {
//       const msg =
//         error?.response?.status === 403
//           ? "You don't have permission to view this employee's attendance"
//           : error?.response?.data?.detail || 'Failed to load attendance';
//       toast.error(msg);
//       if (error?.response?.status === 403) {
//         navigate(backUrl);
//       }
//     } finally {
//       setLoading(false);
//     }
//   };

//   const navigateMonth = (direction: number) => {
//     let newMonth = month + direction;
//     let newYear = year;
//     if (newMonth === 0) { newMonth = 12; newYear -= 1; }
//     else if (newMonth === 13) { newMonth = 1; newYear += 1; }
//     setMonth(newMonth);
//     setYear(newYear);
//     setSearchParams({ year: String(newYear), month: String(newMonth) });
//   };

//   const firstDay = data ? new Date(year, month - 1, 1).getDay() : 0;
  
//   const handleManualSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     setSavingManual(true);
//     try {
//       await personalAttendanceApi.addManualEntry({
//         employee_id: employeeId!,
//         date: selectedDate,
//         ...manualForm,
//       });
//       toast.success('Manual attendance saved');
//       setModalOpen(false);
//       setManualForm({ status: 'WFH', punch_in: '09:30', punch_out: '18:30', reason: '' });
//       loadData(); // Refresh the calendar
//     } catch (error: any) {
//       toast.error(error?.response?.data?.detail || 'Failed to save');
//     } finally {
//       setSavingManual(false);
//     }
//   };



//   return (
//     <div className="flex h-screen bg-gray-50">
//       <Sidebar />
//       <div className="flex flex-1 flex-col overflow-hidden">
//         <Topbar />
//         <main className="flex-1 overflow-y-auto p-6">

//           {/* Back button */}
//           <button
//             onClick={() => navigate(`${backUrl}?year=${year}&month=${month}`)}
//             className="mb-4 flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
//           >
//             <ArrowLeft className="h-4 w-4" />
//             {backLabel}
//           </button>

//                    {/* Employee header — show when we have employee (stays on July too if API sent employee) */}
//           {data?.employee && (
//             <div className="mb-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
//               <div className="flex items-start gap-4">
//                 <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-lg font-bold text-white">
//                   {data.employee.full_name
//                     .split(' ')
//                     .map((n) => n[0])
//                     .slice(0, 2)
//                     .join('')
//                     .toUpperCase()}
//                 </div>
//                 <div className="flex-1">
//                   <h1 className="text-xl font-bold text-gray-900">
//                     {data.employee.full_name}
//                   </h1>
//                   <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-gray-500">
//                     <span className="flex items-center gap-1">
//                       <User className="h-3.5 w-3.5" />
//                       {data.employee.employee_id}
//                     </span>
//                     {data.employee.position && (
//                       <span className="flex items-center gap-1">
//                         <Briefcase className="h-3.5 w-3.5" />
//                         {data.employee.position}
//                       </span>
//                     )}
//                     {data.employee.department && (
//                       <span className="flex items-center gap-1">
//                         <Building2 className="h-3.5 w-3.5" />
//                         {data.employee.department}
//                       </span>
//                     )}
//                   </div>
//                 </div>
//               </div>
//             </div>
//           )}

          
//                     {/* Month Navigation —  */}
//           <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-gray-100">
//             <button
//               type="button"
//               onClick={() => navigateMonth(-1)}
//               disabled={loading}
//               className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-40"
//               title="Previous month"
//             >
//               <ChevronLeft className="h-5 w-5" />
//             </button>

//             <div className="flex flex-wrap items-center justify-center gap-2">
//               {/* Month select */}
//               <select
//                 value={month}
//                 disabled={loading}
//                 onChange={(e) => {
//                   const newMonth = parseInt(e.target.value, 10);
//                   setMonth(newMonth);
//                   setSearchParams({
//                     year: String(year),
//                     month: String(newMonth),
//                   });
//                 }}
//                 className="min-h-10 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
//               >
//                 {[
//                   'January', 'February', 'March', 'April', 'May', 'June',
//                   'July', 'August', 'September', 'October', 'November', 'December',
//                 ].map((name, index) => (
//                   <option key={name} value={index + 1}>
//                     {name}
//                   </option>
//                 ))}
//               </select>

//               {/* Year select */}
//               <select
//                 value={year}
//                 disabled={loading}
//                 onChange={(e) => {
//                   const newYear = parseInt(e.target.value, 10);
//                   setYear(newYear);
//                   setSearchParams({
//                     year: String(newYear),
//                     month: String(month),
//                   });
//                 }}
//                 className="min-h-10 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
//               >
//                 {Array.from({ length: 11 }, (_, i) => today.getFullYear() - 5 + i).map(
//                   (y) => (
//                     <option key={y} value={y}>
//                       {y}
//                     </option>
//                   )
//                 )}
//               </select>

//               {/* Optional label from API */}
//               {data?.month_label && (
//                 <span className="hidden text-xs text-gray-400 sm:inline">
//                   {data.month_label}
//                 </span>
//               )}
//             </div>

//             <button
//               type="button"
//               onClick={() => navigateMonth(1)}
//               disabled={loading}
//               className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-40"
//               title="Next month"
//             >
//               <ChevronRight className="h-5 w-5" />
//             </button>
//           </div>

//           {/* Content under nav */}
//           {loading && !data ? (
//             <div className="flex items-center justify-center py-16">
//               <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
//             </div>
//           ) : data?.no_attendance_data ? (
//             <div className="rounded-xl bg-white p-16 text-center shadow-sm ring-1 ring-gray-100">
//               <CalIcon className="mx-auto h-12 w-12 text-gray-300" />
//               <h2 className="mt-4 text-lg font-bold text-gray-900">No Attendance Data</h2>
//               <p className="mt-2 text-sm text-gray-500">
//                 {data.message || `No attendance for ${data.month_label}.`}
//               </p>
//               <p className="mt-2 text-xs text-gray-400">
//                 Use the arrows above to open August 2026 or a later month.
//               </p>
//             </div>
//           ) : data ? (
//             <>
//               {/* Main Stats Cards */}
//               <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
//                 <StatCard
//                   label="Total Worked"
//                   value={data.stats.total_worked_hours}
//                   helper={`${data.stats.total_worked_hours_decimal}h total`}
//                   icon={Clock}
//                   color="blue"
//                 />
//                 <StatCard
//                   label="Expected"
//                   value={`${data.stats.expected_hours}h`}
//                   helper={
//                     data.stats.on_leave_days > 0
//                       ? `${data.stats.effective_working_days} days × ${data.stats.full_day_hours}h (excl. ${data.stats.on_leave_days} leave)`
//                       : `${data.stats.working_days_elapsed} days × ${data.stats.full_day_hours}h`
//                   }
//                   icon={TrendingUp}
//                   color="green"
//                 />
//                 <StatCard
//                   label="Shortage"
//                   value={
//                     data.stats.shortage_hours > 0
//                       ? `${data.stats.shortage_hours}h`
//                       : '✅ None'
//                   }
//                   helper={
//                     data.stats.shortage_hours > 0
//                       ? 'Hours below expected'
//                       : 'On track!'
//                   }
//                   icon={TrendingDown}
//                   color={data.stats.shortage_hours > 0 ? 'red' : 'green'}
//                 />
//                 <StatCard
//                   label="Attendance %"
//                   value={`${data.stats.attendance_percent}%`}
//                   helper={`${data.stats.present_days} of ${data.stats.effective_working_days} days`}
//                   icon={CheckCircle2}
//                   color={data.stats.attendance_percent >= 90 ? 'green' : 'amber'}
//                 />
//               </div>

//               {/* Detailed Breakdown */}
//               <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
//                 <MiniStat label="Present" value={data.stats.present_days} color="green" />
//                 <MiniStat label="Absent" value={data.stats.absent_days} color="red" />
//                 <MiniStat label="Missing" value={data.stats.missing_punch_days} color="amber" />
//                 <MiniStat label="On Leave" value={data.stats.on_leave_days} color="cyan" />
//                 <MiniStat label="Half Leave" value={data.stats.on_half_leave_days} color="teal" />
//               </div>

//               {/* Progress Bar */}
//               {data.stats.expected_hours > 0 && (
//                 <div className="mb-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
//                   <div className="mb-2 flex items-center justify-between">
//                     <p className="text-sm font-semibold text-gray-900">
//                       Monthly Progress
//                     </p>
//                     <p className="text-xs text-gray-500">
//                       {data.stats.total_worked_hours_decimal}h / {data.stats.expected_hours}h
//                     </p>
//                   </div>
//                   <div className="h-3 overflow-hidden rounded-full bg-gray-100">
//                     <div
//                       className={`h-full transition-all ${
//                         data.stats.total_worked_hours_decimal >= data.stats.expected_hours
//                           ? 'bg-green-500'
//                           : data.stats.total_worked_hours_decimal / data.stats.expected_hours >= 0.9
//                           ? 'bg-blue-500'
//                           : data.stats.total_worked_hours_decimal / data.stats.expected_hours >= 0.7
//                           ? 'bg-amber-500'
//                           : 'bg-red-500'
//                       }`}
//                       style={{
//                         width: `${Math.min(
//                           100,
//                           (data.stats.total_worked_hours_decimal / data.stats.expected_hours) * 100
//                         )}%`,
//                       }}
//                     />
//                   </div>
//                   {data.stats.shortage_hours > 0 && (
//                     <p className="mt-2 text-xs text-red-600">
//                       ⚠️ Needs <strong>{data.stats.shortage_hours}h</strong> more to meet expected hours
//                     </p>
//                   )}
//                 </div>
//               )}

//               {/* Leave Summary Card */}
//               {(data.stats.on_leave_days > 0 || data.stats.on_half_leave_days > 0) && (
//                 <div className="mb-4 rounded-xl border border-cyan-200 bg-cyan-50 p-4">
//                   <div className="flex items-start gap-3">
//                     <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700">
//                       <CalIcon className="h-5 w-5" />
//                     </div>
//                     <div>
//                       <h3 className="text-sm font-bold text-cyan-900">Leave Summary</h3>
//                       <p className="mt-1 text-xs text-cyan-800">
//                         {data.stats.on_leave_days > 0 && (
//                           <>
//                             Took <strong>{data.stats.on_leave_days}</strong> full-day leave
//                             {data.stats.on_leave_days > 1 ? 's' : ''}
//                           </>
//                         )}
//                         {data.stats.on_leave_days > 0 && data.stats.on_half_leave_days > 0 && ' and '}
//                         {data.stats.on_half_leave_days > 0 && (
//                           <>
//                             {data.stats.on_half_leave_days} half-day leave
//                             {data.stats.on_half_leave_days > 1 ? 's' : ''}
//                           </>
//                         )}
//                         {data.stats.lop_days > 0 && (
//                           <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-red-700">
//                             {data.stats.lop_days} LOP day{data.stats.lop_days > 1 ? 's' : ''}
//                           </span>
//                         )}
//                       </p>
//                     </div>
//                   </div>
//                 </div>
//               )}

//               {/* Calendar */}
//               <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
//                 <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-semibold uppercase text-gray-500">
//                   {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
//                     <div key={d} className="py-2">
//                       {d}
//                     </div>
//                   ))}
//                 </div>

//                 <div className="grid grid-cols-7 gap-2">
//                   {Array.from({ length: firstDay }).map((_, i) => (
//                     <div key={`empty-${i}`} className="aspect-square" />
//                   ))}
//                   {data.days.map((day) => (
//                     <DayCard
//                       key={day.date}
//                       day={day}
//                       canAddManual={canAddManual}
//                       onClick={() => {
//                         if (!canAddManual) return;
//                         if (
//                           day.status === 'before_joining' ||
//                           day.status === 'before_system_start' ||
//                           day.is_future ||
//                           day.status === 'weekend' ||
//                           day.status === 'holiday' ||
//                           day.status === 'present'
//                         ) {
//                           return;
//                         }
//                         setSelectedDate(day.date);
//                         setModalOpen(true);
//                       }}
//                     />
//                   ))}
//                 </div>

//                 <div className="mt-6 border-t border-gray-100 pt-4">
//                   <p className="mb-3 text-xs font-semibold uppercase text-gray-500">Legend</p>
//                   <div className="mb-2">
//                     <p className="mb-1 text-[10px] font-semibold uppercase text-gray-400">
//                       Actual Attendance
//                     </p>
//                     <div className="flex flex-wrap gap-3">
//                       {(
//                         [
//                           'present',
//                           'absent',
//                           'missing_punch',
//                           'weekend',
//                           'holiday',
//                         ] as DayStatus[]
//                       ).map((key) => {
//                         const style = STATUS_STYLES[key];
//                         return (
//                           <div key={key} className="flex items-center gap-2">
//                             <span className={`h-3 w-3 rounded-full ${style.dot}`} />
//                             <span className="text-xs text-gray-600">{style.label}</span>
//                           </div>
//                         );
//                       })}
//                     </div>
//                   </div>
//                   <div className="mt-3">
//                     <p className="mb-1 text-[10px] font-semibold uppercase text-gray-400">
//                       Leave Status
//                     </p>
//                     <div className="flex flex-wrap gap-3">
//                       {(
//                         [
//                           'on_leave',
//                           'on_half_leave',
//                           'will_be_on_leave',
//                           'leave_but_present',
//                           'half_leave_present',
//                         ] as DayStatus[]
//                       ).map((key) => {
//                         const style = STATUS_STYLES[key];
//                         return (
//                           <div key={key} className="flex items-center gap-2">
//                             <span className={`h-3 w-3 rounded-full ${style.dot}`} />
//                             <span className="text-xs text-gray-600">{style.label}</span>
//                           </div>
//                         );
//                       })}
//                     </div>
//                   </div>
//                 </div>
//               </div>
//             </>
//           ) : null}

// {/* Manual Entry Modal */}
// {canAddManual && modalOpen && (
//   <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
//     <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
//       <h3 className="text-lg font-bold text-gray-900">Add Manual Attendance</h3>
//       <p className="mb-4 text-sm text-gray-500">For {selectedDate}</p>
      
//       <form onSubmit={handleManualSubmit} className="space-y-4">
//         <div>
//           <label className="mb-1 block text-sm font-medium text-gray-700">Status</label>
//           <select 
//             value={manualForm.status} 
//             onChange={(e) => setManualForm({...manualForm, status: e.target.value})}
//             className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500"
//           >
//             <option value="WFH">Work From Home (WFH)</option>
//             <option value="Site Visit">Site Visit</option>
//             <option value="Manual Present">Manual Present (Missed Punch)</option>
//           </select>
//         </div>
//         <div className="grid grid-cols-2 gap-4">
//           <div>
//             <label className="mb-1 block text-sm font-medium text-gray-700">Punch In</label>
//             <input type="time" required value={manualForm.punch_in} onChange={(e) => setManualForm({...manualForm, punch_in: e.target.value})} className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500" />
//           </div>
//           <div>
//             <label className="mb-1 block text-sm font-medium text-gray-700">Punch Out</label>
//             <input type="time" required value={manualForm.punch_out} onChange={(e) => setManualForm({...manualForm, punch_out: e.target.value})} className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500" />
//           </div>
//         </div>
//         <div>
//           <label className="mb-1 block text-sm font-medium text-gray-700">Reason / Remarks (Required)</label>
//           <textarea required placeholder="e.g. Approved WFH by Manager" value={manualForm.reason} onChange={(e) => setManualForm({...manualForm, reason: e.target.value})} className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500" rows={3}></textarea>
//         </div>
        
//         <div className="mt-6 flex justify-end gap-3">
//           <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
//           <button type="submit" disabled={savingManual} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
//             {savingManual && <Loader2 className="h-4 w-4 animate-spin" />}
//             Save Attendance
//           </button>
//         </div>
//       </form>
//     </div>
//   </div>
// )}


//         </main>
//       </div>
//     </div>
//   );
// }

// // ============================================================================
// // COMPONENTS
// // ============================================================================

// function StatCard({
//   label,
//   value,
//   helper,
//   icon: Icon,
//   color,
// }: {
//   label: string;
//   value: string;
//   helper: string;
//   icon: any;
//   color: 'blue' | 'green' | 'red' | 'amber';
// }) {
//   const colorMap = {
//     blue: 'bg-blue-100 text-blue-700',
//     green: 'bg-green-100 text-green-700',
//     red: 'bg-red-100 text-red-700',
//     amber: 'bg-amber-100 text-amber-700',
//   };
//   return (
//     <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
//       <div className="flex items-start justify-between">
//         <div className="min-w-0 flex-1">
//           <p className="text-xs font-semibold uppercase text-gray-500">{label}</p>
//           <p className="mt-1 text-xl font-bold text-gray-900">{value}</p>
//           <p className="mt-1 text-xs text-gray-400 line-clamp-2">{helper}</p>
//         </div>
//         <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${colorMap[color]}`}>
//           <Icon className="h-4 w-4" />
//         </div>
//       </div>
//     </div>
//   );
// }

// function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
//   const colorMap: any = {
//     green: 'bg-green-50 text-green-700 border-green-200',
//     red: 'bg-red-50 text-red-700 border-red-200',
//     amber: 'bg-amber-50 text-amber-700 border-amber-200',
//     purple: 'bg-purple-50 text-purple-700 border-purple-200',
//     cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200',
//     teal: 'bg-teal-50 text-teal-700 border-teal-200',
//   };
//   return (
//     <div className={`rounded-lg border p-3 ${colorMap[color]}`}>
//       <p className="text-xs font-semibold uppercase opacity-80">{label}</p>
//       <p className="mt-1 text-lg font-bold">{value}</p>
//     </div>
//   );
// }

// function DayCard({ day, onClick, canAddManual = false }: { day: DayEntry; onClick?: () => void; canAddManual?: boolean }) {
//   const style = STATUS_STYLES[day.status] || STATUS_STYLES.future;
//   const isBlocked = day.status === 'before_joining' || day.status === 'before_system_start' || day.status === 'future' || day.status === 'weekend' || day.status === 'holiday';
//   const clickable = canAddManual && !isBlocked && day.status !== 'present' && Boolean(onClick);

//   return (
//     <div 
//       onClick={clickable ? onClick : undefined} 
//       className={`group relative aspect-square rounded-lg border p-2 ${style.bg} ${clickable ? 'cursor-pointer hover:shadow-md transition' : ''} ${day.is_today ? 'ring-2 ring-blue-500' : ''}`}
//     >
//       <div className="flex items-start justify-between">
//         <span className={`text-sm font-bold ${style.text}`}>{day.day_number}</span>
//         {!isBlocked && <span className={`h-2 w-2 rounded-full ${style.dot}`} />}
//       </div>

//       {day.leave_info && !isBlocked && (
//         <div className="mt-1">
//           <span className="inline-block rounded px-1 py-0.5 text-[9px] font-bold text-white" style={{ backgroundColor: day.leave_info.leave_type_color }}>
//             {day.leave_info.leave_type_code} {day.leave_info.is_half_day && `(${day.leave_info.half_day_period})`}
//           </span>
//         </div>
//       )}

//       {/* ===== ALWAYS VISIBLE ON CELL: Punch In - Out & Net Hours ===== */}
//       {!isBlocked && day.status !== 'on_leave' && day.status !== 'will_be_on_leave' && day.status !== 'absent' && (
//         <div className="mt-1 flex flex-col leading-tight">
//           {(day.punch_in || day.punch_out) && (
//             <span className={`text-[9px] ${day.status === 'missing_punch' ? 'text-amber-700 font-semibold' : 'text-gray-600'}`}>
//               {day.punch_in || '--:--'} - {day.punch_out || '--:--'}
//             </span>
//           )}
//           {day.worked_hours && day.worked_hours !== '00:00' && (
//             <span className="text-[10px] font-bold text-gray-900 mt-0.5">{day.worked_hours}</span>
//           )}
//         </div>
//       )}

//       {(day.status === 'before_joining' || day.status === 'before_system_start') && (
//         <div className="mt-1 text-[8px] font-semibold text-slate-400">{day.status === 'before_joining' ? 'Not joined' : 'No data'}</div>
//       )}

//       {/* + Manual only for HR on absent/missing */}
//       {canAddManual && !isBlocked && (day.status === 'absent' || day.status === 'missing_punch') && (
//         <span className="mt-1 block text-[9px] font-bold text-blue-600">+ Manual</span>
//       )}

//       {day.is_late && !isBlocked && (
//         <span className="absolute bottom-1 right-1 text-[8px] font-bold text-red-600">L</span>
//       )}

//       {/* ===== HOVER TOOLTIP ===== */}
//       {!isBlocked && (
//         <div className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 hidden w-44 -translate-x-1/2 flex-col rounded-lg bg-gray-900 p-3 text-xs text-white shadow-xl opacity-0 transition-opacity group-hover:flex group-hover:opacity-100">
//           <div className="mb-2 border-b border-gray-700 pb-1 text-center font-bold text-gray-100">{day.date}</div>
//           <div className="flex justify-between py-0.5">
//             <span className="text-gray-400">Status:</span>
//             <span className="font-semibold text-gray-100">{style.label}</span>
//           </div>
//           <div className="flex justify-between py-0.5">
//             <span className="text-gray-400">Punch In:</span>
//             <span className="font-medium">{day.punch_in || '--:--'}</span>
//           </div>
//           <div className="flex justify-between py-0.5">
//             <span className="text-gray-400">Punch Out:</span>
//             <span className="font-medium">{day.punch_out || '--:--'}</span>
//           </div>
//           <div className="flex justify-between py-0.5">
//             <span className="text-gray-400">Break:</span>
//             <span className="font-medium">{day.break_time || '00:00'}</span>
//           </div>
//           <div className="mt-1 flex justify-between border-t border-gray-700 pt-1">
//             <span className="font-bold text-gray-300">Net Hrs:</span>
//             <span className="font-bold text-blue-400">{day.worked_hours || '00:00'}</span>
//           </div>
//           <div className="absolute -bottom-1 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-gray-900"></div>
//         </div>
//       )}
//     </div>
//   );
// }



import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom';
import {
  ChevronLeft, ChevronRight, Loader2, ArrowLeft, Clock,
  TrendingDown, TrendingUp, Calendar as CalIcon, CheckCircle2,
  User, Briefcase, Building2, Trash2
} from 'lucide-react';
import toast from 'react-hot-toast';
import Sidebar from '../../components/Sidebar';
import Topbar from '../../components/Topbar';
import { personalAttendanceApi } from '../../api/attendance';
import type { MonthlyAttendanceData, DayEntry, DayStatus } from '../../types/attendance';
import { authApi } from '../../api/auth';
import { isHrAdmin } from '../../utils/roles';
import { leaveApplicationsApi, leaveBalancesApi, leaveTypesApi } from '../../api/leave';
import type { LeaveBalance, LeaveTypeMini } from '../../types/leave';

type EmployeeNavigationItem = { id: string; employee_id: string; full_name: string };

const employeeMonthCache = new Map<string, MonthlyAttendanceData>();
const employeeMonthRequests = new Map<string, Promise<MonthlyAttendanceData>>();

function getEmployeeMonth(employeeId: string, year: number, month: number, skipDeviceSync = true, force = false) {
  const key = `${employeeId}:${year}:${month}`;
  const cached = force ? undefined : employeeMonthCache.get(key);
  if (cached) return Promise.resolve(cached);
  const pending = employeeMonthRequests.get(key);
  if (pending) return pending;
  const request = personalAttendanceApi.getEmployeeMonth(employeeId, year, month, skipDeviceSync)
    .then((result) => {
      employeeMonthCache.set(key, result);
      return result;
    })
    .finally(() => employeeMonthRequests.delete(key));
  employeeMonthRequests.set(key, request);
  return request;
}

function getEmployeeNavigation(state: unknown): EmployeeNavigationItem[] {
  const incoming = (state as { employeeNavigation?: EmployeeNavigationItem[] } | null)?.employeeNavigation;
  if (incoming?.length) return incoming;
  try {
    const stored = sessionStorage.getItem('all-attendance-employee-navigation');
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const STATUS_STYLES: Record<DayStatus, { bg: string; text: string; label: string; dot: string }> = {
  present: { bg: 'bg-green-50 border-green-200', text: 'text-green-700', label: 'Present', dot: 'bg-green-500' },
  absent: { bg: 'bg-red-50 border-red-200', text: 'text-red-700', label: 'Absent', dot: 'bg-red-500' },
  missing_punch: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', label: 'Missing Punch', dot: 'bg-amber-500' },
  weekend: { bg: 'bg-gray-50 border-gray-200', text: 'text-gray-500', label: 'Weekend', dot: 'bg-gray-400' },
  weekend_present: { bg: 'bg-purple-50 border-purple-200', text: 'text-purple-700', label: 'Weekend Work', dot: 'bg-purple-500' },
  holiday: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', label: 'Holiday', dot: 'bg-blue-500' },
  future: { bg: 'bg-white border-gray-100', text: 'text-gray-300', label: '-', dot: 'bg-gray-200' },
  on_leave: { bg: 'bg-cyan-50 border-cyan-200', text: 'text-cyan-700', label: 'On Leave', dot: 'bg-cyan-500' },
  on_half_leave: { bg: 'bg-teal-50 border-teal-200', text: 'text-teal-700', label: 'Half Leave', dot: 'bg-teal-500' },
  will_be_on_leave: { bg: 'bg-cyan-50/50 border-cyan-200 border-dashed', text: 'text-cyan-600', label: 'Will Be on Leave', dot: 'bg-cyan-300' },
  will_be_on_half_leave: { bg: 'bg-teal-50/50 border-teal-200 border-dashed', text: 'text-teal-600', label: 'Will Be on Half Leave', dot: 'bg-teal-300' },
  leave_but_present: { bg: 'bg-lime-50 border-lime-300', text: 'text-lime-800', label: 'Leave but Present', dot: 'bg-lime-500' },
  leave_but_partial: { bg: 'bg-orange-50 border-orange-200', text: 'text-orange-700', label: 'Leave (Partial)', dot: 'bg-orange-500' },
  half_leave_present: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', label: 'Half Leave + Present', dot: 'bg-emerald-500' },
  wfh: { bg: 'bg-indigo-50 border-indigo-200', text: 'text-indigo-700', label: 'WFH', dot: 'bg-indigo-500' },
  site_visit: { bg: 'bg-fuchsia-50 border-fuchsia-200', text: 'text-fuchsia-700', label: 'Site Visit', dot: 'bg-fuchsia-500' },
  manual_present: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', label: 'Manual Present', dot: 'bg-emerald-500' },
  server_off: { bg: 'bg-orange-50 border-orange-300', text: 'text-orange-800', label: 'Server off', dot: 'bg-orange-500' },
  before_joining: { bg: 'bg-slate-50 border-slate-200', text: 'text-slate-400', label: 'Not joined', dot: 'bg-slate-300' },
  before_system_start: { bg: 'bg-slate-50 border-slate-100', text: 'text-slate-300', label: 'No data', dot: 'bg-slate-200' },
};

export default function EmployeeAttendanceDetailPage() {
  const { employeeId } = useParams<{ employeeId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const today = new Date();

  const isFromAllView = location.pathname.startsWith('/all-attendance');
  const backUrl = isFromAllView ? '/all-attendance' : '/team-attendance';
  const backLabel = isFromAllView ? 'Back to All Employees' : 'Back to Team Attendance';
  const [employeeNavigation, setEmployeeNavigation] = useState<EmployeeNavigationItem[]>(() =>
    getEmployeeNavigation(location.state),
  );
  const employeeIndex = employeeNavigation.findIndex((employee) => employee.id === employeeId);

  useEffect(() => {
    const incomingNavigation = (location.state as { employeeNavigation?: EmployeeNavigationItem[] } | null)?.employeeNavigation;
    if (incomingNavigation?.length) {
      setEmployeeNavigation(incomingNavigation);
      sessionStorage.setItem('all-attendance-employee-navigation', JSON.stringify(incomingNavigation));
    }
  }, [location.state]);

  const [year, setYear] = useState(parseInt(searchParams.get('year') || String(today.getFullYear())));
  const [month, setMonth] = useState(parseInt(searchParams.get('month') || String(today.getMonth() + 1)));
  const [data, setData] = useState<MonthlyAttendanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const loadRequestId = useRef(0);
  
  const [modalOpen, setModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [manualForm, setManualForm] = useState({ status: 'WFH', punch_in: '09:30', punch_out: '18:30', reason: '' });
  const [savingManual, setSavingManual] = useState(false);
  const [deletingManual, setDeletingManual] = useState(false);
  const [canAddManual, setCanAddManual] = useState(false);
  const [entryChoiceOpen, setEntryChoiceOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeMini[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>([]);
  const [leaveForm, setLeaveForm] = useState({ leave_type: '', start_date: '', end_date: '', reason: '' });
  const [savingLeave, setSavingLeave] = useState(false);
  
  useEffect(() => {
    let cancelled = false;
    authApi.me()
      .then((profile) => {
        if (!cancelled) {
          setCanAddManual(isHrAdmin(profile));
        }
      })
      .catch(() => {
        if (!cancelled) setCanAddManual(false);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!canAddManual) return;
    leaveTypesApi.mini()
      .then(setLeaveTypes)
      .catch(() => toast.error('Failed to load leave types'));
  }, [canAddManual]);

  useEffect(() => {
    if (employeeId) loadData();
  }, [employeeId, year, month]);

  const loadData = async (forceRefresh = false) => {
    const requestId = ++loadRequestId.current;
    const cacheKey = `${employeeId}:${year}:${month}`;
    const cached = forceRefresh ? undefined : employeeMonthCache.get(cacheKey);
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    try {
      const res = await getEmployeeMonth(employeeId!, year, month, isFromAllView, forceRefresh);
      if (requestId !== loadRequestId.current) return;
      setData(res);
      setLoading(false);

      // Warm the adjacent employees so the next/previous action is immediate.
      if (isFromAllView && employeeIndex >= 0) {
        [employeeNavigation[employeeIndex - 1], employeeNavigation[employeeIndex + 1]]
          .filter((employee): employee is EmployeeNavigationItem => Boolean(employee))
          .forEach((employee) => { void getEmployeeMonth(employee.id, year, month).catch(() => undefined); });
      }
    } catch (error: any) {
      if (requestId !== loadRequestId.current) return;
      const msg = error?.response?.status === 403
        ? "You don't have permission to view this employee's attendance"
        : error?.response?.data?.detail || 'Failed to load attendance';
      toast.error(msg);
      if (error?.response?.status === 403) navigate(backUrl);
    }
  };

  const navigateMonth = (direction: number) => {
    let newMonth = month + direction;
    let newYear = year;
    if (newMonth === 0) { newMonth = 12; newYear -= 1; }
    else if (newMonth === 13) { newMonth = 1; newYear += 1; }
    setMonth(newMonth);
    setYear(newYear);
    setSearchParams({ year: String(newYear), month: String(newMonth) });
  };

  const navigateEmployee = (direction: number) => {
    const nextEmployee = employeeNavigation[employeeIndex + direction];
    if (!nextEmployee) return;
    navigate(
      `/all-attendance/${nextEmployee.id}?year=${year}&month=${month}`,
      { state: { employeeNavigation } },
    );
  };

  const firstDay = data ? new Date(year, month - 1, 1).getDay() : 0;
  
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingManual(true);
    try {
      await personalAttendanceApi.addManualEntry({
        employee_id: employeeId!,
        date: selectedDate,
        ...manualForm,
      });
      toast.success(isEditing ? 'Manual override updated' : 'Manual attendance saved');
      setModalOpen(false);
      loadData(true);
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Failed to save');
    } finally {
      setSavingManual(false);
    }
  };

  const handleManualDelete = async () => {
    if (!window.confirm("Are you sure you want to revert this attendance to system data?")) return;
    setDeletingManual(true);
    try {
      await personalAttendanceApi.deleteManualEntry(employeeId!, selectedDate);
      toast.success('Manual override reverted successfully');
      setModalOpen(false);
      loadData(true);
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Failed to remove override');
    } finally {
      setDeletingManual(false);
    }
  };

  const openAttendanceEntry = () => {
    const day = data?.days.find((item) => item.date === selectedDate);
    setEntryChoiceOpen(false);
    if (!day) return;
    if (day.is_manual) {
      setIsEditing(true);
      setManualForm({
        status: day.manual_status || 'WFH',
        punch_in: day.punch_in || '09:30',
        punch_out: day.punch_out || '18:30',
        reason: (day.manual_reason || '').replace('[Self-Reported] ', ''),
      });
      setModalOpen(true);
      return;
    }
    if (day.status !== 'absent' && day.status !== 'missing_punch' && day.status !== 'weekend') {
      toast.error('Manual attendance can only be added to absent, missing-punch, or weekend days.');
      return;
    }
    setIsEditing(false);
    setManualForm({ status: 'Manual Present', punch_in: '09:30', punch_out: '18:30', reason: '' });
    setModalOpen(true);
  };

  const openLeaveEntry = () => {
    setEntryChoiceOpen(false);
    setLeaveForm({ leave_type: '', start_date: selectedDate, end_date: selectedDate, reason: '' });
    setLeaveModalOpen(true);
  };

  useEffect(() => {
    if (!leaveModalOpen || !employeeId || !leaveForm.start_date) return;
    const leaveYear = Number(leaveForm.start_date.slice(0, 4));
    leaveBalancesApi.list({ employee: employeeId, year: leaveYear })
      .then(setLeaveBalances)
      .catch(() => setLeaveBalances([]));
  }, [leaveModalOpen, employeeId, leaveForm.start_date]);

  const handleLeaveSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!employeeId) return;
    setSavingLeave(true);
    try {
      const result = await leaveApplicationsApi.recordForEmployee({
        employee_id: employeeId,
        ...leaveForm,
      });
      const selectedType = leaveTypes.find((type) => type.id === leaveForm.leave_type);
      setData((current) => current ? {
        ...current,
        days: current.days.map((day) => {
          if (day.date < leaveForm.start_date || day.date > leaveForm.end_date) return day;
          const hasPunch = Boolean(day.punch_in || day.punch_out);
          const hasFullAttendance = Boolean(day.punch_in && day.punch_out);
          const status: DayStatus = day.is_future
            ? 'will_be_on_leave'
            : day.is_holiday || day.is_weekend
              ? day.status
              : hasFullAttendance
                ? 'leave_but_present'
                : hasPunch
                  ? 'leave_but_partial'
                  : 'on_leave';
          return {
            ...day,
            status,
            leave_info: {
              leave_type_code: selectedType?.code || '',
              leave_type_name: selectedType?.name || 'Leave',
              leave_type_color: selectedType?.color_code || '#0891B2',
              is_half_day: false,
              half_day_period: '',
              application_number: result.application_id,
              is_paid: selectedType?.is_paid ?? true,
              is_lop: Number(result.lop_days) > 0,
            },
          };
        }),
      } : current);
      toast.success(`${result.message}${Number(result.lop_days) > 0 ? ` ${result.lop_days} day(s) recorded as LOP.` : ''}`);
      setLeaveModalOpen(false);
      setEntryChoiceOpen(false);
      await loadData(true);
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Failed to record leave');
    } finally {
      setSavingLeave(false);
    }
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto p-6">
          <button onClick={() => navigate(`${backUrl}?year=${year}&month=${month}`)} className="mb-4 flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900">
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </button>

          {isFromAllView && employeeNavigation.length > 1 && employeeIndex >= 0 && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 shadow-sm ring-1 ring-gray-100">
              <button type="button" onClick={() => navigateEmployee(-1)} disabled={employeeIndex <= 0} className="flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">{employeeNavigation[employeeIndex - 1]?.full_name || 'Previous'}</span>
                <span className="sm:hidden">Previous</span>
              </button>
              <div className="min-w-0 text-center">
                <p className="truncate text-sm font-semibold text-gray-900">{employeeNavigation[employeeIndex]?.full_name}</p>
                <p className="text-xs text-gray-500">Employee {employeeIndex + 1} of {employeeNavigation.length}</p>
              </div>
              <button type="button" onClick={() => navigateEmployee(1)} disabled={employeeIndex >= employeeNavigation.length - 1} className="flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40">
                <span className="hidden sm:inline">{employeeNavigation[employeeIndex + 1]?.full_name || 'Next'}</span>
                <span className="sm:hidden">Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {data?.employee && (
            <div className="mb-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-lg font-bold text-white">
                  {data.employee.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
                </div>
                <div className="flex-1">
                  <h1 className="text-xl font-bold text-gray-900">{data.employee.full_name}</h1>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-gray-500">
                    <span className="flex items-center gap-1"><User className="h-3.5 w-3.5" />{data.employee.employee_id}</span>
                    {data.employee.position && <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{data.employee.position}</span>}
                    {data.employee.department && <span className="flex items-center gap-1"><Building2 className="h-3.5 w-3.5" />{data.employee.department}</span>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {data?.essl_server_off && (
            <div className="mb-4 rounded-xl border border-orange-300 bg-orange-50 px-4 py-3 text-sm font-medium text-orange-800">
              eSSL server off. Saved attendance through the previous day is shown; today is marked Server off and is not counted as absent.
            </div>
          )}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-gray-100">
            <button type="button" onClick={() => navigateMonth(-1)} disabled={loading} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-40"><ChevronLeft className="h-5 w-5" /></button>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <select value={month} disabled={loading} onChange={(e) => { const nm = parseInt(e.target.value, 10); setMonth(nm); setSearchParams({ year: String(year), month: String(nm) }); }} className="min-h-10 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:opacity-50">
                {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
              </select>
              <select value={year} disabled={loading} onChange={(e) => { const ny = parseInt(e.target.value, 10); setYear(ny); setSearchParams({ year: String(ny), month: String(month) }); }} className="min-h-10 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:opacity-50">
                {Array.from({ length: 11 }, (_, i) => today.getFullYear() - 5 + i).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              {data?.month_label && <span className="hidden text-xs text-gray-400 sm:inline">{data.month_label}</span>}
            </div>
            <button type="button" onClick={() => navigateMonth(1)} disabled={loading} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-40"><ChevronRight className="h-5 w-5" /></button>
          </div>

          {loading && !data ? (
            <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
          ) : data?.no_attendance_data ? (
            <div className="rounded-xl bg-white p-16 text-center shadow-sm ring-1 ring-gray-100">
              <CalIcon className="mx-auto h-12 w-12 text-gray-300" />
              <h2 className="mt-4 text-lg font-bold text-gray-900">No Attendance Data</h2>
              <p className="mt-2 text-sm text-gray-500">{data.message || `No attendance for ${data.month_label}.`}</p>
            </div>
          ) : data ? (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                <StatCard label="Total Worked" value={data.stats.total_worked_hours} helper={`${data.stats.total_worked_hours_decimal}h total`} icon={Clock} color="blue" />
                <StatCard label="Expected" value={`${data.stats.expected_hours}h`} helper={data.stats.on_leave_days > 0 ? `${data.stats.effective_working_days} days × ${data.stats.full_day_hours}h (excl. ${data.stats.on_leave_days} leave)` : `${data.stats.working_days_elapsed} days × ${data.stats.full_day_hours}h`} icon={TrendingUp} color="green" />
                <StatCard label="Shortage" value={data.stats.shortage_hours > 0 ? `${data.stats.shortage_hours}h` : '✅ None'} helper={data.stats.shortage_hours > 0 ? 'Hours below expected' : 'On track!'} icon={TrendingDown} color={data.stats.shortage_hours > 0 ? 'red' : 'green'} />
                <StatCard label="Attendance %" value={`${data.stats.attendance_percent}%`} helper={`${data.stats.present_days} of ${data.stats.effective_working_days} days`} icon={CheckCircle2} color={data.stats.attendance_percent >= 90 ? 'green' : 'amber'} />
              </div>

              <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
                <MiniStat label="Present" value={data.stats.present_days} color="green" />
                <MiniStat label="Absent" value={data.stats.absent_days} color="red" />
                <MiniStat label="Missing" value={data.stats.missing_punch_days} color="amber" />
                <MiniStat label="On Leave" value={data.stats.on_leave_days} color="cyan" />
                <MiniStat label="Half Leave" value={data.stats.on_half_leave_days} color="teal" />
              </div>

              {data.stats.expected_hours > 0 && (
                <div className="mb-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold text-gray-900">Monthly Progress</p>
                    <p className="text-xs text-gray-500">{data.stats.total_worked_hours_decimal}h / {data.stats.expected_hours}h</p>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-gray-100">
                    <div className={`h-full transition-all ${data.stats.total_worked_hours_decimal >= data.stats.expected_hours ? 'bg-green-500' : data.stats.total_worked_hours_decimal / data.stats.expected_hours >= 0.9 ? 'bg-blue-500' : data.stats.total_worked_hours_decimal / data.stats.expected_hours >= 0.7 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${Math.min(100, (data.stats.total_worked_hours_decimal / data.stats.expected_hours) * 100)}%` }} />
                  </div>
                  {data.stats.shortage_hours > 0 && <p className="mt-2 text-xs text-red-600">⚠️ Needs <strong>{data.stats.shortage_hours}h</strong> more to meet expected hours</p>}
                </div>
              )}

              {(data.stats.on_leave_days > 0 || data.stats.on_half_leave_days > 0) && (
                <div className="mb-4 rounded-xl border border-cyan-200 bg-cyan-50 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-100 text-cyan-700"><CalIcon className="h-5 w-5" /></div>
                    <div>
                      <h3 className="text-sm font-bold text-cyan-900">Leave Summary</h3>
                      <p className="mt-1 text-xs text-cyan-800">
                        {data.stats.on_leave_days > 0 && <>Took <strong>{data.stats.on_leave_days}</strong> full-day leave{data.stats.on_leave_days > 1 ? 's' : ''}</>}
                        {data.stats.on_leave_days > 0 && data.stats.on_half_leave_days > 0 && ' and '}
                        {data.stats.on_half_leave_days > 0 && <>{data.stats.on_half_leave_days} half-day leave{data.stats.on_half_leave_days > 1 ? 's' : ''}</>}
                        {data.stats.lop_days > 0 && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-red-700">{data.stats.lop_days} LOP day{data.stats.lop_days > 1 ? 's' : ''}</span>}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
                <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-semibold uppercase text-gray-500">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-2">{d}</div>)}
                </div>

                <div className="grid grid-cols-7 gap-2">
                  {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`} className="aspect-square" />)}
                  {data.days.map((day) => (
                    <DayCard
                      key={day.date}
                      day={day}
                      canAddManual={canAddManual}
                      canRecordLeave={canAddManual}
                      onClick={() => {
                        if (!canAddManual) return;
                        if (day.status === 'before_joining' || day.status === 'before_system_start') return;
                        setSelectedDate(day.date);
                        setEntryChoiceOpen(true);
                      }}
                    />
                  ))}
                </div>

                <div className="mt-6 border-t border-gray-100 pt-4">
                  <p className="mb-3 text-xs font-semibold uppercase text-gray-500">Legend</p>
                  <div className="mb-2">
                    <p className="mb-1 text-[10px] font-semibold uppercase text-gray-400">Actual Attendance</p>
                    <div className="flex flex-wrap gap-3">
                      {(['present', 'absent', 'missing_punch', 'weekend', 'holiday'] as DayStatus[]).map((key) => {
                        const style = STATUS_STYLES[key];
                        return (
                          <div key={key} className="flex items-center gap-2"><span className={`h-3 w-3 rounded-full ${style.dot}`} /><span className="text-xs text-gray-600">{style.label}</span></div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="mb-1 text-[10px] font-semibold uppercase text-gray-400">Leave Status</p>
                    <div className="flex flex-wrap gap-3">
                      {(['on_leave', 'on_half_leave', 'will_be_on_leave', 'leave_but_present', 'half_leave_present'] as DayStatus[]).map((key) => {
                        const style = STATUS_STYLES[key];
                        return (
                          <div key={key} className="flex items-center gap-2"><span className={`h-3 w-3 rounded-full ${style.dot}`} /><span className="text-xs text-gray-600">{style.label}</span></div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : null}

          {canAddManual && entryChoiceOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
                <h3 className="text-lg font-bold text-gray-900">Add to attendance</h3>
                <p className="mt-1 text-sm text-gray-500">Choose what to record for {selectedDate}.</p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <button type="button" onClick={openAttendanceEntry} className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-4 text-sm font-semibold text-blue-800 hover:bg-blue-100">
                    Record attendance
                  </button>
                  <button type="button" onClick={openLeaveEntry} className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-4 text-sm font-semibold text-cyan-800 hover:bg-cyan-100">
                    Record leave
                  </button>
                </div>
                <button type="button" onClick={() => setEntryChoiceOpen(false)} className="mt-4 w-full rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
              </div>
            </div>
          )}

          {canAddManual && leaveModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
                <h3 className="text-lg font-bold text-gray-900">Record employee leave</h3>
                <p className="mb-5 text-sm text-gray-500">{data?.employee?.full_name} · Starts from {selectedDate}</p>
                <form onSubmit={handleLeaveSubmit} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Leave type</label>
                    <select required value={leaveForm.leave_type} onChange={(event) => setLeaveForm({ ...leaveForm, leave_type: event.target.value })} className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-sm outline-none focus:border-cyan-500">
                      <option value="">Select leave type</option>
                      {leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.code} — {type.name}</option>)}
                    </select>
                    {leaveForm.leave_type && (
                      <p className="mt-1 text-xs text-gray-500">
                        Available in {leaveForm.start_date.slice(0, 4)}: {leaveBalances.find((balance) => balance.leave_type.id === leaveForm.leave_type)?.available ?? '0'} day(s)
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">From date</label>
                      <input type="date" required value={leaveForm.start_date} onChange={(event) => setLeaveForm({ ...leaveForm, start_date: event.target.value, end_date: leaveForm.end_date < event.target.value ? event.target.value : leaveForm.end_date })} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-cyan-500" />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">To date</label>
                      <input type="date" required min={leaveForm.start_date} value={leaveForm.end_date} onChange={(event) => setLeaveForm({ ...leaveForm, end_date: event.target.value })} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-cyan-500" />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">Weekends and configured holidays are excluded from leave balance usage. The full date range is marked on the calendar.</p>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Reason</label>
                    <textarea required minLength={2} rows={3} value={leaveForm.reason} onChange={(event) => setLeaveForm({ ...leaveForm, reason: event.target.value })} placeholder="Enter the reason for leave" className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-cyan-500" />
                  </div>
                  <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                    <button type="button" onClick={() => setLeaveModalOpen(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
                    <button type="submit" disabled={savingLeave || leaveTypes.length === 0} className="flex items-center gap-2 rounded-lg bg-cyan-700 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-50">
                      {savingLeave && <Loader2 className="h-4 w-4 animate-spin" />}
                      Save leave
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {canAddManual && modalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                <h3 className="text-lg font-bold text-gray-900">{isEditing ? 'Edit Manual Override' : 'Add Manual Attendance'}</h3>
                <p className="mb-4 text-sm text-gray-500">For {selectedDate}</p>
                
                <form onSubmit={handleManualSubmit} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Status</label>
                    <select value={manualForm.status} onChange={(e) => setManualForm({...manualForm, status: e.target.value})} className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500">
                      <option value="WFH">Work From Home (WFH)</option>
                      <option value="Site Visit">Site Visit</option>
                      <option value="Manual Present">Manual Present (Missed Punch)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">Punch In</label>
                      <input type="time" required value={manualForm.punch_in} onChange={(e) => setManualForm({...manualForm, punch_in: e.target.value})} className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500" />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">Punch Out</label>
                      <input type="time" required value={manualForm.punch_out} onChange={(e) => setManualForm({...manualForm, punch_out: e.target.value})} className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500" />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Reason / Remarks (Required)</label>
                    <textarea required placeholder="e.g. Approved WFH by Manager" value={manualForm.reason} onChange={(e) => setManualForm({...manualForm, reason: e.target.value})} className="w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500" rows={3}></textarea>
                  </div>
                  
                  <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4">
                    {isEditing ? (
                      <button type="button" onClick={handleManualDelete} disabled={deletingManual} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">
                        {deletingManual ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        Revert
                      </button>
                    ) : <div />}
                    
                    <div className="flex gap-3">
                      <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
                      <button type="submit" disabled={savingManual} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                        {savingManual && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isEditing ? 'Update' : 'Save'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function StatCard({ label, value, helper, icon: Icon, color }: { label: string; value: string; helper: string; icon: any; color: 'blue' | 'green' | 'red' | 'amber'; }) {
  const colorMap = { blue: 'bg-blue-100 text-blue-700', green: 'bg-green-100 text-green-700', red: 'bg-red-100 text-red-700', amber: 'bg-amber-100 text-amber-700', };
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase text-gray-500">{label}</p><p className="mt-1 text-xl font-bold text-gray-900">{value}</p><p className="mt-1 text-xs text-gray-400 line-clamp-2">{helper}</p></div>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${colorMap[color]}`}><Icon className="h-4 w-4" /></div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
  const colorMap: any = { green: 'bg-green-50 text-green-700 border-green-200', red: 'bg-red-50 text-red-700 border-red-200', amber: 'bg-amber-50 text-amber-700 border-amber-200', purple: 'bg-purple-50 text-purple-700 border-purple-200', cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200', teal: 'bg-teal-50 text-teal-700 border-teal-200', };
  return (
    <div className={`rounded-lg border p-3 ${colorMap[color]}`}><p className="text-xs font-semibold uppercase opacity-80">{label}</p><p className="mt-1 text-lg font-bold">{value}</p></div>
  );
}

function DayCard({ day, onClick, canAddManual = false, canRecordLeave = false }: { day: DayEntry; onClick?: () => void; canAddManual?: boolean; canRecordLeave?: boolean }) {
  const style = STATUS_STYLES[day.status] || STATUS_STYLES.future;
  const isBlocked = day.status === 'before_joining' || day.status === 'before_system_start' || day.status === 'future' || day.status === 'holiday' || day.status === 'server_off';
  
  const canSelfAdd = canAddManual && !isBlocked && !day.is_manual && (day.status === 'absent' || day.status === 'missing_punch' || day.status === 'weekend');
  const canSelfEdit = canAddManual && !isBlocked && day.is_manual;

  // FIXED: It is clickable if you have permission to ADD or EDIT
  const canRecordOnDay = canRecordLeave && day.status !== 'before_joining' && day.status !== 'before_system_start';
  const clickable = Boolean(onClick) && (canSelfAdd || canSelfEdit || canRecordOnDay);

  return (
    <div onClick={clickable ? onClick : undefined} style={day.leave_info ? { backgroundColor: `${day.leave_info.leave_type_color}18`, borderColor: `${day.leave_info.leave_type_color}66` } : undefined} className={`group relative aspect-square rounded-lg border p-2 ${style.bg} ${clickable ? 'cursor-pointer hover:shadow-md transition' : ''} ${day.is_today ? 'ring-2 ring-blue-500' : ''}`}>
      <div className="flex items-start justify-between">
        {/* FIXED: Respects original status colors */}
        <span className={`text-sm font-bold ${style.text}`}>{day.day_number}</span>
        {!isBlocked && <span className={`h-2 w-2 rounded-full ${style.dot}`} />}
      </div>

      {day.leave_info && (
        <div className="mt-1"><span className="inline-block rounded px-1 py-0.5 text-[9px] font-bold text-white" style={{ backgroundColor: day.leave_info.leave_type_color }}>{day.leave_info.leave_type_code} {day.leave_info.is_half_day && `(${day.leave_info.half_day_period})`}</span></div>
      )}

      {day.client_visits?.slice(0, 1).map((visit) => (
        <div key={visit.id} className="mt-1 truncate rounded bg-indigo-100 px-1 py-0.5 text-[8px] font-semibold leading-tight text-indigo-800" title={`${visit.customer_company} · ${visit.start_time}–${visit.end_time}`}>
          <span className="block truncate">{visit.customer_company}</span>
          <span>{visit.start_time}–{visit.end_time}</span>
          {(day.client_visits?.length || 0) > 1 && <span> +{(day.client_visits?.length || 1) - 1}</span>}
        </div>
      ))}

      {(day.punch_in || day.punch_out || (day.worked_hours && day.worked_hours !== '00:00')) && (
        <div className="mt-1 flex flex-col leading-tight">
          {(day.punch_in || day.punch_out) && <span className={`text-[9px] ${day.status === 'missing_punch' ? 'text-amber-700 font-semibold' : 'text-gray-600'}`}>{day.punch_in || '--:--'} - {day.punch_out || '--:--'}</span>}
          {day.worked_hours && day.worked_hours !== '00:00' && <span className="text-[10px] font-bold text-gray-900 mt-0.5">{day.worked_hours}</span>}
        </div>
      )}

      {(day.status === 'before_joining' || day.status === 'before_system_start') && (
        <div className="mt-1 text-[8px] font-semibold text-slate-400">{day.status === 'before_joining' ? 'Not joined' : 'No data'}</div>
      )}

      {day.status === 'server_off' && <div className="mt-1 text-[8px] font-bold text-orange-800">Server off</div>}

      {canSelfAdd && <span className="mt-1 block text-[9px] font-bold text-blue-600">+ Manual</span>}
      {canRecordOnDay && <span className="mt-1 block text-[9px] font-bold text-cyan-700">+ Add record</span>}
      {canSelfEdit && <span className="mt-1 block text-[9px] font-bold text-blue-600">✎ Edit</span>}
      {day.is_late && !isBlocked && <span className="absolute bottom-1 right-1 text-[8px] font-bold text-red-600">L</span>}

      {(!isBlocked || Boolean(day.client_visits?.length)) && (
        <div className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 hidden w-48 -translate-x-1/2 flex-col rounded-lg bg-gray-900 p-3 text-xs text-white shadow-xl opacity-0 transition-opacity group-hover:flex group-hover:opacity-100">
          <div className="mb-2 border-b border-gray-700 pb-1 text-center font-bold text-gray-100">{day.date}</div>
          <div className="flex justify-between py-0.5"><span className="text-gray-400">Status:</span><span className="font-semibold text-gray-100">{day.is_manual ? 'HR Override' : style.label}</span></div>
          <div className="flex justify-between py-0.5"><span className="text-gray-400">Punch In:</span><span className="font-medium">{day.punch_in || '--:--'}</span></div>
          <div className="flex justify-between py-0.5"><span className="text-gray-400">Punch Out:</span><span className="font-medium">{day.punch_out || '--:--'}</span></div>
          {day.client_visits?.map((visit) => (
            <div key={visit.id} className="mt-1 border-t border-gray-700 pt-1">
              <div className="font-semibold text-indigo-200">Approved client visit</div>
              <div>{visit.customer_company}</div>
              <div>{visit.start_time}–{visit.end_time}{visit.meeting_with ? ` · with ${visit.meeting_with}` : ''}</div>
            </div>
          ))}
          <div className="flex justify-between py-0.5"><span className="text-gray-400">Break:</span><span className="font-medium">{day.break_time || '00:00'}</span></div>
          <div className="mt-1 flex justify-between border-t border-gray-700 pt-1"><span className="font-bold text-gray-300">Net Hrs:</span><span className="font-bold text-blue-400">{day.worked_hours || '00:00'}</span></div>
          
          {/* NEW: Displays the reason in the hover tooltip */}
          {day.is_manual && day.manual_reason && (
            <div className="mt-1.5 border-t border-gray-700 pt-1.5">
              <span className="text-gray-400 block mb-0.5 text-[10px] uppercase">Reason / Remarks:</span>
              <span className="text-gray-200 italic text-[11px] leading-tight block break-words">{day.manual_reason}</span>
            </div>
          )}

          <div className="absolute -bottom-1 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-gray-900"></div>
        </div>
      )}
    </div>
  );
}
