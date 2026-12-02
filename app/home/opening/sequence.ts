/**
 * The opening's scroll sequence as pure functions of p (0..1 through the
 * sequence; pinTime() turns the pin's scroll into p). A's order:
 * the logo turns away, the glass slowly becomes plain ink, the green wash goes
 * over the title. The shatter (2026-12-01) is
 * the end of the turn: the logo breaks once it is nearly side-on, its pieces
 * come through the glass while it goes plain ink behind them, pool at the
 * bottom edge and ride the wave's crest in. Everything is a function of p, so
 * scrolling back puts the logo together again exactly.
 *
 * One writer for the stage's CSS variables on both tiers: the world's scroll
 * clock (webgl tier, home/world/tick.ts) or trackProgress (static tier).
 */

/**
 * Where the scroll sequence ends inside A's pin (the rest of it was the green
 * rising: .va-pinned + .va-green). Everything here is written against A's pin;
 * pinTime() plays the longer pin through it.
 */
const SEQ_END = 0.7;

const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/*
 * The slower wash (2026-12-01).
 * A's timeline is unchanged (curves() below, and the green
 * rising behind the wave); the pin is longer and plays it at a speed that
 * depends on where it is: as written through the turn, the break and the ink;
 * SLOW times slower while the wave goes over the title (about twice the
 * scroll); then, once it has covered the title, easing back to the page's own
 * pace, so the green's words don't crawl and nothing jolts when the pin lets go.
 */
const SLOW = 2.2;
/** A's p where the slow-down eases in, is full, starts to ease out, and is gone. */
const IN_FROM = 0.52;
const IN_TO = 0.62;
const OUT_FROM = 0.95;
const OUT_TO = 1.15;
/** The end of A's pin, in p: the green has risen. */
const P_END = 1 / SEQ_END;
/** From here (A's raw progress) the green can be on screen: its sections are placed by the timeline. */
const RISE_FROM = 0.45;

/** How many times slower than written A's timeline plays at p. */
function slowAt(p: number) {
  if (p <= IN_FROM) return 1;
  if (p < IN_TO) return 1 + (SLOW - 1) * smooth(p, IN_FROM, IN_TO);
  if (p <= OUT_FROM) return SLOW;
  if (p < OUT_TO) return SLOW - (SLOW - 1) * smooth(p, OUT_FROM, OUT_TO);
  return 1;
}

/** Scroll needed to reach A's p (p units: A's pin span × SEQ_END = 1), at P_END / N steps. */
const N = 2048;
const X = new Float64Array(N + 1);
for (let i = 1; i <= N; i++) {
  const a = ((i - 1) / N) * P_END;
  const b = (i / N) * P_END;
  X[i] = X[i - 1] + ((slowAt(a) + slowAt(b)) / 2) * (b - a);
}
const TOTAL = X[N];

/** The pin's scroll span over A's, to 3 places: opening.css's --pin-stretch must be this number (a check compares them). */
const STRETCH = Math.round(TOTAL * SEQ_END * 1000) / 1000;

/** A's p at scroll x (p units). */
function pAt(x: number) {
  if (x <= 0) return 0;
  if (x >= TOTAL) return P_END;
  let lo = 0;
  let hi = N;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (X[m] <= x) lo = m;
    else hi = m;
  }
  return ((lo + (x - X[lo]) / (X[hi] - X[lo])) / N) * P_END;
}

export type PinTime = {
  /** 0..1 through the sequence. */
  p: number;
  /** Still in the sequence (the world draws the opening); false once the green rises over the finished wave. */
  seq: boolean;
  /** Where A's timeline has the green, px from where the page lays it out (≤ 0; 0 at the pin's end). */
  rise: number;
  /** The green can be on screen and is placed by the timeline (writeRise). */
  rising: boolean;
};

/**
 * The longer pin, read through A's: raw is 0..1 through the pin as it is
 * (scroll ÷ (its height − the screen)), span that scroll in px. The green
 * section is laid out where the longer pin ends, so while it rises its
 * sections are lifted (rise) to where A's timeline has them: they come in
 * behind the crest at the wash's pace and land exactly where the page has
 * them as the pin ends.
 */
