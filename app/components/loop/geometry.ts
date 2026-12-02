import * as THREE from "three";
import centerline from "../../../brand/loop-centerline.json";

/**
 * Builds the logo's loop as a painted ribbon: a closed tube that follows the
 * traced centerline of the brush stroke (brand/loop-centerline.json), with the
 * stroke's real width at every point and a flattened cross-section, like paint
 * laid on a surface rather than a pipe.
 *
 * uv.x runs along the stroke (0 → 1, where the painter starts → back to start),
 * uv.y runs around the cross-section. Shaders use uv.x for draw-on and bristle
 * streaks, uv.y for the bristle direction.
 */
export type LoopGeometryOptions = {
  /** Samples along the stroke. */
  segments?: number;
  /** Samples around the cross-section. */
  radial?: number;
  /** Cross-section height as a fraction of its width (paint thickness). */
  thickness?: number;
  /** Out-of-plane wave, in fitted units; 0 keeps the logo perfectly flat. */
  depth?: number;
  /** Amount of hand-painted wobble on the stroke's edges (fraction of width). */
  wobble?: number;
  /** Fitted size: the loop's larger side spans this many world units. */
  size?: number;
};

const DEFAULTS: Required<LoopGeometryOptions> = {
  segments: 720,
  radial: 28,
  thickness: 0.28,
  depth: 0.09,
  wobble: 0.05,
  size: 2,
};

