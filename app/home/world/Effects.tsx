import { useFrame } from "@react-three/fiber";
import { Bloom, ChromaticAberration, EffectComposer } from "@react-three/postprocessing";
import type { BloomEffect, EffectComposer as Composer } from "postprocessing";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { build } from "../opening/build-store";
import { world } from "./store";

/**
 * Glow and a touch of lens colour on the opening (@react-three/postprocessing,
 * MIT, and postprocessing, Zlib). Desktop only (1024 px and
 * wider), loaded after the first-visit build, in its own chunk.
 *
 * Only while the canvas is opaque (the opening): on the green the canvas is
 * see-through, and glow over transparent pixels leaves dark halos, so the
 * composer stands down there (the ring has its own soft glow). The bright
 * parts glow a little (the prisms' highlights, the pieces' rims); the glow
 * flares for half a second when the logo breaks and on a click burst. No
 * vignette and no grain: they would change A's ink. The words are page text
 * over the canvas, so none of this ever touches them.
 */
const REST = 0.18;
const FLARE = 0.3;

export default function Effects({ light }: { light: boolean }) {
  const [on, setOn] = useState(false);
  const onRef = useRef(false);
  const bloom = useRef<BloomEffect>(null);
  const flare = useRef({ at: -1e9, brk: 0, burst: build.burstId });
  const offset = useMemo(() => new THREE.Vector2(0.0006, 0.0004), []);
  const composer = useRef<Composer>(null);

  // Mounted while the visitor is already down the page (the composer stands down there): draw it once
  // now, then the real frame in the same task, so its shaders aren't built the first time the opening
  // comes back on screen mid-scroll.
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const run = () => {
      if (onRef.current || !composer.current) return;
      composer.current.render(0);
      world.render?.();
    };
    const id = w.requestIdleCallback ? w.requestIdleCallback(run, { timeout: 1500 }) : window.setTimeout(run, 500);
    return () => (w.cancelIdleCallback ?? clearTimeout)(id);
  }, []);

  // Gone (the watchdog stepped quality down, or the page narrowed): the ink's fade goes back to the flat canvas's curve.
  useEffect(
    () => () => {
      world.stats.fx = false;
      world.wake();
    },
    [],
  );

  useFrame(() => {
    const want = world.zone === "opening" && world.opaque && world.vw >= 1024 && !world.debug.nofx;
    if (want !== onRef.current) {
      onRef.current = want;
      setOn(want);
    }
    world.stats.fx = want && on;
    // The flare: as the logo breaks (scrolling down through it) and on a click burst.
    const f = flare.current;
    if (world.c.brk >= 0.1 && f.brk < 0.1) f.at = world.now;
    f.brk = world.c.brk;
    if (build.burstId !== f.burst) {
      f.burst = build.burstId;
      f.at = world.now;
    }
    const k = Math.max(0, 1 - (world.now - f.at) / 500);
    if (bloom.current) bloom.current.intensity = REST + FLARE * k * k;
  }, -1);

  // 2× MSAA (was 4×; 2026-12-01 review: the composer's buffers held about 260 MB at 1920 × 1080 @2; the
  // canvas is also capped at about 2.6 MP now). Half float stays: the ink must come out exactly the token
  // (checked). The glow already works at half resolution (postprocessing's default).
  return (
    <EffectComposer ref={composer} enabled={on} multisampling={2} frameBufferType={THREE.HalfFloatType}>
      <Bloom
        ref={bloom}
        mipmapBlur
        intensity={REST}
        // Light theme: the page's ink is near white, so the threshold sits above it (only highlights glow).
        luminanceThreshold={light ? 0.95 : 0.82}
        luminanceSmoothing={0.12}
        radius={0.65}
        levels={6}
      />
      <ChromaticAberration offset={offset} radialModulation modulationOffset={0.3} />
    </EffectComposer>
  );
}
