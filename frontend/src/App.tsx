// import { useState } from 'react'
// import reactLogo from './assets/react.svg'
// import viteLogo from './assets/vite.svg'
// import heroImg from './assets/hero.png'
// import './App.css'

// function App() {
//   const [count, setCount] = useState(0)

//   return (
//     <>
//       <section id="center">
//         <div className="hero">
//           <img src={heroImg} className="base" width="170" height="179" alt="" />
//           <img src={reactLogo} className="framework" alt="React logo" />
//           <img src={viteLogo} className="vite" alt="Vite logo" />
//         </div>
//         <div>
//           <h1>Get started</h1>
//           <p>
//             Edit <code>src/App.tsx</code> and save to test <code>HMR</code>
//           </p>
//         </div>
//         <button
//           type="button"
//           className="counter"
//           onClick={() => setCount((count) => count + 1)}
//         >
//           Count is {count}
//         </button>
//       </section>

//       <div className="ticks"></div>

//       <section id="next-steps">
//         <div id="docs">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#documentation-icon"></use>
//           </svg>
//           <h2>Documentation</h2>
//           <p>Your questions, answered</p>
//           <ul>
//             <li>
//               <a href="https://vite.dev/" target="_blank">
//                 <img className="logo" src={viteLogo} alt="" />
//                 Explore Vite
//               </a>
//             </li>
//             <li>
//               <a href="https://react.dev/" target="_blank">
//                 <img className="button-icon" src={reactLogo} alt="" />
//                 Learn more
//               </a>
//             </li>
//           </ul>
//         </div>
//         <div id="social">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#social-icon"></use>
//           </svg>
//           <h2>Connect with us</h2>
//           <p>Join the Vite community</p>
//           <ul>
//             <li>
//               <a href="https://github.com/vitejs/vite" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#github-icon"></use>
//                 </svg>
//                 GitHub
//               </a>
//             </li>
//             <li>
//               <a href="https://chat.vite.dev/" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#discord-icon"></use>
//                 </svg>
//                 Discord
//               </a>
//             </li>
//             <li>
//               <a href="https://x.com/vite_js" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#x-icon"></use>
//                 </svg>
//                 X.com
//               </a>
//             </li>
//             <li>
//               <a href="https://bsky.app/profile/vite.dev" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#bluesky-icon"></use>
//                 </svg>
//                 Bluesky
//               </a>
//             </li>
//           </ul>
//         </div>
//       </section>

//       <div className="ticks"></div>
//       <section id="spacer"></section>
//     </>
//   )
// }

// export default App


// import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
// import { Toaster } from 'react-hot-toast';
// import { AuthProvider } from './context/AuthContext';
// import ProtectedRoute from './components/ProtectedRoute';
// import Login from './pages/Login';
// import ForgotPassword from './pages/ForgotPassword';
// import Dashboard from './pages/Dashboard';
// import Unauthorized from './pages/Unauthorized';
// import EmployeeList from './pages/employees/EmployeeList';
// import EmployeeDetailPage from './pages/employees/EmployeeDetail';
// import EmployeeForm from './pages/employees/EmployeeForm';
// import RolesPage from './pages/settings/Roles';
// import DepartmentsPage from './pages/settings/Departments';
// import PositionsPage from './pages/settings/Positions';
// import EmployeeCodeSettingsPage from './pages/settings/EmployeeCode';
// import ProfilePage from './pages/Profile';
// import ApprovalWorkflowSettingsPage from './pages/settings/ApprovalWorkflowSettingsPage';
// import 'react-quill-new/dist/quill.snow.css';

// export default function App() {
//   return (
//     <BrowserRouter>
//       <AuthProvider>
//         <Toaster position="top-right" toastOptions={{ duration: 3500, style: { fontSize: '14px' } }} />

//         <Routes>
//           {/* Public */}
//           <Route path="/login" element={<Login />} />
//           <Route path="/forgot-password" element={<ForgotPassword />} />
//           <Route path="/unauthorized" element={<Unauthorized />} />

