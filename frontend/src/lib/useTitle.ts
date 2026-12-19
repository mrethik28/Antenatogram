import { useEffect } from "react";

/** Set the browser tab's title for this page. */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Antenatogram` : "Antenatogram";
  }, [title]);
}
