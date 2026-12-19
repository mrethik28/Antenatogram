import { Compass, TriangleAlert } from "lucide-react";
import { Link, isRouteErrorResponse, useRouteError } from "react-router";
import { Button } from "../components/ui/Button.tsx";
import { EmptyState } from "../components/ui/Feedback.tsx";
import { Logo } from "../components/ui/Logo.tsx";
import { useTitle } from "../lib/useTitle.ts";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4">
      <header className="mb-6">
        <Link to="/" aria-label="Antenatogram home" className="flex min-h-11 items-center">
          <Logo />
        </Link>
      </header>
      <main className="w-full max-w-md rounded-lg border border-line bg-surface">{children}</main>
    </div>
  );
}

export function NotFoundPage() {
  useTitle("Page not found");
  return (
    <Frame>
      <EmptyState
        icon={Compass}
        headingLevel="h1"
        title="We couldn't find that page"
        action={
          <Button asChild>
            <Link to="/">Go to the home page</Link>
          </Button>
        }
      >
        The link may be old, or the address mistyped.
      </EmptyState>
    </Frame>
  );
}

/** Shown when a page crashes, instead of a blank screen. */
export function RouteErrorPage() {
  const error = useRouteError();
  useTitle("Something went wrong");
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  return (
    <Frame>
      <EmptyState
        icon={TriangleAlert}
        headingLevel="h1"
        title="Something went wrong"
        action={<Button onClick={() => window.location.reload()}>Reload the page</Button>}
      >
        This page hit an unexpected problem. Reloading usually fixes it.
      </EmptyState>
    </Frame>
  );
}