//           {/* Everyone (authenticated) */}
//           <Route
//             path="/dashboard"
//             element={<ProtectedRoute><Dashboard /></ProtectedRoute>}
//           />

//           {/* Employees — HR, Manager, System Admin */}
//           <Route
//             path="/employees"
//             element={
//               <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER']}>
//                 <EmployeeList />
//               </ProtectedRoute>
//             }
//           />
//           <Route
//             path="/employees/new"
//             element={
//               <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
//                 <EmployeeForm />
//               </ProtectedRoute>
//             }
//           />
//           <Route
//             path="/employees/:id"
//             element={
//               <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER']}>
//                 <EmployeeDetailPage />
//               </ProtectedRoute>
//             }
//           />
//           <Route
//             path="/employees/:id/edit"
//             element={
//               <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
//                 <EmployeeForm />
//               </ProtectedRoute>
//             }
//           />

//           {/* Settings — Roles: SYSTEM_ADMIN only */}
//           <Route
//             path="/settings/roles"
//             element={
//               <ProtectedRoute requiredRoles={['SYSTEM_ADMIN']}>
//                 <RolesPage />
//               </ProtectedRoute>
//             }
//           />

//           {/* Settings — Employee Code: SYSTEM_ADMIN only */}
//           <Route
//             path="/settings/employee-code"
//             element={
//               <ProtectedRoute requiredRoles={['SYSTEM_ADMIN']}>
//                 <EmployeeCodeSettingsPage />
//               </ProtectedRoute>
//             }
//           />

//           {/* Settings — Departments/Positions: SYSTEM_ADMIN + HR_ADMIN */}
//           <Route
//             path="/settings/departments"
//             element={
//               <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
//                 <DepartmentsPage />
//               </ProtectedRoute>
//             }
//           />
//           <Route
//             path="/settings/positions"
//             element={
//               <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
//                 <PositionsPage />
//               </ProtectedRoute>
//             }
//           />
//           <Route
//   path="/profile"
//   element={
//     <ProtectedRoute>
//       <ProfilePage />
//     </ProtectedRoute>
//   }
// />
// <Route
//   path="/settings/approval-workflows"
//   element={<ApprovalWorkflowSettingsPage />}
// />
//           <Route path="/" element={<Navigate to="/dashboard" replace />} />
//           <Route path="*" element={<Navigate to="/dashboard" replace />} />
//         </Routes>
//       </AuthProvider>
//     </BrowserRouter>
//   );
// }

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import MobileNavigation from './components/mobile/MobileNavigation';
import Login from './pages/Login';
import NexusOneLaunchPage from './pages/NexusOneLaunchPage';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import Unauthorized from './pages/Unauthorized';
import EmployeeList from './pages/employees/EmployeeList';
import EmployeeDetailPage from './pages/employees/EmployeeDetail';
import EmployeeForm from './pages/employees/EmployeeForm';
import RolesPage from './pages/settings/Roles';
import DepartmentsPage from './pages/settings/Departments';
import PositionsPage from './pages/settings/Positions';
import EmployeeCodeSettingsPage from './pages/settings/EmployeeCode';
import ProbationSettingsPage from './pages/settings/ProbationSettingsPage';
import ProfilePage from './pages/Profile';
import PWAUpdatePrompt from './components/PWAUpdatePrompt';

// ⬇️ NEW imports for workflow feature
import ApprovalWorkflowSettingsPage from './pages/settings/ApprovalWorkflowSettingsPage';
import LetterTemplatesPage from './pages/settings/LetterTemplatesPage';
import LetterTemplateEditorPage from './pages/settings/LetterTemplateEditorPage';

