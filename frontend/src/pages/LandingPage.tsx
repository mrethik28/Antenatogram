import {
  Activity,
  CalendarCheck2,
  FileText,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router";
import { useAuth } from "../auth/context.ts";
import { SiteFooter } from "../components/layout/AuthLayout.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Logo } from "../components/ui/Logo.tsx";
import { useTitle } from "../lib/useTitle.ts";

const FEATURES = [
  {
    icon: Activity,
    title: "Readings by week",
    text: "Log weight, blood pressure, blood sugar and temperature from your phone, and see them charted against your week of pregnancy.",
  },
  {
    icon: CalendarCheck2,
    title: "Visits and their notes",
    text: "Your doctor books appointments and writes up each visit, so you always know what was said and what's next.",
  },
  {
    icon: FileText,
    title: "Scans and reports in one place",
    text: "Upload reports or photograph them. Your doctor sees the same files, without a folder of printouts.",
  },
];

const PRIVACY = [
  { icon: LockKeyhole, text: "Only you see your records until you invite a doctor." },
  {
    icon: KeyRound,
    text: "Doctors join with a one-time code you give them, and you can remove them any time.",
  },
  { icon: ShieldCheck, text: "You can see every time a doctor opened your records." },
];

/** A small, real-looking summary card: shows what the app does instead of describing it. */
function WeekCard() {
  return (
    <div
      aria-hidden
      className="w-full max-w-sm rounded-lg border border-line bg-surface p-5 shadow-sm shadow-black/5"
    >
      <p className="text-sm font-medium text-ink-muted">Third trimester</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-ink">
        Week 28 <span className="text-lg font-medium text-ink-muted">+ 3 days</span>
      </p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-subtle">
        <div className="h-full w-[70%] rounded-full bg-brand-600" />
      </div>
      <p className="mt-2 text-sm text-ink-muted">Due 13 March · 81 days to go</p>
      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-sm">
        {[
          ["Weight", "65.4 kg"],
          ["BP", "122/70"],
          ["Sugar", "79 mg/dL"],
        ].map(([term, value]) => (
          <div key={term}>
            <dt className="text-ink-muted">{term}</dt>
            <dd className="mt-0.5 font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex items-center gap-2 rounded-md bg-brand-50 px-3 py-2 text-sm text-brand-800">
        <CalendarCheck2 className="size-4 shrink-0" />
        Next visit: Tuesday, 10:30 with Dr. Iyer
      </div>
    </div>
  );
}

export function LandingPage() {
  useTitle("");
  const { session } = useAuth();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Logo />
        <nav aria-label="Account" className="flex items-center gap-2">
          {session ? (
            <Button asChild size="sm">
              <Link to="/app">Open the app</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/register">Sign up</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-16 sm:px-6 md:grid-cols-[1.1fr_1fr] md:pt-16 md:pb-24">
          <div>
            <h1 className="text-4xl font-semibold tracking-tight text-balance text-ink sm:text-5xl">
              Your pregnancy records, in one place you control.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-pretty text-ink-muted">
              Antenatogram keeps your readings, visits, scans and history together, and shares them
              with your doctor only when you say so.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild>
                <Link to="/register">Create a free account</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/login">Log in</Link>
              </Button>
            </div>
          </div>
          <div className="flex justify-center md:justify-end">
            <WeekCard />
          </div>
        </section>

        <section aria-labelledby="features" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 id="features" className="text-2xl font-semibold tracking-tight text-ink">
              What you can do
            </h2>
            <ul className="mt-8 grid gap-8 md:grid-cols-3">
              {FEATURES.map((f) => (
                <li key={f.title}>
                  <f.icon className="size-6 text-brand-700" aria-hidden />
                  <h3 className="mt-3 font-semibold text-ink">{f.title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] text-ink-muted">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="privacy" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-8 md:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 id="privacy" className="text-2xl font-semibold tracking-tight text-ink">
                You decide who sees what
              </h2>
              <p className="mt-2 text-ink-muted">
                Doctors use the same app, with access only to patients who invite them.
              </p>
            </div>
            <ul className="space-y-4">
              {PRIVACY.map((p) => (
                <li key={p.text} className="flex gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                    <p.icon className="size-5" aria-hidden />
                  </span>
                  <p className="pt-1.5 text-ink">{p.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
