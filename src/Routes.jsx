// import ErrorBoundary from "./components/ErrorBoundary";
// import ScrollToTop from "./components/ScrollToTop";
// import Dashboard from "./pages/dashboard";
import React from "react";
import { BrowserRouter, Routes as RouterRoutes, Route, Navigate } from "react-router-dom";
import useAuthStore from "./store/useAuthStore";
import { isAdminUser, isPlatformSuperAdmin, isSystemAdmin, isGlobalOwner, canUser } from "./config/roles";
// import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "./components/ErrorBoundary";
import NotFound from "./features/misc/pages/NotFoundPage";
import CompanyRegistration from './features/company/pages/CompanyRegistrationPage';
import TaskManagement from './features/tasks/pages/TaskBoardPage';
import SharedTaskPage from './features/tasks/pages/SharedTaskPage';
import Dashboard from './features/dashboard/pages/DashboardPage';
import EmployeeManagement from './features/employee/pages/EmployeeManagementPage';
import TimeTrackingPage from './features/time-tracking/pages/TimeTrackingPage';
import MonitoringDashboard from './features/monitoring/pages/MonitoringPage';
import AttendanceManagement from './features/attendance/pages/AttendanceManagementPage';
import JobPostPage from './features/jobs/pages/JobPostPage';
import EmployeeCheckInCheckOut from './features/employee/pages/CheckInCheckOutPage';
import AttendanceAnalytics from './features/attendance/pages/AttendanceAnalyticsPage';
import ScrollToTop from "./components/ScrollToTop";
import Login from './features/auth/pages/LoginPage';
import CompanyManagement from './features/company/pages/CompanyManagementPage';
import MyCompanies from './features/company/pages/MyCompaniesPage';
import EmployeeDetails from './features/employee/pages/EmployeeDetailsPage';

import Profile from "./features/profile/pages/ProfilePage";
import LandingPage from './features/landing/pages/LandingPage';
import ProtectedRoute from './components/ProtectedRoute';
import CompanyProfile from './features/company/pages/CompanyProfilePage';
import SubscriptionPage from './features/subscription/pages/SubscriptionPage';
import RolesManagement from './features/settings/pages/RolesManagementPage';
import UserPermissionsPage from './features/settings/pages/UserPermissionsPage';
import ConnectorsPage from './features/connectors/pages/ConnectorsPage';
import AssistantDrawer from './features/assistant/components/AssistantDrawer';
import TeamChatPage from './features/team-chat/pages/TeamChatPage';
import PayrollPage from './features/payroll/pages/PayrollPage';
import PayrollDetailsPage from './features/payroll/pages/PayrollDetailsPage';
import PayrollAttendancePage from './features/payroll/pages/PayrollAttendancePage';
import AddProject from "./features/projects/pages/AddProjectPage";
import Project from "./features/projects/pages/ProjectListPage";
import ProjectDetails from "./features/projects/pages/ProjectDetailsPage";
import ProjectEdit from "./features/projects/pages/ProjectEditPage";
import PolicyPage from "features/landing/pages/PolicyPage";
import FinanceDashboard from './features/finance/pages/FinanceDashboardPage';