import 'react-quill-new/dist/quill.snow.css';
import LifecycleRequestNewPage from './pages/lifecycle/LifecycleRequestNewPage';
import LifecycleRequestsPage from './pages/lifecycle/LifecycleRequestsPage';
import MyApprovalsPage from './pages/approvals/MyApprovalsPage';
import LifecycleRequestDetailPage from './pages/lifecycle/LifecycleRequestDetailPage';
import HiringRequisitionsPage from './pages/recruitment/HiringRequisitionsPage';
import CandidateApplicationsPage from './pages/recruitment/CandidateApplicationsPage';
import CandidateInterviewsPage from './pages/recruitment/CandidateInterviewsPage';
import CandidateTasksPage from './pages/recruitment/CandidateTasksPage';
import ReferenceChecksPage from './pages/recruitment/ReferenceChecksPage';
import CandidateOffersPage from './pages/recruitment/CandidateOffersPage';
import RecruitmentSettingsPage from './pages/recruitment/RecruitmentSettingsPage';
import OnboardingSetupPage from './pages/onboarding/OnboardingSetupPage';
import MyOnboardingTasksPage from './pages/onboarding/MyOnboardingTasksPage';
import RatingScalePage from './pages/settings/RatingScalePage';
import OrgPrioritiesPage from './pages/settings/OrgPrioritiesPage';
import DepartmentalKRAsPage from './pages/settings/DepartmentalKRAsPage';
// import PerformanceCyclesPage from './pages/settings/PerformanceCyclesPage';
// import MyPerformancePage from './pages/performance/MyPerformancePage';
// import ScorecardBuilderPage from './pages/performance/ScorecardBuilderPage';
// import TeamPerformancePage from './pages/performance/TeamPerformancePage';
// import ScorecardReviewPage from './pages/performance/ScorecardReviewPage';
import MyPeerReviewsPage from './pages/performance/MyPeerReviewsPage';
// import SelfReviewPage from './pages/performance/SelfReviewPage';
// import FinalReviewPage from './pages/performance/FinalReviewPage';
// import PerformanceCalibrationPage from './pages/performance/PerformanceCalibrationPage';
// import PerformanceReportsPage from './pages/performance/PerformanceReportsPage';
// Reimbursement pages
import ReimbursementSmartUploadPage from './pages/reimbursement/SmartUploadPage';
import ReimbursementUploadStatusPage from './pages/reimbursement/UploadStatusPage';
import ReimbursementMyClaimsPage from './pages/reimbursement/MyClaimsPage';
import ReimbursementDashboardPage from './pages/reimbursement/ReimbursementDashboardPage';
import ReimbursementClaimMonitorPage from './pages/reimbursement/ClaimMonitorPage';
import ReimbursementFinanceReviewPage from './pages/reimbursement/FinanceReviewPage';
import ReimbursementReportsPage from './pages/reimbursement/ReimbursementReportsPage';
import ReimbursementEmailControlPage from './pages/reimbursement/EmailControlPage';
import ReimbursementSettingsPage from './pages/reimbursement/ReimbursementSettingsPage';
import ReimbursementProfilePage from './pages/reimbursement/ReimbursementProfilePage';

// ==================== ATTENDANCE ====================
import { AttendanceLayout } from './components/attendance/AttendanceLayout';
import AttendanceDashboardPage from './pages/attendance/AttendanceDashboardPage';
import LiveDashboardPage from './pages/attendance/LiveDashboardPage';
import AttendanceSettingsPage from './pages/attendance/AttendanceSettingsPage';
import ClientVisitPlanPage from './pages/clientVisits/ClientVisitPlanPage';

import LeaveBalancesPage from './pages/leave/LeaveBalancesPage';
import LeaveTypesPage from './pages/leave/LeaveTypesPage';
import MyLeavePage from './pages/leave/MyLeavePage';
import ApplyLeavePage from './pages/leave/ApplyLeavePage';
import PendingApprovalsPage from './pages/leave/PendingApprovalsPage';
import TeamCalendarPage from './pages/leave/TeamCalendarPage';
import MyLeaveCalendarPage from './pages/leave/MyLeaveCalendarPage';

