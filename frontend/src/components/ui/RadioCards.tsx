import type { LucideIcon } from "lucide-react";
import { useId } from "react";
import { cn } from "../../lib/cn.ts";

interface Option<T extends string> {
  value: T;
  label: string;
  description: string;
  icon: LucideIcon;
}

/** A choice between a few options, shown as large tappable cards. A real radio group underneath. */
export function RadioCards<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  name: string;
  options: Option<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  error?: string;
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1.5 text-sm font-medium text-ink">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                "flex cursor-pointer gap-3 rounded-md border bg-surface p-3 transition-colors",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600",
                checked ? "border-brand-600 bg-brand-50" : "border-line-strong hover:bg-subtle",
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <option.icon
                className={cn(
                  "mt-0.5 size-5 shrink-0",
                  checked ? "text-brand-700" : "text-ink-muted",
                )}
                aria-hidden
              />
              <span>
                <span className="block font-medium text-ink">{option.label}</span>
                <span className="block text-sm text-ink-muted">{option.description}</span>
              </span>
            </label>
          );
        })}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
