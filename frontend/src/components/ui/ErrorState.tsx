import { CloudOff } from "lucide-react";
import { ApiError } from "../../lib/api.ts";
import { Button } from "./Button.tsx";
import { EmptyState } from "./Feedback.tsx";

/** When a query fails: say what happened in plain words and offer to try again. */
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
  return (
    <EmptyState
      icon={CloudOff}
      title={`Couldn't load ${what}`}
      action={
        retry && (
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