import PolicyListPage from './pages/policies/PolicyListPage';
import PolicyDetailPage from './pages/policies/PolicyDetailPage';
import PolicyLibraryPage from './pages/policies/PolicyLibraryPage';
import MyAcknowledgmentsPage from './pages/policies/MyAcknowledgmentsPage';
import PolicyCreatePage from './pages/policies/PolicyCreatePage';
import PolicyPendingApprovalsPage from './pages/policies/PolicyPendingApprovalsPage';
import PolicyCreateVersionPage from './pages/policies/PolicyCreateVersionPage';

import CalendarViewPage from './pages/calendar/CalendarViewPage';
import CalendarManagePage from './pages/calendar/CalendarManagePage';
import CalendarBuilderPage from './pages/calendar/CalendarBuilderPage';
import CalendarPendingApprovalsPage from './pages/calendar/CalendarPendingApprovalsPage';

import MyAttendancePage from './pages/attendance/MyAttendancePage';
import TeamAttendancePage from './pages/attendance/TeamAttendancePage';
import EmployeeAttendanceDetailPage from './pages/attendance/EmployeeAttendanceDetailPage';
import AllEmployeesAttendancePage from './pages/attendance/AllEmployeesAttendancePage';
import WhatsAppSettingsPage from './pages/settings/WhatsAppSettingsPage';
import CompOffLogsPage from './pages/leave/CompOffLogsPage';

import MyAssetsPage from './pages/assets/MyAssetsPage';
import AssetDashboardPage from './pages/assets/AssetDashboardPage';
import AssetListPage from './pages/assets/AssetListPage';
import AssetDetailPage from './pages/assets/AssetDetailPage';
import AssetFormPage from './pages/assets/AssetFormPage';
import AssetCategoriesPage from './pages/assets/AssetCategoriesPage';
import AssetReceiptReviewsPage from './pages/assets/AssetReceiptReviewsPage';
import AnnualPerformancePlanPage from './pages/performance/AnnualPerformancePlanPage';
import AnnualPlansDirectoryPage from './pages/performance/AnnualPlansDirectoryPage';
import TeamPerformanceReviewPage from './pages/performance/TeamPerformanceReviewPage';
import CommonKRAMasterPage from './pages/settings/CommonKRAMasterPage';

import CompanyLogoPage from './pages/settings/CompanyLogoPage';

import PayrollLayout from './pages/payroll/PayrollLayout';
import SalaryComponentsPage from './pages/payroll/components/SalaryComponentsPage';
import SalaryStructuresPage from './pages/payroll/structures/SalaryStructuresPage';
import StatutoryRulesPage from './pages/payroll/statutory/StatutoryRulesPage';
import PayCalendarPage from './pages/payroll/calendar/PayCalendarPage';
import AssignmentsPage from './pages/payroll/assignments/AssignmentsPage';
import ArrearsPage from './pages/payroll/arrears/ArrearsPage';
import PayrollProfilesPage from './pages/payroll/profiles/PayrollProfilesPage';
import PayRunsPage from './pages/payroll/runs/PayRunsPage';
import PayRunDetailPage from './pages/payroll/runs/PayRunDetailPage';
import CalculatePreviewPage from './pages/payroll/preview/CalculatePreviewPage';
import PayrollSettingsPage from './pages/payroll/settings/PayrollSettingsPage';
import PayslipsPage from './pages/payroll/payslips/PayslipsPage';
import StatutoryExportsPage from './pages/payroll/statutory/StatutoryExportsPage';
import StatutoryHistoryPage from './pages/payroll/statutory/StatutoryHistoryPage';
import EmployeeExitsPage from './pages/payroll/exits/EmployeeExitsPage';


