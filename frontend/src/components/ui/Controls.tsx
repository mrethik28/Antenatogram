import { ChevronDown } from "lucide-react";
import type { Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn.ts";

const base = cn(
  "block w-full rounded-md border border-line-strong bg-surface text-base text-ink",
  "focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/25",
  "aria-invalid:border-danger aria-invalid:focus:ring-danger/25",
  "disabled:bg-subtle disabled:text-ink-muted",
);

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { ref?: Ref<HTMLSelectElement> };

/** A native select: the phone's own picker, and accessible for free. */
export function Select({ className, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select className={cn(base, "min-h-11 appearance-none pr-10 pl-3", className)} {...props}>
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted"
        aria-hidden
      />
    </div>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  ref?: Ref<HTMLTextAreaElement>;
};

export function Textarea({ className, rows = 3, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      className={cn(base, "px-3 py-2.5 placeholder:text-ink-faint", className)}
      {...props}
    />
  );
}
