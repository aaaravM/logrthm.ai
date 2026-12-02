import { Environment, Lightformer, MeshTransmissionMaterial, RoundedBox, useFBO } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import * as THREE from "three";
import { PaintedLoop } from "@/components/loop/PaintedLoop";
import { HERO } from "@/content/site";
import { keepCompounds } from "@/lib/text";

/**
 * Dev-only spike for the opening.
 * Layers, back to front: prisms, the green logo (further back),
 * one sheet of glass across the whole screen, then "logrthm.ai" on top.
 * A few prisms float in front of the glass; none ever touches it. The
 * headline sentence sits just below the first screen.
 *
 * Query: ?prisms=0..9  ?front=0..3  ?glass=0  ?dpr=1  ?still=1
 */

const INK = "#11110f";
const GLASS_Z = 0;
const GLASS_HALF_DEPTH = 0.09;

// Frame timing, written by the canvas and read by the DOM meter.
const meter = { ms: 16.7, frames: 0 };

/**
 * One render of everything that isn't glass, shared by every glass surface.
 * Returns the texture and the ref to put on the group that holds the glass.
 */
function useBehindGlass() {
  const glass = useRef<THREE.Group>(null);
  const fbo = useFBO({ samples: 4, colorSpace: THREE.SRGBColorSpace });
  useFrame(({ gl, scene, camera }) => {
    const g = glass.current;
    if (!g) return;
    g.visible = false;
    gl.setRenderTarget(fbo);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    g.visible = true;
  });
  return { buffer: fbo.texture, glass };
}

/** A smooth, bevelled prism: an extruded polygon with rounded edges. */
function prismGeometry(sides: number, radius: number, length: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: radius * 0.12,
    bevelSize: radius * 0.1,
    bevelSegments: 6,
    curveSegments: 1,
  });
  g.center();
  g.computeVertexNormals();
  return g;
}