export default function App() {
  return (
    <BrowserRouter basename="/hrms">
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{ duration: 3500, style: { fontSize: '14px' } }}
        />
        <PWAUpdatePrompt />

        <Routes>
          {/* ==================== PUBLIC ROUTES ==================== */}
          <Route path="/login" element={<NexusOneLaunchPage />} />
          <Route path="/sso/callback" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* ==================== DASHBOARD (Everyone) ==================== */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          {/* ==================== PROFILE (Everyone) ==================== */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/payslips"
            element={<ProtectedRoute><PayslipsPage /></ProtectedRoute>}
          />

          <Route
            path="/my-statutory-contributions"
            element={<ProtectedRoute><StatutoryHistoryPage /></ProtectedRoute>}
          />

          {/* ==================== EMPLOYEES ==================== */}
          <Route
            path="/employees"
            element={
              <ProtectedRoute
                requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER']}
              >
                <EmployeeList />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees/new"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
                <EmployeeForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees/:id"
            element={
              <ProtectedRoute
                requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER']}
              >
                <EmployeeDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees/:id/edit"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
                <EmployeeForm />
              </ProtectedRoute>
            }
          />

          {/* ==================== SETTINGS ==================== */}

          {/* Roles — SYSTEM_ADMIN only */}
          <Route
            path="/settings/roles"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER']}>
                <RolesPage />
              </ProtectedRoute>
            }
          />

          {/* Employee Code — SYSTEM_ADMIN only */}
          <Route
            path="/settings/employee-code"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN']}>
                <EmployeeCodeSettingsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings/probation"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER']}>
                <ProbationSettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Departments — SYSTEM_ADMIN + HR_ADMIN */}
          <Route
            path="/settings/departments"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN','HOD']}>
                <DepartmentsPage />
              </ProtectedRoute>
            }
          />

          {/* Positions — SYSTEM_ADMIN + HR_ADMIN */}
          <Route
            path="/settings/positions"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER']}>
                <PositionsPage />
              </ProtectedRoute>
            }
          />

          {/* ⬇️ Approval Workflows — SYSTEM_ADMIN + HR_ADMIN */}
          <Route
            path="/settings/approval-workflows"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER']}>
                <ApprovalWorkflowSettingsPage />
              </ProtectedRoute>
            }
          />

          {/* ⬇️ Letter Templates — SYSTEM_ADMIN + HR_ADMIN */}
          <Route
            path="/settings/letter-templates"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER']}>
                <LetterTemplatesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/common-kras"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
                <CommonKRAMasterPage />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/settings/letter-templates/new"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER']}>
                <LetterTemplateEditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/letter-templates/:id"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER']}>
                <LetterTemplateEditorPage />
              </ProtectedRoute>
            }
          />
           {/* ==================== LIFECYCLE REQUESTS ==================== */}
          <Route
            path="/lifecycle-requests"
            element={
              <ProtectedRoute
                requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','HOD']}
              >
                <LifecycleRequestsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lifecycle-requests/new"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
                <LifecycleRequestNewPage />
              </ProtectedRoute>
            }
          />
                    <Route
            path="/lifecycle-requests/:id"
            element={
              <ProtectedRoute
                requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE']}
              >
                <LifecycleRequestDetailPage />
              </ProtectedRoute>
            }
          />

          {/* ==================== MY APPROVALS ==================== */}
          <Route
            path="/approvals"
            element={
              <ProtectedRoute
                requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}
              >
                <MyApprovalsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruitment/requisitions"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER', 'HOD', 'FINANCE', 'FINANCE_ADMIN', 'FINANCE_HEAD', 'CFO']}>
                <HiringRequisitionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruitment/candidates"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN','MANAGER','REPORTING_MANAGER']}>
                <CandidateApplicationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruitment/interviews"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER', 'HOD', 'DEPARTMENT_HEAD', 'EMPLOYEE', 'FINANCE', 'FINANCE_ADMIN', 'FINANCE_HEAD', 'CFO']}>
                <CandidateInterviewsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruitment/reference-checks"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN','MANAGER', 'REPORTING_MANAGER']}>
                <ReferenceChecksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruitment/tasks"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER']}>
                <CandidateTasksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruitment/offers"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'FINANCE_ADMIN']}>
                <CandidateOffersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/recruitment"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN','MANAGER', 'REPORTING_MANAGER']}>
                <RecruitmentSettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/onboarding"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
                <OnboardingSetupPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/onboarding/my-tasks"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER', 'DEPARTMENT_HEAD', 'HOD', 'EMPLOYEE', 'FINANCE', 'FINANCE_ADMIN', 'FINANCE_HEAD', 'CFO', 'IT_ADMIN']}>
                <MyOnboardingTasksPage />
              </ProtectedRoute>
            }
          />
                    <Route
            path="/settings/rating-scale"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN','HR_ADMIN','HOD']}>
                <RatingScalePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/organizational-priorities"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
                <OrgPrioritiesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/departmental-kras"
            element={
              <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN','HOD']}>
                <DepartmentalKRAsPage />
              </ProtectedRoute>
            }
          />
         <Route
  path="/settings/company-logo"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <CompanyLogoPage />
    </ProtectedRoute>
  }
