// Two more original launchers. Same named parts as the Bobbinjack
// (spool, silk, nozzle, muzzle, needle, lamp, cartridge), so the controls fit all three.
import * as THREE from 'three';
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);

function kit(root) {
  const k = {
    std: (color, roughness = 0.5, metalness = 0, more = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...more }),
    put(geo, mat, x = 0, y = 0, z = 0, parent = root) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; },
    group(name, x, y, z, parent = root) { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); return g; },
    rod(r, len, axis = 'y', seg = 32, r2 = r) { const g = new THREE.CylinderGeometry(r2, r, len, seg); return axis === 'x' ? g.rotateZ(-Math.PI / 2) : axis === 'z' ? g.rotateX(-Math.PI / 2) : g; },
    ring(r, t, axis = 'z', seg = 56) { const g = new THREE.TorusGeometry(r, t, 10, seg); return axis === 'x' ? g.rotateY(Math.PI / 2) : axis === 'y' ? g.rotateX(Math.PI / 2) : g; },
    tube(pts, r, mat, parent = root, seg = 60) { return k.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 9), mat, 0, 0, 0, parent); },
    box(w, h, d, bevel = 0.0006) { const s = new THREE.Shape(), a = w / 2 - bevel, b = d / 2 - bevel; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: h - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, bevel - h / 2, 0); },
    band(r0, r1, depth, a0 = 0, a1 = TAU) { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); if (a1 - a0 >= TAU) s.holes.push(new THREE.Path().absarc(0, 0, r0, 0, TAU, true)); else s.absarc(0, 0, r0, a1, a0, true); return new THREE.ExtrudeGeometry(s, { depth, bevelSize: 0.0003, bevelThickness: 0.0003, bevelSegments: 2, curveSegments: 60 }).translate(0, 0, -depth / 2).scale(1, 0.82, 1); },
    wrap(r, half, turns, wire, wobble = 0) { const p = []; for (let i = 0; i <= turns * 26; i++) { const t = i / (turns * 26), a = t * TAU * turns, q = r + wobble * Math.sin(a * 0.37 + i); p.push(V(-half + 2 * half * t + wobble * 0.8 * Math.sin(a * 0.61), Math.cos(a) * q, Math.sin(a) * q)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), turns * 34, wire, 6); },
    // Curved skin over the wrist whose front and back edges follow any outline.
    shell(r, thick, a0, a1, front, back) {
      const A = 64, B = 14, pos = [], idx = []; const at = (rr, i, j) => { const u = i / A, a = a0 + (a1 - a0) * u, z = front(u) + (back(u) - front(u)) * (j / B), edge = Math.min(1, Math.min(j, B - j) / 2, Math.min(i, A - i) / 3), q = r + (rr ? thick * Math.sqrt(edge * (2 - edge)) : 0); pos.push(Math.cos(a) * q, Math.sin(a) * q * 0.82, z); };
      for (const s of [1, 0]) for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) at(s, i, j); const W = B + 1, off = (A + 1) * W;
      for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c, off + a, off + c, off + b, off + b, off + c, off + d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    },
  };
  return k;
}

