#!/usr/bin/env python3
"""Trace brand/logo.png (400x400 raster) into vector files.

Outputs (all in brand/):
  logo.svg              full logo, faithful: near-black square, textured loop, wordmark
  loop.svg              the loop alone, transparent, textured
  loop-flat.svg         the loop alone, one flat fill (favicon, masks, small sizes)
  wordmark.svg          "logrthm.ai" alone, transparent (for dark backgrounds)
  loop-centerline.json  ordered centerline points + half-widths of the stroke,
                        used for the 3D tube and the draw-on loader

Method: estimate per-pixel coverage (un-mixing anti-aliasing against the
sampled background), upscale 8x, threshold, trace contours, fit cubic Beziers
(Schneider 1990). Texture streaks are high-pass luminance bands inside the
stroke, traced the same way. Colors are the values sampled from the logo,
never invented.

Dev-only tool. Needs numpy, opencv-python, scipy. Not part of the site build.
Usage: python scripts/brand/trace_logo.py
"""
from __future__ import annotations

import json
import pathlib

import cv2
import numpy as np
from scipy import ndimage

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "brand" / "logo.png"
OUT = ROOT / "brand"
UP = 8  # tracing upscale factor

# Sampled from brand/logo.png (see brand/README.md). Do not change by eye.
BG = np.array([0x11, 0x11, 0x0F], float)
LIME = np.array([0xA4, 0xC1, 0x62], float)  # stroke median
LIME_HI = np.array([0xAC, 0xC4, 0x67], float)  # stroke p90 (light bristles)
LIME_LO = np.array([0x9F, 0xBB, 0x5D], float)  # stroke p10 (dark bristles)
LOG = np.array([0xCF, 0xE6, 0x89], float)  # "log" glyph core
WHITE = np.array([0xF3, 0xF3, 0xF2], float)  # "rthm.ai" glyph core


def hexc(c) -> str:
    return "#%02X%02X%02X" % tuple(int(round(v)) for v in c)


# ---------------------------------------------------------------- coverage
def unmix(rgb: np.ndarray, colors: list[np.ndarray]) -> list[np.ndarray]:
    """Per-pixel non-negative least squares: rgb = BG + sum_k a_k (C_k - BG)."""
    A = np.stack([c - BG for c in colors], axis=1)  # 3 x K
    flat = rgb.reshape(-1, 3) - BG
    coef, *_ = np.linalg.lstsq(A, flat.T, rcond=None)  # K x N
    coef = np.clip(coef, 0, 1)
    return [c.reshape(rgb.shape[:2]) for c in coef]


def upscale_mask(cov: np.ndarray, sigma: float = 0.35, thresh: float = 0.5) -> np.ndarray:
    h, w = cov.shape
    big = cv2.resize(cov.astype(np.float32), (w * UP, h * UP), interpolation=cv2.INTER_CUBIC)
    big = cv2.GaussianBlur(big, (0, 0), UP * sigma)
    return (big >= thresh).astype(np.uint8)


# ------------------------------------------------------------- bezier fit
def _q(c, t):
    mt = 1 - t
    return ((mt**3)[:, None] * c[0] + (3 * mt * mt * t)[:, None] * c[1]
            + (3 * mt * t * t)[:, None] * c[2] + (t**3)[:, None] * c[3])


def _q1(c, t):
    mt = 1 - t
    return ((3 * mt * mt)[:, None] * (c[1] - c[0]) + (6 * mt * t)[:, None] * (c[2] - c[1])
            + (3 * t * t)[:, None] * (c[3] - c[2]))


def _q2(c, t):
    return ((6 * (1 - t))[:, None] * (c[2] - 2 * c[1] + c[0])
            + (6 * t)[:, None] * (c[3] - 2 * c[2] + c[1]))


