import { curves, type Curves } from "../opening/sequence";

/**
 * The persistent world's state (one 3D scene behind the whole home page,
 * 2026-12-01). Plain object on purpose, the same pattern as build-store: the
 * scroll clock (tick.ts) writes it, the canvas reads it every frame, nothing
 * here re-renders React.
 */
export type Zone = "opening" | "green" | "end";
export type WorldColors = {
  /** The page's ink (the opening's glass turns into it). */
  ink: string;
  paper: string;
  lime: string;
  lime2: string;
  green: string;
  /** The haze behind the opening's prisms. */
  glow: string;
  light: boolean;
};

export const world = {
  /** True while the world canvas is mounted (webgl tier). */
  on: false,
  /** Reduced motion or Pause motion. */
  still: false,
  zone: "opening" as Zone,
  /** The canvas is cleared to opaque ink (the opening) or transparent (the green). */
  opaque: true,
  vw: 1440,
  vh: 900,
  scrollY: 0,
  /** Lenis' velocity (px per frame), or the scroll delta without Lenis. */
  velocity: 0,
  /** Opening sequence progress 0..1. */
  p: 0,
  c: curves(0) as Curves,
  /** World clock, seconds: stops while still and with ?hwdebug=freeze. */
  time: 0,
  /** performance.now() of the frame being drawn, and seconds since the last one (clamped). */
  now: 0,
  dt: 0,
  /** Keep drawing every frame until then (things damping toward their targets). */
  settleUntil: 0,
  /** Set by the canvas: draws one frame. */
  render: null as null | (() => void),
  /** Asks the scroll clock for a frame soon (settle: keep drawing a while after). */
  wake: (settle?: boolean) => {
    void settle;
  },
  /** performance.now() when the warm-up finished (0 before): the frame-time watchdog starts after it. */
  warmAt: 0,
  /** 2 everything, 1 no post effects, 0 also pixel ratio 1 (tick.ts's watchdog steps it down, never up). */
  quality: 2,
  setQuality: (q: number) => {
    void q;
  },
  colors: null as WorldColors | null,
  /** nofx: the post effects stand down (checks compare with and without them). */
  /** slow: the frame-time watchdog treats every window as slow (a check steps quality down with it). */
  debug: { on: false, freeze: false, noworld: false, nofx: false, slow: false },
  stats: {
    frames: 0,
    /** Frames the scroll clock asked for but didn't draw (nothing on screen on the green). */
    skipped: 0,
    drawCalls: 0,
    /** performance.now() of the canvas's start, every program built, its first frame (and how long it took to draw), and the warm-up done. */
    boot: { start: 0, built: 0, first: 0, firstMs: 0, warm: 0 },
    /** The post effects drew this frame (desktop opening only). */
    fx: false,
    /** The watchdog's last median frame interval (ms) and the quality it left. */
    median: 0,
    quality: 2,
    /** Let's build's ring: its state, how visible, its loop's box on screen, and its three coloured lights. */
    ring: { state: "off" as string, alpha: 0, bbox: [0, 0, 0, 0] as number[], lights: 0 },
  },
};

export type World = typeof world;
