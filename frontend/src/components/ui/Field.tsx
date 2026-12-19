import { AlertCircle } from "lucide-react";
import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";

interface FieldProps {
  label: ReactNode;
  /** Shown under the label until there's an error. */
  hint?: ReactNode;
  error?: string;
  /** The single input, select or textarea this field labels. */
  children: ReactElement<Record<string, unknown>>;
  className?: string;
}

/**
 * A label, an input, and its hint or error, wired together for screen readers:
 * the label names the input, and the hint or error is its description.
 */
export function Field({ label, hint, error, children, className }: FieldProps) {
  const id = useId();
  const inputId = (children.props.id as string | undefined) ?? id;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const input = isValidElement(children)
    ? cloneElement(children, {
        id: inputId,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
      })
    : children;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {input}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