def _unit(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v


def _chord(p):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return d / d[-1] if d[-1] > 0 else np.linspace(0, 1, len(p))


def _gen(p, u, t1, t2):
    p0, p3 = p[0], p[-1]
    a1 = np.outer(3 * (1 - u) ** 2 * u, t1)
    a2 = np.outer(3 * (1 - u) * u**2, t2)
    c00, c01, c11 = (a1 * a1).sum(), (a1 * a2).sum(), (a2 * a2).sum()
    tmp = p - _q(np.array([p0, p0, p3, p3]), u)
    x0, x1 = (a1 * tmp).sum(), (a2 * tmp).sum()
    det = c00 * c11 - c01 * c01
    seg = np.linalg.norm(p3 - p0)
    if abs(det) > 1e-12:
        al, ar = (x0 * c11 - x1 * c01) / det, (c00 * x1 - c01 * x0) / det
    else:
        al = ar = 0.0
    if al < 1e-6 * seg or ar < 1e-6 * seg:
        al = ar = seg / 3
    return np.array([p0, p0 + t1 * al, p3 + t2 * ar, p3])


def _err(p, c, u):
    d = np.sum((_q(c, u) - p) ** 2, axis=1)
    i = int(np.argmax(d))
    return d[i], min(max(i, 1), len(p) - 2)


def _reparam(c, p, u):
    q, q1, q2 = _q(c, u), _q1(c, u), _q2(c, u)
    num = ((q - p) * q1).sum(1)
    den = (q1 * q1).sum(1) + ((q - p) * q2).sum(1)
    with np.errstate(divide="ignore", invalid="ignore"):
        nu = np.where(np.abs(den) > 1e-12, u - num / den, u)
    nu = np.clip(nu, 0, 1)
    return nu if np.all(np.diff(nu) >= 0) else u


def fit_cubic(p, t1, t2, tol2, out, depth=0):
    if len(p) < 3 or depth > 40:
        d = np.linalg.norm(p[-1] - p[0]) / 3
        out.append(np.array([p[0], p[0] + t1 * d, p[-1] + t2 * d, p[-1]]))
        return
    u = _chord(p)
    c = _gen(p, u, t1, t2)
    e, s = _err(p, c, u)
    if e < tol2:
        out.append(c)
        return
    if e < tol2 * 16:
        for _ in range(20):
            u2 = _reparam(c, p, u)
            c = _gen(p, u2, t1, t2)
            e, s = _err(p, c, u2)
            if e < tol2:
                out.append(c)
                return
            u = u2
    k = min(2, s, len(p) - 1 - s)
    v = _unit(p[s - k] - p[s + k])
    fit_cubic(p[: s + 1], t1, v, tol2, out, depth + 1)
    fit_cubic(p[s:], -v, t2, tol2, out, depth + 1)


def corners(p: np.ndarray, k: int, min_deg: float) -> list[int]:
    n = len(p)
    if n < 4 * k:
        return []
    a = p - np.roll(p, k, axis=0)
    b = np.roll(p, -k, axis=0) - p
    cosang = (a * b).sum(1) / (np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1) + 1e-12)
    ang = np.degrees(np.arccos(np.clip(cosang, -1, 1)))
    idx = []
    for i in np.where(ang > min_deg)[0]:
        win = ang[[(i + j) % n for j in range(-k, k + 1)]]
        if ang[i] >= win.max() and all(abs(i - j) > k for j in idx):
            idx.append(int(i))
    return sorted(idx)


