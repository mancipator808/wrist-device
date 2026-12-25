// The Petalwork Cuff: an original stand-in with separate cover, dial and core parts,
// built the same way a loaded model is handled.
import * as THREE from 'three';

function outline(radius, bumps, depth) {
  const s = new THREE.Shape();
  for (let k = 0; k <= 240; k++) {
    const a = (k / 240) * Math.PI * 2, r = radius + depth * Math.cos(a * bumps);
    k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0);
  }
  return s;
}
function slab(shape, height, bevel, material) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 48 });
  g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, material);
}
export function buildStandin() {
  const root = new THREE.Group();
  const copper = new THREE.MeshStandardMaterial({ color: 0xc8713f, metalness: 0.9, roughness: 0.3 });
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf1e6d2, roughness: 0.42, clearcoat: 0.5 });
  const plum = new THREE.MeshPhysicalMaterial({ color: 0x5b1f47, roughness: 0.25, clearcoat: 1 });
  const night = new THREE.MeshStandardMaterial({ color: 0x24101f, roughness: 0.5, metalness: 0.3 });

  // Three overlapping bands around the wrist, open underneath.
  [[-0.017, 0.0305, ivory], [0, 0.0325, plum], [0.017, 0.0305, ivory]].forEach(([z, r, m]) => {
    const arc = new THREE.Shape(), a0 = -Math.PI * 0.36, a1 = Math.PI * 1.36;
    arc.absarc(0, 0, r + 0.0032, a0, a1, false); arc.absarc(0, 0, r, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(arc, { depth: 0.012, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 3, curveSegments: 64 });
    g.translate(0, 0, z - 0.006); g.scale(1, 0.82, 1);
    const band = new THREE.Mesh(g, m); band.name = 'band'; root.add(band);
  });
  const base = slab(outline(0.0285, 5, 0.0016), 0.007, 0.0012, copper); base.position.y = 0.0245; base.name = 'base'; root.add(base);
  const well = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.001, 64), night); well.position.y = 0.0335; well.name = 'well'; root.add(well);

  const dial = new THREE.Group(); dial.name = 'dial'; dial.position.y = 0.0338;
  const ringShape = outline(0.0212, 10, 0.0009);
  ringShape.holes.push(new THREE.Path().absarc(0, 0, 0.0165, 0, Math.PI * 2, true));
  dial.add(slab(ringShape, 0.0032, 0.0006, copper));
  const pointer = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 16, 12), ivory); pointer.position.set(0, 0.004, -0.0188); dial.add(pointer);
  root.add(dial);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.0162, 0.0162, 0.0034, 64), night); core.name = 'core'; core.position.y = 0.0356; root.add(core);

  // Domed cover with raised petals; it splits and slides open.
  const cover = new THREE.Group(); cover.name = 'cover';
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.0235, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), plum.clone()); dome.scale.y = 0.28; cover.add(dome);
  for (let k = 0; k < 5; k++) {
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 24, 16), ivory); const a = (k / 5) * Math.PI * 2 + 0.3;
    petal.scale.set(1.55, 0.25, 0.72); petal.position.set(Math.cos(a) * 0.0115, 0.0056, -Math.sin(a) * 0.0115); petal.rotation.y = a; cover.add(petal);
  }
  cover.position.y = 0.0345; root.add(cover);
  return { root, parts: { cover: ['cover'], dial: ['dial'], core: ['core'] } };
}
