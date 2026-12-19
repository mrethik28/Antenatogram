import { CheckCircle2, MailWarning } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useAuth } from "../../auth/context.ts";
import { AuthCard } from "../../components/layout/AuthLayout.tsx";
import { Button } from "../../components/ui/Button.tsx";
import { EmptyState, Spinner } from "../../components/ui/Feedback.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { useTitle } from "../../lib/useTitle.ts";

// Each token works once. React runs effects twice in development, so both runs share a request.
const attempts = new Map<string, Promise<void>>();
function verifyOnce(token: string) {
  if (!attempts.has(token))
    attempts.set(token, api("/auth/verify-email", { method: "POST", body: { token } }));
  return attempts.get(token)!;
}

type State = { status: "pending" } | { status: "done" } | { status: "failed"; message: string };

/** Opened from the link in the confirmation email. */
export function VerifyEmailPage() {
  useTitle("Confirm your email");
  const token = useSearchParams()[0].get("token");
  const { session } = useAuth();
  const [state, setState] = useState<State>(
    token
      ? { status: "pending" }
      : { status: "failed", message: "This link is incomplete. Open it from your email again." },
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyOnce(token)
      .then(() => active && setState({ status: "done" }))
      .catch(
        (err: unknown) =>
          active &&
          setState({
            status: "failed",
            message: err instanceof ApiError ? err.message : "Something went wrong. Try again.",
          }),
      );
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <AuthCard title="Confirm your email">
      {state.status === "pending" && (
        <div className="flex justify-center py-8">
          <Spinner label="Confirming your email" />
        </div>
      )}
      {state.status === "done" && (
        <>
          <EmptyState icon={CheckCircle2} title="Your email is confirmed" className="py-4">
            {session ? "You're all set." : "You can log in now."}
          </EmptyState>
          <Button asChild className="w-full">
            <Link to={session ? "/app" : "/login"}>{session ? "Open Antenatogram" : "Log in"}</Link>
          </Button>
        </>
      )}
      {state.status === "failed" && (
        <>
          <EmptyState icon={MailWarning} title="We couldn't confirm your email" className="py-4">
            {state.message} You can ask for a new link from the log-in page.
          </EmptyState>
          <Button asChild variant="secondary" className="w-full">
            <Link to="/login">Go to log in</Link>
          </Button>
        </>
      )}
    </AuthCard>
  );
}