/>
                  {/* <Route
          path="/settings/performance-cycles"
          element={
            <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
              <PerformanceCyclesPage />
            </ProtectedRoute>
          }
        /> */}

        {/* My Performance (everyone) */}
        {/* <Route
          path="/my-performance"
          element={
            <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE']}>
              <MyPerformancePage />
            </ProtectedRoute>
          }
        /> */}
        {/* <Route
          path="/my-performance/build/:scorecardId"
          element={
            <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE']}>
              <ScorecardBuilderPage />
            </ProtectedRoute>
          }
        /> */}

        {/* Team Performance (managers + HR) */}
        {/* <Route
          path="/team-performance"
          element={
            <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER']}>
              <TeamPerformancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/team-performance/:scorecardId/review"
          element={
            <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER']}>
              <ScorecardReviewPage />
            </ProtectedRoute>
          }
        /> */}
        {/* ==================== PERFORMANCE MANAGEMENT (REDESIGNED) ==================== */}

{/* Employee's own annual plan */}
<Route
  path="/my-performance"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <AnnualPerformancePlanPage />
    </ProtectedRoute>
  }
/>

{/* View specific annual plan by ID (Manager/HR View) */}
<Route
  path="/performance/annual-plans/:planId"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER']}>
      <AnnualPerformancePlanPage />
    </ProtectedRoute>
  }
/>
        <Route
  path="/peer-reviews"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <MyPeerReviewsPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/performance/annual-plans"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER']}>
      <AnnualPlansDirectoryPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/performance/team-review"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER', 'HOD']}>
      <TeamPerformanceReviewPage />
    </ProtectedRoute>
  }
/>
{/* <Route
  path="/my-performance/self-review/:scorecardId"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE']}>
      <SelfReviewPage />
    </ProtectedRoute>
  }
/> */}
{/* <Route
  path="/team-performance/:scorecardId/final-review"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER']}>
      <FinalReviewPage />
    </ProtectedRoute>
  }
/> */}
{/* <Route
  path="/hr/calibration"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <PerformanceCalibrationPage />
    </ProtectedRoute>
  }
/> */}
{/* <Route
  path="/performance-reports"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER']}>
      <PerformanceReportsPage />
    </ProtectedRoute>
  }
/> */}


{/* ==================== REIMBURSEMENTS ==================== */}

{/* Employee pages */}
<Route
  path="/reimbursements/smart-upload"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <ReimbursementSmartUploadPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/reimbursements/smart-upload/:uploadId"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <ReimbursementUploadStatusPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/reimbursements/profile"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER']}>
      <ReimbursementProfilePage />
    </ProtectedRoute>
  }
