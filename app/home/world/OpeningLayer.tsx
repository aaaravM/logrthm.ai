import { Lightformer, MeshTransmissionMaterial, useFBO } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { COLORS } from "@/lib/brand";
import { createLoopMaterial } from "@/components/loop/material";
import { build, PRISM_COUNT_BACK, PRISM_COUNT_FRONT } from "../opening/build-store";
import { pointer } from "../opening/pointer";
import { crestPx } from "../opening/sequence";
import { makeGeometries, ROSE, SKY } from "./prisms";
import { anchors } from "./anchors";
import { toShardGeometry } from "./shards";
import { world } from "./store";

/**
 * The opening, as the first part of the page's one 3D world (version A,
 * prisms tuned a little toward version B's, see PRISM below). Moved here from
 * opening/OpeningCanvas.tsx on
 * 2026-12-01, when its canvas became the world canvas behind the whole page
 * (WorldCanvas.tsx). Layers, back to front: prisms, the green logo (further
 * back, leaning a little backward), one sheet of clear glass wider than the
 * screen (no rim, no rounded borders), a few prisms in front of the glass,
 * then the ink the glass turns into (it was CSS over the canvas; it is in the
 * scene now so the logo's pieces can fly in front of it). The title is DOM on
 * top. Prisms never cross the glass: they only move in x and y. The logo's
 * pieces do (shards.ts and the SHATTER block in components/loop/material.ts).
 *
 * Every glass surface shares two renders per frame: what's behind the back
 * prisms (glow + logo) and what's behind the glass (that + the back prisms).
 * Both are skipped once the ink covers the glass, and the whole layer hides
 * once the page is past the opening.
 */

const GLASS_Z = 0;

/**
 * A little more prismatic, toward version B but not all the way. Each
 * value moved from version A's roughly a third to halfway toward B's:
 *   edge lines left on the glass  A 0      B 0.42 / 0.28 (light)  → 0.17 / 0.19
 *   thickness (back / front)      A 1.35   B 1.7 / 1.2            → 1.5 / 1.3
 *   iridescence IOR               A 1.45   B 1.6                  → 1.52
 *   chromatic aberration (back)   A 1.7    B 1.8                  → 1.75
 *   bevel (thickness / size / segs) A 0.14r / 0.11r / 5  B 0.08r / 0.07r / 3 → 0.11r / 0.09r / 4
 *   faceted solids                A 0 of 11 B 5 of 14             → 2 of 11 (an octahedron, an icosahedron)
 *   backlight panel behind        A none   B intensity 2          → 1.2
 *   spectral rings (sky / rose)   A 3 / 2.6                       → 3.6 / 3.1
 *   glass sheet aberration        A 0.7    (B: its own dispersion shader) → 0.85
 * Light theme gets its own small step (2026-12-01 review: on pale glass the
 * dark values hardly showed): brighter edges, spectral rings ×1.35 and a
 * little more environment light on the prisms (LIGHT below).
 */
const PRISM = {
  edgeDark: 0.17,
  edgeLight: 0.19,
  thicknessBack: 1.5,
  thicknessFront: 1.3,
  iridescenceIOR: 1.52,
  aberrationBack: 1.75,
  aberrationFront: 1.7,
  backlight: 1.2,
  sky: 3.6,
  rose: 3.1,
  sheetAberration: 0.85,
};
/** Light theme only: coloured fringes need more light to show on near-white glass. */
const LIGHT = { rings: 1.35, env: 1.2, iridescenceIOR: 1.56 };
const GLASS_HALF_DEPTH = 0.08;

export type CanvasColors = { ink: string; glow: string; line: string; light: boolean };

const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Spec = { geo: THREE.BufferGeometry; base: THREE.Vector3; spin: THREE.Vector3; depth: number; front: boolean; scale: number; index: number };

