import { CheckCircle2 } from "lucide-react";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { ToastContext } from "../../lib/toast.ts";

/**
 * Confirmations after an action. The region is always in the page and polite, so screen
 * readers announce each message without interrupting. Above the tab bar on phones.
 */
export function Toaster({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<{ text: string; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback((text: string) => {
    clearTimeout(timer.current);
    setMessage({ text, id: Date.now() });
    timer.current = setTimeout(() => setMessage(null), 4000);
  }, []);
  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext value={api}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 md:bottom-6"
      >
        {message && (
          <p
            key={message.id}
            className="flex items-center gap-2 rounded-md bg-ink px-4 py-3 text-sm font-medium text-white shadow-lg shadow-black/10"
          >
            <CheckCircle2 className="size-4 text-brand-200" aria-hidden />
            {message.text}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
