import { useSearchParams } from "react-router";

/**
 * The active tab, kept in the URL (?tab=…) so a reload or a shared link opens the same tab.
 * Switching tabs replaces the history entry, so Back leaves the page instead of stepping tabs.
 */
export function useTabParam<T extends string>(allowed: readonly T[], fallback: T, name = "tab") {
  const [params, setParams] = useSearchParams();
  const raw = params.get(name);
  const value = (allowed as readonly string[]).includes(raw ?? "") ? (raw as T) : fallback;
  const setValue = (next: string) =>
    setParams(
      (p) => {
        p.set(name, next);
        // Other tabs' sub-state (e.g. a reading type) doesn't carry over.
        if (name === "tab") p.delete("type");
        return p;
      },
      { replace: true },
    );
  return [value, setValue] as const;
}