/>
<Route
  path="/reimbursements/my-claims"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <ReimbursementMyClaimsPage />
    </ProtectedRoute>
  }
/>

{/* Admin/Finance pages */}
<Route
  path="/reimbursements/dashboard"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <ReimbursementDashboardPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/reimbursements/claims"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <ReimbursementClaimMonitorPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/reimbursements/finance-review"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <ReimbursementFinanceReviewPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/reimbursements/reports"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <ReimbursementReportsPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/reimbursements/email-control"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <ReimbursementEmailControlPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/reimbursements/settings"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN']}>
      <ReimbursementSettingsPage />
    </ProtectedRoute>
  }
/>
{/* ==================== ATTENDANCE ==================== */}
<Route path="/client-visits" element={<ProtectedRoute><ClientVisitPlanPage /></ProtectedRoute>} />
<Route
  path="/attendance"
  element={
    <ProtectedRoute
      requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER']}
    >
      <AttendanceLayout />
    </ProtectedRoute>
  }
>
  <Route index element={<AttendanceDashboardPage />} />
  <Route path="live" element={<LiveDashboardPage />} />
  <Route
    path="settings"
    element={
      <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
        <AttendanceSettingsPage />
      </ProtectedRoute>
    }
  />
</Route>
<Route
  path="/leave/balances"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN','REPORTING_MANAGER']}>
      <LeaveBalancesPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/leave/types"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <LeaveTypesPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/leave"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <MyLeavePage />
    </ProtectedRoute>
  }
/>
<Route
  path="/leave/apply"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <ApplyLeavePage />
    </ProtectedRoute>
  }
/>
<Route
  path="/leave/approvals"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER','HOD']}>
      <PendingApprovalsPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/leave/team-calendar"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER']}>
      <TeamCalendarPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/leave/my-calendar"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <MyLeaveCalendarPage />
    </ProtectedRoute>
  }
/>
{/* ==================== POLICIES ==================== */}

{/* Create page — MUST be before :id */}
<Route
  path="/policies/create"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <PolicyCreatePage />
    </ProtectedRoute>
  }
/>

{/* Other specific routes */}
<Route
  path="/policies/library"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <PolicyLibraryPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/policies/my-acknowledgments"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <MyAcknowledgmentsPage />
    </ProtectedRoute>
  }
/>

{/* HR admin list */}
<Route
  path="/policies"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <PolicyListPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/policies/pending-approvals"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER','HOD']}>
      <PolicyPendingApprovalsPage />
    </ProtectedRoute>
  }
/>
<Route path="/policies/:id/create-version" element={<PolicyCreateVersionPage />} />
{/* Dynamic :id — MUST be LAST */}
<Route
  path="/policies/:id"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE']}>
      <PolicyDetailPage />
    </ProtectedRoute>
  }
/>


<Route
  path="/calendar"
  element={
    <ProtectedRoute
      requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}
    >
      <CalendarViewPage />
    </ProtectedRoute>
  }
/>

{/* Specific routes MUST come before :id */}
<Route
  path="/calendar/manage"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <CalendarManagePage />
    </ProtectedRoute>
  }
/>
<Route
  path="/calendar/pending-approvals"
  element={
    <ProtectedRoute
      requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER','HOD']}
    >
      <CalendarPendingApprovalsPage />
    </ProtectedRoute>
  }
/>

{/* Dynamic :id — MUST be LAST */}
<Route
  path="/calendar/manage/:id"
  element={
    <ProtectedRoute
      requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER']}
    >
      <CalendarBuilderPage />
    </ProtectedRoute>
  }
/>

<Route
  path="/my-attendance"
  element={
    <ProtectedRoute
      requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}
    >
      <MyAttendancePage />
    </ProtectedRoute>
  }
/>
<Route
  path="/team-attendance"
  element={
    <ProtectedRoute
      requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER']}
    >
      <TeamAttendancePage />
    </ProtectedRoute>
  }
