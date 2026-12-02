import { useId, type CSSProperties } from "react";
import { LOOP_FILL_PATH } from "@/components/loop/paths";

/**
 * The shatter on the flat tier (phones, and anything without the 3D world):
 * the finished SVG loop cut into 18 pieces (clip-path polygons from fixed
 * seeds, computed once), sprung apart by --shatter and poured down under the
 * wave by --pour. Only transforms, so the compositor does it all. Shown only
 * once --broke is 1; off with reduced motion and Pause motion (opening.css),
 * where the loop stays whole.
 *
 * 2026-12-01 review: the pieces were crisp flat blobs breaking off a loop
 * that is drawn soft behind the glass, and a few were specks. Now each piece
 * has the same soft edge (a small blur, inside the SVG, so it is drawn once
 * and the pieces still only move) and a light across it so it reads as glass,
 * and the cells that cut only a sliver of the loop (under about 12 px on a
 * phone, measured) or none of it are left out.
 */
const SEEDS = 18;
/** Cells with no loop in them (2, 7, 17) or only a sliver (1: 20 × 42 px, 11: 11 × 5 px, at 390 wide). */
const DROP = new Set([1, 2, 7, 11, 17]);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pt = [number, number];

/** Voronoi cells of the unit square: each seed's square, clipped by every bisector. */
function cells(seeds: Pt[]) {
  return seeds.map((si, i) => {
    let poly: Pt[] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    seeds.forEach((sj, j) => {
      if (i === j) return;
      const nx = sj[0] - si[0];
      const ny = sj[1] - si[1];
      const mx = (si[0] + sj[0]) / 2;
      const my = (si[1] + sj[1]) / 2;
      const side = (p: Pt) => (p[0] - mx) * nx + (p[1] - my) * ny;
      const out: Pt[] = [];
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k];
        const b = poly[(k + 1) % poly.length];
        const da = side(a);
        const db = side(b);
        if (da <= 0) out.push(a);
        if (da * db < 0) {
          const t = da / (da - db);
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      poly = out;
    });
    return poly;
  });
}

const PIECES = (() => {
  const r = mulberry32(0x1e57);
  const seeds: Pt[] = Array.from({ length: SEEDS }, () => [0.08 + r() * 0.84, 0.08 + r() * 0.84]);
  return cells(seeds).map((poly, index) => {
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    const dx = cx - 0.5;
    const dy = cy - 0.5;
    const len = Math.hypot(dx, dy) || 1;
    const burst = 22 + r() * 40;
    return {
      index,
      clip: `polygon(${poly.map((p) => `${(p[0] * 100).toFixed(2)}% ${(p[1] * 100).toFixed(2)}%`).join(", ")})`,
      vars: {
        "--dx": `${((dx / len) * burst).toFixed(1)}%`,
        "--dy0": `${((dy / len) * burst * 0.8).toFixed(1)}%`,
        "--dy": `${(150 + r() * 110).toFixed(1)}%`,
        "--r": `${((r() * 2 - 1) * 70).toFixed(1)}deg`,
      },
    };
  }).filter((p) => !DROP.has(p.index));
})();

export function StaticShards() {
  const id = useId();
  return (
    <div className="va-static-shards" aria-hidden="true">
      <div className="va-static-shards-box">
        <svg className="va-static-shards-defs" viewBox="0 0 400 400" aria-hidden="true">
          <defs>
            <path id={`${id}-loop`} d={LOOP_FILL_PATH} fillRule="evenodd" />
            {/* The loop's soft edge behind the glass, about 1.5 px at phone size. */}
            <filter id={`${id}-soft`} x="-5%" y="-5%" width="110%" height="110%">
              <feGaussianBlur stdDeviation="2.4" />
            </filter>
            {/* One light across all the pieces: glass catching it from the upper left. */}
            <linearGradient id={`${id}-sheen`} gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="360" y2="380">
              <stop offset="0" stopColor="white" stopOpacity="0.5" />
              <stop offset="0.45" stopColor="white" stopOpacity="0.08" />
              <stop offset="0.7" stopColor="white" stopOpacity="0.22" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
        {PIECES.map((p) => (
          <svg key={p.index} className="va-static-piece" viewBox="0 0 400 400" style={{ clipPath: p.clip, ...(p.vars as CSSProperties) }} aria-hidden="true">
            <g filter={`url("#${id}-soft")`}>
              <use href={`#${id}-loop`} />
              <use href={`#${id}-loop`} fill={`url("#${id}-sheen")`} />
            </g>
          </svg>
        ))}
      </div>
    </div>
  );
}
