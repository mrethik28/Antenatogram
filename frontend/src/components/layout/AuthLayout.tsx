import { Link, Outlet } from "react-router";
import { Logo } from "../ui/Logo.tsx";

/** Log-in, sign-up and email-link pages: one focused card. */
export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="px-4 pt-6 pb-2 sm:px-6 sm:pt-10">
        <Link
          to="/"
          className="mx-auto flex min-h-11 w-fit items-center"
          aria-label="Antenatogram home"
        >
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-6 sm:px-6 sm:py-10">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-line bg-surface px-5 py-6 sm:px-8 sm:py-8">
      <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
      {description && <p className="mt-1.5 text-[0.9375rem] text-ink-muted">{description}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="px-4 py-6 text-center text-xs text-ink-faint sm:px-6">
      A demo project. Don&apos;t use it for real medical decisions or store real health data in it.
    </footer>
  );
}