/>
<Route
  path="/team-attendance/:employeeId"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER']}>
      <EmployeeAttendanceDetailPage />
    </ProtectedRoute>
  }
/>
{/* HR — All employees attendance */}
<Route
  path="/all-attendance"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <AllEmployeesAttendancePage />
    </ProtectedRoute>
  }
/>

{/* HR — Click any employee for detail (reuses same detail page) */}
<Route
  path="/all-attendance/:employeeId"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <EmployeeAttendanceDetailPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/settings/whatsapp"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'REPORTING_MANAGER']}>
      <WhatsAppSettingsPage />
    </ProtectedRoute>
  }
/>
<Route
  path="/leave/compoff-logs"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}>
      <CompOffLogsPage />
    </ProtectedRoute>
  }
/>
{/* ==================== ASSET MANAGEMENT ==================== */}

{/* My Assets (Employee ESS) */}
<Route
  path="/assets/my-assets"
  element={
    <ProtectedRoute
      requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER', 'EMPLOYEE','REPORTING_MANAGER','HOD']}
    >
      <MyAssetsPage />
    </ProtectedRoute>
  }
/>

{/* Asset Dashboard (HR) */}
<Route
  path="/assets/dashboard"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN','REPORTING_MANAGER']}>
      <AssetDashboardPage />
    </ProtectedRoute>
  }
/>

{/* Categories — MUST come BEFORE :id */}
<Route
  path="/assets/categories"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <AssetCategoriesPage />
    </ProtectedRoute>
  }
/>

<Route
  path="/assets/receipt-reviews"
  element={
    <ProtectedRoute>
      <AssetReceiptReviewsPage />
    </ProtectedRoute>
  }
/>

{/* Create new asset — MUST come BEFORE :id */}
<Route
  path="/assets/new"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <AssetFormPage />
    </ProtectedRoute>
  }
/>

{/* Edit asset */}
<Route
  path="/assets/:id/edit"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN']}>
      <AssetFormPage />
    </ProtectedRoute>
  }
/>

{/* Asset Directory (list) */}
<Route
  path="/assets"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN','REPORTING_MANAGER']}>
      <AssetListPage />
    </ProtectedRoute>
  }
/>

{/* Asset Detail — dynamic :id MUST be LAST */}
<Route
  path="/assets/:id"
  element={
    <ProtectedRoute requiredRoles={['SYSTEM_ADMIN', 'HR_ADMIN', 'MANAGER','REPORTING_MANAGER']}>
      <AssetDetailPage />
    </ProtectedRoute>
  }
/>
<Route path="/payroll" element={<PayrollLayout />}>
  <Route index element={<Navigate to="/payroll/components" replace />} />
  <Route path="components" element={<SalaryComponentsPage />} />
  <Route path="structures" element={<SalaryStructuresPage />} />
  <Route path="statutory" element={<StatutoryRulesPage />} />
  <Route path="calendar" element={<PayCalendarPage />} />
  <Route path="assignments" element={<AssignmentsPage />} />
  <Route path="arrears" element={<ArrearsPage />} />
  <Route path="profiles" element={<PayrollProfilesPage />} />
  <Route path="runs" element={<PayRunsPage />} />
  <Route path="runs/:id" element={<PayRunDetailPage />} />
  <Route path="exits" element={<ProtectedRoute><EmployeeExitsPage /></ProtectedRoute>} />
  <Route path="preview" element={<CalculatePreviewPage />} />
  <Route path="settings" element={<PayrollSettingsPage />} />
  <Route path="statutory-exports" element={<StatutoryExportsPage />} />
</Route>
          {/* ==================== FALLBACKS ==================== */}
          {/* An active session goes to the dashboard; otherwise
              ProtectedRoute sends the application entry to /login. */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Navigate to="/dashboard" replace />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        <MobileNavigation />
      </AuthProvider>
    </BrowserRouter>
  );
}
