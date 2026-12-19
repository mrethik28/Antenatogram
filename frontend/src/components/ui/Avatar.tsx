import { cn } from "../../lib/cn.ts";
import { initials } from "../../lib/names.ts";

/**
 * Initials in a circle, like a profile picture. Decorative: the name is always shown or
 * announced next to it. The letters are drawn by CSS rather than written as text, so they
 * aren't mistaken for the visible label of a button that contains them.
 */
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800",
        "before:content-[attr(data-initials)]",
        className,
      )}
      data-initials={initials(name)}
      aria-hidden
    />
  );
}
