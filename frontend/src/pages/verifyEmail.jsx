import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api, { errorMessage } from "../api/axios";

// Tokens work once. React's StrictMode runs effects twice in development, so both runs share
// one request instead of the second failing.
const attempts = new Map();
const verifyOnce = (token) => {
  if (!attempts.has(token)) attempts.set(token, api.post("/auth/verify-email", { token }));
  return attempts.get(token);
};

/** Opened from the link in the confirmation email. */
const VerifyEmail = () => {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [state, setState] = useState({ status: "pending" });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    verifyOnce(token)
      .then(() => !cancelled && setState({ status: "done" }))
      .catch((err) => !cancelled && setState({ status: "failed", message: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const message = !token
    ? "This link is missing its token. Open the link from your email again."
    : state.status === "pending"
      ? "Confirming your email…"
      : state.status === "done"
        ? "Your email is confirmed. You can log in now."
        : state.message;

  return (
    <section className="flex items-center justify-center min-h-screen px-6">
      <div className="w-full sm:max-w-md bg-white rounded-lg shadow p-6 space-y-4 text-center">
        <h1 className="text-xl font-bold text-gray-900">Confirm your email</h1>
        <p role="status">{message}</p>
        {state.status !== "pending" && (
          <Link to="/login" className="inline-block font-medium text-blue-600 hover:underline">
            Go to log in
          </Link>
        )}
      </div>
    </section>
  );
};

export default VerifyEmail;
