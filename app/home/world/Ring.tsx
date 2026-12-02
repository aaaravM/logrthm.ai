import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { COLORS } from "@/lib/brand";
import { DEFAULT, loopPoints } from "../sections/loop-math";
import { anchors } from "./anchors";
import { ROSE, SKY } from "./prisms";
import { pxPerUnit, screenToWorld } from "./project";
import { ring, ringAvailable, ringLand, ringRelease, ringRequest, ringStep, ringSuspend } from "./ring-state";
import { world } from "./store";

/**
 * Let's build's climax: the loop painted from the
 * visitor's words lifts off its plate into a ring of glass, in the same place
 * and the same shape (a tube along loop-math's own 220 points, as thick as the
 * painted stroke), and turns. Three coloured lights (sky, rose, lime) circle
 * it, in front and behind, and their highlights slide over it: the rainbow it
 * catches. "Ask for an app" flies it down into the Ask card, where the card's
 * frosted glass swallows it (ring-state.ts has the life cycle).
 *
 * The lights are uniforms in the ring's own shader, not scene lights, so
 * nothing else in the world (the opening's glass above all) changes or
 * recompiles; they are 0 everywhere but Let's build. The soft glow behind it
 * is a sprite: post effects don't run over the see-through canvas.
 */

/** The ring sits a little in front of the page plane, so its lights can circle behind and in front of it. */
const DEPTH = 0.4;
const FLIGHT_MS = 1200;
/** The loop's width when it lands in the card, px. */
const LAND_PX = 150;
/** It starts the flight at this share of its size, kept wholly on screen. */
const FLY_SCALE = 0.6;
/**
 * At rest it sways about its vertical axis, never past ±SWAY (2026-12-01
 * review: a full turn went edge-on, a thin line that read as a glitch): a
 * wide swing every TURN_EVERY seconds, a slow drift between.
 */
const SWAY = (58 * Math.PI) / 180;
const TURN = 2.4;
const TURN_EVERY = 7;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** The loop's half-width as a share of its 400-unit box (it spans 300 of them), plus a margin. */
const HALF = 0.4;

