import * as THREE from "three";
import { loopSurface } from "@/components/loop/geometry";

/**
 * The logo, cut into glass pieces that shatter into the wave (2026-12-01,
 * re-cut the same night). The pieces are cut from the
 * painted ribbon's own surface (loopSurface(), the function
 * buildLoopGeometry() lays its grid with), so before the break their outer
 * faces are exactly the logo's surface and the logo looks the same.
 *
 * The first cut exploded the ribbon's own triangles, grouped by the nearest
 * seed: its long thin slivers gave every piece saw-toothed, comb-like edges
 * and no body. Now each piece is a solid chunk of the stroke: the stroke is
 * split down its middle into two halves, and each half is cut across at
 * slanted, staggered lines (straight cuts, so straight edges), giving
 * trapezoid and wedge shards about as long as the stroke is wide. Each is
 * closed: its two cut ends and its split face are flat glass faces
 * (aFace 1), hidden while the logo is whole.
 *
 * Per vertex:
 *  aShardC  the piece's centre (the loop's local space)
 *  aSeed    delay 0..0.22 · spin (radians over the fall) · target x −1..1 · target depth
 *  aAxis    the axis it tumbles about
 *  aFace    0 the logo's own surface, 1 a cut face
 */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Half the stroke's width as a fraction of the loop's length (u units): measured from the centreline. */
const HALF_U = 0.0168;

/**
 * `count` pieces (about 220 on desktop, 140 at tablet widths). Returns an
 * indexed geometry (vertices shared inside a piece only).
 */
