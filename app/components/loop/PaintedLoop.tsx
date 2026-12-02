import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getScene, markMilestone } from "@/lib/scene-store";
import { buildLoopGeometry } from "./geometry";
import { createLoopMaterial } from "./material";

type Props = {
  /** 0..1 painted amount; animate it to draw the loop on. */
  progress?: number;
  /** Lean toward the cursor and catch light on the nearest arc (hero). */
  interactive?: boolean;
  /** Fixed tilt in radians, for screenshots and static framing. */
  tilt?: [number, number];
  /**
   * CSS selector of a square DOM box (the SVG loop's box). Each frame the loop
   * is placed and scaled to sit exactly on it, so DOM layout stays the source
   * of truth and the canvas follows scroll and resize. It goes where its box
   * goes: it never docks in a corner and never leaves its section.
   */
  anchor?: string;
};

type LoopMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

const VIEWBOX = 400; // brand/loop SVGs are 400×400
const MAX_LEAN = 0.1; // ≈ 6°, rigid lean only (never deformed)

// Per-frame scratch, never read during render.
const pointerLocal = new THREE.Vector3();
const rayDir = new THREE.Vector3();

/** The logo's loop as a hand-painted 3D ribbon. */
export function PaintedLoop({ progress = 1, interactive = true, tilt = [0, 0], anchor }: Props) {
  const built = useMemo(() => buildLoopGeometry(), []);
  useEffect(() => markMilestone("geometry"), []);
  const material = useMemo(() => createLoopMaterial(), []);
  const group = useRef<THREE.Group>(null);
  const mesh = useRef<LoopMesh>(null);
  const anchorEl = useRef<Element | null>(null);

  useEffect(
    () => () => {
      built.geometry.dispose();
      material.dispose();
    },
    [built, material],
  );

  useFrame(({ pointer, camera, size }, dt) => {
    const g = group.current;
    const m = mesh.current;
    if (!g || !m) return;
    const u = m.material.uniforms;
    const k = Math.min(dt, 1 / 20);
    u.uTime.value += k;
    const scene = getScene();
    u.uProgress.value = Math.min(progress, scene.loopProgress);

    // Where the loop should sit, as a square box in CSS px. DOM layout is the
    // source of truth; the canvas follows scroll and resize every frame.
    if (anchor) {
      if (!anchorEl.current?.isConnected) anchorEl.current = document.querySelector(anchor);
      const el = anchorEl.current;
      if (!el) {
        g.visible = false;
        return;
      }
      const W = size.width;
      const H = size.height;
      const r = el.getBoundingClientRect();
      const cam = camera as THREE.PerspectiveCamera;
      const worldH = 2 * cam.position.z * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
      const pxToWorld = worldH / H;
      const pxPerUnit = r.width / VIEWBOX;
      const cx = r.left + built.center.x * pxPerUnit;
      const cy = r.top + built.center.y * pxPerUnit;
      g.position.set((cx - W / 2) * pxToWorld, -(cy - H / 2) * pxToWorld, 0);
      g.scale.setScalar((built.span / 2) * pxPerUnit * pxToWorld);
      g.visible = r.bottom > -r.width * 0.2 && r.top < H * 1.2;
    }

    // The 404's toy: the DOM physics owns the in-plane spin (CSS turns clockwise).
    const toy = anchorEl.current?.getAttribute("data-loop-anchor") === "toy";

    if (interactive) {
      g.rotation.x = THREE.MathUtils.damp(g.rotation.x, tilt[0] - pointer.y * MAX_LEAN, 3.5, k);
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, tilt[1] + pointer.x * MAX_LEAN, 3.5, k);
      g.rotation.z = toy ? -scene.toyAngle : 0;
      // Pointer → the loop's plane (ray/plane intersection at world z = 0).
      rayDir.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize();
      const t = -camera.position.z / rayDir.z;
      pointerLocal.copy(camera.position).addScaledVector(rayDir, t);
      g.worldToLocal(pointerLocal);
      u.uPointer.value.lerp(pointerLocal, 1 - Math.exp(-10 * k));

      // Which arc catches the light comes from the DOM index (hover, focus, the log).
    } else {
      g.rotation.set(tilt[0], tilt[1], toy ? -scene.toyAngle : 0);
    }
  });

  return (
    <group ref={group}>
      <mesh ref={mesh} geometry={built.geometry} material={material} />
    </group>
  );
}