function makeSpecs(): Spec[] {
  const geos = makeGeometries();
  // Behind the glass, spread round the title.
  const back: [number, number, number][] = [
    [-2.7, 1.15, -1.4],
    [2.55, 1.3, -1.9],
    [-2.35, -1.25, -2.3],
    [2.8, -0.95, -1.2],
    [-0.95, 1.7, -2.6],
    [1.25, -1.7, -1.7],
    [-3.6, 0.15, -2.8],
    [3.7, 0.35, -2.5],
    [0.25, -2.0, -3.0],
    [-1.6, -0.2, -3.4],
    [1.9, 0.5, -3.6],
  ];
  // In front of the glass, out toward the edges.
  const front: [number, number, number][] = [
    [-2.35, -0.95, 1.5],
    [2.45, 1.0, 1.3],
    [1.55, -1.2, 1.7],
    [-1.8, 1.25, 1.6],
  ];
  const specs: Spec[] = [];
  const add = (p: [number, number, number], i: number, isFront: boolean) =>
    specs.push({
      geo: geos[(i * 7 + (isFront ? 3 : 0)) % geos.length],
      base: new THREE.Vector3(...p),
      spin: new THREE.Vector3(0.1 + (i % 3) * 0.05, 0.16 - (i % 2) * 0.06, 0.05 * ((i % 4) - 1.5)),
      depth: isFront ? 1.6 : 0.55 + (p[2] + 3.6) * 0.15,
      front: isFront,
      scale: isFront ? 0.58 : 0.9 + ((i * 37) % 5) * 0.06,
      index: specs.length,
    });
  back.slice(0, PRISM_COUNT_BACK).forEach((p, i) => add(p, i, false));
  front.slice(0, PRISM_COUNT_FRONT).forEach((p, i) => add(p, i + 3, true));
  return specs;
}

/**
 * Click to burst: a radial push on every prism, (1 + (d / R)²)^−1.5 with R =
 * 0.45 × the screen's shorter side (2026-12-01 review: a 300 px reach moved
 * one prism), so the nearest few fly hard and the far ones still turn and
 * drift a little (measured at 1440 × 900, a click at the left: the nearest five
 * 300 to 500 px, the farthest about 25 px). The push at the click (world units a second at the glass),
 * and the spring (k, damping ratio 0.6).
 */
const BURST = { reach: 0.45, speed: 9, k: 4, c: 2 * 0.6 * Math.sqrt(4) };

/* ── scratch (never read during render) ───────────────────────────────── */
const v3 = new THREE.Vector3();
const tipWorld = new THREE.Vector3();

function toScreen(at: THREE.Vector3, camera: THREE.Camera, size: { width: number; height: number }, out: { x: number; y: number }) {
  v3.copy(at).project(camera);
  out.x = ((v3.x + 1) / 2) * size.width;
  out.y = ((1 - v3.y) / 2) * size.height;
}

/* ── prisms ───────────────────────────────────────────────────────────── */

