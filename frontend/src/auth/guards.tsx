import type { Role } from "@antenatogram/shared";
import { Navigate, Outlet, useLocation } from "react-router";
import { FullPageSpinner } from "../components/layout/FullPageSpinner.tsx";
import { useAuth } from "./context.ts";

/** Only for signed-in users (optionally of one role); others go to log-in and come back after. */
export function RequireAuth({ role }: { role?: Role }) {
  const { session, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <FullPageSpinner />;
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && session.user.role !== role) return <Navigate to="/app" replace />;
  return <Outlet />;
}

/** For log-in and sign-up: signed-in users go straight to the app. */
export function RedirectIfSignedIn() {
  const { session, ready } = useAuth();
  if (!ready) return <FullPageSpinner />;
  if (session) return <Navigate to="/app" replace />;
  return <Outlet />;
}
