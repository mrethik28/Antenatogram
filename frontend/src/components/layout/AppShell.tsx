import { NavLink, Outlet, useLocation } from "react-router";
import { useUser } from "../../auth/context.ts";
import { cn } from "../../lib/cn.ts";
import { Logo, LogoMark } from "../ui/Logo.tsx";
import { AccountMenu } from "./AccountMenu.tsx";
import { NAV } from "./nav.ts";

/**
 * The signed-in layout. Phones: a top bar and a bottom tab bar within thumb reach.
 * Tablets and up: a sidebar.
 */
export function AppShell() {
  const user = useUser();
  const items = NAV[user.role];
  const { pathname } = useLocation();
  const inSection = (item: (typeof items)[number], isActive: boolean) =>
    isActive || (item.also?.some((path) => pathname.startsWith(path)) ?? false);

  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>

      {/* Sidebar, tablet and up */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="px-5 py-5">
          <NavLink to="/app" aria-label="Antenatogram home">
            <Logo />
          </NavLink>
        </div>
        <nav aria-label="Main" className="flex-1 px-3">
          <ul className="space-y-0.5">
            {items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "flex min-h-10 items-center gap-3 rounded-md px-3 text-[0.9375rem] font-medium transition-colors",
                      inSection(item, isActive)
                        ? "bg-brand-50 text-brand-800"
                        : "text-ink-muted hover:bg-subtle hover:text-ink",
                    )
                  }
                >
                  <item.icon className="size-5" aria-hidden />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-line p-3">
          <AccountMenu />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Top bar, phones */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/95 px-4 backdrop-blur md:hidden">
          <NavLink
            to="/app"
            className="flex min-h-11 items-center gap-2"
            aria-label="Antenatogram home"
          >
            <LogoMark className="size-7" />
            <span className="font-semibold tracking-tight">Antenatogram</span>
          </NavLink>
          <AccountMenu compact />
        </header>

        <main
          id="main"
          tabIndex={-1}
          className={cn(
            "mx-auto w-full max-w-5xl px-4 py-6 outline-none sm:px-6 md:py-8 lg:px-8",
            // Room for the bottom tab bar on phones.
            items.length > 1 && "pb-28 md:pb-8",
          )}
        >
          <Outlet />
        </main>
      </div>

      {/* Bottom tab bar, phones */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="flex">
          {items.map((item) => (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-medium",
                    inSection(item, isActive) ? "text-brand-700" : "text-ink-muted",
                  )
                }
              >
                <item.icon className="size-5" aria-hidden />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
