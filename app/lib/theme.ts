import { useSyncExternalStore } from "react";
import { prefersReducedMotion } from "./device";

/**
 * Light and dark: the theme follows the device until the
 * visitor picks one with the switch in the header; the pick is remembered.
 * The tokens flip under html[data-theme="light"] (tokens.css).
 */
export type Theme = "light" | "dark";
export const THEME_KEY = "logrthm:theme";

/** Runs in <head> before first paint, so the page never flashes the wrong theme. */
export const THEME_SCRIPT = `(function(){var t=null;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t})()`;

function read(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  // With no pick of their own, a visitor's device switching themes switches the site.
  const mq = matchMedia("(prefers-color-scheme: light)");
  const onSystem = () => {
    if (stored()) return;
    document.documentElement.dataset.theme = mq.matches ? "light" : "dark";
  };
  mq.addEventListener("change", onSystem);
  return () => {
    mo.disconnect();
    mq.removeEventListener("change", onSystem);
  };
}

function stored(): Theme | null {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

export function useTheme(): Theme {
  // The prerender can't know; "dark" matches the server HTML until hydration reads the real one.
  return useSyncExternalStore(subscribe, read, () => "dark");
}

/**
 * Switch themes from a point on screen (the switch itself). The new theme
 * grows out of that point in a circle while the old page sinks back and
 * softens, so it reads as one surface replacing another, not a wipe.
 * Without View Transitions, or with reduced motion, it changes at once.
 */
export function setTheme(next: Theme, from?: { x: number; y: number }) {
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* private mode: the pick lasts this page only */
  }
  const root = document.documentElement;
  const apply = () => {
    root.dataset.theme = next;
  };
  const vt = (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }).startViewTransition;
  if (!vt || prefersReducedMotion() || !from) {
    apply();
    return;
  }
  root.dataset.themeSwitching = "";
  const t = vt.call(document, apply);
  const r = Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y));
  t.ready
    .then(() => {
      const ease = "cubic-bezier(0.22, 1, 0.36, 1)";
      root.animate(
        { clipPath: [`circle(0px at ${from.x}px ${from.y}px)`, `circle(${r}px at ${from.x}px ${from.y}px)`] },
        { duration: 820, easing: ease, pseudoElement: "::view-transition-new(root)" },
      );
      const old = root.animate(
        { transform: ["scale(1)", "scale(0.965)"], filter: ["blur(0px) brightness(1)", "blur(6px) brightness(0.85)"] },
        { duration: 820, easing: ease, pseudoElement: "::view-transition-old(root)" },
      );
      return old.finished;
    })
    .catch(() => undefined)
    .finally(() => {
      delete root.dataset.themeSwitching;
    });
}