/* Loomlight: pearl ceramic, smoked glass and violet light. Nothing touches: the emitter rings float. */
export function buildLoomlight() {
  const root = new THREE.Group(); root.name = 'loomlight'; root.userData.glow = 0x8a5cff; const k = kit(root), { put, rod, ring } = k;
  const pearl = k.std(0xeeeaf4, 0.24, 0.05, { clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.7, iridescenceIOR: 1.4, side: THREE.DoubleSide }), smoke = k.std(0x15131f, 0.12, 0.4, { clearcoat: 1, side: THREE.DoubleSide }), alloy = k.std(0x8d90a6, 0.25, 1);
  const violet = new THREE.MeshStandardMaterial({ color: 0x1c1038, emissive: 0x8a5cff, emissiveIntensity: 2 }), pale = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xcdbcff, emissiveIntensity: 0.9 }), glass = k.std(0xd8d0ff, 0.05, 0, { transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false });
  const bump = (u, p) => Math.sin(Math.PI * u) ** p;

  put(k.shell(0.0312, 0.0016, -Math.PI * 1.5, Math.PI * 0.5, () => -0.008, () => 0.012), smoke);
  put(k.shell(0.0322, 0.0028, 0.18, Math.PI - 0.18, (u) => -0.006 - 0.022 * bump(u, 2), (u) => 0.01 + 0.034 * bump(u, 3)), pearl);
  put(k.shell(0.0349, 0.0011, 0.66, Math.PI - 0.66, (u) => -0.007 - 0.0185 * bump(u, 1.2), (u) => 0.008 + 0.03 * bump(u, 1.6)), violet).name = 'lamp';
  put(k.shell(0.0356, 0.0022, 0.72, Math.PI - 0.72, (u) => -0.006 - 0.0175 * bump(u, 1.2), (u) => 0.007 + 0.029 * bump(u, 1.6)), smoke);
  // Swept pearl blades either side of the drum.
  for (const s of [-1, 1]) { const g = new THREE.Shape(); g.moveTo(0.0215, 0); g.quadraticCurveTo(0.006, 0.0118, -0.013, 0.0095); g.quadraticCurveTo(-0.0265, 0.0065, -0.031, -0.001); g.quadraticCurveTo(-0.01, 0.0018, 0.0215, 0); const m = put(new THREE.ExtrudeGeometry(g, { depth: 0.0014, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 3, curveSegments: 24 }).rotateY(Math.PI / 2), pearl, s * 0.0118 - 0.0007, 0.0302, 0.002); m.rotation.z = -s * 0.2; }

  const spool = k.group('spool', 0, 0.0368, 0.0035), silk = k.group('silk', 0, 0, 0, spool); put(rod(0.0042, 0.0125, 'x'), pale, 0, 0, 0, silk); put(k.wrap(0.0044, 0.0058, 17, 0.0003), pale, 0, 0, 0, silk);
  put(rod(0.0064, 0.0148, 'x', 48), glass, 0, 0, 0, spool); for (const s of [-1, 1]) { put(ring(0.0064, 0.0006, 'x'), alloy, s * 0.0074, 0, 0, spool); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; put(new THREE.SphereGeometry(0.0009, 14, 10), violet, s * 0.0078, Math.cos(a) * 0.0048, Math.sin(a) * 0.0048, spool); } }

  // Emitter: three floating rings that step down in size, held by light alone.
  const nozzle = k.group('nozzle', 0, 0.0352, -0.0265); put(rod(0.0042, 0.006, 'z', 40, 0.0056), pearl, 0, 0, 0.001, nozzle);
  [[0.0066, -0.0045, 0.0011, pearl], [0.0056, -0.0088, 0.0009, alloy], [0.0046, -0.0127, 0.0008, pearl]].forEach(([r, z, t, m]) => { put(ring(r, t).scale(1, 1, 1.7), m, 0, 0, z, nozzle); put(ring(r - t * 0.95, 0.00035), violet, 0, 0, z, nozzle); });
  put(new THREE.SphereGeometry(0.0019, 24, 18), pale, 0, 0, -0.0045, nozzle); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 2; put(rod(0.00028, 0.0098, 'z', 8), violet, Math.cos(a) * 0.0056, Math.sin(a) * 0.0056, -0.0085, nozzle).rotation.set(Math.sin(a) * 0.12, -Math.cos(a) * 0.12, 0); }

  const cart = k.group('cartridge', -0.0212, 0.0268, 0.005); put(new THREE.CapsuleGeometry(0.0037, 0.0225, 10, 30).rotateX(Math.PI / 2), glass, 0, 0, 0, cart); put(new THREE.CapsuleGeometry(0.0021, 0.021, 8, 20).rotateX(Math.PI / 2), violet, 0, 0, 0, cart);
  for (const z of [-0.0125, 0.0125]) put(rod(0.0039, 0.0042, 'z', 32), alloy, 0, 0, z, cart); put(ring(0.0038, 0.0004), pale, 0, 0, 0, cart);
  for (const z of [-0.0105, 0.0205]) put(new THREE.TorusGeometry(0.0046, 0.0009, 10, 30, Math.PI * 1.15).rotateZ(Math.PI * 1.25), pearl, -0.0212, 0.0268, z);

  const dial = k.group('gauge', 0, 0.0327, 0.0245); dial.rotation.x = 0.1; put(rod(0.0052, 0.0012, 'y', 48), alloy, 0, 0, 0, dial); put(rod(0.0048, 0.0004, 'y', 48), smoke, 0, 0.0007, 0, dial);
  for (let i = 0; i < 12; i++) { const a = -2.2 + (i / 11) * 4.4; put(k.box(0.0005, 0.0002, 0.0011, 0.00005), violet, Math.sin(a) * 0.0039, 0.00095, -Math.cos(a) * 0.0039, dial).rotation.y = -a; }
  const needle = k.group('needle', 0, 0.001, 0, dial); needle.rotation.y = -2.2; put(k.box(0.0006, 0.0002, 0.0024, 0.00005), pale, 0, 0, -0.0019, needle);
  k.group('muzzle', 0, 0.0352, -0.0425); return root;
}