import Pricing from "features/landing/pages/Pricing";
import FeaturesPage from "features/landing/pages/FeaturesPage";
import { EmployeeModal } from "features/employee";
import LeaveForm from "features/employee/pages/LeaveForm";
// import EmployeePayroll from "features/employee/pages/EmployeePayroll";
import EmployeePayrollPage from "features/payroll/pages/EmployeePayrollPage";
import AdminLeaveManagement from "features/employee/pages/AdminLeaveManagement";
import OffboardingPage from "features/offboarding/pages/OffboardingPage";
import ResignationPage from "features/offboarding/pages/ResignationPage";
// Documents: the editor is large, so these pages load on demand
const DocumentsPage = React.lazy(() => import("features/documents/pages/DocumentsPage"));
const DocumentEditorPage = React.lazy(() => import("features/documents/pages/DocumentEditorPage"));
const MyDocumentsPage = React.lazy(() => import("features/documents/pages/MyDocumentsPage"));
const SharedDocumentPage = React.lazy(() => import("features/documents/pages/SharedDocumentPage"));
// Standard HRM
const HrOnly = React.lazy(() => import("features/hr/ui").then((m) => ({ default: m.HrOnly })));
const LeavePolicyPage = React.lazy(() => import("features/hr/pages/LeavePolicyPage"));
const ApprovalsPage = React.lazy(() => import("features/hr/pages/ApprovalsPage"));
const OrgChartPage = React.lazy(() => import("features/hr/pages/ApprovalsPage").then((m) => ({ default: m.OrgChartPage })));
const EmployeeHrPage = React.lazy(() => import("features/hr/pages/EmployeeHrPage"));
const ShiftsPage = React.lazy(() => import("features/hr/pages/ShiftsPage"));
const OnboardingPage = React.lazy(() => import("features/hr/pages/OnboardingPage"));
const AssetsPage = React.lazy(() => import("features/hr/pages/AssetsPage"));
const PayrollCompliancePage = React.lazy(() => import("features/hr/pages/PayrollCompliancePage"));
const PerformancePage = React.lazy(() => import("features/hr/pages/PerformancePage"));
const HiringPage = React.lazy(() => import("features/hr/pages/HiringPage"));
const EngagementPage = React.lazy(() => import("features/hr/pages/EngagementPage"));
const HrReportsPage = React.lazy(() => import("features/hr/pages/ReportsPage"));
const MyRequestsPage = React.lazy(() => import("features/hr/pages/MyRequestsPage"));
const MyHrPage = React.lazy(() => import("features/hr/pages/MyHrPage"));
const MyPerformancePage = React.lazy(() => import("features/hr/pages/MyPerformancePage"));
const EngageHubPage = React.lazy(() => import("features/hr/pages/EngageHubPage"));
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="h-7 w-7 rounded-full border-2 border-primary border-t-transparent animate-spin" aria-label="Loading" />
  </div>
);
const Lazy = ({ children }) => <React.Suspense fallback={<PageLoader />}>{children}</React.Suspense>;
import ClientAdmin from "components/ClientAdmin";
import ClientDetailsPage from "components/ClientDetailsPage";
import EmployeeAttendanceHistoryPage from "features/attendance/components/EmployeeAttandece";
import IndividualEmployeeAttendance from "features/attendance/components/EmployeeAttandece";
import NotificationsPage from "features/notifications/pages/NotificationsPage";
import AssistantPage from "features/assistant/pages/AssistantPage";
import TemplateDesignerPage from "features/notifications/pages/TemplateDesignerPage";
import EmailTemplatesPage from "features/notifications/pages/EmailTemplatesPage";
import EmployeeDashboard from "features/employee/pages/EmployeeDashboardPage";
import { HolidayCalendarPage } from "features/holidays";

import GlobalUsersPage from "features/admin/pages/GlobalUsersPage";

const DashboardSwitcher = () => {
  const { user } = useAuthStore();
  if (isPlatformSuperAdmin(user)) {
    return <Navigate to="/system/companies" replace />;
  }
  const isAdmin = isAdminUser(user);

  if (isAdmin) {
    return <Dashboard />;
  }
  return <EmployeeDashboard />;
};

const NoAccess = () => (
  <div className="min-h-screen bg-background flex items-center justify-center p-6">
    <div className="text-center max-w-sm">
      <h1 className="text-lg font-medium text-foreground">No access</h1>
      <p className="mt-2 text-sm font-normal text-foreground">
        This page needs a permission you do not have. Ask your admin if you need it.
      </p>
    </div>
  </div>
);

/**
 * Admin pages: shown only to people who may use them (the server checks
 * again). `any` is a list of [action, resource]; one match is enough.
 * `platform` pages are only for the people who run the platform.
 */
const Allowed = ({ any = [], platform = false, children }) => {
  const user = useAuthStore((state) => state.user);
  if (!user) return children; // still loading; ProtectedRoute handles it
  if (isPlatformSuperAdmin(user) || isSystemAdmin(user) || isGlobalOwner(user)) return children;
  if (platform) return <NoAccess />;
  if (isAdminUser(user) || any.some(([action, resource]) => canUser(user, action, resource))) return children;
  return <NoAccess />;
};

const PAYROLL_STAFF = [['manage', 'payroll'], ['create', 'payroll'], ['update', 'payroll']];
const ROLE_ADMINS = [['manage', 'access-control']];
const TEMPLATE_EDITORS = [['create', 'notification'], ['update', 'payroll']];
// Same permission the sidebar uses for the Monitoring item.
const MONITORING_VIEWERS = [['manage', 'monitoring']];

