/**
 * Which rendering tier a visitor gets. Decided once per session on the client.
 *  - "webgl":  desktop-class device that can run the painted 3D scene at 60 fps
 *  - "static": phones, tablets, low memory, data saver, reduced motion, no WebGL2.
 *              Gets the SVG loop and CSS motion only (fast LCP, no three.js download).
 */
export type Tier = "webgl" | "static";

const KEY = "logrthm:tier";

/** sessionStorage throws when site data is blocked; the site works without it. */
export function safeGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
export function safeSet(key: string, value: string) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Blocked storage: the choice just isn't remembered.
  }
}

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function detectTier(): Tier {
  if (typeof window === "undefined") return "static";
  // Reduced motion wins over everything, including a cached or forced tier.
  if (prefersReducedMotion()) return "static";
  const forced = new URLSearchParams(window.location.search).get("tier");
  if (forced === "webgl" || forced === "static") return forced;
  const cached = safeGet(KEY);
  if (cached === "webgl" || cached === "static") return cached;

  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = window.matchMedia("(max-width: 1023px)").matches;
  const lowMemory = typeof nav.deviceMemory === "number" && nav.deviceMemory < 4;
  const saveData = nav.connection?.saveData === true;
  let webgl2 = false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    webgl2 = !!gl;
    // Free the probe's context right away (browsers cap live contexts).
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    // No WebGL at all: stays static.
  }
  const tier: Tier = !webgl2 || saveData || lowMemory || (coarse && small) ? "static" : "webgl";
  safeSet(KEY, tier);
  return tier;
}

/**
 * Called when the GPU struggles or the context is lost: drop to static for the session.
 * Not on the dev server: there a half-saved edit can break the 3D for a moment, and the
 * tab would stay flat through every reload after it (the page still falls back this time).
 */
export function demoteTier() {
  if (typeof window !== "undefined" && !import.meta.env.DEV) safeSet(KEY, "static");
}
