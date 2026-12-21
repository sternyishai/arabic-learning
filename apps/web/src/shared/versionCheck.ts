// GitHub Pages serves every file with a 10-minute cache, so a browser can keep running an old release
// after a deploy. This asks the server which release is live and, if it is not this one, loads the page
// again at a new URL, which no cache (browser or GitHub's CDN) has a copy of.

async function check() {
  try {
    // ?t= makes a URL no cache has seen; no-store keeps the browser from storing it
    const res = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const { version } = (await res.json()) as { version?: string };
    if (!version || version === __APP_VERSION__) return;
    // Already loaded at ?v=<this version> and still old: stop here rather than reload forever.
    if (new URLSearchParams(location.search).get("v") === version) return;
    location.replace(`${location.pathname}?v=${encodeURIComponent(version)}${location.hash}`);
  } catch {
    // offline or a bad response: keep running what we have
  }
}

export function startVersionCheck() {
  if (import.meta.env.DEV) return; // the dev server has no version.json
  void check();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void check();
  });
}
