import { createBrowserRouter } from "react-router-dom";
import { lazy, Suspense } from "react";
import { Spin } from "antd";
import MainLayout from "../layouts/MainLayout";
import ProtectedRoute, {
  AdminRoute,
  ReportRoute,
} from "../components/ProtectedRoute";
import HomeRedirect from "../components/HomeRedirect";

// Lazy-loaded pages
const LoginPage = lazy(() => import("../pages/LoginPage"));
const DashboardPage = lazy(() => import("../pages/DashboardPage"));
const AnnouncementsPage = lazy(() => import("../pages/AnnouncementsPage"));
const CompanySettingsPage = lazy(() => import("../pages/CompanySettingsPage"));
const DepartmentsPage = lazy(() => import("../pages/DepartmentsPage"));
const EmployeesPage = lazy(() => import("../pages/EmployeesPage"));
const OrganizationPage = lazy(() => import("../pages/OrganizationPage"));
const ShiftsPage = lazy(() => import("../pages/ShiftsPage"));
const SchedulesPage = lazy(() => import("../pages/SchedulesPage"));
const LeaveTypesPage = lazy(() => import("../pages/LeaveTypesPage"));
const LeaveSeniorityPage = lazy(() => import("../pages/LeaveSeniorityPage"));
const LeaveBalancesPage = lazy(() => import("../pages/LeaveBalancesPage"));
const HolidaysPage = lazy(() => import("../pages/HolidaysPage"));
const ApprovalCenterPage = lazy(() => import("../pages/ApprovalCenterPage"));
const LeaveRequestsPage = lazy(() => import("../pages/LeaveRequestsPage"));
const OvertimeRequestsPage = lazy(
  () => import("../pages/OvertimeRequestsPage"),
);
const MakeupRequestsPage = lazy(() => import("../pages/MakeupRequestsPage"));
const MyLeaveRequestsPage = lazy(
  () => import("../pages/my/MyLeaveRequestsPage"),
);
const MyLeaveRequestFormPage = lazy(
  () => import("../pages/my/MyLeaveRequestFormPage"),
);
const MyOvertimeRequestsPage = lazy(
  () => import("../pages/my/MyOvertimeRequestsPage"),
);
const MyOvertimeRequestFormPage = lazy(
  () => import("../pages/my/MyOvertimeRequestFormPage"),
);
const MyMakeupRequestsPage = lazy(
  () => import("../pages/my/MyMakeupRequestsPage"),
);
const MyMakeupRequestFormPage = lazy(
  () => import("../pages/my/MyMakeupRequestFormPage"),
);
const MyLeaveBalancesPage = lazy(
  () => import("../pages/my/MyLeaveBalancesPage"),
);
const MyAttendancePage = lazy(() => import("../pages/my/MyAttendancePage"));
const MyAttendanceReportPage = lazy(
  () => import("../pages/my/MyAttendanceReportPage"),
);
const MyApprovalsPage = lazy(() => import("../pages/my/MyApprovalsPage"));
const DailyOverviewPage = lazy(() => import("../pages/DailyOverviewPage"));
const MonthlyReportPage = lazy(() => import("../pages/MonthlyReportPage"));
const PayrollReportPage = lazy(() => import("../pages/PayrollReportPage"));
const AnomalyManagementPage = lazy(
  () => import("../pages/AnomalyManagementPage"),
);
const AnomalyStatsPage = lazy(() => import("../pages/AnomalyStatsPage"));
const AnnualStatsPage = lazy(() => import("../pages/AnnualStatsPage"));
const AnnualLeaveRemainingPage = lazy(
  () => import("../pages/AnnualLeaveRemainingPage"),
);
const CustomRangeReportPage = lazy(
  () => import("../pages/CustomRangeReportPage"),
);
const ProfilePage = lazy(() => import("../pages/ProfilePage"));
const LineCallbackPage = lazy(() => import("../pages/LineCallbackPage"));
const LineBindingNoticePage = lazy(
  () => import("../pages/LineBindingNoticePage"),
);
const ResetPasswordPage = lazy(() => import("../pages/ResetPasswordPage"));

