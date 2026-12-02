import { useSyncExternalStore } from "react";

/**
 * Shared state between the page (DOM) and the persistent 3D scene.
 * Plain store + useSyncExternalStore: no extra dependency, and the scene reads
 * values in its frame loop through getScene() instead of re-rendering React.
 */
export type SceneMode = "loading" | "intro" | "hero" | "browse" | "idle";

export type SceneState = {
  mode: SceneMode;
  /** 0..1 real load progress (fonts, 3D chunk, first frame). */
  loadProgress: number;
  /** 0..1 page scroll progress, written by the smooth-scroll driver. */
  scroll: number;
  /** Section the viewport is in, for the scroll-mapped camera. */
  section: string;
  /** True once the 3D scene has rendered its first frame. */
  sceneReady: boolean;
  /** Primary (lime) buttons in view, excluding the header's; null before the first measurement. */
  limeOnScreen: number | null;
  /** The contact form (with its lime hold-to-send) is on screen. */
  askVisible: boolean;
  /** Real loading milestones the loader counts. */
  milestones: Milestones;
  /** 0..1 how much of the stroke is painted (the 404 leaves it open). */
  loopProgress: number;
  /** Spin of the throwable 404 loop, radians. */
  toyAngle: number;
};

export type Milestones = { fonts: boolean; chunk: boolean; geometry: boolean; compiled: boolean; frame: boolean };

/** Weights of the loader counter: fonts 20, 3D chunk 25, geometry 15, shader compile 30, first frame 10. */
export const MILESTONE_WEIGHTS: Record<keyof Milestones, number> = {
  fonts: 20,
  chunk: 25,
  geometry: 15,
  compiled: 30,
  frame: 10,
};

export function markMilestone(key: keyof Milestones) {
  if (state.milestones[key]) return;
  setScene({ milestones: { ...state.milestones, [key]: true } });
}

let state: SceneState = { mode: "loading", loadProgress: 0, scroll: 0, section: "top", sceneReady: false, limeOnScreen: null, askVisible: false,
  milestones: { fonts: false, chunk: false, geometry: false, compiled: false, frame: false },
  loopProgress: 1,
  toyAngle: 0,
};
const listeners = new Set<() => void>();

export function getScene() {
  return state;
}

export function setScene(patch: Partial<SceneState>) {
  const keys = Object.keys(patch) as (keyof SceneState)[];
  if (!keys.some((k) => patch[k] !== undefined && patch[k] !== state[k])) return;
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** React subscription to one slice (re-renders only when that slice changes). */
export function useScene<T>(select: (s: SceneState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  );
}
