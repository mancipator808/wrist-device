// The Bobbinjack: an original, workshop-built line launcher, modelled entirely in code.
// Metres. Origin at the wrist centre, +Y out of the back of the wrist, -Z toward the fingers.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

export function buildLauncher() {
  const root = new THREE.Group(); root.name = 'bobbinjack';
  const metal = (color, roughness, metalness = 1) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const steel = metal(0x9aa0a3, 0.42), dark = metal(0x4a4f52, 0.5), copper = metal(0xb86a3c, 0.36), brass = metal(0xb9974a, 0.4);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xd2691e, roughness: 0.42, metalness: 0.35, clearcoat: 0.5 }), rubber = new THREE.MeshStandardMaterial({ color: 0x1d1f20, roughness: 0.92 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x5b3b25, roughness: 0.9 }), white = new THREE.MeshStandardMaterial({ color: 0xf0ede2, roughness: 0.7 }), red = new THREE.MeshStandardMaterial({ color: 0xb5281f, roughness: 0.6 });

  const put = (geo, mat, x = 0, y = 0, z = 0, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, bevel = 0.0007) => { const s = new THREE.Shape(), a = w / 2 - bevel, b = d / 2 - bevel; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: h - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, bevel - h / 2, 0); };
  const rod = (r, len, axis = 'y', seg = 32) => { const g = new THREE.CylinderGeometry(r, r, len, seg); return axis === 'x' ? g.rotateZ(Math.PI / 2) : axis === 'z' ? g.rotateX(Math.PI / 2) : g; };
  const tube = (pts, r, mat, seg = 50) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 10), mat);
  const hex = (r, h, axis) => rod(r, h, axis, 6);
  const coil = (r, len, turns, wire, mat, parent, x, y, z) => { const p = []; for (let i = 0; i <= turns * 16; i++) { const a = (i / 16) * TAU; p.push(V(Math.cos(a) * r, Math.sin(a) * r, (i / (turns * 16) - 0.5) * len)); } return put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), turns * 20, wire, 7), mat, x, y, z, parent); };
  const gear = (teeth, r, thick, holes) => {
    const s = new THREE.Shape(), depth = 0.0014;
    for (let i = 0; i < teeth; i++) for (const [u, k] of [[0, -1], [0.22, -1], [0.34, 1], [0.62, 1], [0.76, -1]]) { const a = ((i + u) / teeth) * TAU, q = r + k * depth * 0.6; i + u ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); }
    s.closePath(); for (let i = 0; i < holes; i++) { const a = (i / holes) * TAU; s.holes.push(new THREE.Path().absarc(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, r * 0.19, 0, TAU, true)); }
    return new THREE.ExtrudeGeometry(s, { depth: thick, bevelSize: 0.0002, bevelThickness: 0.0002, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -thick / 2).rotateY(Math.PI / 2);
  };

  // Two slim leather straps on low steel keepers.
  for (const z of [-0.011, 0.017]) {
    const s = new THREE.Shape(); s.absarc(0, 0, 0.0331, 0, TAU); s.holes.push(new THREE.Path().absarc(0, 0, 0.0309, 0, TAU, true));
    put(new THREE.ExtrudeGeometry(s, { depth: 0.0095, bevelSize: 0.0004, bevelThickness: 0.0004, curveSegments: 60 }).translate(0, 0, -0.00475).scale(1, 0.8, 1), leather, 0, 0, z);
    put(box(0.014, 0.0016, 0.0125, 0.0005), steel, 0, -0.0272, z);
  }

  // Curved chassis that hugs the wrist.
  const arc = new THREE.Shape(), A0 = 0.62, A1 = Math.PI - 0.62; arc.absarc(0, 0, 0.0358, A0, A1, false); arc.absarc(0, 0, 0.0332, A1, A0, true);
  put(new THREE.ExtrudeGeometry(arc, { depth: 0.058, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -0.026).scale(1, 0.82, 1), dark);

  // Body plates are cut from a long tapered outline, with a window for the bobbin.
  const plan = (k, win) => {
    const pts = [[-0.0062, 0.031], [0.0062, 0.031], [0.0122, 0.024], [0.0142, 0.006], [0.0128, -0.012], [0.0078, -0.0245], [-0.0078, -0.0245], [-0.0128, -0.012], [-0.0142, 0.006], [-0.0122, 0.024]].map(([x, z]) => [x * k, z * (0.5 + k / 2)]);
    const s = new THREE.Shape(); pts.forEach(([x, z], i) => { const n = pts[(i + 1) % pts.length], p = pts[(i + pts.length - 1) % pts.length], to = (q, t) => [x + (q[0] - x) * t, z + (q[1] - z) * t], a = to(p, 0.16), b = to(n, 0.16); i ? s.lineTo(a[0], -a[1]) : s.moveTo(a[0], -a[1]); s.quadraticCurveTo(x, -z, b[0], -b[1]); }); s.closePath();
    if (win) { const h = new THREE.Path(); h.moveTo(-0.0083, 0.0045); h.lineTo(-0.0083, -0.0125); h.lineTo(0.0083, -0.0125); h.lineTo(0.0083, 0.0045); h.closePath(); s.holes.push(h); } return s;
  };
  const plate = (k, y, h, bevel, mat, win = true) => put(new THREE.ExtrudeGeometry(plan(k, win), { depth: h - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, bevel, 0), mat, 0, y, 0);
  plate(1.06, 0.0268, 0.0034, 0.0006, dark, false); plate(1, 0.0302, 0.0062, 0.0014, paint); plate(0.8, 0.0362, 0.0024, 0.0009, dark);
  const lamp = new THREE.MeshStandardMaterial({ color: 0x3a1a08, emissive: 0xff7a1f, emissiveIntensity: 1.2, roughness: 0.4 }); plate(0.86, 0.036, 0.0008, 0.0002, lamp).name = 'lamp';
  for (const [x, z] of [[-0.0066, 0.0215], [0.0066, 0.0215], [-0.0056, -0.0165], [0.0056, -0.0165]]) put(hex(0.0013, 0.0009), steel, x, 0.0389, z);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const slot = put(box(0.0009, 0.0024, 0.0042, 0.0003), rubber, s * (0.0124 - i * 0.0012), 0.0333, -0.0135 - i * 0.0033); slot.rotation.y = s * 0.36; }

  // Bobbin sunk into the window, geared through a slot in the side.
  const spool = new THREE.Group(); spool.name = 'spool'; spool.position.set(0, 0.0368, 0.004); root.add(spool);
  put(rod(0.0012, 0.031, 'x', 14), steel, 0, 0, 0, spool); for (const s of [-1, 1]) put(rod(0.0066, 0.0009, 'x', 40), copper, s * 0.0076, 0, 0, spool);
  const silk = new THREE.Group(); silk.name = 'silk'; spool.add(silk); put(rod(0.0052, 0.0142, 'x', 36), white, 0, 0, 0, silk);
  const wrap = []; for (let i = 0; i <= 420; i++) { const t = i / 420, a = t * TAU * 15; wrap.push(V(-0.0069 + 0.0138 * t, Math.cos(a) * 0.0053, Math.sin(a) * 0.0053)); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wrap), 560, 0.00046, 6), white, 0, 0, 0, silk);
  put(gear(20, 0.0068, 0.0016, 5), brass, 0.0158, 0, 0, spool); put(hex(0.0018, 0.0014, 'x'), steel, 0.0172, 0, 0, spool);
  put(gear(10, 0.0034, 0.0016, 0), steel, 0.0158, 0.0349, -0.0061).rotation.x = 0.2; put(rod(0.0008, 0.006, 'x', 12), steel, 0.0138, 0.0349, -0.0061);
  const guard = []; for (let i = 0; i <= 12; i++) { const a = 0.5 + (i / 12) * 2.1; guard.push(V(0.0158, 0.0368 + Math.sin(a) * 0.0086, 0.004 + Math.cos(a) * 0.0086)); } tube(guard, 0.0006, dark);

  // Slim pressure bottle faired into the other side.
  // It is the cartridge: the clamps stay behind when it comes out.
  const bottle = new THREE.Group(); bottle.name = 'cartridge'; bottle.position.set(-0.0172, 0.0328, 0.004); root.add(bottle);
  put(new THREE.CapsuleGeometry(0.0036, 0.025, 10, 28).rotateX(Math.PI / 2), copper, 0, 0, 0, bottle); put(rod(0.00372, 0.0055, 'z', 28), white, 0, 0, 0.001, bottle); put(hex(0.0024, 0.0022, 'z'), brass, 0, 0, 0.0166, bottle);
  for (const z of [-0.0055, 0.0135]) put(new THREE.TorusGeometry(0.0038, 0.0006, 8, 32).scale(1, 1, 2.4), steel, -0.0172, 0.0328, z);
  put(hex(0.0021, 0.0034, 'z'), brass, -0.0172, 0.0328, -0.0132); tube([V(-0.0172, 0.0328, -0.0148), V(-0.0165, 0.0333, -0.0195), V(-0.0122, 0.0338, -0.0215), V(-0.0068, 0.0338, -0.0212)], 0.0011, rubber);

  // Small gauge, flush with the top at the back.
  const gauge = new THREE.Group(); gauge.name = 'gauge'; gauge.position.set(0, 0.0384, 0.0205); gauge.rotation.x = 0.16; root.add(gauge);
  put(rod(0.0052, 0.0022, 'y', 44), steel, 0, 0, 0, gauge); put(new THREE.TorusGeometry(0.0049, 0.0004, 8, 44).rotateX(Math.PI / 2), copper, 0, 0.0011, 0, gauge); put(rod(0.0046, 0.0002, 'y', 40), rubber, 0, 0.0011, 0, gauge);
  for (let i = 0; i < 9; i++) { const a = -2.2 + (i / 8) * 4.4; put(box(0.0004, 0.0002, i % 2 ? 0.0007 : 0.0012, 0.00005), i > 6 ? red : white, Math.sin(a) * 0.0038, 0.00126, -Math.cos(a) * 0.0038, gauge).rotation.y = -a; }
  const needle = new THREE.Group(); needle.name = 'needle'; needle.position.y = 0.0014; needle.rotation.y = -1.3; gauge.add(needle); put(box(0.0005, 0.0002, 0.0038, 0.00005), paint, 0, 0, -0.0012, needle); put(rod(0.0007, 0.0004, 'y', 16), steel, 0, 0, 0, needle);

  // Short barrel: twin rails, bare spring, three low jaws.
  for (const s of [-1, 1]) put(box(0.0014, 0.0022, 0.015, 0.0004), steel, s * 0.0058, 0.0338, -0.0305);
  const nozzle = new THREE.Group(); nozzle.name = 'nozzle'; nozzle.position.set(0, 0.0338, -0.0235); root.add(nozzle);
  put(rod(0.0026, 0.015, 'z'), steel, 0, 0, -0.006, nozzle); coil(0.0037, 0.0102, 7, 0.0005, brass, nozzle, 0, 0, -0.0062);
  put(new THREE.CylinderGeometry(0.0046, 0.0061, 0.0062, 6).rotateX(-Math.PI / 2), paint, 0, 0, -0.0144, nozzle); put(rod(0.0037, 0.002, 'z'), copper, 0, 0, -0.0182, nozzle); put(rod(0.0022, 0.0003, 'z'), rubber, 0, 0, -0.0193, nozzle);
  for (let i = 0; i < 3; i++) { const jaw = new THREE.Group(); jaw.rotation.z = (i / 3) * TAU; nozzle.add(jaw); put(box(0.002, 0.0012, 0.0062, 0.0003), steel, 0, 0.0043, -0.0186, jaw).rotation.x = -0.12; }

  const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle'; muzzle.position.set(0, 0.0338, -0.0455); root.add(muzzle);
  return root;
}
