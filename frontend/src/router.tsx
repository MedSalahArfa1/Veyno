import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { LoadingState } from "@/components/common/states";
import { AppLayout } from "@/components/layout/AppLayout";
import { GuestRoute, ProtectedRoute } from "@/routes/ProtectedRoute";
import { RoleRoute } from "@/routes/RoleRoute";

const LoginPage = lazy(() => import("@/pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/auth/RegisterPage"));
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const RequestListPage = lazy(() => import("@/pages/requests/RequestListPage"));
const RequestDetailPage = lazy(() => import("@/pages/requests/RequestDetailPage"));
const NewRequestPage = lazy(() => import("@/pages/requests/NewRequestPage"));
const MyRequestsPage = lazy(() => import("@/pages/requests/MyRequestsPage"));
const MyDonationsPage = lazy(() => import("@/pages/MyDonationsPage"));
const HealthCheckPage = lazy(() => import("@/pages/HealthCheckPage"));
const NotificationsPage = lazy(() => import("@/pages/NotificationsPage"));
const ProfilePage = lazy(() => import("@/pages/ProfilePage"));
const AdminHealthChecksPage = lazy(() => import("@/pages/admin/AdminHealthChecksPage"));
const AdminUsersPage = lazy(() => import("@/pages/admin/AdminUsersPage"));
const AdminRequestsPage = lazy(() => import("@/pages/admin/AdminRequestsPage"));
const AdminStatsPage = lazy(() => import("@/pages/admin/AdminStatsPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));

const page = (element: ReactNode) => <Suspense fallback={<LoadingState rows={2} />}>{element}</Suspense>;

export const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/dashboard" replace /> },
  {
    element: <GuestRoute />,
    children: [
      { path: "/auth/login", element: page(<LoginPage />) },
      { path: "/auth/register", element: page(<RegisterPage />) },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: "/dashboard", element: page(<DashboardPage />) },
          { path: "/requests", element: page(<RequestListPage />) },
          { path: "/requests/:id", element: page(<RequestDetailPage />) },
          { path: "/notifications", element: page(<NotificationsPage />) },
          { path: "/profile", element: page(<ProfilePage />) },
          {
            element: <RoleRoute roles={["recipient", "hospital_admin"]} />,
            children: [
              { path: "/requests/new", element: page(<NewRequestPage />) },
              { path: "/requests/my", element: page(<MyRequestsPage />) },
            ],
          },
          {
            element: <RoleRoute roles={["donor"]} />,
            children: [
              { path: "/donations/my", element: page(<MyDonationsPage />) },
              { path: "/health-check", element: page(<HealthCheckPage />) },
            ],
          },
          {
            element: <RoleRoute roles={["hospital_admin"]} />,
            children: [
              { path: "/admin/requests", element: page(<AdminRequestsPage />) },
              { path: "/admin/health-checks", element: page(<AdminHealthChecksPage />) },
              { path: "/admin/users", element: page(<AdminUsersPage />) },
              { path: "/admin/stats", element: page(<AdminStatsPage />) },
            ],
          },
        ],
      },
    ],
  },
  { path: "*", element: page(<NotFoundPage />) },
]);