function Prism({ spec, buffer, lineColor, light }: { spec: Spec; buffer: THREE.Texture; lineColor: string; light: boolean }) {
  const group = useRef<THREE.Group>(null);
  const glass = useRef<THREE.Mesh>(null);
  const lines = useRef<THREE.LineSegments>(null);
  const edges = useMemo(() => new THREE.EdgesGeometry(spec.geo, 24), [spec.geo]);
  const edgeCount = edges.getAttribute("position").count;
  const state = useRef({ outline: 0, glass: 0 });
  // Where the scroll and the pointer put it (damped), and the click burst's spring on top (world units).
  const base = useRef({ x: spec.base.x, y: spec.base.y });
  const kick = useRef({ ox: 0, oy: 0, vx: 0, vy: 0, boost: 0, seen: build.burstId });
  useEffect(() => () => edges.dispose(), [edges]);

  useFrame(({ camera, size }) => {
    const g = group.current;
    if (!g || !glass.current || !lines.current) return;
    const k = Math.min(world.dt, 1 / 20);
    // Still (Pause motion, reduced motion), once the build is over: everything goes straight to where it's
    // going. Frames only come with a scroll then, so nothing may be left half way (2026-12-01 review: the
    // glass froze mid-slide). During a first-visit build frames keep coming, so it plays as before.
    const snap = (build.still || world.still) && build.awake;
    const look = build.prisms[spec.index];
    const s = state.current;
    // The outline draws itself; the glass pops in on a spring-like ease.
    s.outline = snap ? (look >= 1 ? 1 : 0) : THREE.MathUtils.damp(s.outline, look >= 1 ? 1 : 0, 3.2, k);
    s.glass = snap ? (look === 2 ? 1 : 0) : THREE.MathUtils.damp(s.glass, look === 2 ? 1 : 0, 5, k);
    lines.current.geometry.setDrawRange(0, Math.floor(edgeCount * Math.min(1, s.outline * 1.05)));
    const lm = lines.current.material as THREE.LineBasicMaterial;
    // The outline draws at 0.85, then stays as a faint bright edge on the glass (the "prismatic" lines).
    const keep = light ? PRISM.edgeLight : PRISM.edgeDark;
    lm.opacity = Math.min(1, s.outline * 1.4) * (0.85 - s.glass * (0.85 - keep));
    lines.current.visible = lm.opacity > 0.01;
    glass.current.visible = s.glass > 0.02;
    glass.current.scale.setScalar(0.78 + 0.22 * s.glass);

    // Scroll: the front ones fly off first, the back ones drift out.
    const p = build.scroll;
    const out = spec.front ? smooth(p, 0, 0.3) : smooth(p, 0.04, 0.5);
    const spread = 1 + out * (spec.front ? 1.6 : 0.9);
    const follow = build.awake && !build.still;
    const tx = spec.base.x * spread + (follow ? pointer.x * 0.4 * spec.depth : 0);
    const ty = spec.base.y * spread + out * (spec.front ? 1.4 : 0.6) + (follow ? pointer.y * 0.28 * spec.depth : 0);
    const b = base.current;
    b.x = snap ? tx : THREE.MathUtils.damp(b.x, tx, 2.4, k);
    b.y = snap ? ty : THREE.MathUtils.damp(b.y, ty, 2.4, k);
    // Click to burst: a click near it throws it outward
    // (more the nearer it was), a spring brings it back in about 2 s, and it spins hard for a moment.
    const kk = kick.current;
    if (build.still) {
      kk.ox = kk.oy = kk.vx = kk.vy = kk.boost = 0;
      kk.seen = build.burstId;
    } else if (build.burstId !== kk.seen) {
      const R = BURST.reach * Math.min(size.width, size.height);
      for (const hit of build.bursts) {
        if (hit.id <= kk.seen) continue;
        const at = build.prismScreen[spec.index];
        const dx = at.x - hit.x;
        const dy = at.y - hit.y;
        const d = Math.hypot(dx, dy);
        const near = Math.pow(1 + (d / R) * (d / R), -1.5);
        // The same push on screen at any depth: farther prisms move further in the world.
        const speed = near * BURST.speed * ((7 - g.position.z) / 7);
        const nx = d > 1 ? dx / d : Math.cos(spec.index * 2.4);
        const ny = d > 1 ? dy / d : Math.sin(spec.index * 2.4);
        kk.vx += nx * speed;
        kk.vy -= ny * speed;
        kk.boost += 6 * near;
      }
      kk.seen = build.burstId;
    }
    if (kk.vx || kk.vy || kk.ox || kk.oy) {
      // a = −k·o − c·v, two half steps for a steady spring at low frame rates.
      for (let n = 0; n < 2; n++) {
        const h = k / 2;
        kk.vx += (-BURST.k * kk.ox - BURST.c * kk.vx) * h;
        kk.vy += (-BURST.k * kk.oy - BURST.c * kk.vy) * h;
        kk.ox += kk.vx * h;
        kk.oy += kk.vy * h;
      }
      if (Math.abs(kk.ox) + Math.abs(kk.oy) + Math.abs(kk.vx) + Math.abs(kk.vy) < 1e-4) kk.ox = kk.oy = kk.vx = kk.vy = 0;
    }
    kk.boost *= Math.exp(-1.2 * k);
    g.position.x = b.x + kk.ox;
    g.position.y = b.y + kk.oy;
    if (!build.still && !world.debug.freeze) {
      const turn = (1 + out * 3) * (1 + kk.boost);
      g.rotation.x += (spec.spin.x * turn + (follow ? pointer.y * 0.22 : 0)) * k;
      g.rotation.y += (spec.spin.y * turn + (follow ? pointer.x * 0.3 : 0)) * k;
      g.rotation.z += spec.spin.z * k;
    }
    toScreen(g.position, camera, size, build.prismScreen[spec.index]);
  });

  return (
    <group ref={group} position={spec.base} rotation={[0.6 + spec.base.x, 0.9 + spec.base.y, spec.base.z]} scale={spec.scale}>
      <lineSegments ref={lines} geometry={edges} visible={false}>
        <lineBasicMaterial color={lineColor} transparent opacity={0} depthWrite={false} />
      </lineSegments>
      <mesh ref={glass} geometry={spec.geo} visible={false}>
        <MeshTransmissionMaterial
          buffer={buffer}
          transmission={1}
          thickness={spec.front ? PRISM.thicknessFront : PRISM.thicknessBack}
          roughness={0}
          ior={1.72}
          chromaticAberration={spec.front ? PRISM.aberrationFront : PRISM.aberrationBack}
          anisotropicBlur={0.015}
          distortion={0}
          clearcoat={1}
          clearcoatRoughness={0}
          envMapIntensity={(spec.front ? 3.6 : 4.4) * (light ? LIGHT.env : 1)}
          iridescence={1}
          iridescenceIOR={light ? LIGHT.iridescenceIOR : PRISM.iridescenceIOR}
          samples={6}
          color="white"
          backside={spec.front}
          backsideThickness={0.6}
        />
      </mesh>
    </group>
  );
}