export function toShardGeometry(count: number) {
  const surface = loopSurface();
  const R = surface.radial; // 28 around: each half takes 14 of the same steps
  const J = R / 2;
  const rows = surface.segments; // 720 along: the same density along the stroke
  const NU = Math.max(16, Math.round(count / 2));
  const seg = 1 / NU;
  const rand = mulberry32(0x5eed);

  // Cut lines across each half: u = U + HALF_U · (slant · cos 2πv + tilt · sin 2πv).
  // Alternating slants make wedges and trapezoids; the second half's cuts sit half a piece along.
  type Cut = { u: number; slant: number; tilt: number };
  const cuts: Cut[][] = [0, 1].map((side) =>
    Array.from({ length: NU + 1 }, (_, k) => {
      // The seam (u 0 = u 1) is one straight cut, so no piece straddles it.
      if (k === 0 || k === NU) return { u: k * seg, slant: 0, tilt: 0 };
      const stagger = side ? 0.5 : 0;
      return {
        u: (k - stagger + (rand() - 0.5) * 0.2) * seg,
        slant: (k % 2 ? 1 : -1) * (0.09 + rand() * 0.05),
        tilt: (rand() - 0.5) * 0.5,
      };
    }),
  );
  const cutAt = (c: Cut, v: number) => c.u + HALF_U * (c.slant * Math.cos(v * Math.PI * 2) + c.tilt * Math.sin(v * Math.PI * 2));

  const pos: number[] = [];
  const nrm: number[] = [];
  const uvs: number[] = [];
  const ctr: number[] = [];
  const face: number[] = [];
  const pieceOf: number[] = [];
  const index: number[] = [];
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const C = new THREE.Vector3();
  const add = (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Vector3, u: number, v: number, f: number, piece: number) => {
    pos.push(p.x, p.y, p.z);
    nrm.push(n.x, n.y, n.z);
    ctr.push(c.x, c.y, c.z);
    uvs.push(u, v);
    face.push(f);
    pieceOf.push(piece);
    return pos.length / 3 - 1;
  };
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const pc = new THREE.Vector3();
  /** A flat face from a ring of points (fanned from its centroid), facing away from the piece's centre. */
  const flat = (ring: { p: THREE.Vector3; c: THREE.Vector3; u: number; v: number }[], piece: number) => {
    mid.set(0, 0, 0);
    let mu = 0;
    let mv = 0;
    for (const r of ring) {
      mid.add(r.p);
      mu += r.u;
      mv += r.v;
    }
    mid.divideScalar(ring.length);
    // The face's normal: Newell's method over the ring, then pointed away from the piece.
    fn.set(0, 0, 0);
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i].p;
      const q = ring[(i + 1) % ring.length].p;
      fn.x += (p.y - q.y) * (p.z + q.z);
      fn.y += (p.z - q.z) * (p.x + q.x);
      fn.z += (p.x - q.x) * (p.y + q.y);
    }
    if (fn.lengthSq() < 1e-14) return;
    fn.normalize();
    const flip = fn.dot(e1.subVectors(mid, pc)) < 0;
    if (flip) fn.negate();
    const c0 = add(mid, fn, ring[0].c, mu / ring.length, mv / ring.length, 1, piece);
    const first = pos.length / 3;
    for (const r of ring) add(r.p, fn, r.c, r.u, r.v, 1, piece);
    for (let i = 0; i < ring.length; i++) {
      const i0 = first + i;
      const i1 = first + ((i + 1) % ring.length);
      // Front face outward: (p1 − p0) × (p2 − p0) along the normal.
      a.fromArray(pos, i0 * 3);
      b.fromArray(pos, i1 * 3);
      e1.subVectors(a, mid);
      e2.subVectors(b, mid);
      if (e1.cross(e2).dot(fn) >= 0) index.push(c0, i0, i1);
      else index.push(c0, i1, i0);
    }
  };

  const centres: THREE.Vector3[] = [];
  let piece = 0;
  for (let side = 0; side < 2; side++) {
    // Side 0: the half round v 0 (−¼..¼), side 1: round v ½ (¼..¾). v stays unwrapped (the shader's cos is periodic).
    const v0 = side ? 0.25 : -0.25;
    for (let k = 0; k < NU; k++) {
      const A = cuts[side][k];
      const B = cuts[side][k + 1];
      const vs = Array.from({ length: J + 1 }, (_, j) => v0 + (0.5 * j) / J);
      const len = Math.max(...vs.map((v) => cutAt(B, v) - cutAt(A, v)));
      const M = Math.max(2, Math.ceil(len * rows));
      // The piece's grid on the surface: rows along u (between its two cuts), columns round v.
      const grid: { p: THREE.Vector3; c: THREE.Vector3; n: THREE.Vector3; u: number; v: number }[][] = [];
      for (let i = 0; i <= M; i++) {
        const row: (typeof grid)[number] = [];
        for (const v of vs) {
          const ua = cutAt(A, v);
          const u = Math.min(1, Math.max(0, ua + ((cutAt(B, v) - ua) * i) / M));
          surface.sample(u, ((v % 1) + 1) % 1, P, N, C);
          row.push({ p: P.clone(), c: C.clone(), n: N.clone(), u, v });
        }
        grid.push(row);
      }
      pc.set(0, 0, 0);
      for (const row of grid) for (const g of row) pc.add(g.p);
      pc.divideScalar((M + 1) * (J + 1));
      centres.push(pc.clone());
      // The logo's own surface (the same winding as buildLoopGeometry: outside is the front face).
      const first = pos.length / 3;
      for (const row of grid) for (const g of row) add(g.p, g.n, g.c, g.u, g.v, 0, piece);
      for (let i = 0; i < M; i++)
        for (let j = 0; j < J; j++) {
          const i0 = first + i * (J + 1) + j;
          const i1 = first + (i + 1) * (J + 1) + j;
          index.push(i0, i0 + 1, i1, i1, i0 + 1, i1 + 1);
        }
      // The two cut ends: the half-ring of the cross-section, closed by the split line.
      flat(grid[0], piece);
      flat(grid[M], piece);
      // The split face down the stroke's middle: the strip between its first and last columns.
      const split = [...grid.map((row) => row[0]), ...grid.map((row) => row[J]).reverse()];
      // A long strip isn't flat enough to fan from one point: quads along it instead.
      const firstS = pos.length / 3;
      for (const s of split) add(s.p, s.n, s.c, s.u, s.v, 1, piece);
      for (let i = 0; i < M; i++) {
        // Row i of column 0 is split[i]; row i of column J is split[2M + 1 − i].
        const q = [firstS + i, firstS + i + 1, firstS + 2 * M + 1 - (i + 1), firstS + 2 * M + 1 - i];
        a.fromArray(pos, q[0] * 3);
        b.fromArray(pos, q[1] * 3);
        e1.subVectors(b, a);
        e2.fromArray(pos, q[3] * 3).sub(a);
        fn.crossVectors(e1, e2).normalize();
        mid.copy(a).add(b).multiplyScalar(0.5);
        if (fn.dot(e1.subVectors(mid, pc)) < 0) fn.negate();
        for (const id of q) nrm.splice(id * 3, 3, fn.x, fn.y, fn.z);
        a.fromArray(pos, q[0] * 3);
        e1.subVectors(b, a);
        e2.fromArray(pos, q[3] * 3).sub(a);
        if (e1.cross(e2).dot(fn) >= 0) index.push(q[0], q[1], q[3], q[1], q[2], q[3]);
        else index.push(q[0], q[3], q[1], q[1], q[3], q[2]);
      }
      piece++;
    }
  }

  // Per piece: where it goes and how it turns.
  const per = new Float32Array(piece * 7);
  const axis = new THREE.Vector3();
  for (let s = 0; s < piece; s++) {
    axis.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
    if (axis.lengthSq() < 1e-4) axis.set(0, 1, 0);
    axis.normalize();
    per[s * 7] = rand() * 0.22; // delay
    per[s * 7 + 1] = (2 + rand() * 5) * (rand() < 0.5 ? -1 : 1); // spin
    per[s * 7 + 2] = rand() * 2 - 1; // where across the screen it lands
    per[s * 7 + 3] = 0.6 + rand(); // depth in front of the glass
    per[s * 7 + 4] = axis.x;
    per[s * 7 + 5] = axis.y;
    per[s * 7 + 6] = axis.z;
  }
  const n = pos.length / 3;
  const centre = new Float32Array(n * 3);
  const seed = new Float32Array(n * 4);
  const ax = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const id = pieceOf[i];
    centre[i * 3] = centres[id].x;
    centre[i * 3 + 1] = centres[id].y;
    centre[i * 3 + 2] = centres[id].z;
    seed.set(per.subarray(id * 7, id * 7 + 4), i * 4);
    ax.set(per.subarray(id * 7 + 4, id * 7 + 7), i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute("aCenter", new THREE.Float32BufferAttribute(ctr, 3));
  g.setAttribute("aShardC", new THREE.BufferAttribute(centre, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  g.setAttribute("aAxis", new THREE.BufferAttribute(ax, 3));
  g.setAttribute("aFace", new THREE.Float32BufferAttribute(face, 1));
  g.setIndex(index);
  g.computeBoundingSphere();
  return { geometry: g, pieces: piece, curve: surface.curve };
}
