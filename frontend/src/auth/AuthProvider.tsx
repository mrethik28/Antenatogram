import type { Session } from "@antenatogram/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { api } from "../lib/api.ts";
import {
  announce,
  mayBeSignedIn,
  refreshSession,
  sessionStore,
  setSession,
} from "../lib/session.ts";
import { AuthContext, type AuthContextValue } from "./context.ts";

export function AuthProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(sessionStore.subscribe, sessionStore.get);
  // Restoring a session is only worth trying if this browser has logged in before.
  const [ready, setReady] = useState(() => !mayBeSignedIn());
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!ready) void refreshSession().finally(() => setReady(true));
    // Only on page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Never show one person's cached data to the next.
  useEffect(() => {
    if (!session) queryClient.clear();
  }, [session, queryClient]);

  const value: AuthContextValue = {
    session,
    ready,
    async login(input) {
      const next = await api<Session>("/auth/login", { method: "POST", body: input });
      queryClient.clear();
      setSession(next);
      announce({ type: "logged-in" });
      return next;
    },
    async logout() {
      await api("/auth/logout", { method: "POST" }).catch(() => undefined);
      setSession(null);
      announce({ type: "logged-out" });
    },
    async logoutEverywhere() {
      await api("/auth/logout-all", { method: "POST" });
      setSession(null);
      announce({ type: "logged-out" });
    },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}