// eslint-disable-next-line react-refresh/only-export-components
function LazyPage({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={<Spin style={{ display: "block", margin: "80px auto" }} />}
    >
      {children}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <LazyPage>
        <LoginPage />
      </LazyPage>
    ),
  },
  {
    path: "/auth/callback",
    element: (
      <LazyPage>
        <LineCallbackPage />
      </LazyPage>
    ),
  },
  {
    path: "/auth/line-binding",
    element: (
      <LazyPage>
        <LineBindingNoticePage />
      </LazyPage>
    ),
  },
  {
    path: "/reset-password",
    element: (
      <LazyPage>
        <ResetPasswordPage />
      </LazyPage>
    ),
  },
  {
    path: "/",
    element: <ProtectedRoute />,
    children: [
      {
        element: <MainLayout />,
        children: [
          // 首頁依角色跳轉
          { index: true, element: <HomeRedirect /> },

          // ── 員工自助服務（所有已登入角色可用）──
          {
            path: "my/leave-requests",
            element: (
              <LazyPage>
                <MyLeaveRequestsPage />
              </LazyPage>
            ),
          },
          {
            path: "my/leave-requests/new",
            element: (
              <LazyPage>
                <MyLeaveRequestFormPage />
              </LazyPage>
            ),
          },
          {
            path: "my/overtime-requests",
            element: (
              <LazyPage>
                <MyOvertimeRequestsPage />
              </LazyPage>
            ),
          },
          {
            path: "my/overtime-requests/new",
            element: (
              <LazyPage>
                <MyOvertimeRequestFormPage />
              </LazyPage>
            ),
          },
          {
            path: "my/makeup-requests",
            element: (
              <LazyPage>
                <MyMakeupRequestsPage />
              </LazyPage>
            ),
          },
          {
            path: "my/makeup-requests/new",
            element: (
              <LazyPage>
                <MyMakeupRequestFormPage />
              </LazyPage>
            ),
          },
          {
            path: "my/leave-balances",
            element: (
              <LazyPage>
                <MyLeaveBalancesPage />
              </LazyPage>
            ),
          },
          {
            path: "my/attendance",
            element: (
              <LazyPage>
                <MyAttendancePage />
              </LazyPage>
            ),
          },
          {
            path: "my/attendance/report",
            element: (
              <LazyPage>
                <MyAttendanceReportPage />
              </LazyPage>
            ),
          },
          {
            path: "my/approvals",
            element: (
              <LazyPage>
                <MyApprovalsPage />
              </LazyPage>
            ),
          },
          {
            path: "profile",
            element: (
              <LazyPage>
                <ProfilePage />
              </LazyPage>
            ),
          },
          {
            path: "announcements",
            element: (
              <LazyPage>
                <AnnouncementsPage />
              </LazyPage>
            ),
          },

          // ── 簽核管理（管理員/老闆，role=2 會被重定向）──
          {
            element: <AdminRoute />,
            children: [
              {
                path: "approvals",
                element: (
                  <LazyPage>
                    <ApprovalCenterPage />
                  </LazyPage>
                ),
              },
              {
                path: "leave-requests",
                element: (
                  <LazyPage>
                    <LeaveRequestsPage />
                  </LazyPage>
                ),
              },
              {
                path: "overtime-requests",
                element: (
                  <LazyPage>
                    <OvertimeRequestsPage />
                  </LazyPage>
                ),
              },
              {
                path: "makeup-requests",
                element: (
                  <LazyPage>
                    <MakeupRequestsPage />
                  </LazyPage>
                ),
              },

              // ── 基礎資料管理（管理員/老闆）──
              {
                path: "company",
                element: (
                  <LazyPage>
                    <CompanySettingsPage />
                  </LazyPage>
                ),
              },
              {
                path: "departments",
                element: (
                  <LazyPage>
                    <DepartmentsPage />
                  </LazyPage>
                ),
              },
              {
                path: "employees",
                element: (
                  <LazyPage>
                    <EmployeesPage />
                  </LazyPage>
                ),
              },
              {
                path: "organization",
                element: (
                  <LazyPage>
                    <OrganizationPage />
                  </LazyPage>
                ),
              },
              {
                path: "shifts",
                element: (
                  <LazyPage>
                    <ShiftsPage />
                  </LazyPage>
                ),
              },
              {
                path: "schedules",
                element: (
                  <LazyPage>
                    <SchedulesPage />
                  </LazyPage>
                ),
              },
              {
                path: "leave-types",
                element: (
                  <LazyPage>
                    <LeaveTypesPage />
                  </LazyPage>
                ),
              },
              {
                path: "leave-seniority",
                element: (
                  <LazyPage>
                    <LeaveSeniorityPage />
                  </LazyPage>
                ),
              },
              {
                path: "leave-balances",
                element: (
                  <LazyPage>
                    <LeaveBalancesPage />
                  </LazyPage>
                ),
              },
              {
                path: "holidays",
                element: (
                  <LazyPage>
                    <HolidaysPage />
                  </LazyPage>
                ),
              },

              // ── 異常管理（管理員/老闆）──
              {
                path: "anomalies",
                element: (
                  <LazyPage>
                    <AnomalyManagementPage />
                  </LazyPage>
                ),
              },
            ],
          },

          // ── 報表中心（管理員/人事/會計/老闆）──
          {
            element: <ReportRoute />,
            children: [
              {
                path: "dashboard",
                element: (
                  <LazyPage>
                    <DashboardPage />
                  </LazyPage>
                ),
              },
              {
                path: "reports/daily",
                element: (
                  <LazyPage>
                    <DailyOverviewPage />
                  </LazyPage>
                ),
              },
              {
                path: "reports/monthly",
                element: (
                  <LazyPage>
                    <MonthlyReportPage />
                  </LazyPage>
                ),
              },
              {
                path: "reports/payroll",
                element: (
                  <LazyPage>
                    <PayrollReportPage />
                  </LazyPage>
                ),
              },
              {
                path: "reports/anomaly-stats",
                element: (
                  <LazyPage>
                    <AnomalyStatsPage />
                  </LazyPage>
                ),
              },
              {
                path: "reports/annual",
                element: (
                  <LazyPage>
                    <AnnualStatsPage />
                  </LazyPage>
                ),
              },
              {
                path: "reports/annual-leave-remaining",
                element: (
                  <LazyPage>
                    <AnnualLeaveRemainingPage />
                  </LazyPage>
                ),
              },
              {
                path: "reports/custom-range",
                element: (
                  <LazyPage>
                    <CustomRangeReportPage />
                  </LazyPage>
                ),
              },
            ],
          },
        ],
      },
    ],
  },
]);
