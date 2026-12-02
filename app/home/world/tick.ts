import type Lenis from "lenis";
import { build } from "../opening/build-store";
import { clearRise, curves, pinTime, writeOpeningVars, writeRise } from "../opening/sequence";
import { anchors, measureAnchors } from "./anchors";
import { ring, ringMoving, ringNeedsDraw } from "./ring-state";
import { world, type Zone } from "./store";

/**
 * The world's one clock (webgl tier). The canvas never draws by itself
 * (frameloop "never"): every frame is drawn from here, in the same frame as
 * the scroll that caused it, so the DOM and the 3D never drift apart.
 *  - With Lenis: its "scroll" event (inside Lenis' own rAF, after the window
 *    has scrolled) draws synchronously.
 *  - Without Lenis: a passive scroll listener asks for the next frame.
 *  - One idle loop runs only while something needs frames (needsFrames):
 *    the opening on screen with motion on, anything still settling, Let's
 *    build's ring moving or swaying on screen (every other frame). Nothing
 *    else draws: not a hidden tab, not the footer, not the green with the
 *    ring off screen (one clear frame, then none), not a still page between
 *    scrolls.
 * The opening's CSS variables are written here too, from the same p, so the
 * CSS wave and the pieces riding its crest move in the same frame, and the
 * green is placed behind the wave (the slower wash: sequence.ts, pinTime).
 */

const SETTLE_MS = 2500;
/** The ring's sway stops this long after the last scroll or pointer move (battery). */
const IDLE_MS = 10000;
/** The watchdog: a median frame interval over this, through a 2 s window in the opening, steps quality down. */
const SLOW_MS = 20.5;
let lastInput = 0;
const watch = { last: 0, t0: 0, samples: [] as number[] };
let last = 0;
let drawnAt = -1;
let raf = 0;
let lastZone: Zone | null = null;
let stage: HTMLElement | null = null;
let green: HTMLElement | null = null;
/** The canvas shows nothing (drawn once on the green with the ring off screen): no need to draw again. */
let blank = false;
let lenisRef: Lenis | null = null;
let lastScroll = 0;
let measureTimer = 0;
let lastMeasure = 0;
/** One frame owed (something changed), even when nothing needs a stream of them. */
let pending = false;

export function needsFrames(now: number) {
  if (document.hidden) return false;
  if (world.zone === "end") return false;
  // Let's build's ring fading in or out, or on its way into the Ask card.
  if (ringMoving()) return true;
  if (world.zone === "opening") return now < world.settleUntil || !world.still || !build.awake;
  // On the green only the ring draws: nothing at all while it's off screen.
  if (!ringNeedsDraw(world.scrollY, world.vh)) return false;
  if (now < world.settleUntil) return true;
  // Its sway, until nobody has touched the page for a while (none when still).
  return !world.still && now - lastInput < IDLE_MS;
}

/**
 * Frame-time watchdog (2026-12-01 review: no fallback when frames run slow, and
 * HiDPI screens missed 60 fps through the effects). In the opening, where the
 * glass passes and the effects are, it watches the interval between frames
 * drawn back to back; if the median over 2 s is over SLOW_MS (a 60 Hz screen
 * missing most frames), it steps quality down once: first the post effects go,
 * then the pixel ratio drops to 1. Never back up during the visit.
 */
function watchdog(now: number) {
  if (world.quality <= 0 || !world.warmAt || now - world.warmAt < 1500 || world.zone !== "opening" || document.hidden) {
    watch.last = 0;
    watch.t0 = 0;
    watch.samples.length = 0;
    return;
  }
  if (watch.last && now - watch.last < 100) watch.samples.push(now - watch.last);
  watch.last = now;
  if (!watch.t0) watch.t0 = now;
  if (now - watch.t0 < 2000) return;
  if (watch.samples.length >= 40) {
    const s = watch.samples.slice().sort((a, b) => a - b);
    const median = s[s.length >> 1];
    world.stats.median = +median.toFixed(1);
    if (median > SLOW_MS || world.debug.slow) {
      world.quality -= 1;
      world.stats.quality = world.quality;
      world.setQuality(world.quality);
    }
  }
  watch.samples.length = 0;
  watch.t0 = now;
}

/** Draws one frame: scroll → p → CSS variables → stores → the canvas. */
export function frame(now = performance.now()) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  pending = false;
  world.now = now;
  world.dt = dt;
  if (!world.still && !world.debug.freeze) world.time += dt;
  const sy = window.scrollY;
  if (!lenisRef) world.velocity = sy - lastScroll;
  else world.velocity = lenisRef.velocity;
  lastScroll = sy;
  world.scrollY = sy;
  const o = anchors.opening;
  const span = Math.max(1, o.b - o.t - world.vh);
  const t = pinTime((sy - o.t) / span, span);
  world.p = t.p;
  world.c = curves(t.p, world.still);
  if (stage?.isConnected) writeOpeningVars(stage, world.c);
  writeRise(green, t, true);
  build.scroll = t.p;
  const zone: Zone = t.seq ? "opening" : sy > anchors.root.b - world.vh + 1 ? "end" : "green";
  world.zone = zone;
  world.opaque = zone === "opening";
  // At the footer: one last frame (everything put away), then none.
  if (zone === "end" && lastZone === "end") return;
  lastZone = zone;
  // On the green with the ring off screen the frame would be empty: draw it once, then none.
  const empty = zone !== "opening" && !ringNeedsDraw(sy, world.vh);
  if (empty && blank) {
    world.stats.skipped++;
    return;
  }
  watchdog(now);
  if (world.render) {
    world.render();
    world.stats.frames++;
    drawnAt = performance.now();
    blank = empty;
  }
}