/* ── the logo ─────────────────────────────────────────────────────────── */

/** The logo's material, for the glass passes (they leave out pieces already in front of the glass). */
let logoMaterial: THREE.ShaderMaterial | null = null;
const centre = new THREE.Vector3();

function Logo() {
  // The logo's own surface, cut into pieces: the same pixels until it breaks.
  const shards = useMemo(() => toShardGeometry(window.innerWidth >= 1024 ? 220 : 140), []);
  const material = useMemo(() => {
    const m = createLoopMaterial({ shatter: true });
    m.uniforms.uSky.value.copy(SKY);
    m.uniforms.uRose.value.copy(ROSE);
    return m;
  }, []);
  const group = useRef<THREE.Group>(null);
  const mesh = useRef<THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>(null);
  useEffect(() => {
    logoMaterial = material;
    return () => {
      logoMaterial = null;
      shards.geometry.dispose();
      material.dispose();
    };
  }, [shards, material]);
  useFrame(({ camera, size, gl }) => {
    const g = group.current;
    if (!g || !mesh.current) return;
    const k = Math.min(world.dt, 1 / 20);
    const u = mesh.current.material.uniforms;
    // The title on screen (it sits still in the pinned stage), in framebuffer px for the fade behind it.
    const dpr = gl.getPixelRatio();
    const tb = anchors.title;
    u.uTitle.value.set(tb.l * dpr, (size.height - tb.b) * dpr, tb.r * dpr, (size.height - tb.t) * dpr);
    if (!build.still && !world.debug.freeze) u.uTime.value += k;
    u.uProgress.value = build.logo;
    // The break and the pour: pure functions of the scroll (0 while still).
    const c = world.c;
    const cam = camera as THREE.PerspectiveCamera;
    u.uBreak.value = c.brk;
    u.uGlass.value = c.brk;
    u.uPour.value = c.pour;
    u.uCrest.value = crestPx(c.wave, size.height);
    u.uWaveT.value = world.still ? 0 : world.now / 1000;
    u.uVw.value = size.width;
    u.uVh.value = size.height;
    u.uAspect.value = size.width / Math.max(1, size.height);
    u.uCamZ.value = cam.position.z;
    u.uTanHalf.value = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    centre.copy(g.position).project(camera);
    u.uCentreNdc.value.set(centre.x, centre.y);
    const p = build.scroll;
    // 1. The logo turns away: about its vertical axis, toward side-on, so its
    //    thickness shows; it stays centred and leans a little further back.
    const turn = smooth(p, 0.02, 0.34);
    const lean = build.awake && !build.still;
    const snap = (build.still || world.still) && build.awake;
    const ry = turn * 1.42 + (lean ? pointer.x * 0.1 : 0);
    const rx = -0.24 - turn * 0.12 - (lean ? pointer.y * 0.08 : 0);
    g.rotation.y = snap ? ry : THREE.MathUtils.damp(g.rotation.y, ry, 4, k);
    g.rotation.x = snap ? rx : THREE.MathUtils.damp(g.rotation.x, rx, 4, k);
    g.position.z = -3.4 - turn * 0.9;
    // Where the brush is, for the paint cursor.
    shards.curve.getPointAt(Math.min(0.9999, Math.max(0, build.logo)), tipWorld);
    g.localToWorld(tipWorld);
    toScreen(tipWorld, camera, size, build.tip);
  });
  return (
    <group ref={group} position={[0, 0.12, -3.4]} scale={1.5}>
      {/* Drawn after the ink (renderOrder 12 > 10): pieces through the glass stay over it. */}
      <mesh ref={mesh} geometry={shards.geometry} material={material} renderOrder={12} frustumCulled={false} />
    </group>
  );
}

