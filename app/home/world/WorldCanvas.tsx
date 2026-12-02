import { Environment } from "@react-three/drei";
import { advance, Canvas, useThree } from "@react-three/fiber";
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { build } from "../opening/build-store";
import { OpeningLayer, Panels } from "./OpeningLayer";
import { Ring } from "./Ring";
import { world, type WorldColors } from "./store";

// The post effects: their own chunk, desktop only, after the first-visit build (Effects.tsx).
const Effects = lazy(() => import("./Effects"));

/**
 * The home page's one canvas (2026-12-01): the opening's scene (its prisms,
 * the logo that shatters into the wave, the glass that turns to ink) and Let's
 * build's glass ring, which flies into the Ask card. It sits under every word
 * on the page (opening.css: .hw-world) and never draws by itself: tick.ts
 * draws each frame, in step with the scroll. During the opening it clears to
 * opaque ink (the glass needs it); on the green it clears to nothing, so the
 * CSS green, its grain and every frosted panel stay exactly as they were, and
 * past the opening it draws only while the ring is on screen.
 */

/** Hands tick.ts its "draw a frame", and keeps the background right for the zone. */
function Bridge({ ink }: { ink: string }) {
  const get = useThree((s) => s.get);
  const inkColor = useMemo(() => new THREE.Color(ink), [ink]);
  useLayoutEffect(() => {
    // new → compiling (every program built off the main thread) → ready (drawing).
    let phase: "new" | "compiling" | "ready" = "new";
    let cancelWarm: (() => void) | null = null;
    let dead = false;
    const state = get();
    state.gl.info.autoReset = false;
    const boot = world.stats.boot;
    boot.start = performance.now();
    world.render = () => {
      const s = get();
      if (phase !== "ready") {
        // Measured (2026-12-01 review): on a cold start the first frame blocked the page for
        // 1.2 s while the GPU built the opening's programs. They're built in parallel first
        // (KHR_parallel_shader_compile); the stage's CSS look shows until then. Measured again
        // later (headless Edge, 1440): building only what the first frame shows
        // brought back a 1.3–2.2 s block on a cold cache and saved about 0.15 s on a warm one
        // (the first frame about 1.2 s after load either way), so everything is built first.
        if (phase === "new") {
          phase = "compiling";
          precompile(s.gl, s.scene, s.camera).then(() => {
            if (dead) return;
            phase = "ready";
            boot.built = performance.now();
            world.render?.();
          });
        }
        return;
      }
      const t0 = performance.now();
      s.scene.background = world.opaque ? inkColor : null;
      // The effect composer turns the renderer's autoClear off while it's mounted; every other
      // render here (the glass passes, the plain frame on the green) relies on it being on.
      s.gl.autoClear = true;
      s.gl.info.reset();
      // ?hwdebug=freeze: R3F's clock stands still (the glass's ripple too); the world's own dt still settles things.
      advance(world.debug.freeze ? 1 : performance.now() / 1000, true, s);
      world.stats.drawCalls = s.gl.info.render.calls;
      if (!cancelWarm) {
        boot.first = performance.now();
        boot.firstMs = Math.round(boot.first - t0);
        document.documentElement.dataset.homeWorld = "ready";
        cancelWarm = warmUp(s.gl, s.scene, s.camera);
        // The first draws can be slow on a cold start: settle from here, not from mount, so
        // everything damped (the glass sliding in, above all with Pause motion) gets its frames.
        world.wake();
      }
    };
    world.wake();
    return () => {
      dead = true;
      cancelWarm?.();
      world.render = null;
    };
  }, [get, inkColor]);
  return null;
}

/** Idle time, or a short timeout without requestIdleCallback; never after `dead()`. */
function later(fn: () => void, dead: () => boolean) {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  const run = () => {
    if (!dead()) fn();
  };
  if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 1000 });
  else setTimeout(run, 50);
}

/**
 * Builds every program in the scene, hidden things included, without blocking
 * the page: the screen's (sRGB out) and a render target's (linear out: the
 * glass passes and the effects draw into targets), one after the other.
 */
async function precompile(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const rt = new THREE.WebGLRenderTarget(4, 4);
  try {
    await gl.compileAsync(scene, camera);
    const before = gl.getRenderTarget();
    gl.setRenderTarget(rt);
    const linear = gl.compileAsync(scene, camera);
    gl.setRenderTarget(before);
    await linear;
  } catch {
    // Nothing to do: the first draw builds what's missing.
  } finally {
    rt.dispose();
  }
}

/**
 * Draws every material once, right after the first frame, so nothing hitches
 * the first time it appears (the ink, the logo's pieces, the ring). Compiling
 * alone isn't enough on Windows: ANGLE builds the GPU's own shader at the
 * first draw. So the whole scene, hidden things shown, is drawn once into a
 * 4 × 4 target nobody sees, then (measured: the screen's programs are
 * different ones) once into one scissored pixel of the screen, then the real
 * frame in the same task, so the browser never shows it. One step per idle
 * slice. Hidden things are shown only inside these synchronous calls, never
 * for a drawn frame. Returns a cancel.
 */
function warmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  let dead = false;
  const isDead = () => dead;
  const rt = new THREE.WebGLRenderTarget(4, 4);
  const withAll = (fn: () => void) => {
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    try {
      fn();
    } finally {
      for (const o of hidden) o.visible = false;
    }
  };
  const target = () => {
    const before = gl.getRenderTarget();
    withAll(() => {
      gl.setRenderTarget(rt);
      gl.render(scene, camera);
    });
    gl.setRenderTarget(before);
    later(screen, isDead);
  };
  const screen = () => {
    const vp = gl.getViewport(new THREE.Vector4());
    const sc = gl.getScissor(new THREE.Vector4());
    const test = gl.getScissorTest();
    withAll(() => {
      gl.setScissorTest(true);
      gl.setScissor(0, 0, 1, 1);
      gl.setViewport(0, 0, 1, 1);
      gl.render(scene, camera);
    });
    gl.setViewport(vp);
    gl.setScissor(sc);
    gl.setScissorTest(test);
    world.render?.();
    rt.dispose();
    world.warmAt = performance.now();
    world.stats.boot.warm = world.warmAt;
    if (world.debug.on) {
      // What the scene holds (a check reads it: no travelling prisms, no sparks, no motes).
      const n = { meshes: 0, points: 0, lines: 0 };
      scene.traverse((o) => {
        if ((o as THREE.Points).isPoints) n.points++;
        else if ((o as THREE.Line).isLine) n.lines++;
        else if ((o as THREE.Mesh).isMesh) n.meshes++;
      });
      (window as unknown as { __hwScene: unknown }).__hwScene = n;
    }
    world.wake();
  };
  later(target, isDead);
  return () => {
    dead = true;
    rt.dispose();
  };
}

/**
 * Mounts the effects once the first-visit build is over and the page is idle
 * (1024 px and wider). Waits for the width with a media query and for the
 * build with a short poll that stops as soon as it's over.
 */
function useEffectsWhenIdle() {
  const [on, setOn] = useState(false);
  const [wide, setWide] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const mq = matchMedia("(min-width: 1024px)");
    const change = () => setWide(mq.matches);
    mq.addEventListener("change", change);
    return () => mq.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (on || !wide) return;
    let idle = 0;
    let poll = 0;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const go = () => {
      clearInterval(poll);
      idle = w.requestIdleCallback ? w.requestIdleCallback(() => setOn(true), { timeout: 2000 }) : window.setTimeout(() => setOn(true), 300);
    };
    if (build.awake) go();
    else
      poll = window.setInterval(() => {
        if (build.awake) go();
      }, 400);
    return () => {
      clearInterval(poll);
      if (idle) (w.cancelIdleCallback ?? clearTimeout)(idle);
    };
  }, [on, wide]);
  return on && wide;
}

/**
 * The canvas's pixel ratio: the screen's, at most 1.5, and at most about 2.6
 * million pixels in all (2026-12-01 review: a 4K screen at 150% drew 8.3 MP
 * through the glass passes and ran at 35 fps), never under 1.
 */
const MAX_PIXELS = 2.6e6;
function capDpr() {
  if (typeof window === "undefined") return 1.5;
  return Math.max(1, Math.min(1.5, Math.sqrt(MAX_PIXELS / Math.max(1, innerWidth * innerHeight))));
}
function useDprCap() {
  const [cap, setCap] = useState(capDpr);
  useEffect(() => {
    const r = () => setCap(capDpr());
    addEventListener("resize", r);
    return () => removeEventListener("resize", r);
  }, []);
  return cap;
}

export default function WorldCanvas({ colors }: { colors: WorldColors }) {
  const opening = useMemo(() => ({ ink: colors.ink, glow: colors.glow, line: colors.paper, light: colors.light }), [colors]);
  const idleFx = useEffectsWhenIdle();
  // The frame-time watchdog (tick.ts) steps this down: 2 everything, 1 no effects, 0 also pixel ratio 1.
  const [quality, setQuality] = useState(world.quality);
  useEffect(() => {
    world.setQuality = setQuality;
    return () => {
      world.setQuality = () => {};
    };
  }, []);
  const fx = idleFx && quality >= 2;
  const cap = useDprCap();
  return (
    <Canvas
      className="hw-canvas"
      flat
      dpr={quality >= 1 ? [1, cap] : 1}
      frameloop="never"
      camera={{ fov: 30, position: [0, 0, 7] }}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}
      onCreated={({ gl }) => {
        gl.domElement.setAttribute("aria-hidden", "true");
        gl.domElement.addEventListener("webglcontextlost", () => {
          world.render = null;
          window.dispatchEvent(new Event("hw-world-lost"));
        });
      }}
    >
      <Bridge ink={colors.ink} />
      {/* No key: a theme change re-renders the same cube (drei re-captures when its children change);
          a key made a new 12 MB cube and 42 framebuffers on every switch, never freed. */}
      <Environment resolution={512} frames={1}>
        <Panels light={colors.light} />
      </Environment>
      <OpeningLayer colors={opening} />
      <Ring paper={colors.paper} lime={colors.lime} lime2={colors.lime2} light={colors.light} />
      {fx ? (
        <Suspense fallback={null}>
          <Effects light={colors.light} />
        </Suspense>
      ) : null}
    </Canvas>
  );
}
