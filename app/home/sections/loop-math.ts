import data from "./vectors.json";

/**
 * From 384 numbers to a loop: subtract the mean
 * of the stored vectors, project onto 18 fixed random directions (seeded, so
 * the same words always paint the same loop, and close problems paint close
 * loops), clamp to ±2.5. Sixteen numbers set 8 harmonics,
 *   r(θ) = 1 + Σₖ₌₂…₉ aₖ cos(kθ − φₖ),  aₖ ≤ 0.3/k  (so Σaₖ < 0.55),
 * which keeps r > 0.45: always one simple closed loop. The last two set the
 * stroke's width and its bristle.
 */
export const DIM = 384;
export type Vec = number[];
export type Stored = { text: string; v: Vec };

export const DEFAULT: Stored = data.default;
export const EXAMPLES: Stored[] = data.examples;

const all = [DEFAULT, ...EXAMPLES];
const MU = Array.from({ length: DIM }, (_, i) => all.reduce((s, x) => s + x.v[i], 0) / all.length);

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(36674);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());
const P = Array.from({ length: 18 }, () => {
  const r = Array.from({ length: DIM }, gauss);
  const n = Math.hypot(...r);
  return r.map((x) => x / n);
});

export function toZ(v: Vec): number[] {
  return P.map((row) => {
    let s = 0;
    for (let i = 0; i < DIM; i++) s += row[i] * (v[i] - MU[i]);
    return Math.max(-2.5, Math.min(2.5, (s * Math.sqrt(DIM)) / 0.85));
  });
}

export function cosine(a: Vec, b: Vec) {
  let s = 0;
  for (let i = 0; i < DIM; i++) s += a[i] * b[i];
  return s;
}

export type Shape = { d: string; width: number; bristle: number };

export type Loop = { pts: [number, number][]; width: number; bristle: number };

/**
 * The loop's 220 points in a 400 × 400 box, and its stroke's width and
 * bristle. The SVG painting (shapeOf) and the world's 3D ring (world/Ring.tsx)
 * are both made from these.
 */
export function loopPoints(v: Vec): Loop {
  const z = toZ(v);
  const harm = Array.from({ length: 8 }, (_, j) => {
    const k = j + 2;
    const a = (0.3 / k) * (0.5 + 0.5 * Math.tanh(z[j * 2]));
    const phi = z[j * 2 + 1] * 1.25;
    return { k, a, phi };
  });
  const N = 220;
  const pts: [number, number][] = [];
  let maxR = 0;
  const rs: number[] = [];
  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2;
    const r = 1 + harm.reduce((s, h) => s + h.a * Math.cos(h.k * th - h.phi), 0);
    rs.push(r);
    maxR = Math.max(maxR, r);
  }
  const scale = 150 / maxR;
  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2 - Math.PI / 2;
    pts.push([200 + Math.cos(th) * rs[i] * scale, 200 + Math.sin(th) * rs[i] * scale]);
  }
  // Rounded: the server and the browser can disagree in the last digit of tanh, which breaks hydration.
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  return { pts, width: r3(9 + 9 * (0.5 + 0.5 * Math.tanh(z[16]))), bristle: r3(0.5 + 0.5 * Math.tanh(z[17])) };
}

/** The loop as an SVG path in a 400 × 400 box. */
export function shapeOf(v: Vec): Shape {
  const { pts, width, bristle } = loopPoints(v);
  const N = pts.length;
  // Smooth closed path through the points (Catmull-Rom as cubic Béziers).
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + N) % N];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % N];
    const p3 = pts[(i + 2) % N];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return { d: d + "Z", width, bristle };
}