// Deterministic 1D value noise, periodic over [0, 1) so the seam is invisible.
function periodicNoise(t: number, freq: number, seed: number) {
  const x = t * freq;
  const i = Math.floor(x);
  const f = x - i;
  const hash = (n: number) => {
    const k = ((n % freq) + freq) % freq;
    const s = Math.sin(k * 127.1 + seed * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u; // 0..1
}

/**
 * The painted ribbon as a surface: sample(u, v) gives the point, its normal
 * and the stroke's centre at u (along, 0..1) and v (around, 0..1), exactly as
 * buildLoopGeometry lays its grid (it uses this). The home page's shatter
 * (home/world/shards.ts) cuts its pieces from the same surface.
 */
export function loopSurface(options: LoopGeometryOptions = {}) {
  const o = { ...DEFAULTS, ...options };
  const pts = centerline.points as [number, number][];
  const half = centerline.halfWidth as number[];

  // Fit the SVG-space centerline into [-size/2, size/2], y up.
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const scale = o.size / span;

  const n = pts.length;
  const control = pts.map(([x, y], i) => {
    const t = i / n;
    // Three lobes rise and fall gently, so the loop reads flat from the front
    // and turns into an object when it rotates.
    const z = o.depth * Math.sin(t * Math.PI * 2 * 3 + 0.6);
    return new THREE.Vector3((x - cx) * scale, -(y - cy) * scale, z);
  });
  const curve = new THREE.CatmullRomCurve3(control, true, "centripetal");

  const halfAt = (u: number) => {
    const x = u * n;
    const i = Math.floor(x) % n;
    const f = x - Math.floor(x);
    return (half[i] * (1 - f) + half[(i + 1) % n] * f) * scale;
  };

  const S = o.segments;
  const up = new THREE.Vector3(0, 0, 1);
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const Tn = new THREE.Vector3();
  const Tp = new THREE.Vector3();
  const K = new THREE.Vector3();
  const length = curve.getLength();
  // The frame at u (cached: a grid asks for the same u for every v).
  let frameU = NaN;
  let w = 0;
  let innerSign = 1;
  let maxInner = Infinity;
  /** The exact frame at u (P, T, N, B, w, innerSign, maxInner). */
  const exact = (u: number) => {
    curve.getPointAt(u % 1, P);
    curve.getTangentAt(u % 1, T);
    N.crossVectors(up, T).normalize(); // in the painting's plane, across the stroke
    B.crossVectors(T, N).normalize(); // out of the plane (paint thickness)
    w = halfAt(u % 1);
    // On the inside of a tight bend the stroke can't be wider than the bend's
    // radius, or the surface folds over itself. Clamp that side only.
    curve.getTangentAt((u + 1 / S) % 1, Tn);
    curve.getTangentAt((u - 1 / S + 1) % 1, Tp);
    K.subVectors(Tn, Tp).divideScalar((2 / S) * length); // dT/ds
    const kappa = K.length();
    innerSign = K.dot(N) >= 0 ? 1 : -1; // which side of the stroke is inside the bend
    maxInner = kappa > 1e-6 ? 0.92 / kappa : Infinity;
  };
  // Frames between the grid's rows (the shatter's slanted cuts ask for thousands of
  // different u): interpolated between exact frames 4 per row, computed once each.
  // At a row (u = i / S) the frame is always exact, so the grid is unchanged.
  const F = S * 4;
  const table = new Float32Array((F + 1) * 9);
  const filled = new Uint8Array(F + 1);
  const node = (k: number) => {
    if (!filled[k]) {
      exact(k / F);
      table.set([P.x, P.y, P.z, T.x, T.y, T.z, w, innerSign, Math.min(maxInner, 1e6)], k * 9);
      filled[k] = 1;
      frameU = NaN;
    }
    return k * 9;
  };
  const frame = (u: number) => {
    if (u === frameU) return;
    const x = u * F;
    const k = Math.floor(x);
    const f = x - k;
    if (f < 1e-7 || f > 1 - 1e-7 || k >= F) {
      frameU = u;
      exact(u);
      return;
    }
    const a = node(k);
    const b = node(k + 1);
    const lerp = (i: number) => table[a + i] + (table[b + i] - table[a + i]) * f;
    P.set(lerp(0), lerp(1), lerp(2));
    T.set(lerp(3), lerp(4), lerp(5)).normalize();
    N.crossVectors(up, T).normalize();
    B.crossVectors(T, N).normalize();
    w = lerp(6);
    innerSign = table[(f < 0.5 ? a : b) + 7];
    maxInner = lerp(8);
    frameU = u;
  };

  /** The surface at (u, v): point, outward normal and the stroke's centre. */
  const sample = (u: number, v: number, pos: THREE.Vector3, normal: THREE.Vector3, centre: THREE.Vector3) => {
    frame(u);
    const th = v * Math.PI * 2;
    const c = Math.cos(th);
    const s = Math.sin(th);
    // Uneven, hand-painted edges: each side of the stroke wobbles on its own.
    const side = c >= 0 ? 0 : 1;
    const edge = 1 + o.wobble * (periodicNoise(u % 1, 90, 1 + side) * 2 - 1) * Math.abs(c);
    const inside = Math.sign(c) === innerSign;
    const a = inside ? Math.min(w * edge, maxInner) : w * edge;
    const b = w * o.thickness;
    pos.copy(P).addScaledVector(N, c * a).addScaledVector(B, s * b);
    centre.copy(P);
    // Ellipse normal.
    tmp.set(0, 0, 0).addScaledVector(N, c / a).addScaledVector(B, s / b).normalize();
    normal.copy(tmp);
  };

  return { curve, scale, center: { x: cx, y: cy }, span, sample, segments: S, radial: o.radial };
}

export function buildLoopGeometry(options: LoopGeometryOptions = {}) {
  const surface = loopSurface(options);
  const { curve, scale, center, span, sample } = surface;
  const S = surface.segments;
  const R = surface.radial;
  const positions = new Float32Array((S + 1) * (R + 1) * 3);
  const normals = new Float32Array((S + 1) * (R + 1) * 3);
  const uvs = new Float32Array((S + 1) * (R + 1) * 2);
  const centers = new Float32Array((S + 1) * (R + 1) * 3);
  const pos = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const ctr = new THREE.Vector3();

  for (let i = 0; i <= S; i++) {
    const u = i / S;
    for (let j = 0; j <= R; j++) {
      const v = j / R;
      sample(u, v, pos, nrm, ctr);
      const k = (i * (R + 1) + j) * 3;
      positions[k] = pos.x;
      positions[k + 1] = pos.y;
      positions[k + 2] = pos.z;
      centers[k] = ctr.x;
      centers[k + 1] = ctr.y;
      centers[k + 2] = ctr.z;
      normals[k] = nrm.x;
      normals[k + 1] = nrm.y;
      normals[k + 2] = nrm.z;
      const q = (i * (R + 1) + j) * 2;
      uvs[q] = u;
      uvs[q + 1] = v;
    }
  }

  const index: number[] = [];
  for (let i = 0; i < S; i++) {
    for (let j = 0; j < R; j++) {
      const a = i * (R + 1) + j;
      const b = (i + 1) * (R + 1) + j;
      // Counter-clockwise seen from outside, so the outer surface is the front face.
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  // Centre of the stroke for every vertex: lets the shader taper the brush tip.
  geometry.setAttribute("aCenter", new THREE.BufferAttribute(centers, 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  // center/span (SVG viewBox units) let callers map the 400×400 SVG onto the 3D loop.
  return { geometry, curve, scale, center, span };
}
