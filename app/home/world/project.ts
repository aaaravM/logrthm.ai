import * as THREE from "three";

/**
 * Screen px ↔ world, through the camera as it is this frame. What the world
 * ties to the page (Let's build's ring, its flight into the Ask card) is
 * placed by re-projecting a screen point.
 */
const ndc = new THREE.Vector3();
const dir = new THREE.Vector3();

/** The world point at depth z (a plane facing the camera's default view) under screen point (sx, sy). */
export function screenToWorld(sx: number, sy: number, z: number, camera: THREE.Camera, vw: number, vh: number, out: THREE.Vector3) {
  ndc.set((sx / vw) * 2 - 1, 1 - (sy / vh) * 2, 0.5).unproject(camera);
  const o = camera.position;
  dir.subVectors(ndc, o).normalize();
  const t = Math.abs(dir.z) < 1e-6 ? 0 : (z - o.z) / dir.z;
  return out.copy(o).addScaledVector(dir, t);
}

/** Screen px per world unit at depth z (for sizing things in px). */
export function pxPerUnit(z: number, camera: THREE.PerspectiveCamera, vh: number) {
  const d = Math.max(0.1, camera.position.z - z);
  return vh / (2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}
