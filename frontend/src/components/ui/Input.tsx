import { Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes, type Ref } from "react";
import { cn } from "../../lib/cn.ts";

const inputClasses = cn(
  // 16px text stops iOS zooming into the field.
  "block min-h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-base text-ink",
  "placeholder:text-ink-faint",
  "focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/25",
  "aria-invalid:border-danger aria-invalid:focus:ring-danger/25",
  "disabled:bg-subtle disabled:text-ink-muted",
);

type InputProps = InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> };

export function Input({ className, ...props }: InputProps) {
  return <input className={cn(inputClasses, className)} {...props} />;
}

/** A password input with a button to show what's been typed. */
export function PasswordInput({ className, ...props }: Omit<InputProps, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        className={cn(inputClasses, "pr-12", className)}
        autoCapitalize="none"
        spellCheck={false}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-ink-muted hover:text-ink"
      >
        {visible ? (
          <EyeOff className="size-5" aria-hidden />
        ) : (
          <Eye className="size-5" aria-hidden />
        )}
      </button>
    </div>
  );
}
