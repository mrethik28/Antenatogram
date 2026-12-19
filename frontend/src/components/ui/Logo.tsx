import { cn } from "../../lib/cn.ts";

/** The mark: a curve cradling a small circle. Decorative; pair it with the name. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-brand-700" />
      <path
        d="M9 21.5c0-4.7 3.1-9.5 7-9.5s7 4.8 7 9.5"
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="16" cy="9" r="2.6" className="fill-coral-300" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight text-ink">Antenatogram</span>
    </span>
  );
}