function loop(now: number) {
  raf = 0;
  if (!needsFrames(now) && !pending) return;
  raf = requestAnimationFrame(loop);
  // Lenis' own scroll event already drew this frame (or will, while it glides).
  if (performance.now() - drawnAt < 4 || lenisRef?.isScrolling === "smooth") return;
  // The ring's sway on the green: every other frame (about 30 a second).
  const half = world.zone === "green" && now >= world.settleUntil && !pending;
  if (half && now - last < 33) return;
  frame(now);
}

/** Something changed: draw soon, and keep drawing while it settles. */
export function wake(settle = true) {
  pending = true;
  if (settle) world.settleUntil = performance.now() + SETTLE_MS;
  if (!raf) raf = requestAnimationFrame(loop);
}

export function remeasure() {
  measureAnchors();
  // A new size or layout: the canvas may have been cleared or resized; draw the next frame whatever it holds.
  blank = false;
  lastMeasure = performance.now();
  world.vw = window.innerWidth;
  const view = document.querySelector<HTMLElement>(".hw-world-view");
  world.vh = view?.clientHeight || window.innerHeight;
  wake();
}

export function startWorld(lenis: Lenis | null) {
  lenisRef = lenis;
  stage = document.querySelector(".va-stage");
  green = document.querySelector(".va-green");
  blank = false;
  const q = new URLSearchParams(location.search);
  if (q.has("hwdebug") || import.meta.env.DEV) {
    world.debug.on = true;
    world.debug.freeze = q.get("hwdebug") === "freeze";
    world.debug.noworld = q.get("hwdebug") === "noworld";
    world.debug.slow = q.get("hwdebug") === "slow";
    (window as unknown as { __hwStats: unknown }).__hwStats = world.stats;
    (window as unknown as { __hw: unknown }).__hw = world;
    (window as unknown as { __hwAnchors: unknown }).__hwAnchors = anchors;
    (window as unknown as { __hwBuild: unknown }).__hwBuild = build;
    (window as unknown as { __hwRing: unknown }).__hwRing = ring;
    if (world.debug.noworld) document.documentElement.dataset.hwNoworld = "";
  }
  remeasure();
  last = performance.now();
  lastScroll = window.scrollY;
  world.wake = (settle = true) => wake(settle);
  lastInput = performance.now();

  const onScroll = () => {
    lastInput = performance.now();
    wake();
    // A scroll pause: measure again (cheap when the layout is clean), at most every 2 s.
    clearTimeout(measureTimer);
    measureTimer = window.setTimeout(() => {
      if (performance.now() - lastMeasure > 2000) remeasure();
    }, 300);
  };
  const onLenis = () => {
    frame(performance.now());
    onScroll();
  };
  const onNative = () => {
    if (!raf) raf = requestAnimationFrame(loop);
    onScroll();
  };
  // Any pointer move keeps the ring's sway going (it stops 10 s after the last input).
  const onPointer = () => {
    const was = performance.now() - lastInput >= IDLE_MS;
    lastInput = performance.now();
    if (was) wake(false);
  };
  addEventListener("pointermove", onPointer, { passive: true });
  const offLenis = lenis ? lenis.on("scroll", onLenis) : null;
  if (!lenis) addEventListener("scroll", onNative, { passive: true });

  const ro = new ResizeObserver(() => remeasure());
  for (const s of [".va-green", ".va-opening", ".hw-world-view"]) {
    const el = document.querySelector(s);
    if (el) ro.observe(el);
  }
  addEventListener("resize", remeasure);
  let stopped = false;
  document.fonts?.ready.then(
    () => {
      if (!stopped) remeasure();
    },
    () => undefined,
  );
  const mo = new MutationObserver(() => remeasure());
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-home-paused"] });
  const onVis = () => !document.hidden && wake();
  document.addEventListener("visibilitychange", onVis);
  frame(performance.now());
  wake();

  return () => {
    stopped = true;
    removeEventListener("pointermove", onPointer);
    offLenis?.();
    if (!lenis) removeEventListener("scroll", onNative);
    ro.disconnect();
    mo.disconnect();
    removeEventListener("resize", remeasure);
    document.removeEventListener("visibilitychange", onVis);
    clearTimeout(measureTimer);
    cancelAnimationFrame(raf);
    raf = 0;
    lastZone = null;
    clearRise(green);
    green = null;
    delete document.documentElement.dataset.hwNoworld;
    world.render = null;
    world.wake = () => {};
  };
}
