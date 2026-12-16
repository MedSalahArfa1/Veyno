import { Navigate, Outlet, useLocation } from "react-router-dom";
import { FullPageLoader } from "@/components/common/states";
import { useAuthStore } from "@/store/authStore";

/** Sends visitors without a session to the login page, remembering where they wanted to go. */
export function ProtectedRoute() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === "loading") return <FullPageLoader />;
  if (status === "anonymous") {
    return <Navigate to="/auth/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  return <Outlet />;
}

/** Signed-in users who open /auth/* go straight to their dashboard. */
export function GuestRoute() {
  const status = useAuthStore((s) => s.status);
  if (status === "loading") return <FullPageLoader />;
  if (status === "authenticated") return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
