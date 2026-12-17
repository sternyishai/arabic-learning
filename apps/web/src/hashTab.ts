import { useEffect, useState } from "react";

// The open tab lives in the URL hash (#/progress), so a reload reopens it and the browser's
// Back / Forward move between tabs. A hash, not a path: GitHub Pages serves only real files,
// so /arabic-learning/progress would be a 404 on reload, while #/progress never reaches the server.

export function tabFromHash<T extends string>(hash: string, tabs: readonly T[], fallback: T): T {
  const id = hash.replace(/^#\/?/, "");
  return tabs.find((t) => t === id) ?? fallback;
}

// `tabs` must be a constant (defined outside the component).
export function useHashTab<T extends string>(tabs: readonly T[], fallback: T): [T, (tab: T) => void] {
  const [tab, setTab] = useState(() => tabFromHash(window.location.hash, tabs, fallback));
  useEffect(() => {
    const onHashChange = () => setTab(tabFromHash(window.location.hash, tabs, fallback));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [tabs, fallback]);
  // Setting the hash adds a history entry and fires hashchange, which updates the state.
  const open = (next: T) => {
    window.location.hash = `/${next}`;
  };
  return [tab, open];
}