function ringMaterial(color: THREE.Color, light: boolean) {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    iridescence: 1,
    iridescenceIOR: 1.6,
    iridescenceThicknessMinimum: 120,
    iridescenceThicknessMaximum: 680,
    envMapIntensity: light ? 2.4 : 3.2,
    transparent: true,
    opacity: 0,
    depthWrite: true,
  });
  const uniforms = {
    uLightPos: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
    uLightCol: { value: [SKY.clone(), ROSE.clone(), new THREE.Color(COLORS.lime2)] },
    uLightAmt: { value: 0 },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform vec3 uLightPos[3];
        uniform vec3 uLightCol[3];
        uniform float uLightAmt;`,
      )
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `
        // The three circling coloured lights (view space): a faint wash and a sharp, narrow
        // glint each that slides over the tube as they circle (2026-12-01 review: they hardly showed).
        vec3 hwV = normalize(vViewPosition);
        for (int i = 0; i < 3; i++) {
          vec3 hwL = uLightPos[i] + vViewPosition;
          float hwD = length(hwL);
          hwL /= max(hwD, 1e-4);
          float hwFall = 1.0 / (1.0 + hwD * hwD * 0.18);
          float hwDiff = max(dot(normal, hwL), 0.0);
          float hwSpec = pow(max(dot(normal, normalize(hwL + hwV)), 0.0), 110.0);
          outgoingLight += uLightCol[i] * (hwDiff * 0.35 + hwSpec * 9.0) * hwFall * uLightAmt;
        }
        // Glass: clearer where it faces you, brighter at the edges, and a thin-film edge that runs
        // through sky, rose and lime with the angle (the prisms' rainbow).
        float hwNV = abs(dot(normal, hwV));
        float hwF = pow(1.0 - hwNV, 2.0);
        float hwH = fract(hwF * 1.4 + normal.y * 0.25 + normal.x * 0.15);
        vec3 hwFilm = hwH < 0.333 ? mix(uLightCol[0], uLightCol[1], hwH * 3.0) : hwH < 0.667 ? mix(uLightCol[1], uLightCol[2], hwH * 3.0 - 1.0) : mix(uLightCol[2], uLightCol[0], hwH * 3.0 - 2.0);
        outgoingLight += hwFilm * pow(1.0 - hwNV, 3.0) * 0.55;
        gl_FragColor = vec4(outgoingLight, diffuseColor.a * mix(0.5, 1.0, hwF));`,
      );
  };
  m.customProgramCacheKey = () => "hw-ring";
  m.userData.hw = uniforms;
  return m;
}
type RingUniforms = { uLightPos: { value: THREE.Vector3[] }; uLightCol: { value: THREE.Color[] }; uLightAmt: { value: number } };

function glowTexture(color: string, light: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const n = parseInt(color.replace("#", ""), 16) || parseInt(COLORS.lime2.replace("#", ""), 16);
  const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, `rgba(${rgb},${light ? 0.18 : 0.12})`);
  grad.addColorStop(0.5, `rgba(${rgb},${light ? 0.07 : 0.05})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The tube along the loop, in the painting's 400-unit box (centred, y up). */
function tubeOf(v: number[]) {
  const { pts, width } = loopPoints(v);
  const curve = new THREE.CatmullRomCurve3(
    pts.map(([x, y]) => new THREE.Vector3(x - 200, -(y - 200), 0)),
    true,
    "centripetal",
  );
  return { geometry: new THREE.TubeGeometry(curve, 440, width / 2, 16, true), pts };
}

const at = new THREE.Vector3();
const p3 = new THREE.Vector3();

/**
 * Where coloured light i (0..2) circles the ring: screen px and a depth, round
 * its centre (x, y) on a tilted orbit about as wide as the loop, the lower half
 * nearer the viewer, the upper half behind it. (Travelling prisms used to
 * carry these lights; they came out on 2026-12-01, the lights stayed.)
 */
function lightAt(i: number, x: number, y: number, box: number, t: number, out: THREE.Vector3) {
  const a = (i / 5) * Math.PI * 2 + t * 0.35;
  out.set(x + Math.cos(a) * box * 0.4, y + Math.sin(a) * box * 0.17 + Math.sin(t * 0.6 + i * 1.3) * box * 0.03, 0.4 + Math.sin(a) * 0.9);
  return out;
}

export function Ring({ paper, lime, lime2, light }: { paper: string; lime: string; lime2: string; light: boolean }) {
  const group = useRef<THREE.Group>(null);
  const spinner = useRef<THREE.Group>(null);
  const tube = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>(null);
  // Dark: clear paper glass, like the painted stroke. Light: lime toward the dark paper, so it shows on the pale green.
  const tint = useMemo(() => (light ? new THREE.Color(lime).lerp(new THREE.Color(paper), 0.35) : new THREE.Color(paper)), [light, lime, paper]);
  const material = useMemo(() => ringMaterial(tint, light), [tint, light]);
  const glowTex = useMemo(() => glowTexture(lime2, light), [lime2, light]);
  // Built from the default loop at once (hidden), so its shader is warmed up with everything else.
  const initial = useMemo(() => ({ ...tubeOf(DEFAULT.v), key: -1 }), []);
  const shape = useRef(initial);
  const local = useRef({ alpha: 0, clock: 0, sway: 0, tiltX: 0, tiltY: 0, landAt: 0 });
  const pointerAt = useRef({ x: 0, y: 0 });

  useEffect(() => {
    ring.mounted = true;
    const move = (e: PointerEvent) => {
      pointerAt.current.x = (e.clientX / innerWidth) * 2 - 1;
      pointerAt.current.y = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      ring.mounted = false;
      removeEventListener("pointermove", move);
      // The SVG painting is back whenever the ring can't be drawn.
      ringRelease(true);
    };
  }, []);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => glowTex.dispose(), [glowTex]);
  useEffect(() => {
    const s = shape;
    return () => s.current.geometry.dispose();
  }, []);

  useFrame(({ camera }) => {
    const g = group.current;
    const sp = spinner.current;
    const mesh = tube.current;
    const gl = glow.current;
    if (!g || !sp || !mesh || !gl) return;
    const cam = camera as THREE.PerspectiveCamera;
    const mat = mesh.material as THREE.MeshPhysicalMaterial;
    const uniforms = mat.userData.hw as RingUniforms;
    const L = local.current;
    const dt = Math.min(world.dt, 1 / 20);
    const vw = world.vw;
    const vh = world.vh;
    // Never while still or narrow: the SVG painting shows instead.
    if (ring.state !== "off" && (world.still || vw < 768)) ringSuspend();
    else if (ring.pending && ringAvailable()) ringRequest(ring.pending, ring.plate);
    const st = ring.state;

    if (ring.key !== shape.current.key && ring.v) {
      shape.current.geometry.dispose();
      shape.current = { ...tubeOf(ring.v), key: ring.key };
      mesh.geometry = shape.current.geometry;
      L.clock = 0;
    }

    // Fades.
    if (st === "in") {
      L.alpha = Math.min(1, L.alpha + dt / 0.6);
      if (L.alpha >= 1) ringStep("shown");
    } else if (st === "out") {
      L.alpha = Math.max(0, L.alpha - dt / 0.25);
      if (L.alpha <= 0) ringStep("off");
    } else if (st === "landing") {
      L.alpha = Math.max(0, L.alpha - dt / 0.45);
      if (L.alpha <= 0) ringStep("gone");
    } else if (st === "off" || st === "gone") {
      L.alpha = 0;
    }

    const p = anchors.build.plate;
    const box0 = p.r - p.l;
    const sy = world.scrollY;
    // Gone into the card: back over its plate when the plate is on screen again.
    if (st === "gone" && p.b - sy > 0 && p.t - sy < vh && world.zone === "green") ringStep("in");

    const showing = world.zone === "green" && L.alpha > 0.001 && st !== "off" && st !== "gone";
    g.visible = showing;
    world.stats.ring.alpha = +L.alpha.toFixed(3);
    world.stats.ring.lights = 0;
    uniforms.uLightAmt.value = 0;
    if (!showing) return;

    // Where: over its plate, or on its way to the card.
    let x = (p.l + p.r) / 2;
    let y = (p.t + p.b) / 2 - sy;
    let box = box0;
    const spin = 1 + Math.min(2, Math.abs(world.velocity) * 0.01);
    const flight = st === "flying" || st === "landing";
    let roll = 0;
    if (flight) {
      // 2026-12-01 review: the flight mostly happened off screen (the plate had scrolled away by the
      // time "Ask for an app" was centred). Now it starts wholly on screen, at 60% of its size, rides
      // just above the card's top edge in the clear while the page glides the card up (the card's
      // frosted glass would blur it), then drops into the card's middle with a little overshoot,
      // tumbling in its own plane (never edge-on). It is on screen the whole 1.2 s.
      const f = ring.fly;
      const t = st === "landing" ? 1 : clamp((world.now - f.t0) / FLIGHT_MS, 0, 1);
      const s = anchors.ask.slab;
      const b0 = f.box * FLY_SCALE;
      const r0 = b0 * HALF + 12;
      const sx = clamp(f.x, r0, vw - r0);
      const sY = clamp(f.y, r0 + 56, vh - r0);
      // The card where it is now (the page is gliding to it): its middle, kept on screen.
      const top = s.t - sy;
      const bottom = s.b - sy;
      const landBox = LAND_PX / 0.75;
      const rl = landBox * HALF + 12;
      const ex = clamp((s.l + s.r) / 2, rl, vw - rl);
      const ey = clamp((top + bottom) / 2, Math.max(top + rl, vh * 0.3), Math.max(vh * 0.3, Math.min(bottom - rl, vh * 0.62)));
      const cx = (sx + ex) / 2;
      const cy = Math.max(sY, ey) + vh * 0.1;
      // Eased along a curve, with a small overshoot into the card at the end.
      const e = ease(t) + 0.07 * Math.sin(Math.PI * clamp((t - 0.62) / 0.38, 0, 1));
      const box1 = b0 + (landBox - b0) * Math.min(1, e);
      const r1 = box1 * HALF + 8;
      x = clamp((1 - e) * (1 - e) * sx + 2 * (1 - e) * e * cx + e * e * ex, r1, vw - r1);
      y = (1 - e) * (1 - e) * sY + 2 * (1 - e) * e * cy + e * e * ey;
      // Over the card's top edge until the last part, then in.
      const above = Math.max(r1 + 56, top - r1 - 6);
      const drop = THREE.MathUtils.smoothstep(t, 0.68, 0.86);
      y = clamp(y + (Math.min(y, above) - y) * (1 - drop), r1, vh - r1);
      box = box1 * (1 + 0.08 * Math.sin(Math.PI * clamp((t - 0.75) / 0.25, 0, 1)));
      roll = (st === "landing" ? 1 : ease(t)) * Math.PI * 2 * (f.x < ex ? -1 : 1);
      if (st === "flying" && t >= 1) {
        ring.at.x = x;
        ring.at.y = y;
        ringLand();
      }
    } else {
      ring.screen.x = x;
      ring.screen.y = y;
      ring.screen.box = box;
    }
    ring.at.x = x;
    ring.at.y = y;
    ring.at.box = box;

    screenToWorld(x, y, DEPTH, cam, vw, vh, g.position);
    const scale = box / 400 / pxPerUnit(DEPTH, cam, vh);
    g.scale.setScalar(Math.max(1e-4, scale));

    // A wide swing every few seconds, a slow drift between, never past ±SWAY; the pointer tips it a little.
    if (!world.debug.freeze) L.clock += dt * spin;
    const phase = L.clock % TURN_EVERY;
    const swing = Math.sin(ease(clamp(phase / TURN, 0, 1)) * Math.PI * 2) * 0.8;
    const k = 1 - Math.exp(-4 * dt);
    L.tiltX += (pointerAt.current.y * 0.12 - L.tiltX) * k;
    L.tiltY += (pointerAt.current.x * 0.12 - L.tiltY) * k;
    // Facing the camera exactly, so its outline is the painting's.
    g.quaternion.copy(cam.quaternion);
    const yaw = flight ? 0 : clamp(swing * SWAY + Math.sin(L.clock * 0.7) * 0.2 * SWAY + L.tiltY, -SWAY, SWAY);
    sp.rotation.set(flight ? 0.25 * Math.sin(L.clock * 2) : L.tiltX, yaw, roll);

    const a = L.alpha;
    mat.opacity = 0.95 * a;
    // Landing: the glow flares as the card's glass swallows it.
    const flare = st === "landing" ? Math.sin(Math.PI * (1 - a)) : 0;
    gl.material.opacity = Math.min(1, a + flare * 1.2);
    gl.scale.set(560 * (1 + flare * 0.9), 560 * (1 + flare * 0.9), 1);

    // The three coloured lights circling it (view space for the shader).
    if (st !== "flying" && st !== "landing") {
      for (let i = 0; i < 3; i++) {
        lightAt(i, x, y, box, world.time, p3);
        screenToWorld(p3.x, p3.y, p3.z, cam, vw, vh, at);
        uniforms.uLightPos.value[i].copy(at).applyMatrix4(cam.matrixWorldInverse);
      }
      uniforms.uLightAmt.value = a;
      world.stats.ring.lights = +a.toFixed(3);
    }

    // Debug: the loop's box on screen (its centre line, like the SVG path's own box).
    if (world.debug.on) {
      g.updateMatrixWorld();
      let l = Infinity;
      let t = Infinity;
      let r = -Infinity;
      let b = -Infinity;
      for (const [px, py] of shape.current.pts) {
        p3.set(px - 200, -(py - 200), 0).applyMatrix4(sp.matrixWorld).project(cam);
        const sx = ((p3.x + 1) / 2) * vw;
        const sy2 = ((1 - p3.y) / 2) * vh;
        l = Math.min(l, sx);
        r = Math.max(r, sx);
        t = Math.min(t, sy2);
        b = Math.max(b, sy2);
      }
      world.stats.ring.bbox = [Math.round(l), Math.round(t), Math.round(r), Math.round(b)];
    }
  });

  return (
    <group ref={group} visible={false}>
      <mesh ref={glow} position={[0, 0, -60]} scale={[560, 560, 1]} renderOrder={18}>
        <planeGeometry />
        <meshBasicMaterial map={glowTex} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={spinner}>
        <mesh ref={tube} geometry={initial.geometry} material={material} renderOrder={19} />
      </group>
    </group>
  );
}
