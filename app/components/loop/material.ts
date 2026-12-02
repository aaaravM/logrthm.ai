import * as THREE from "three";
import centerline from "../../../brand/loop-centerline.json";

// One arc per build along the ribbon (uv.x runs 0..1 once round the loop).

/**
 * Matte, hand-painted look for the loop. Colours are the ones sampled from
 * brand/logo.png (see brand/README.md); nothing here is chosen by eye.
 *
 * Uniforms:
 *  uProgress  0..1  how much of the stroke is painted (draw-on); 1 = whole loop
 *  uTime      seconds, drives a very slow drift of the paint texture
 *  uPointer   pointer position in the loop's local space (wet sheen)
 */
const c = centerline.colors;
/** Light low-frequency patches in the painting (sampled; see brand/README.md). */
const TONE = "#AFC467";

const vertex = /* glsl */ `
  attribute vec3 aCenter;
  uniform float uProgress;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vCenter;
#ifdef SHATTER
  // The home page's opening (home/world): the logo breaks into glass pieces
  // that pour down the screen and ride the green wave's crest in. With
  // uBreak 0 this block is skipped and the logo draws exactly as without it.
  attribute vec3 aShardC;
  attribute vec4 aSeed;
  attribute vec3 aAxis;
  attribute float aFace;
  uniform float uBreak;
  uniform float uPour;
  uniform float uCrest;
  uniform float uWaveT;
  uniform float uVw;
  uniform float uVh;
  uniform vec2 uCentreNdc;
  uniform float uCamZ;
  uniform float uTanHalf;
  uniform float uAspect;
  varying float vShard;
  varying float vWorldZ;
  varying float vFace;

  vec3 rotAxis(vec3 v, vec3 a, float ang) {
    float c = cos(ang), s = sin(ang);
    return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c);
  }
  vec3 ndcToWorld(vec2 n, float z) {
    float d = (uCamZ - z) * uTanHalf;
    return vec3(n.x * uAspect * d, n.y * d, z);
  }
  // The wave's front crest, px from the top of the screen: uCrest is its mid-line
  // (opening/sequence.ts crestPx, the one source), plus opening/Wave.tsx's own sines.
  float crestY(float sx) {
    float x = sx / uVw * 1000.0;
    float t = uWaveT;
    return uCrest + sin(x * 0.0105 + t * 1.25) * 14.0 + sin(x * 0.029 - t * 0.85) * 5.0 + sin(x * 0.004 + t * 0.35) * 10.0;
  }
#endif

  void main() {
    vUv = uv;
#ifdef SHATTER
    vShard = 0.0;
    vFace = aFace;
    vWorldZ = (modelMatrix * vec4(position, 1.0)).z;
    if (uBreak > 0.0) {
      float s = clamp((uPour - aSeed.x) / 0.78, 0.0, 1.0);
      vShard = s;
      float ea = smoothstep(0.0, 0.25, s);
      float eb = smoothstep(0.25, 0.8, s);
      float ec = smoothstep(0.8, 1.0, s);
      float depth = aSeed.w;
      float h = fract(aSeed.y * 7.13 + aSeed.z * 3.1);
      vec3 start = (modelMatrix * vec4(aShardC, 1.0)).xyz;
      // A: burst outward from the loop's centre, toward you, through the glass.
      vec2 dirL = aShardC.xy;
      float len = length(dirL);
      dirL = len > 1e-4 ? dirL / len : vec2(0.0, 1.0);
      vec2 off = dirL * (80.0 + 260.0 * h) * (uVh / 900.0);
      vec3 A = ndcToWorld(uCentreNdc + vec2(2.0 * off.x / uVw, 2.0 * off.y / uVh), depth);
      // B: pour down and spread across the width, pooling at the bottom edge
      // (or on the crest, once the wave is higher than that).
      float sx = (aSeed.z * 0.96 + 1.0) * 0.5 * uVw;
      float jitter = (fract(aSeed.y * 13.7) - 0.5) * 18.0;
      float cy = crestY(sx);
      float floorPx = min(cy - 8.0 + jitter * 0.4, uVh - 18.0 + jitter);
      vec3 B = ndcToWorld(vec2(aSeed.z * 0.96, 1.0 - 2.0 * floorPx / uVh), depth);
      // C: sink under the crest (the CSS wave is above the canvas) and shrink.
      vec3 C = ndcToWorld(vec2(aSeed.z * 0.96, 1.0 - 2.0 * (cy + 34.0) / uVh), depth);
      vec3 P = mix(start, A, ea);
      P = mix(P, B, eb);
      P = mix(P, C, ec);
      float ang = aSeed.y * s;
      vec3 local = mat3(modelMatrix) * (position - aShardC) * mix(1.0, 0.4, ec);
      vec3 wp = P + rotAxis(local, aAxis, ang);
      vec3 wn = rotAxis(normalize(mat3(modelMatrix) * normal), aAxis, ang);
      vec4 mvs = viewMatrix * vec4(wp, 1.0);
      vViewPos = -mvs.xyz;
      vNormal = normalize(mat3(viewMatrix) * wn);
      vCenter = aCenter;
      vWorldZ = wp.z;
      gl_Position = projectionMatrix * mvs;
      return;
    }
#endif
    vec3 offset = position - aCenter;

    // Brush tip: while painting, the stroke tapers to a point at its head.
    float tip = uProgress >= 0.999 ? 1.0 : smoothstep(uProgress, uProgress - 0.03, uv.x);
    vec3 p = aCenter + offset * mix(0.35, 1.0, tip);

    vCenter = aCenter;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vViewPos = -mv.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uLight;
  uniform vec3 uDark;
  uniform vec3 uTone;
  uniform float uProgress;
  uniform float uTime;
  uniform float uReveal;
  uniform vec3 uPointer;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vCenter;
#ifdef SHATTER
  uniform float uBreak;
  uniform float uGlass;
  uniform float uFbo;
  uniform vec3 uMergeA;
  uniform vec3 uMergeB;
  uniform vec3 uSky;
  uniform vec3 uRose;
  // The title's box in framebuffer px (x0, y0, x1, y1, origin bottom-left): pieces passing behind it fade.
  uniform vec4 uTitle;
  varying float vShard;
  varying float vWorldZ;
  varying float vFace;
#endif

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
#ifdef SHATTER
    // The glass behind it never shows a ghost of a piece already in front of it.
    if (uFbo > 0.5 && vWorldZ > 0.1) discard;
    // Whole, it is a closed ribbon: only its outside draws (as without SHATTER);
    // the pieces' cut faces are inside it until it breaks.
    if (uBreak <= 0.0 && (vFace > 0.5 || !gl_FrontFacing)) discard;
#endif
    // Position across the stroke (0 = one edge, 1 = the other), front and back.
    float across = cos(vUv.y * 6.2831853) * 0.5 + 0.5;
    // uv.x wraps at 1; use a periodic coordinate so the texture has no seam.
    vec2 along = vec2(cos(vUv.x * 6.2831853), sin(vUv.x * 6.2831853));

    // Draw-on with a ragged brush edge at the head of the stroke.
    float ragged = (noise(vec2(across * 40.0, 3.0)) - 0.5) * 0.006;
    if (uProgress < 0.999 && vUv.x > uProgress + ragged) discard;
    // Dither-in (uReveal < 1), kept for a future draw-on; 1 = fully shown.
    if (uReveal < 0.999 && hash(floor(gl_FragCoord.xy)) > uReveal) discard;

    // Bristle streaks run along the stroke: long along u, fine across it.
    float bristle = fbm(vec2(along.x * 9.0 + along.y * 4.0 + vUv.x * 40.0, across * 60.0 + uTime * 0.01));
    vec3 paint = mix(uDark, uLight, smoothstep(0.25, 0.75, bristle));
    // Soft low-frequency tone patches, like the lighter areas in the painting.
    float tone = smoothstep(0.58, 0.8, fbm(vec2(vUv.x * 7.0, across * 1.5) + along * 1.3));
    paint = mix(paint, uTone, tone * 0.7);
    paint = mix(uBase, paint, 0.85);

    // Matte light: wrap diffuse from the upper left, faint sheen on the bristles.
    vec3 n = normalize(vNormal);
    vec3 l = normalize(vec3(-0.45, 0.55, 0.75));
    vec3 v = normalize(vViewPos);
    float wrap = dot(n, l) * 0.5 + 0.5;
    float sheen = pow(max(dot(reflect(-l, n), v), 0.0), 18.0) * 0.08 * bristle;
    vec3 color = paint * (0.5 + 0.56 * wrap) + sheen;

    // Light only, never a new hue: a wet sheen where the cursor is.
    float wet = smoothstep(0.42, 0.0, distance(vCenter.xy, uPointer.xy));
    color += wet * 0.09 * (0.6 + 0.4 * bristle);
    float alpha = 1.0;

#ifdef SHATTER
    if (uGlass > 0.0) {
      // A broken piece is glass made of the logo (re-lit after the
      // 2026-12-01 review: the first pieces read grey and flat). Its outside
      // keeps the logo's own lime, lit evenly so it never goes muddy side-on;
      // its cut faces are clearer, lighter lime glass. Then a bright fresnel
      // rim, a thin spectral edge (the prisms' sky, rose and lime) and one
      // sharp highlight; then the wave's colours as it joins the wave.
      float gk = uGlass * smoothstep(0.0, 0.15, vShard);
      vec3 nn = gl_FrontFacing ? n : -n;
      float ndv = abs(dot(nn, v));
      float fres = pow(1.0 - ndv, 3.0);
      float hue = fract(fres * 1.1 + vShard * 0.45 + dot(nn, vec3(0.31, 0.47, 0.23)));
      vec3 spectral = hue < 0.333 ? mix(uSky, uRose, hue * 3.0) : hue < 0.667 ? mix(uRose, uLight, hue * 3.0 - 1.0) : mix(uLight, uSky, hue * 3.0 - 2.0);
      vec3 lg = normalize(vec3(0.35, 0.8, 0.6));
      float spec = pow(max(dot(reflect(-lg, nn), v), 0.0), 70.0);
      bool cutFace = vFace > 0.5;
      vec3 body = cutFace ? mix(uLight, vec3(1.0), 0.15) * (0.74 + 0.26 * ndv) + spectral * 0.1 : paint * (0.86 + 0.22 * ndv) + sheen;
      vec3 glass = body + spectral * (cutFace ? 1.0 : 0.8) * pow(1.0 - ndv, 2.0) + spec * 0.9;
      color = mix(color, glass, gk);
      float ec = smoothstep(0.8, 1.0, vShard);
      color = mix(color, mix(uMergeA, uMergeB, ec), ec * 0.75);
      // See-through on the cut faces, nearly solid paint outside, solid at the rim.
      float a = cutFace ? 0.5 + 0.5 * fres : 0.88 + 0.12 * fres;
      alpha = mix(1.0, a, gk * (1.0 - ec));
      // Behind the title they fade, so the words keep their contrast (both themes: the glass behind is ink).
      vec2 dIn = min(gl_FragCoord.xy - uTitle.xy, uTitle.zw - gl_FragCoord.xy);
      float under = smoothstep(0.0, 28.0, min(dIn.x, dIn.y));
      alpha *= 1.0 - 0.55 * under * gk;
    }
#endif

    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * `shatter` (home page only; off for every other use): the piece attributes
 * from home/world/shards.ts and the uniforms that break and pour them.
 */
export function createLoopMaterial(options: { shatter?: boolean } = {}) {
  const shatter = options.shatter === true;
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    ...(shatter
      ? {
          defines: { SHATTER: "" },
          // Always transparent and double-sided, so breaking never recompiles the program.
          transparent: true,
          side: THREE.DoubleSide,
        }
      : {}),
    uniforms: {
      ...(shatter
        ? {
            uBreak: { value: 0 },
            uPour: { value: 0 },
            uGlass: { value: 0 },
            uFbo: { value: 0 },
            uCrest: { value: 2000 },
            uWaveT: { value: 0 },
            uVw: { value: 1440 },
            uVh: { value: 900 },
            uCentreNdc: { value: new THREE.Vector2() },
            uCamZ: { value: 7 },
            uTanHalf: { value: Math.tan((15 * Math.PI) / 180) },
            uAspect: { value: 1.6 },
            uMergeA: { value: new THREE.Color(c.limeLight) },
            uMergeB: { value: new THREE.Color(c.lime) },
            // The prisms' two spectral colours (home/world/prisms.ts sets the same ones).
            uSky: { value: new THREE.Color().setHSL(0.56, 1, 0.78) },
            uTitle: { value: new THREE.Vector4(0, 0, 0, 0) },
            uRose: { value: new THREE.Color().setHSL(0.9, 1, 0.8) },
          }
        : {}),
      uBase: { value: new THREE.Color(c.lime) },
      uLight: { value: new THREE.Color(c.limeLight) },
      uDark: { value: new THREE.Color(c.limeDark) },
      uTone: { value: new THREE.Color(TONE) },
      uProgress: { value: 1 },
      uReveal: { value: 1 },
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector3(10, 10, 0) },
    },
  });
}
