import { riseOf } from "../opening/sequence";

/**
 * Where the page's content is, in DOCUMENT px (rect + scrollY at the time it
 * was measured), so the world can place things beside it every frame with no
 * layout reads: a rect on screen is its cached offset minus scrollY.
 * Re-measured only when the layout can have changed (tick.ts: resize
 * observers, fonts, the theme, a scroll pause).
 */
export type Box = { l: number; t: number; r: number; b: number };

const EMPTY: Box = { l: 0, t: 0, r: 0, b: 0 };
const box = (): Box => ({ ...EMPTY });

export const anchors = {
  valid: false,
  root: box(),
  opening: box(),
  /** The opening's title, relative to its (pinned, screen-sized) stage: where it sits on screen while pinned. */
  title: box(),
  /** Let's build's painting (the ring lifts off it). */
  build: { plate: box() },
  /** The Ask card (the ring flies into it). */
  ask: { slab: box() },
};

const range = typeof document !== "undefined" ? document.createRange() : null;

function rectOf(el: Element | null | undefined, sy: number): Box {
  if (!el) return box();
  const r = el.getBoundingClientRect();
  return { l: r.left, t: r.top + sy, r: r.right, b: r.bottom + sy };
}

/** The box of an element's words (a block h1 is as wide as its column; its words often aren't). */
function textOf(el: Element, sy: number): Box | null {
  if (!range) return null;
  range.selectNodeContents(el);
  const r = range.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  return { l: r.left, t: r.top + sy, r: r.right, b: r.bottom + sy };
}

export function measureAnchors() {
  const sy = window.scrollY;
  const q = (s: string) => document.querySelector(s);
  // While the green rises behind the wave its sections are moved up (opening/sequence.ts,
  // writeRise): what's in it is measured where the page lays it out.
  const rise = riseOf(q(".va-green"));
  const inGreen = (el: Element | null): Box => {
    const b = rectOf(el, sy);
    return { l: b.l, t: b.t - rise, r: b.r, b: b.b - rise };
  };
  anchors.root = rectOf(q(".home-root"), sy);
  anchors.opening = rectOf(q(".va-opening"), sy);
  const stage = q(".va-stage")?.getBoundingClientRect();
  const title = textOf(q("#home-title") ?? document.body, 0);
  anchors.title = stage && title ? { l: title.l - stage.left, t: title.t - stage.top, r: title.r - stage.left, b: title.b - stage.top } : box();
  anchors.build.plate = inGreen(q("#lets-build .b-plate"));
  anchors.ask.slab = inGreen(q(".c-ask-slab"));
  anchors.valid = !!stage;
}
