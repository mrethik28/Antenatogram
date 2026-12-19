import type { LoginInput, Session } from "@antenatogram/shared";
import { createContext, use } from "react";

export interface AuthContextValue {
  /** null when logged out. */
  session: Session | null;
  /** False until we've checked for an existing session on page load. */
  ready: boolean;
  login: (input: LoginInput) => Promise<Session>;
  logout: () => Promise<void>;
  logoutEverywhere: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

/** The signed-in user, for pages behind RequireAuth. */
export function useUser() {
  const { session } = useAuth();
  if (!session) throw new Error("useUser needs a signed-in user");
  return session.user;
}
