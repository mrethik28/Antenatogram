import { Outlet, useNavigation } from "react-router";

/** Every page sits in here: shows a thin bar along the top while the next page loads. */
export function RootLayout() {
  const loading = useNavigation().state !== "idle";
  return (
    <>
      <div
        role="progressbar"
        aria-label="Loading page"
        aria-hidden={!loading}
        className={`fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden transition-opacity duration-200 ${
          loading ? "opacity-100 delay-150" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="h-full w-1/3 animate-[progress_1.1s_ease-in-out_infinite] bg-brand-600" />
      </div>
      <Outlet />
    </>
  );
}
