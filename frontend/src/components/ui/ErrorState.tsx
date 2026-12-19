import { CloudOff } from "lucide-react";
import { ApiError } from "../../lib/api.ts";
import { Button } from "./Button.tsx";
import { EmptyState } from "./Feedback.tsx";

/**
 * When a query fails: say what happened in plain words, and offer to try again when that could
 * help (not after "not found" or "not allowed").
 */
export function ErrorState({
  error,
  retry,
  what,
}: {
  error: unknown;
  retry?: () => void;
  what: string;
}) {
  const message =
    error instanceof ApiError && error.status !== 0 && error.status < 500
      ? error.message
      : error instanceof ApiError && error.code === "NETWORK"
        ? error.message
        : "Something went wrong on our side.";
  const final =
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429;
  return (
    <EmptyState
      icon={CloudOff}
      title={`Couldn't load ${what}`}
      action={
        retry &&
        !final && (
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        )
      }
    >
      <span role="alert">{message}</span>
    </EmptyState>
  );
}