function mergeGeometries(parts: THREE.BufferGeometry[]) {
  const nonIndexed = parts.map((p) => p.toNonIndexed());
  const total = nonIndexed.reduce((n, p) => n + p.getAttribute("position").count, 0);
  const pos = new Float32Array(total * 3);
  let o = 0;
  for (const p of nonIndexed) {
    pos.set(p.getAttribute("position").array as Float32Array, o);
    o += p.getAttribute("position").count * 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return out;
}

/** A cut crystal: a faceted bipyramid with a band in the middle. */
function crystalGeometry(radius: number, height: number, sides = 8) {
  const band = new THREE.CylinderGeometry(radius * 0.55, radius, height * 0.35, sides, 1);
  const top = new THREE.ConeGeometry(radius * 0.55, height * 0.3, sides, 1);
  top.translate(0, height * 0.325, 0);
  const bottom = new THREE.ConeGeometry(radius, height * 0.55, sides, 1);
  bottom.rotateX(Math.PI);
  bottom.translate(0, -height * 0.45, 0);
  const merged = mergeGeometries([band, top, bottom]);
  merged.computeVertexNormals();
  return merged;
}

type PrismSpec = { geo: THREE.BufferGeometry; base: THREE.Vector3; spin: THREE.Vector3; depth: number; front: boolean };

function makePrisms(back: number, front: number): PrismSpec[] {
  const geos = [
    prismGeometry(3, 0.38, 1.15),
    crystalGeometry(0.36, 1.0),
    prismGeometry(3, 0.28, 1.4),
    crystalGeometry(0.3, 0.9, 6),
    prismGeometry(6, 0.3, 0.6),
    prismGeometry(3, 0.33, 0.9),
    crystalGeometry(0.42, 1.2),
    prismGeometry(4, 0.3, 0.8),
    prismGeometry(3, 0.24, 1.0),
  ];
  // Behind the glass (z well below the glass's back face).
  const backSpots: [number, number, number][] = [
    [-2.6, 1.1, -1.4],
    [2.5, 1.25, -1.9],
    [-2.3, -1.2, -2.3],
    [2.7, -0.9, -1.2],
    [-0.9, 1.6, -2.6],
    [1.2, -1.6, -1.7],
    [-3.4, 0.1, -2.8],
    [3.5, 0.3, -2.5],
    [0.2, -1.9, -3.0],
  ];
  // In front of the glass (z well above its front face), out toward the edges.
  const frontSpots: [number, number, number][] = [
    [-2.35, -0.95, 1.5],
    [2.45, 1.0, 1.3],
    [1.5, -1.15, 1.7],
  ];
  const specs: PrismSpec[] = [];
  const add = (p: [number, number, number], i: number, isFront: boolean) =>
    specs.push({
      geo: geos[i % geos.length],
      base: new THREE.Vector3(...p),
      spin: new THREE.Vector3(0.1 + (i % 3) * 0.05, 0.16 - (i % 2) * 0.06, 0.05 * ((i % 4) - 1.5)),
      depth: isFront ? 1.6 : 0.55 + (p[2] + 3) * 0.15,
      front: isFront,
    });
  backSpots.slice(0, back).forEach((p, i) => add(p, i, false));
  frontSpots.slice(0, front).forEach((p, i) => add(p, i + 3, true));
  return specs;
}

function Prism({ spec, buffer, still }: { spec: PrismSpec; buffer: THREE.Texture; still: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ pointer }, dt) => {
    const m = ref.current;
    if (!m) return;
    const k = Math.min(dt, 1 / 20);
    // Follow the pointer on a spring, scaled by depth (parallax). Only x and
    // y move, so a prism never crosses the glass.
    const tx = spec.base.x + (still ? 0 : pointer.x * 0.4 * spec.depth);
    const ty = spec.base.y + (still ? 0 : pointer.y * 0.28 * spec.depth);
    m.position.x = THREE.MathUtils.damp(m.position.x, tx, 2.4, k);
    m.position.y = THREE.MathUtils.damp(m.position.y, ty, 2.4, k);
    if (!still) {
      m.rotation.x += spec.spin.x * k + pointer.y * 0.22 * k;
      m.rotation.y += spec.spin.y * k + pointer.x * 0.3 * k;
      m.rotation.z += spec.spin.z * k;
    }
  });
  return (
    <mesh
      ref={ref}
      geometry={spec.geo}
      position={spec.base}
      scale={spec.front ? 0.62 : 1}
      rotation={[0.6 + spec.base.x, 0.9 + spec.base.y, spec.base.z]}
    >
      <MeshTransmissionMaterial
        buffer={buffer}
        transmission={1}
        thickness={1.2}
        roughness={0}
        ior={1.62}
        chromaticAberration={1.2}
        anisotropicBlur={0.02}
        distortion={0}
        clearcoat={1}
        clearcoatRoughness={0}
        envMapIntensity={3.2}
        iridescence={1}
        iridescenceIOR={1.3}
        iridescenceThicknessRange={[120, 900]}
        samples={8}
        resolution={1024}
        color="#f3f3f2"
        backside={false}
      />
    </mesh>
  );
}

/** One sheet of glass across the whole screen: clear, with a curved rim just inside the edges. */
function GlassSheet({ buffer }: { buffer: THREE.Texture }) {
  const viewport = useThree((s) => s.viewport);
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  // Size the sheet to the view at its own depth, with a small margin so the rim shows.
  const dist = cam.position.z - GLASS_Z;
  const h = 2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const w = h * (viewport.aspect || 1.6);
  return (
    <RoundedBox args={[w * 0.965, h * 0.94, GLASS_HALF_DEPTH * 2]} radius={0.09} smoothness={8} position={[0, 0, GLASS_Z]}>
      <MeshTransmissionMaterial
        buffer={buffer}
        transmission={1}
        thickness={0.3}
        roughness={0.015}
        ior={1.5}
        chromaticAberration={0.6}
        anisotropicBlur={0.03}
        distortion={0.3}
        distortionScale={0.2}
        temporalDistortion={0.06}
        clearcoat={0.5}
        clearcoatRoughness={0.02}
        envMapIntensity={0.45}
        samples={6}
        resolution={1024}
        color="#ffffff"
        backside={false}
      />
    </RoundedBox>
  );
}

/** A slow light band that sweeps across the glass, so it reads as a surface. */
function Sweep() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.x = Math.sin(clock.elapsedTime * 0.18) * 6;
  });
  return (
    <group ref={ref}>
      <Lightformer form="rect" intensity={6} position={[0, 2, 4]} rotation-x={-0.4} rotation-z={0.5} scale={[0.6, 10, 1]} />
    </group>
  );
}

