import { useSyncExternalStore } from "react";

/**
 * The home page's one store of visitor preferences: Hide cursors, Pause
 * motion, whether the opening build has played, and a counter that "Replay
 * the build" bumps. Remembered in localStorage (wrapped: blocked storage just
 * means it isn't remembered). Reduced motion counts as paused.
 *
 * While the home page is mounted, the same facts are mirrored on <html> as
 * one set of data attributes (see syncHtml): data-home, data-home-agents,
 * data-home-paused, plus data-home-zone and data-home-build (set by Home and
 * the opening).
 */
const KEYS = { agents: "logrthm:home:cursors-hidden", paused: "logrthm:home:paused", built: "logrthm:home:built" } as const;

type Prefs = { agentsHidden: boolean; paused: boolean; reduced: boolean; replay: number };

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* not remembered */
  }
}

let state: Prefs = { agentsHidden: false, paused: false, reduced: false, replay: 0 };
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  state = { agentsHidden: read(KEYS.agents) === "1", paused: read(KEYS.paused) === "1", reduced: mq.matches, replay: 0 };
  mq.addEventListener("change", () => {
    state = { ...state, reduced: mq.matches };
    emit();
  });
}

export function subscribePrefs(l: () => void) {
  start();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

const SERVER: Prefs = { agentsHidden: false, paused: false, reduced: false, replay: 0 };
export function usePrefs(): Prefs {
  return useSyncExternalStore(
    subscribePrefs,
    () => {
      start();
      return state;
    },
    () => SERVER,
  );
}
export function getPrefs() {
  start();
  return state;
}
/** Motion is still: reduced motion or Pause motion. The one place the page asks (outside render). */
export const isStill = () => getPrefs().reduced || getPrefs().paused;
/** The same, in render. */
export function useStill() {
  const p = usePrefs();
  return p.reduced || p.paused;
}

export function setAgentsHidden(on: boolean) {
  start();
  state = { ...state, agentsHidden: on };
  write(KEYS.agents, on ? "1" : null);
  emit();
}
export function setPaused(on: boolean) {
  start();
  state = { ...state, paused: on };
  write(KEYS.paused, on ? "1" : null);
  emit();
}
/** "Replay the build": the opening and every section's cursors play again. */
export function requestReplay() {
  start();
  state = { ...state, replay: state.replay + 1 };
  emit();
}

export const buildPlayed = () => read(KEYS.built) === "1";
export const markBuildPlayed = () => write(KEYS.built, "1");
export const forgetBuild = () => write(KEYS.built, null);

/** Mirrors the preferences on <html> while the home page is mounted. Returns the cleanup. */
export function syncHtml() {
  const d = document.documentElement;
  const apply = () => {
    const p = getPrefs();
    if (p.agentsHidden) d.dataset.homeAgents = "off";
    else delete d.dataset.homeAgents;
    if (p.paused) d.dataset.homePaused = "";
    else delete d.dataset.homePaused;
  };
  apply();
  const off = subscribePrefs(apply);
  return () => {
    off();
    delete d.dataset.homeAgents;
    delete d.dataset.homePaused;
  };
}

/**
 * Runs before the opening paints (an inline script in the page): a return
 * visit, reduced motion or a remembered "Pause motion" shows the finished
 * opening at once, with no draft frame. `?replay` forces the build.
 */
export const BUILD_DONE_SCRIPT = `(function(){try{var q=location.search.indexOf("replay")>-1;if(!q&&(localStorage.getItem("${KEYS.built}")==="1"||matchMedia("(prefers-reduced-motion: reduce)").matches))document.documentElement.dataset.homeBuild="done"}catch(e){}})()`;

/** Scroll progress through an element: 0 when its top meets the viewport's top, 1 when its bottom meets the viewport's bottom. Calls back every frame it changes. */
export function trackProgress(el: HTMLElement, cb: (p: number) => void, mode: "pin" | "pass" = "pin") {
  let raf = 0;
  let last = -1;
  let on = false;
  const measure = () => {
    const r = el.getBoundingClientRect();
    const vh = innerHeight;
    const p = mode === "pin" ? -r.top / Math.max(1, r.height - vh) : (vh - r.top) / (r.height + vh);
    const c = Math.min(1, Math.max(0, p));
    if (Math.abs(c - last) > 0.0005) {
      last = c;
      cb(c);
    }
  };
  const tick = () => {
    measure();
    if (on) raf = requestAnimationFrame(tick);
  };
  // Only polls while the element is on screen; one last read when it leaves.
  const io = new IntersectionObserver(([e]) => {
    on = e.isIntersecting;
    cancelAnimationFrame(raf);
    if (on) raf = requestAnimationFrame(tick);
    else measure();
  });
  io.observe(el);
  measure();
  return () => {
    on = false;
    io.disconnect();
    cancelAnimationFrame(raf);
  };
}

/** A token's value as the page has it now (it flips with the theme). */
export function token(name: string, el: Element = document.documentElement) {
  return getComputedStyle(el).getPropertyValue(name).trim();
}
