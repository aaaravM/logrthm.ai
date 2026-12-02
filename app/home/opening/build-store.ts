/**
 * Shared, mutable state between the cursors' script (DOM) and the opening's
 * canvas. The canvas reads it every frame and writes back where things are on
 * screen (the brush tip, each prism), so the cursors can point at them. Plain
 * object on purpose: nothing here should re-render React.
 */
export type PrismLook = 0 | 1 | 2; // hidden · wireframe outline · glass

export const PRISM_COUNT_BACK = 11;
export const PRISM_COUNT_FRONT = 4;
export const PRISM_COUNT = PRISM_COUNT_BACK + PRISM_COUNT_FRONT;

export const build = {
  /** 0..1 how much of the logo is painted. */
  logo: 1,
  /** 0..1 the glass sliding in from the right edge. */
  glass: 1,
  /** Each prism's look. */
  prisms: new Array<PrismLook>(PRISM_COUNT).fill(2),
  /** After the build: the prisms follow the pointer. */
  awake: true,
  /** 0..1 scroll through the pinned opening. */
  scroll: 0,
  /** Hold still (reduced motion, Pause motion). */
  still: false,
  /** Written by the canvas: CSS px inside the stage. */
  tip: { x: 0, y: 0 },
  prismScreen: Array.from({ length: PRISM_COUNT }, () => ({ x: 0, y: 0 })),
  /** True once the canvas has drawn a frame. */
  ready: false,
  /**
   * Clicks and taps on the finished opening (stage px), newest last: each
   * blows the nearest prisms outward on a spring (OpeningLayer's Prism).
   */
  bursts: [] as { x: number; y: number; id: number }[],
  burstId: 0,
};

/** A click or tap on the opening, in stage px (the prisms near it burst outward). */
export function pushBurst(x: number, y: number) {
  build.burstId += 1;
  build.bursts.push({ x, y, id: build.burstId });
  if (build.bursts.length > 8) build.bursts.shift();
}

/** Put everything in its finished state (return visits, Skip, reduced motion). */
export function finishBuild() {
  build.logo = 1;
  build.glass = 1;
  build.prisms.fill(2);
  build.awake = true;
}

/** The first-paint draft: nothing painted, no glass, no prisms. */
export function resetBuild() {
  build.logo = 0;
  build.glass = 0;
  build.prisms.fill(0);
  build.awake = false;
}
