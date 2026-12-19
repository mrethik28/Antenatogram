import { createContext, useCallback, useEffect, useRef, useState } from "react";
import api from "../api/axios";

const AuthContext = createContext({});

const LOGGED_OUT = { loggedIn: false, role: null, accessToken: null, user: null };

// One refresh at a time. React's StrictMode runs effects twice in development, and two
// simultaneous refreshes with the same cookie would look like a stolen token to the API.
let inflight;
const refreshSession = () =>
  (inflight ??= api.post("/auth/refresh").finally(() => {
    inflight = undefined;
  }));

/**
 * Holds the session. The access token lives only in memory; the refresh token is an HttpOnly
 * cookie this code never sees. The session is restored from the cookie on load and refreshed
 * a minute before the access token expires.
 */
export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(LOGGED_OUT);
  const [ready, setReady] = useState(false);
  const timer = useRef();

  const signIn = useCallback((session) => {
    setAuth({
      loggedIn: true,
      role: session.user.role,
      accessToken: session.accessToken,
      user: session.user,
    });
    clearTimeout(timer.current);
    const delay = Math.max(session.expiresIn - 60, 10) * 1000;
    timer.current = setTimeout(() => {
      refreshSession()
        .then((res) => signIn(res.data))
        .catch(() => setAuth(LOGGED_OUT));
    }, delay);
  }, []);

  const signOutLocally = useCallback(() => {
    clearTimeout(timer.current);
    setAuth(LOGGED_OUT);
  }, []);

  useEffect(() => {
    refreshSession()
      .then((res) => signIn(res.data))
      .catch(() => setAuth(LOGGED_OUT))
      .finally(() => setReady(true));
    return () => clearTimeout(timer.current);
  }, [signIn]);

  return (
    <AuthContext.Provider value={{ auth, signIn, signOutLocally }}>
      {ready ? children : null}
    </AuthContext.Provider>
  );
};

export default AuthContext;