/* ── the glass ────────────────────────────────────────────────────────── */

/** One sheet of clear glass, wider than the screen: no rim, no rounded borders. */
function GlassSheet({ buffer }: { buffer: THREE.Texture }) {
  const viewport = useThree((s) => s.viewport);
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const ref = useRef<THREE.Mesh>(null);
  const dist = cam.position.z - GLASS_Z;
  const h = 2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const w = h * (viewport.aspect || 1.6);
  useFrame(() => {
    // It slides in from the right edge (the check cursor pours it).
    const m = ref.current;
    if (!m) return;
    const target = (1 - build.glass) * w * 1.3;
    // Still: in place at once (see Prism).
    m.position.x = (build.still || world.still) && build.awake ? target : THREE.MathUtils.damp(m.position.x, target, 3.2, Math.min(world.dt, 1 / 20));
    m.visible = m.position.x < w * 1.25;
  });
  return (
    <mesh ref={ref} position={[w * 1.3, 0, GLASS_Z]}>
      <boxGeometry args={[w * 1.25, h * 1.25, GLASS_HALF_DEPTH * 2]} />
      <MeshTransmissionMaterial
        buffer={buffer}
        transmission={1}
        thickness={0.3}
        roughness={0.012}
        ior={1.5}
        chromaticAberration={PRISM.sheetAberration}
        anisotropicBlur={0.025}
        distortion={0.32}
        distortionScale={0.22}
        temporalDistortion={0.06}
        clearcoat={0.3}
        clearcoatRoughness={0.04}
        envMapIntensity={0.35}
        samples={6}
        color="white"
        backside={false}
      />
    </mesh>
  );
}