export function pinTime(raw: number, span: number): PinTime {
  const r = Math.min(1, Math.max(0, raw));
  const pa = pAt(r * TOTAL);
  const ua = pa * SEQ_END;
  const rise = r >= 1 ? 0 : Math.min(0, (span / STRETCH) * (1 - ua) - span * (1 - r));
  return { p: Math.min(1, pa), seq: pa < 1, rise, rising: r < 1 && ua > RISE_FROM };
}

const applied = new WeakMap<HTMLElement, number>();

/**
 * Puts the green where the timeline has it while it rises: inline translates
 * on what moves, never a custom property on .va-green (every section under it
 * restyled each frame: measured 4–5× slower frames on a phone). `children`
 * (the world): .va-green's children, its paint among them (.va-green must stay
 * non-stacking); otherwise (the flat tier) .va-green itself.
 */
export function writeRise(green: HTMLElement | null | undefined, t: PinTime, children: boolean) {
  if (!green) return;
  const y = t.rising && t.rise < -0.25 ? Math.round(t.rise * 10) / 10 : 0;
  if ((applied.get(green) ?? 0) === y) return;
  applied.set(green, y);
  const v = y ? `0 ${y}px` : "";
  if (children) for (const el of green.children) (el as HTMLElement).style.translate = v;
  else green.style.translate = v;
  // Presence only (checks and anchors read it), set once each way.
  if (y && !green.hasAttribute("data-rise")) green.dataset.rise = "";
  else if (!y && green.hasAttribute("data-rise")) delete green.dataset.rise;
}

/** Takes the green back to where the page lays it out (the writer stopping). */
export function clearRise(green: HTMLElement | null | undefined) {
  if (!green) return;
  applied.delete(green);
  green.style.translate = "";
  for (const el of green.children) (el as HTMLElement).style.translate = "";
  delete green.dataset.rise;
}

/** The rise applied right now, px (≤ 0), so measurements can take it out. */
export function riseOf(green: Element | null | undefined) {
  return green instanceof HTMLElement ? (applied.get(green) ?? 0) : 0;
}

export type Curves = {
  turn: number;
  ink: number;
  wave: number;
  lift: number;
  /** 0..1 the logo cracks (the end of "turns away"). */
  brk: number;
  /** 0..1 the pieces pour down (each piece has its own delay inside it). */
  pour: number;
  /** 0..1 the flat (SVG) pieces spring apart. */
  shatter: number;
};

export function curves(p: number, still = false): Curves {
  return {
    turn: smooth(p, 0.02, 0.34),
    ink: smooth(p, 0.26, 0.56),
    wave: smooth(p, 0.5, 1),
    lift: smooth(p, 0.6, 0.98),
    // Pause motion / reduced motion: no shatter; the logo turns and the ink covers it, as before.
    brk: still ? 0 : smooth(p, 0.29, 0.33),
    pour: still ? 0 : smooth(p, 0.3, 0.86),
    shatter: still ? 0 : smooth(p, 0.29, 0.42),
  };
}

/** The wave's crest line, px from the top of the stage (.va-wave: translateY(100svh + 10px − wave × (100svh + 430px)), crest mid-line at y 70 of its 120). */
export const crestPx = (wave: number, vh: number) => vh + 10 - wave * (vh + 430) + 70;

const last = new WeakMap<HTMLElement, Record<string, string>>();

/** Writes --turn, --ink, --wave, --lift, --shatter, --pour and --broke on the stage (only what changed). */
export function writeOpeningVars(stage: HTMLElement, c: Curves) {
  let prev = last.get(stage);
  if (!prev) last.set(stage, (prev = {}));
  const set = (k: string, v: string) => {
    if (prev[k] === v) return;
    prev[k] = v;
    stage.style.setProperty(k, v);
  };
  set("--turn", c.turn.toFixed(4));
  set("--ink", c.ink.toFixed(4));
  set("--wave", c.wave.toFixed(4));
  set("--lift", c.lift.toFixed(4));
  set("--shatter", c.shatter.toFixed(4));
  set("--pour", c.pour.toFixed(4));
  set("--broke", c.brk > 0 ? "1" : "0");
  // All ink: the CSS sheen over the glass is invisible from here on (opening.css pauses it).
  const inked = c.ink >= 0.999;
  if (inked !== (prev.inked === "1")) {
    prev.inked = inked ? "1" : "0";
    if (inked) stage.dataset.inked = "";
    else delete stage.dataset.inked;
  }
}