/* Tincan Tangler: a sardine tin, a kitchen funnel, a pencil, a clothespin and a lot of tape. */
export function buildTincan() {
  const root = new THREE.Group(); root.name = 'tincan'; root.userData.glow = 0xffc23a; const k = kit(root), { put, rod, ring, box } = k;
  const tin = k.std(0xa9adab, 0.45, 0.9, { side: THREE.DoubleSide }), rust = k.std(0x8a4a2a, 0.85, 0.35), teal = k.std(0x4f8f8b, 0.6, 0.25, { side: THREE.DoubleSide }), tape = k.std(0x9c9f9e, 0.55, 0.3), wood = k.std(0xc79a62, 0.85), wood2 = k.std(0x8f6236, 0.9), enamel = k.std(0xc23f35, 0.4, 0.1, { side: THREE.DoubleSide, clearcoat: 0.5 }), rubber = k.std(0x222426, 0.95), yarn = k.std(0xf3efe4, 0.95), yellow = k.std(0xe3b130, 0.6), pink = k.std(0xe58f8f, 0.8), brass = k.std(0xb08d45, 0.5, 0.9), cream = k.std(0xeadfc4, 0.8), blue = k.std(0x2f5fa8, 0.6), green = k.std(0x4f8a3d, 0.6);
  const turn = (m, x, y, z) => { m.rotation.set(x, y, z); return m; };

  // Tape wrapped round and round at bad angles, an old inner tube, and a knotted lace.
  turn(put(k.band(0.0308, 0.0326, 0.017), tape, 0, 0, -0.01), 0.04, 0.07, 0); turn(put(k.band(0.0311, 0.0333, 0.012), tape, 0, 0, -0.0065), -0.05, -0.1, 0.02); put(k.band(0.0308, 0.0336, 0.013), rubber, 0, 0, 0.019); turn(put(k.box(0.012, 0.0007, 0.0085, 0.0002), tape, 0.0125, 0.0305, -0.0175), 0.05, 0.5, -0.32);
  for (const [t, z] of [[0.05, 0.0235], [-0.04, 0.016]]) turn(put(new THREE.TorusGeometry(0.0342, 0.0008, 8, 80).scale(1, 0.82, 1), cream, 0, 0, z), 0, t, 0);
  for (const s of [-1, 1]) k.tube([V(0.006, 0.0318, 0.0315), V(0.006 + s * 0.006, 0.0375, 0.036), V(0.006 + s * 0.011, 0.034, 0.038), V(0.006 + s * 0.004, 0.0315, 0.033)], 0.0008, cream);
  // Splintery offcut of plank underneath, nailed at the corners.
  turn(put(box(0.041, 0.0052, 0.057, 0.0004), wood, 0, 0.0296, 0.003), 0, 0.06, 0.02); for (let i = 0; i < 4; i++) put(box(0.0004, 0.0002, 0.05 - i * 0.006, 0.00005), wood2, -0.0145 + i * 0.0092, 0.0323, 0.002).rotation.y = 0.06;
  for (const [x, z] of [[-0.0178, -0.0205], [0.0168, -0.0215], [0.0182, 0.0265], [-0.0165, 0.0275]]) turn(put(rod(0.0018, 0.0022, 'y', 12), rust, x, 0.033, z), 0.2, 0, -0.25);

  // Sardine tin body with a ridged side and its lid rolled back.
  const plan = (w, d, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.quadraticCurveTo(w, -d, w, -d + r); s.lineTo(w, d - r); s.quadraticCurveTo(w, d, w - r, d); s.lineTo(-w + r, d); s.quadraticCurveTo(-w, d, -w, d - r); s.lineTo(-w, -d + r); s.quadraticCurveTo(-w, -d, -w + r, -d); return s; };
  const body = k.group('tin', 0, 0.0325, 0.0015); body.rotation.set(0.02, -0.07, -0.03); const wall = plan(0.0143, 0.0215, 0.006); wall.holes.push(new THREE.Path(plan(0.0135, 0.0207, 0.0055).getPoints(10).reverse()));
  put(new THREE.ExtrudeGeometry(wall, { depth: 0.0095, bevelEnabled: false, curveSegments: 14 }).rotateX(-Math.PI / 2), teal, 0, 0, 0, body); put(new THREE.ExtrudeGeometry(plan(0.0142, 0.0214, 0.006), { depth: 0.0006, bevelEnabled: false }).rotateX(-Math.PI / 2), tin, 0, 0.0004, 0, body);
  for (const [y, g] of [[0.0003, 0.0008], [0.0094, 0.0009], [0.0048, 0.0004]]) { const p = plan(0.0143 + g / 3, 0.0215 + g / 3, 0.006).getPoints(12).map((q) => V(q.x, y, q.y)); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true, 'catmullrom', 0.1), 120, g, 7, true), tin, 0, 0, 0, body); }
  const roll = []; for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU * 2.2, r = 0.0012 + 0.0022 * (i / 60); roll.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); } const sheet = new THREE.BufferGeometry(), sp = [], si = []; roll.forEach((q, i) => { sp.push(-0.012, q.y, q.x, 0.012, q.y, q.x); if (i) si.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }); sheet.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sheet.setIndex(si); sheet.computeVertexNormals(); put(sheet, tin, 0, 0.0125, 0.0205, body);
  k.tube([V(0.0125, 0.0125, 0.0205), V(0.0165, 0.0125, 0.0205), V(0.0185, 0.0165, 0.0205), V(0.0215, 0.0165, 0.0205), V(0.0215, 0.0085, 0.0205), V(0.0185, 0.0085, 0.0205), V(0.0165, 0.0122, 0.0205)], 0.0007, brass, body);
  for (const [x, y, z, r] of [[0.0146, 0.0025, -0.012, 0.0022], [-0.0146, 0.006, 0.013, 0.0026], [0.0146, 0.007, 0.012, 0.0016]]) put(new THREE.CircleGeometry(r, 9).rotateY(Math.PI / 2).translate(x > 0 ? 0.0003 : -0.0003, 0, 0), k.std(0x8a4a2a, 0.9, 0.2, { side: THREE.DoubleSide }), x, y, z, body);

  // Wooden thread spool on a chewed pencil, cranked by a bent fork.
  const spool = k.group('spool', 0, 0.0452, 0.0035); put(rod(0.0017, 0.047, 'x', 6), yellow, 0, 0, 0, spool); put(rod(0.0018, 0.003, 'x', 16), brass, -0.0245, 0, 0, spool); put(rod(0.0018, 0.0042, 'x', 16), pink, -0.028, 0, 0, spool); put(rod(0.0017, 0.0045, 'x', 6, 0.0004), wood, 0.0258, 0, 0, spool); put(rod(0.0005, 0.002, 'x', 8, 0.0001), rubber, 0.0284, 0, 0, spool);
  for (const s of [-1, 1]) put(rod(0.0088, 0.0026, 'x', 40, 0.0088 - s * 0.0014), wood, s * 0.0092, 0, 0, spool); const silk = k.group('silk', 0, 0, 0, spool); put(rod(0.0062, 0.016, 'x', 30), yarn, 0, 0, 0, silk); put(k.wrap(0.0066, 0.0074, 14, 0.0007, 0.0005), yarn, 0, 0, 0, silk);
  const fork = k.group('fork', 0.0212, 0, 0, spool); k.tube([V(0, -0.003, 0), V(0.0008, 0.006, 0), V(0.0012, 0.012, 0), V(0.0045, 0.0148, 0)], 0.0011, tin, fork); for (let i = -1.5; i < 2; i++) k.tube([V(0.0045, 0.0148, 0), V(0.007, 0.0152, i * 0.0015), V(0.0115, 0.0146, i * 0.0016), V(0.014, 0.0158, i * 0.0016)], 0.0005, tin, fork, 20);
  for (const s of [-1, 1]) k.tube([V(s * 0.0142, 0.0345, 0.0015), V(s * 0.0144, 0.042, 0.0028), V(s * 0.0142, 0.0478, 0.0018), V(s * 0.0142, 0.048, 0.0055), V(s * 0.0144, 0.042, 0.0045), V(s * 0.0142, 0.0345, 0.006)], 0.0008, s < 0 ? tin : rust);

  // Kitchen funnel for a muzzle, held on a bit of pipe with rubber bands.
  put(rod(0.0036, 0.013, 'z', 24), rust, 0.0005, 0.0378, -0.0255); put(rod(0.0052, 0.0034, 'z', 6), brass, 0.0005, 0.0378, -0.0222);
  const nozzle = k.group('nozzle', 0.0005, 0.0378, -0.031); nozzle.rotation.set(0.05, 0.07, 0); const cone = [[0.0042, 0.003], [0.0044, -0.002], [0.0052, -0.0045], [0.0112, -0.0125], [0.0121, -0.0131], [0.0122, -0.0138]].map(([r, z]) => new THREE.Vector2(r, -z)); put(new THREE.LatheGeometry(cone, 48).rotateX(-Math.PI / 2), enamel, 0, 0, 0, nozzle); put(ring(0.0121, 0.0006), rubber, 0, 0, -0.0136, nozzle);
  put(ring(0.0047, 0.0008), blue, 0, 0, 0.0008, nozzle); turn(put(ring(0.0048, 0.0007), green, 0, 0, -0.001, nozzle), 0.2, 0.1, 0); put(rod(0.0036, 0.001, 'z', 24), rubber, 0, 0, -0.003, nozzle); k.tube([V(0, 0.0118, -0.013), V(0, 0.0155, -0.012), V(0, 0.0155, -0.0085), V(0, 0.0102, -0.0105)], 0.0009, enamel, nozzle, 24);

  // Pill tube of line, pinched in a clothespin.
  const cart = k.group('cartridge', -0.0225, 0.0385, 0.004); put(rod(0.0042, 0.026, 'z', 28), k.std(0xd9812c, 0.25, 0, { transparent: true, opacity: 0.62 }), 0, 0, 0, cart); put(rod(0.0028, 0.022, 'z', 20), yarn, 0, 0, 0, cart); put(rod(0.0049, 0.0052, 'z', 16), cream, 0, 0, 0.0148, cart); put(rod(0.00432, 0.0095, 'z', 28), cream, 0, 0, -0.002, cart); put(rod(0.00436, 0.0012, 'z', 28), blue, 0, 0, -0.0045, cart);
  for (const s of [-1, 1]) turn(put(box(0.0205, 0.0022, 0.0056, 0.0003), s < 0 ? wood : wood2, -0.0165, 0.0385 + s * 0.0049, 0.0065), 0, 0, s * 0.05); put(k.wrap(0.0021, 0.003, 4, 0.0005).rotateY(Math.PI / 2), tin, -0.0105, 0.0385, 0.0065);

  // Fairy-light bulb wired to a coin cell, and somebody's old watch for a gauge.
  const lamp = put(new THREE.SphereGeometry(0.0032, 24, 18).scale(1, 1.35, 1), new THREE.MeshStandardMaterial({ color: 0x5a4312, emissive: 0xffc23a, emissiveIntensity: 1.4, roughness: 0.2 }), 0.0095, 0.0462, -0.0125); lamp.name = 'lamp'; put(rod(0.0026, 0.0045, 'y', 16), green, 0.0095, 0.0405, -0.0125); put(rod(0.0046, 0.0016, 'y', 30), tin, -0.0055, 0.0435, -0.0115); turn(put(box(0.011, 0.0004, 0.0042, 0.0001), tape, -0.0055, 0.0445, -0.0115), 0, 0.5, 0);
  k.tube([V(0.0095, 0.039, -0.0145), V(0.004, 0.0475, -0.0185), V(-0.002, 0.0465, -0.016), V(-0.004, 0.0442, -0.0125)], 0.0006, enamel); k.tube([V(0.011, 0.039, -0.011), V(0.013, 0.0455, -0.007), V(0.003, 0.0495, -0.0075), V(-0.004, 0.0445, -0.0095)], 0.0006, blue);
  const watch = k.group('gauge', 0.001, 0.0452, 0.0175); watch.rotation.set(0.35, 0.3, 0.05); put(rod(0.0074, 0.0034, 'y', 40), brass, 0, 0, 0, watch); put(rod(0.0064, 0.0003, 'y', 40), cream, 0, 0.0018, 0, watch); put(rod(0.0011, 0.0026, 'x', 12), brass, 0.0084, 0, 0, watch);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; put(box(0.0005, 0.0002, i % 3 ? 0.0009 : 0.0018, 0.00005), rubber, Math.sin(a) * 0.0053, 0.00205, -Math.cos(a) * 0.0053, watch).rotation.y = -a; } const needle = k.group('needle', 0, 0.0023, 0, watch); needle.rotation.y = -2.2; put(box(0.0007, 0.0003, 0.0052, 0.0001), enamel, 0, 0, -0.0018, needle);
  k.group('muzzle', 0.0005, 0.0378, -0.046); return root;
}