/** A soft haze far behind everything: light for the prisms to split. */
function Glow({ color, light }: { color: string; light: boolean }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    // The token's sRGB values as written (THREE.Color would linearise them).
    const n = parseInt(color.replace("#", ""), 16) || parseInt(COLORS.lime2.replace("#", ""), 16);
    const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
    grad.addColorStop(0, `rgba(${rgb},${light ? 0.3 : 0.06})`);
    grad.addColorStop(0.55, `rgba(${rgb},${light ? 0.08 : 0.02})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [color, light]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={[0, 0, -5]} scale={[20, 12, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

/**
 * The glass slowly turns into plain ink (A's step 2). It was a CSS layer over
 * the canvas; now it is a plane just in front of the glass, drawn after
 * everything opaque and before the logo's pieces, so pieces already through
 * the glass stay in front of it. Flat canvas, no composer: it blends in the
 * screen's sRGB, the same as the CSS layer did.
 */
/**
 * With the post effects on, the frame is blended in linear light before it
 * reaches the screen, so the same opacity would look lighter (dark theme) or
 * darker (light theme) mid-fade than the CSS layer did. These curves bring the
 * mid-fade back to the flat canvas's look (matched on the mean brightness at
 * p 0.41, both themes); 0 and 1 are unchanged.
 */
const INK_GAMMA = { dark: 0.65, light: 1.4 };

function InkQuad({ color, light }: { color: string; light: boolean }) {
  const viewport = useThree((s) => s.viewport);
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const ref = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>(null);
  const z = 0.25;
  const h = 2 * (7 - z) * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.2;
  const w = h * (viewport.aspect || 1.6);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const ink = world.c.ink;
    m.material.opacity = world.stats.fx ? Math.pow(ink, light ? INK_GAMMA.light : INK_GAMMA.dark) : ink;
    m.visible = world.c.ink > 0.0005;
  });
  return (
    <mesh ref={ref} position={[0, 0, z]} scale={[w, h, 1]} renderOrder={10} visible={false}>
      <planeGeometry />
      <meshBasicMaterial color={color} transparent opacity={0} depthTest={false} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/* ── the scene ────────────────────────────────────────────────────────── */

export function OpeningLayer({ colors }: { colors: CanvasColors }) {
  const specs = useMemo(() => makeSpecs(), []);
  const root = useRef<THREE.Group>(null);
  const back = useRef<THREE.Group>(null);
  const glassGroup = useRef<THREE.Group>(null);
  const behindPrisms = useFBO({ samples: 4, colorSpace: THREE.SRGBColorSpace });
  const behindGlass = useFBO({ samples: 4, colorSpace: THREE.SRGBColorSpace });

  // Two shared renders: (glow + logo) for the back prisms, then (+ back
  // prisms) for the glass and the front prisms. Priority 0: R3F still draws
  // the frame itself afterwards.
  useFrame(({ gl, scene, camera }) => {
    const r = root.current;
    const b = back.current;
    const g = glassGroup.current;
    if (!r || !b || !g) return;
    // Past the opening (under the wave and beyond) none of it draws.
    r.visible = world.zone === "opening";
    build.ready = true;
    // Once the ink covers the glass nothing shows through it: no glass passes.
    if (!r.visible || world.c.ink >= 0.999) return;
    g.visible = false;
    b.visible = false;
    if (logoMaterial) logoMaterial.uniforms.uFbo.value = 1;
    gl.setRenderTarget(behindPrisms);
    gl.render(scene, camera);
    b.visible = true;
    gl.setRenderTarget(behindGlass);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    if (logoMaterial) logoMaterial.uniforms.uFbo.value = 0;
    g.visible = true;
  });

  return (
    <group ref={root}>
      <Glow color={colors.glow} light={colors.light} />
      <Logo />
      <group ref={back}>
        {specs
          .filter((s) => !s.front)
          .map((s) => (
            <Prism key={s.index} spec={s} buffer={behindPrisms.texture} lineColor={colors.line} light={colors.light} />
          ))}
      </group>
      <group ref={glassGroup}>
        <GlassSheet buffer={behindGlass.texture} />
        {specs
          .filter((s) => s.front)
          .map((s) => (
            <Prism key={s.index} spec={s} buffer={behindGlass.texture} lineColor={colors.line} light={colors.light} />
          ))}
        <InkQuad color={colors.ink} light={colors.light} />
      </group>
    </group>
  );
}

/**
 * Light for the glass to catch: in-scene panels, nothing fetched. Two faint
 * coloured panels give the prisms their spectral edges. Rendered once (again
 * when the theme changes, by its key in WorldCanvas): the slow light band that
 * used to sweep through it every frame showed the cube map's pixels as hard
 * stair-steps across the sheet, and cost a cube render per frame. The band is
 * now a soft CSS sheen over the glass (.va-sheen). It lights the whole world,
 * Let's build's ring too.
 */
export function Panels({ light }: { light: boolean }) {
  const ring = light ? LIGHT.rings : 1;
  return (
    <>
      <Lightformer form="rect" intensity={5} position={[0, 4, 3]} scale={[10, 1.2, 1]} />
      <Lightformer form="rect" intensity={2.5} color={COLORS.lime2} position={[-5, 0, 1]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
      <Lightformer form="rect" intensity={3} position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
      <Lightformer form="rect" intensity={3} position={[0, -4, 2]} rotation-x={-Math.PI / 2} scale={[8, 0.6, 1]} />
      <Lightformer form="ring" intensity={PRISM.sky * ring} color={SKY} position={[3, 3, -3]} scale={2.4} />
      <Lightformer form="ring" intensity={PRISM.rose * ring} color={ROSE} position={[-3, -3, -3]} scale={2.4} />
      {/* A soft panel behind the prisms (after version B's): light coming through them, not only off them. */}
      <Lightformer form="rect" intensity={PRISM.backlight} color="white" position={[2, 2, -4]} scale={[3, 6, 1]} />
    </>
  );
}
