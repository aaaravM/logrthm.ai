import * as THREE from "three";

/**
 * The opening's prism shapes: bevelled prisms, cut crystals and gems.
 */

// The prisms' spectral edges: two faint coloured light panels ("rainbow edges");
// Let's build's ring takes the same two colours for its lights (Ring.tsx).
export const SKY = new THREE.Color().setHSL(0.56, 1, 0.78);
export const ROSE = new THREE.Color().setHSL(0.9, 1, 0.8);

/** A bevelled prism: an extruded polygon with rounded, faceted edges. */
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
    bevelThickness: radius * 0.11,
    bevelSize: radius * 0.09,
    bevelSegments: 4,
    curveSegments: 1,
  });
  g.center();
  g.computeVertexNormals();
  return g;
}

function merge(parts: THREE.BufferGeometry[]) {
  const flat = parts.map((p) => p.toNonIndexed());
  const total = flat.reduce((n, p) => n + p.getAttribute("position").count, 0);
  const pos = new Float32Array(total * 3);
  let o = 0;
  for (const p of flat) {
    pos.set(p.getAttribute("position").array as Float32Array, o);
    o += p.getAttribute("position").count * 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}

/** A cut crystal: crown, girdle band and a long pavilion, all flat facets. */
function crystalGeometry(radius: number, height: number, sides = 8) {
  const band = new THREE.CylinderGeometry(radius * 0.58, radius, height * 0.3, sides, 1);
  const top = new THREE.ConeGeometry(radius * 0.58, height * 0.26, sides, 1);
  top.translate(0, height * 0.28, 0);
  const bottom = new THREE.ConeGeometry(radius, height * 0.6, sides, 1);
  bottom.rotateX(Math.PI);
  bottom.translate(0, -height * 0.45, 0);
  return merge([band, top, bottom]);
}

/** A brilliant-style gem: a flat table, a shallow crown and a deep point. */
function gemGeometry(radius: number, sides = 12) {
  const crown = new THREE.CylinderGeometry(radius * 0.55, radius, radius * 0.32, sides, 1);
  crown.translate(0, radius * 0.16, 0);
  const pavilion = new THREE.ConeGeometry(radius, radius * 0.95, sides, 1);
  pavilion.rotateX(Math.PI);
  pavilion.translate(0, -radius * 0.475, 0);
  return merge([crown, pavilion]);
}

/** The opening's eleven shapes. */
export function makeGeometries() {
  return [
    prismGeometry(3, 0.38, 1.15),
    crystalGeometry(0.36, 1.05),
    gemGeometry(0.42),
    prismGeometry(3, 0.28, 1.5),
    crystalGeometry(0.3, 0.9, 6),
    prismGeometry(6, 0.3, 0.6),
    new THREE.OctahedronGeometry(0.46, 0),
    prismGeometry(3, 0.33, 0.9),
    crystalGeometry(0.42, 1.25),
    new THREE.IcosahedronGeometry(0.4, 0),
    prismGeometry(3, 0.24, 1.05),
  ];
}

