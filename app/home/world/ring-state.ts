import type { Vec } from "../sections/loop-math";
import { anchors } from "./anchors";
import { world } from "./store";

/**
 * Let's build's climax.
 * Once the loop has been painted from the visitor's words (or an
 * example, or the default), the painting lifts off its plate into a 3D glass
 * ring in the world behind the page (Ring.tsx), in the same place and the same
 * shape. "Ask for an app" flies it down into the Ask card. This is the plain
 * state both sides share (main bundle; Build.tsx drives it, the canvas draws
 * it), the same pattern as build-store: no React renders.
 *
 *   off → in (fades in 0.6 s) → shown → out (0.25 s, a repaint) → off
 *   shown → flying (1.2 s, with the scroll) → landing (dissolves 0.35 s behind
 *   the card's glass) → gone (until the plate is on screen again) → in
 *
 * Still (reduced motion, Pause motion), no world or narrower than 768 px:
 * it never starts, and the SVG painting shows as it always did.
 */
export type RingState = "off" | "in" | "shown" | "out" | "flying" | "landing" | "gone";

export const ring = {
  state: "off" as RingState,
  /** The numbers the ring is made from, and a counter that changes with them (the canvas rebuilds its tube). */
  v: null as Vec | null,
  key: 0,
  /** A finished painting waiting for the ring to be drawable (the world still loading, a resize, Pause motion). */
  pending: null as Vec | null,
  /** True while Ring.tsx is in the scene. */
  mounted: false,
  /** The painting's plate (data-ring="on" hides the SVG while the ring is up). */
  plate: null as HTMLElement | null,
  /** Where the ring is on screen over its plate (written by the canvas): centre and the 400-unit box's width, px. */
  screen: { x: 0, y: 0, box: 0 },
  /** Where it is on screen right now, in flight too (the card's flash lands here). */
  at: { x: 0, y: 0, box: 0 },
  fly: { t0: 0, x: 0, y: 0, box: 0, onLand: null as null | (() => void) },
};

function set(state: RingState) {
  const was = ring.state;
  ring.state = state;
  world.stats.ring.state = state;
  // in → shown needs one frame, not 2.5 s of them: needsFrames already covers the moving states.
  world.wake(!(was === "in" && state === "shown"));
}

function plateOn(on: boolean) {
  const p = ring.plate;
  if (!p) return;
  if (on) p.dataset.ring = "on";
  else delete p.dataset.ring;
}

/** Whether the ring can show here and now. */
export function ringAvailable() {
  return (
    world.on &&
    ring.mounted &&
    !world.still &&
    world.vw >= 768 &&
    typeof document !== "undefined" &&
    document.documentElement.dataset.homeWorld === "ready"
  );
}

/** The painting is finished: lift it into the ring. False when the ring can't show (the SVG stays). */
export function ringRequest(v: Vec, plate: HTMLElement | null) {
  ring.plate = plate;
  if (!ringAvailable()) {
    // It lifts as soon as it can (Ring.tsx asks every frame).
    ring.pending = v;
    return false;
  }
  ring.pending = null;
  ring.v = v;
  ring.key += 1;
  plateOn(true);
  set("in");
  return true;
}

/** A repaint (or stillness): the ring goes and the SVG is back. `instant` skips the fade. */
export function ringRelease(instant = false) {
  ring.pending = null;
  plateOn(false);
  if (ring.state === "off") return;
  ring.fly.onLand = null;
  set(instant ? "off" : "out");
}

/** "Ask for an app": fly the ring into the Ask card. False when there's no ring to fly. */
export function ringFly(onLand: () => void) {
  if (ring.state !== "shown" && ring.state !== "in") return false;
  if (!ringAvailable()) return false;
  ring.fly = { t0: performance.now(), x: ring.screen.x, y: ring.screen.y, box: ring.screen.box, onLand };
  set("flying");
  return true;
}

let arrive = 0;
/** The ring has reached the card: its glass catches the light for a moment, then the form takes focus. */
export function ringLand() {
  const slab = document.querySelector<HTMLElement>(".c-ask-slab");
  if (slab) {
    // The light lands where the ring does (sections.css: a flash in the glass, the rim catching it).
    const r = slab.getBoundingClientRect();
    slab.style.setProperty("--arrive-x", `${Math.round(ring.at.x - r.left)}px`);
    slab.style.setProperty("--arrive-y", `${Math.round(ring.at.y - r.top)}px`);
    slab.dataset.arrive = "";
    clearTimeout(arrive);
    arrive = window.setTimeout(() => delete slab.dataset.arrive, 900);
  }
  const done = ring.fly.onLand;
  ring.fly.onLand = null;
  set("landing");
  done?.();
}

/** Canvas side: can't be drawn here now (narrow, still): the SVG is back, and the ring returns when it can. */
export function ringSuspend() {
  if (ring.state === "off") return;
  const v = ring.v;
  ringRelease(true);
  ring.pending = v;
}

/**
 * Whether the ring needs the canvas this frame (tick.ts): fading, flying or
 * landing; a painting waiting to lift; or up (or gone into the card) with its
 * plate on screen or about to be. Nothing else on the green draws, so when
 * this is false the green draws nothing at all.
 */
export function ringNeedsDraw(sy: number, vh: number) {
  const s = ring.state;
  if (s === "in" || s === "out" || s === "flying" || s === "landing") return true;
  if (ring.pending && ringAvailable()) return true;
  if (s === "off") return false;
  const p = anchors.build.plate;
  return p.b - sy > -vh * 0.25 && p.t - sy < vh * 1.25;
}

/** Whether the ring moves by itself (anything but up and still on its plate). */
export function ringMoving() {
  const s = ring.state;
  return s === "in" || s === "out" || s === "flying" || s === "landing";
}

/** Canvas side: moves the state on (fades finished, the ring back over its plate). */
export function ringStep(state: RingState) {
  set(state);
}
