import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";

type Tone = "info" | "success" | "warning" | "danger";

const tones: Record<Tone, { box: string; icon: typeof Info }> = {
  info: { box: "border-brand-200 bg-info-bg text-info", icon: Info },
  success: { box: "border-[#b6e2c6] bg-success-bg text-success", icon: CheckCircle2 },
  warning: { box: "border-[#f0d7a8] bg-warning-bg text-warning", icon: AlertTriangle },
  danger: { box: "border-[#f6c9c3] bg-danger-bg text-danger", icon: XCircle },
};

/** A message with an icon and text, so its meaning never rests on colour alone. */
export function Alert({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const { box, icon: Icon } = tones[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-md border p-3 text-sm", box, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-ink [&_a]:font-medium [&_a]:underline">{children}</div>}
      </div>
    </div>
  );
}