const Routes = () => {
  const { isAuthenticated } = useAuthStore();
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <ScrollToTop />
        {isAuthenticated && <AssistantDrawer />}
        <RouterRoutes>
          {/* Public Routes */}
          <Route path="/" element={
            isAuthenticated ? <Navigate to="/dashboard" /> : <LandingPage />
          } />
          <Route path="/privacy-policy" element={<PolicyPage />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/global-users" element={<ProtectedRoute><Allowed platform><GlobalUsersPage /></Allowed></ProtectedRoute>} />
          <Route path="/d/:token" element={<Lazy><SharedDocumentPage /></Lazy>} />
          <Route path="/tasks/share/:id" element={<SharedTaskPage />} />
          <Route path="/connectors" element={<ProtectedRoute><ConnectorsPage /></ProtectedRoute>} />
          <Route path="/chat" element={<ProtectedRoute><TeamChatPage /></ProtectedRoute>} />
          <Route path="/company-registration" element={<CompanyRegistration />} />

          {/* Protected Routes */}
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <DashboardSwitcher />
            </ProtectedRoute>
          } />
          <Route path="/employee-dashboard" element={
            <ProtectedRoute>
              <EmployeeDashboard />
            </ProtectedRoute>
          } />
          <Route path="/employee/leaves" element={
            <ProtectedRoute>
              <LeaveForm />
            </ProtectedRoute>
          } />

          <Route path="/employee/payroll" element={
            <ProtectedRoute>
              <EmployeePayrollPage />
            </ProtectedRoute>
          } />

          <Route path="/task-management" element={
            <ProtectedRoute>
              <TaskManagement />
            </ProtectedRoute>
          } />
          <Route path="/employee-management" element={
            <ProtectedRoute>
              <EmployeeManagement />
            </ProtectedRoute>
          } />

          <Route path="/employee-leave" element={
            <ProtectedRoute>
              <AdminLeaveManagement />
            </ProtectedRoute>
          } />

          <Route path="/offboarding" element={
            <ProtectedRoute>
              <OffboardingPage />
            </ProtectedRoute>
          } />

          <Route path="/employee/resignation" element={
            <ProtectedRoute>
              <ResignationPage />
            </ProtectedRoute>
          } />

          <Route path="/documents" element={
            <ProtectedRoute>
              <Lazy><DocumentsPage /></Lazy>
            </ProtectedRoute>
          } />
          <Route path="/documents/:id/edit" element={
            <ProtectedRoute>
              <Lazy><DocumentEditorPage /></Lazy>
            </ProtectedRoute>
          } />
          <Route path="/employee/documents" element={
            <ProtectedRoute>
              <Lazy><MyDocumentsPage /></Lazy>
            </ProtectedRoute>
          } />

          {/* Standard HRM */}
          <Route path="/hr/leave-policy" element={<ProtectedRoute><Lazy><HrOnly><LeavePolicyPage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/approvals" element={<ProtectedRoute><Lazy><HrOnly allowManagers><ApprovalsPage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/people/:id" element={<ProtectedRoute><Lazy><HrOnly><EmployeeHrPage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/shifts" element={<ProtectedRoute><Lazy><HrOnly><ShiftsPage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/onboarding" element={<ProtectedRoute><Lazy><HrOnly><OnboardingPage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/assets" element={<ProtectedRoute><Lazy><HrOnly><AssetsPage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/payroll-compliance" element={<ProtectedRoute><Lazy><HrOnly><PayrollCompliancePage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/performance" element={<ProtectedRoute><Lazy><HrOnly><PerformancePage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/hiring" element={<ProtectedRoute><Lazy><HrOnly><HiringPage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/engagement" element={<ProtectedRoute><Lazy><HrOnly><EngagementPage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/hr/reports" element={<ProtectedRoute><Lazy><HrOnly><HrReportsPage /></HrOnly></Lazy></ProtectedRoute>} />
          <Route path="/org-chart" element={<ProtectedRoute><Lazy><OrgChartPage /></Lazy></ProtectedRoute>} />
          <Route path="/my/requests" element={<ProtectedRoute><Lazy><MyRequestsPage /></Lazy></ProtectedRoute>} />
          <Route path="/my/hr" element={<ProtectedRoute><Lazy><MyHrPage /></Lazy></ProtectedRoute>} />
          <Route path="/my/performance" element={<ProtectedRoute><Lazy><MyPerformancePage /></Lazy></ProtectedRoute>} />
          <Route path="/engage" element={<ProtectedRoute><Lazy><EngageHubPage /></Lazy></ProtectedRoute>} />

          <Route path="/holiday-calendar" element={
            <ProtectedRoute>
              <HolidayCalendarPage />
            </ProtectedRoute>
          } />
          <Route path="/holidays" element={
            <ProtectedRoute>
              <Navigate to="/holiday-calendar" replace />
            </ProtectedRoute>
          } />

          <Route path="/employees/:id" element={
            <ProtectedRoute>
              <EmployeeDetails />
            </ProtectedRoute>
          } />

          <Route path="/client-management" element={
            <ProtectedRoute>
              <ClientAdmin />
            </ProtectedRoute>
          } />

          <Route path="/client-details/:id" element={
            <ProtectedRoute>
              <ClientDetailsPage />
            </ProtectedRoute>
          } />




          <Route path="/add-new-employee" element={
            <ProtectedRoute>
              <EmployeeModal />
            </ProtectedRoute>
          } />
          <Route path="/time-tracking" element={
            <ProtectedRoute>
              <TimeTrackingPage />
            </ProtectedRoute>
          } />
          <Route path="/monitoring-dashboard" element={
            <ProtectedRoute>
              <Allowed any={MONITORING_VIEWERS}><MonitoringDashboard /></Allowed>
            </ProtectedRoute>
          } />
          <Route path="/attendance-management" element={
            <ProtectedRoute>
              <AttendanceManagement />
            </ProtectedRoute>
          } />

          <Route path="/employee-attendance" element={
            <ProtectedRoute>
              <IndividualEmployeeAttendance />
            </ProtectedRoute>
          } />

          <Route path="/employee-check-in-check-out" element={
            <ProtectedRoute>
              <EmployeeCheckInCheckOut />
            </ProtectedRoute>
          } />
          <Route path="/attendance-analytics" element={
            <ProtectedRoute>
              <AttendanceAnalytics />
            </ProtectedRoute>
          } />
          <Route path="/company-profile" element={
            <ProtectedRoute>
              <CompanyProfile />
            </ProtectedRoute>
          } />
          <Route path="/subscription" element={
            <ProtectedRoute>
              <SubscriptionPage />
            </ProtectedRoute>
          } />


          <Route path="/payroll" element={
            <ProtectedRoute>
              <Allowed any={PAYROLL_STAFF}><PayrollPage /></Allowed>
            </ProtectedRoute>
          } />
          <Route path="/payroll/:id" element={
            <ProtectedRoute>
              <Allowed any={PAYROLL_STAFF}><PayrollDetailsPage /></Allowed>
            </ProtectedRoute>
          } />
          <Route path="/payroll/:id/attendance" element={
            <ProtectedRoute>
              <Allowed any={PAYROLL_STAFF}><PayrollAttendancePage /></Allowed>
            </ProtectedRoute>
          } />
          <Route path="/settings/roles" element={
            <ProtectedRoute>
              <Allowed any={ROLE_ADMINS}><RolesManagement /></Allowed>
            </ProtectedRoute>
          } />
          <Route path="/settings/user-permissions" element={
            <ProtectedRoute>
              <Allowed any={ROLE_ADMINS}><UserPermissionsPage /></Allowed>
            </ProtectedRoute>
          } />

          <Route path="/projects" element={
            <ProtectedRoute>
              <Project />
            </ProtectedRoute>
          }
          />
          <Route path="/difmo-jobs" element={
            <ProtectedRoute>
              <JobPostPage />
            </ProtectedRoute>
          } />
          <Route path="/add-project" element={
            <ProtectedRoute>
              <AddProject />
            </ProtectedRoute>
          } />
          <Route path="/profile" element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          } />

          <Route path="/project-details/:id" element={
            <ProtectedRoute>
              <ProjectDetails />
            </ProtectedRoute>

          } />

          <Route path="/edit-project/:id" element={
            <ProtectedRoute>
              <ProjectEdit />
            </ProtectedRoute>
          }
          />
          <Route path="/finance" element={
            <ProtectedRoute>
              <FinanceDashboard />
            </ProtectedRoute>
          } />

          <Route path="/notifications" element={
            <ProtectedRoute>
              {/* Also everyone's inbox: the page itself shows the composer to admins only. */}
              <NotificationsPage />
            </ProtectedRoute>
          } />
          <Route path="/assistant" element={
            <ProtectedRoute>
              <AssistantPage />
            </ProtectedRoute>
          } />

          <Route path="/notifications/templates" element={
            <ProtectedRoute>
              <Allowed any={TEMPLATE_EDITORS}><EmailTemplatesPage /></Allowed>
            </ProtectedRoute>
          } />

          <Route path="/notifications/templates/design" element={
            <ProtectedRoute>
              <Allowed any={TEMPLATE_EDITORS}><TemplateDesignerPage /></Allowed>
            </ProtectedRoute>
          } />

          <Route path="/notifications/templates/design/:id" element={
            <ProtectedRoute>
              <Allowed any={TEMPLATE_EDITORS}><TemplateDesignerPage /></Allowed>
            </ProtectedRoute>
          } />

          <Route path="/system/companies" element={
            <ProtectedRoute>
              <Allowed platform><CompanyManagement /></Allowed>
            </ProtectedRoute>
          } />

          <Route path="/my-companies" element={
            <ProtectedRoute>
              <MyCompanies />
            </ProtectedRoute>
          } />

          <Route path="*" element={<NotFound />} />
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;