def fit_closed(p: np.ndarray, tol: float, corner_deg: float | None) -> list[np.ndarray]:
    """Fit a closed polyline (no duplicate end point) with cubic Beziers."""
    out: list[np.ndarray] = []
    tol2 = tol * tol
    cs = corners(p, k=max(3, UP // 2), min_deg=corner_deg) if corner_deg else []
    n = len(p)
    if not cs:
        q = np.vstack([p, p[:1]])
        t = _unit(p[1] - p[-1])
        fit_cubic(q, t, -t, tol2, out)
        return out
    for i, s in enumerate(cs):
        e = cs[(i + 1) % len(cs)]
        idx = [(s + j) % n for j in range(((e - s) % n or n) + 1)]
        seg = p[idx]
        kk = min(3, len(seg) - 1)
        fit_cubic(seg, _unit(seg[kk] - seg[0]), _unit(seg[-1 - kk] - seg[-1]), tol2, out)
    return out


def path_d(curves_list: list[list[np.ndarray]], scale: float = 1 / UP) -> str:
    """SVG path data; contour coords are 8x pixel centers -> svg units."""
    f = lambda v: f"{(v + 0.5) * scale:.2f}".rstrip("0").rstrip(".")
    parts = []
    for curves in curves_list:
        c0 = curves[0]
        parts.append(f"M{f(c0[0][0])} {f(c0[0][1])}")
        for c in curves:
            parts.append("C" + " ".join(f"{f(c[j][0])} {f(c[j][1])}" for j in (1, 2, 3)))
        parts.append("Z")
    return "".join(parts)


def trace(mask: np.ndarray, tol: float, corner_deg: float | None, min_area: float,
          smooth: float = 0.3, with_meta: bool = False):
    """Trace a binary mask. With with_meta, also return (contour, parent) per path."""
    cnts, hier = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    res, meta = [], []
    for i, c in enumerate(cnts):
        if abs(cv2.contourArea(c)) < min_area:
            continue
        p = c[:, 0, :].astype(float)
        if len(p) < 8:
            continue
        p = ndimage.gaussian_filter1d(p, UP * smooth, axis=0, mode="wrap")
        p = p[::2]
        res.append(fit_closed(p, tol, corner_deg))
        meta.append((i, int(hier[0][i][3]), c))
    return (res, meta) if with_meta else res


def split_glyphs_by_colour(mask: np.ndarray, sat: np.ndarray, cov: np.ndarray, tol: float):
    """Trace glyph shapes once, then colour each glyph (and its counters) lime or
    off-white by the coverage-weighted saturation of the original pixels."""
    curves, meta = trace(mask, tol=tol, corner_deg=60, min_area=UP * UP * 0.8, with_meta=True)
    idx_of = {m[0]: k for k, m in enumerate(meta)}
    kind = {}
    h, w = sat.shape
    for k, (i, parent, c) in enumerate(meta):
        if parent != -1:
            continue
        fill = np.zeros(mask.shape, np.uint8)
        cv2.drawContours(fill, [c], -1, 1, thickness=-1)
        small = cv2.resize(fill.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
        wgt = small * cov
        kind[i] = "lime" if (sat * wgt).sum() / max(wgt.sum(), 1e-6) > 0.22 else "white"
    out = {"lime": [], "white": []}
    for k, (i, parent, _) in enumerate(meta):
        root = i if parent == -1 else parent
        if root in kind:
            out[kind[root]].append(curves[k])
    return out["lime"], out["white"]


# --------------------------------------------------------------- skeleton
def zhang_suen(img: np.ndarray) -> np.ndarray:
    img = (img > 0).astype(np.uint8)
    changed = True
    while changed:
        changed = False
        for step in (0, 1):
            P = np.pad(img, 1)
            p2, p3, p4 = P[:-2, 1:-1], P[:-2, 2:], P[1:-1, 2:]
            p5, p6, p7 = P[2:, 2:], P[2:, 1:-1], P[2:, :-2]
            p8, p9 = P[1:-1, :-2], P[:-2, :-2]
            B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
            seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]
            A = sum(((seq[i] == 0) & (seq[i + 1] == 1)).astype(np.uint8) for i in range(8))
            if step == 0:
                c = (p2 * p4 * p6 == 0) & (p4 * p6 * p8 == 0)
            else:
                c = (p2 * p4 * p8 == 0) & (p2 * p6 * p8 == 0)
            m = (img == 1) & (B >= 2) & (B <= 6) & (A == 1) & c
            if m.any():
                img[m] = 0
                changed = True
    return img


def nbrs(sk, y, x):
    h, w = sk.shape
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if (dy or dx) and 0 <= y + dy < h and 0 <= x + dx < w and sk[y + dy, x + dx]:
                yield y + dy, x + dx


def prune_and_order(sk: np.ndarray) -> np.ndarray:
    sk = sk.copy()
    while True:  # strip spurs: repeatedly delete end points
        ends = [(y, x) for y, x in zip(*np.nonzero(sk)) if sum(1 for _ in nbrs(sk, y, x)) <= 1]
        if not ends:
            break
        for y, x in ends:
            sk[y, x] = 0
    pts = list(zip(*np.nonzero(sk)))
    start = min(pts)  # top-most, then left-most
    order, seen, cur = [start], {start}, start
    while True:
        cand = [q for q in nbrs(sk, *cur) if q not in seen]
        if not cand:
            break
        cand.sort(key=lambda q: abs(q[0] - cur[0]) + abs(q[1] - cur[1]))  # prefer 4-neighbours
        cur = cand[0]
        order.append(cur)
        seen.add(cur)
    return np.array([(x, y) for y, x in order], float)


def resample_closed(p: np.ndarray, n: int) -> np.ndarray:
    q = np.vstack([p, p[:1]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    t = np.linspace(0, d[-1], n, endpoint=False)
    return np.stack([np.interp(t, d, q[:, 0]), np.interp(t, d, q[:, 1])], axis=1)


# ------------------------------------------------------------------- main
def main() -> None:
    rgb = cv2.cvtColor(cv2.imread(str(SRC)), cv2.COLOR_BGR2RGB).astype(float)
    H, W = rgb.shape[:2]
    assert (H, W) == (400, 400), "trace constants assume the 400x400 source"

    # 1. separate loop from wordmark with connected components on any-foreground
    fg = (np.abs(rgb - BG).max(axis=2) > 28).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
    loop_id = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    loop_region = cv2.dilate((lab == loop_id).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    word_region = np.zeros_like(loop_region)
    word_region[200:265, 125:262] = True
    word_region &= ~loop_region

    # 2. coverage. Loop: un-mix against the stroke lime. Glyphs: shape from the
    #    brightest channel (hue-agnostic, so lime and white letters trace alike),
    #    colour assigned per glyph afterwards.
    loop_cov = np.clip(unmix(rgb, [LIME])[0], 0, 1) * loop_region
    mx = rgb.max(axis=2)
    glyph_cov = np.clip((mx - BG.max()) / (236 - BG.max()), 0, 1) * word_region
    sat = np.where(mx > 0, (mx - rgb.min(axis=2)) / np.maximum(mx, 1), 0)

    loop_mask = upscale_mask(loop_cov)
    loop_d = path_d(trace(loop_mask, tol=1.6, corner_deg=None, min_area=(UP * 3) ** 2, smooth=0.4))
    lime_glyphs, white_glyphs = split_glyphs_by_colour(
        upscale_mask(glyph_cov, sigma=0.3), sat, glyph_cov, tol=0.9)
    log_d, white_d = path_d(lime_glyphs), path_d(white_glyphs)

    # 3. texture inside the stroke, sampled from the painting:
    #    (a) tone: soft low-frequency light patches (rendered blurred)
    #    (b) bristles: high-pass light and dark streaks
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722])
    inner = cv2.erode((loop_cov > 0.95).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    norm = np.maximum(ndimage.gaussian_filter(inner.astype(float), 6), 1e-6)
    lo6 = ndimage.gaussian_filter(np.where(inner, lum, 0), 6) / norm
    tone_cov = np.clip((lo6 - np.median(lo6[inner]) - 1.5) / 3.0, 0, 1) * inner
    tone_d = path_d(trace(upscale_mask(tone_cov, sigma=1.0, thresh=0.5), tol=3.0,
                          corner_deg=None, min_area=(UP * 4) ** 2, smooth=1.0))
    tone_c = rgb[tone_cov > 0.5].mean(0) if (tone_cov > 0.5).any() else LIME_HI

    lo2 = ndimage.gaussian_filter(np.where(inner, lum, 0), 2.5) / np.maximum(
        ndimage.gaussian_filter(inner.astype(float), 2.5), 1e-6)
    hp = np.where(inner, lum - lo2, 0)
    s = hp[inner].std()
    light_cov = np.clip((hp - 0.9 * s) / (0.8 * s), 0, 1) * inner
    dark_cov = np.clip((-hp - 0.9 * s) / (0.8 * s), 0, 1) * inner
    streak = dict(tol=1.8, corner_deg=None, min_area=UP * UP * 1.5, smooth=0.35)
    light_d = path_d(trace(upscale_mask(light_cov, sigma=0.3, thresh=0.45), **streak))
    dark_d = path_d(trace(upscale_mask(dark_cov, sigma=0.3, thresh=0.45), **streak))
    # streak colours: mean colour of the pixels that form each band (sampled, not chosen)
    light_c = rgb[light_cov > 0.5].mean(0) if (light_cov > 0.5).any() else LIME_HI
    dark_c = rgb[dark_cov > 0.5].mean(0) if (dark_cov > 0.5).any() else LIME_LO

    # 4. centerline (2x resolution for a smooth skeleton)
    m2 = cv2.resize((loop_cov > 0.5).astype(np.uint8), (W * 2, H * 2), interpolation=cv2.INTER_NEAREST)
    m2 = cv2.morphologyEx(m2, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    dist = cv2.distanceTransform(m2, cv2.DIST_L2, 5)
    sk = zhang_suen(m2)
    ordered = prune_and_order(sk)
    ordered = ndimage.gaussian_filter1d(ordered, 6, axis=0, mode="wrap")
    cl = resample_closed(ordered, 240)
    rad = np.array([dist[int(round(y)), int(round(x))] for x, y in cl]) / 2
    rad = ndimage.gaussian_filter1d(rad, 3, mode="wrap")
    cl_svg = (cl + 0.5) / 2  # 2x pixel centres -> svg units
    cl_curves = fit_closed(cl_svg * UP - 0.5, tol=0.6 * UP / 2, corner_deg=None)
    cl_d = path_d([cl_curves])

    # 5. write files
    vb = 'viewBox="0 0 400 400"'
    texture = (f'<path fill="{hexc(tone_c)}" filter="url(#soft)" d="{tone_d}"/>'
               f'<path fill="{hexc(dark_c)}" d="{dark_d}"/>'
               f'<path fill="{hexc(light_c)}" d="{light_d}"/>')
    loop_group = (f'<defs><clipPath id="lc"><path fill-rule="evenodd" d="{loop_d}"/></clipPath>'
                  f'<filter id="soft" x="-10%" y="-10%" width="120%" height="120%">'
                  f'<feGaussianBlur stdDeviation="2.5"/></filter></defs>'
                  f'<g fill-rule="evenodd"><path fill="{hexc(LIME)}" d="{loop_d}"/>'
                  f'<g clip-path="url(#lc)">{texture}</g></g>')
    word_group = (f'<path fill="{hexc(LOG)}" fill-rule="evenodd" d="{log_d}"/>'
                  f'<path fill="{hexc(WHITE)}" fill-rule="evenodd" d="{white_d}"/>')
    head = f'<svg xmlns="http://www.w3.org/2000/svg" {vb}'
    files = {
        "logo.svg": f'{head} width="400" height="400"><title>logrthm.ai</title>'
                    f'<rect width="400" height="400" fill="{hexc(BG)}"/>{loop_group}{word_group}</svg>',
        "loop.svg": f'{head}><title>logrthm.ai loop</title>{loop_group}</svg>',
        "loop-flat.svg": f'{head}><path fill="{hexc(LIME)}" fill-rule="evenodd" d="{loop_d}"/></svg>',
        "wordmark.svg": f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="124 200 140 64">'
                        f'<title>logrthm.ai</title>{word_group}</svg>',
    }
    for name, svg in files.items():
        (OUT / name).write_text(svg + "\n", encoding="utf-8")

    (OUT / "loop-centerline.json").write_text(json.dumps({
        "source": "brand/logo.png (400x400), traced by scripts/brand/trace_logo.py",
        "viewBox": [0, 0, 400, 400],
        "closed": True,
        "points": [[round(float(x), 2), round(float(y), 2)] for x, y in cl_svg],
        "halfWidth": [round(float(r), 2) for r in rad],
        "path": cl_d,
        "colors": {"bg": hexc(BG), "lime": hexc(LIME), "limeLight": hexc(light_c),
                   "limeDark": hexc(dark_c), "log": hexc(LOG), "offWhite": hexc(WHITE)},
    }, indent=1) + "\n", encoding="utf-8")

    for name in files:
        print(f"{name:22} {len((OUT / name).read_bytes()) / 1024:6.1f} KB")
    print(f"centerline: {len(cl)} pts, half-width {rad.min():.1f}-{rad.max():.1f} (median {np.median(rad):.1f})")
    print(f"texture colours: tone {hexc(tone_c)} light {hexc(light_c)} dark {hexc(dark_c)}; skeleton pts {len(ordered)}")


if __name__ == "__main__":
    main()
