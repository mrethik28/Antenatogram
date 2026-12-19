import { cn } from "../../lib/cn.ts";
import { initials } from "../../lib/names.ts";

/** Initials in a circle. Decorative: the name is always shown or announced next to it. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800",
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