/** A soft haze far behind everything: light for the prisms to split. */
function Glow() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(207,230,137,0.05)");
    grad.addColorStop(0.5, "rgba(243,243,242,0.012)");
    grad.addColorStop(1, "rgba(17,17,15,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <mesh position={[0, 0, -5]} scale={[20, 12, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

function Meter() {
  useFrame((_, dt) => {
    meter.ms = meter.ms * 0.95 + dt * 1000 * 0.05;
    meter.frames++;
  });
  return null;
}

function Opening({ back, front, glass, still }: { back: number; front: number; glass: boolean; still: boolean }) {
  const { buffer, glass: glassGroup } = useBehindGlass();
  const specs = useMemo(() => makePrisms(back, front), [back, front]);
  return (
    <>
      <color attach="background" args={[INK]} />
      {/* Light for the glass to catch: in-scene light panels, nothing fetched. */}
      <Environment resolution={512} frames={Infinity}>
        <Lightformer form="rect" intensity={4} position={[0, 4, 3]} scale={[10, 1.2, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#cfe689" position={[-5, 0, 1]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
        <Lightformer form="rect" intensity={2} position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
        <Sweep />
      </Environment>
      <Glow />
      {/* The logo, further back behind the glass. */}
      <group position={[0, 0.05, -2.8]} scale={1.75}>
        <PaintedLoop progress={1} interactive={!still} />
      </group>
      {specs
        .filter((s) => !s.front)
        .map((s, i) => (
          <Prism key={`b${i}`} spec={s} buffer={buffer} still={still} />
        ))}
      <group ref={glassGroup}>
        {glass ? <GlassSheet buffer={buffer} /> : null}
        {specs
          .filter((s) => s.front)
          .map((s, i) => (
            <Prism key={`f${i}`} spec={s} buffer={buffer} still={still} />
          ))}
      </group>
      <Meter />
    </>
  );
}

export default function OpeningLab() {
  const [q] = useSearchParams();
  const back = Math.max(0, Math.min(9, Number(q.get("prisms") ?? 7)));
  const front = Math.max(0, Math.min(3, Number(q.get("front") ?? 3)));
  const glass = q.get("glass") !== "0";
  const still = !!q.get("still");
  const dprMax = Number(q.get("dpr") ?? 1.5);
  const [readout, setReadout] = useState("…");

  useEffect(() => {
    let last = meter.frames;
    const id = window.setInterval(() => {
      const fps = (meter.frames - last) * 2;
      last = meter.frames;
      setReadout(`${fps} fps · ${meter.ms.toFixed(1)} ms/frame · dpr ≤ ${dprMax} · ${back} back + ${front} front${glass ? " + glass" : ""}`);
    }, 500);
    return () => window.clearInterval(id);
  }, [dprMax, back, front, glass]);

  return (
    <main className="relative z-[var(--z-overlay)] bg-ink">
      <section className="relative h-svh">
        <Canvas className="!absolute inset-0" flat dpr={[1, dprMax]} camera={{ fov: 30, position: [0, 0, 7] }} gl={{ antialias: true, powerPreference: "high-performance" }}>
          <Opening back={back} front={front} glass={glass} still={still} />
        </Canvas>
        {/* logrthm.ai on top of the glass: the real traced wordmark, never redrawn. */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center px-8">
          <h1 className="w-full max-w-[min(72vw,960px)]">
            <img src="/media/wordmark.svg" alt="logrthm.ai" width={1220} height={380} className="h-auto w-full" />
          </h1>
        </div>
        <p className="mono absolute bottom-4 left-4 text-label text-paper">{readout}</p>
        <p className="absolute right-4 bottom-4 text-label text-dim">?prisms=0..9 ?front=0..3 ?glass=0 ?dpr=1 ?still=1</p>
      </section>
      {/* Just below the first screen: the sentence Google and screen readers read first after the name. */}
      <section className="page-grid py-24">
        <p className="col-span-full font-display text-display text-balance lg:col-span-10">{keepCompounds(HERO.h1)}</p>
        <p className="col-span-full mt-6 font-display text-2xl italic text-dim">{HERO.brandLine}</p>
      </section>
    </main>
  );
}
