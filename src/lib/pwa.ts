// The ONLY place that registers the app service worker (/sw.js, built by vite-plugin-pwa).
// It never registers in dev, inside iframes (Lovable editor) or on Lovable preview hosts,
// and cleans up any stale /sw.js registration there. `?sw=off` acts as a kill switch.

const PROJECT_ID = "298c17d5-5571-4e4d-bbcd-8ebd450b380e";
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const LOVABLE_PREVIEW_DOMAINS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const BLOCKED_ROOTS = ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"];

export function isServiceWorkerBlocked(hostname: string, search: string, inIframe: boolean, isProd: boolean): boolean {
  const host = hostname.toLowerCase();
  if (!isProd || inIframe) return true;
  if (new URLSearchParams(search).get("sw") === "off") return true;
  for (const domain of LOVABLE_PREVIEW_DOMAINS) {
    if (!host.endsWith(domain)) continue;
    const label = host.slice(0, -domain.length);
    if (label.includes(".")) continue;
    if (PREVIEW_LABEL.test(label)) return true;
    if (label === `project--${PROJECT_ID}-dev`) return true;
  }
  return BLOCKED_ROOTS.some((root) => host === root || host.endsWith(`.${root}`));
}

async function unregisterAppWorkers() {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.allSettled(
    regs
      .filter((reg) => {
        const url = (reg.active ?? reg.waiting ?? reg.installing)?.scriptURL;
        return url ? new URL(url).pathname === "/sw.js" : false;
      })
      .map((reg) => reg.unregister()),
  );
}

export function setupServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  let inIframe = true;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }
  const blocked = isServiceWorkerBlocked(
    window.location.hostname,
    window.location.search,
    inIframe,
    import.meta.env.PROD,
  );
  if (blocked) {
    void unregisterAppWorkers().catch(() => {});
    return;
  }
  void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
}
