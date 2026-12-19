import { Spinner } from "../ui/Feedback.tsx";
import { LogoMark } from "../ui/Logo.tsx";

export function FullPageSpinner() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <LogoMark className="size-10" />
      <Spinner label="Loading Antenatogram" />
    </div>
  );
}
