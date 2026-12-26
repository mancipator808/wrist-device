// The Nookfolk: six original creatures, modelled in code. Each stands on y = 0 and faces +Z.
import * as THREE from 'three';
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const SPECIES = [
  { id: 'pudgel', name: 'Pudgel', home: 'floor', needs: 1, color: 0x3fb8b0, about: 'A pear-shaped puddle that learned to walk. Its ladle tail is always half full.' },
  { id: 'tuffet', name: 'Tuffet', home: 'floor', needs: 2, color: 0xb0527c, about: 'A grumpy footstool with a grand moustache. Will not admit it likes being sat near.' },
  { id: 'thimbolt', name: 'Thimbolt', home: 'table', needs: 2, color: 0xe0a93c, about: 'A beetle that wears a thimble. It hums when it finds a spare button.' },
  { id: 'whorlo', name: 'Whorlo', home: 'wall', needs: 2, color: 0x7d6bd6, about: 'Carries a roll of ribbon up the wall and has never once unrolled it.' },
  { id: 'lintern', name: 'Lintern', home: 'air', needs: 3, color: 0xffc766, about: 'A moth in a paper lampshade. It dims when it is shy.' },
  { id: 'figwick', name: 'Figwick', home: 'ceiling', needs: 3, color: 0xe5764c, about: 'Sleeps upside down in a cloak of leaves, and wakes up only for snacks.' },
];

export function buildCreature(id, rare = false) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const eyes = [], move = [];
  const tint = (c) => { const k = new THREE.Color(c); if (rare) k.offsetHSL(0.42, 0.05, 0.04); return k; }, soft = (c, { side = THREE.FrontSide, roughness = 0.7 } = {}) => new THREE.MeshStandardMaterial({ color: tint(c), roughness, side }), ink = new THREE.MeshStandardMaterial({ color: 0x140e18, roughness: 0.15 }), shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const put = (g, m, x = 0, y = 0, z = 0, parent = body) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; }, joint = (x, y, z, parent = body) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, r > 0.02 ? 32 : 16, r > 0.02 ? 22 : 12).scale(sx, sy, sz), lathe = (p) => new THREE.LatheGeometry(new THREE.SplineCurve(p.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(40), 48), tube = (p, r, seg = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), seg, r, 12);
  const eye = (x, y, z, r, yaw = 0, parent = body) => { const e = joint(x, y, z, parent); e.rotation.y = yaw; put(ball(r, 1, 1.18, 0.55), ink, 0, 0, 0, e); put(ball(r * 0.34), shine, r * 0.3, r * 0.42, r * 0.44, e); put(ball(r * 0.17), shine, -r * 0.3, -r * 0.25, r * 0.5, e); eyes.push(e); };
  const smile = (y, z, w, m = ink) => put(tube([V(-w, 0, 0), V(-w * 0.45, -w * 0.55, w * 0.18), V(w * 0.45, -w * 0.55, w * 0.18), V(w, 0, 0)], w * 0.13, 20), m, 0, y, z);

  if (id === 'pudgel') {
    const skin = soft(0x3fb8b0, { roughness: 0.3 }), pale = soft(0xd9f2df), cheek = soft(0xf08a7a);
    put(lathe([[0.001, 0.004], [0.062, 0.006], [0.084, 0.035], [0.078, 0.075], [0.053, 0.118], [0.045, 0.146], [0.027, 0.172], [0.001, 0.18]]), skin); put(ball(0.07, 0.84, 0.7, 0.6), pale, 0, 0.058, 0.05); eye(-0.021, 0.136, 0.04, 0.0095, -0.35); eye(0.021, 0.136, 0.04, 0.0095, 0.35); smile(0.12, 0.0545, 0.009);
    for (const s of [-1, 1]) { put(ball(0.0085, 1, 0.7, 0.4), cheek, s * 0.034, 0.12, 0.041).rotation.y = s * 0.7; const arm = joint(s * 0.062, 0.098, 0.012); put(ball(0.016, 0.75, 1.9, 0.8), skin, s * 0.008, -0.02, 0, arm).rotation.z = s * 0.45; move.push([arm, 'z', s * 0.35, 5]); put(ball(0.022, 1, 0.45, 1.45), skin, s * 0.036, 0.009, 0.05); const ear = joint(s * 0.026, 0.163, -0.004); put(ball(0.012, 1, 1.2, 0.55), skin, s * 0.004, 0.006, 0, ear); }
    const tail = joint(0, 0.04, -0.068); put(tube([V(0, 0, 0), V(0, 0.012, -0.05), V(0, 0.055, -0.072), V(0, 0.092, -0.066)], 0.0095), skin, 0, 0, 0, tail); put(new THREE.SphereGeometry(0.03, 32, 16, 0, TAU, Math.PI / 2, Math.PI / 2), soft(0x2c8f8c, { side: THREE.DoubleSide }), 0, 0.122, -0.066, tail); put(new THREE.CircleGeometry(0.0285, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xbdf0ff, roughness: 0.05 }), 0, 0.118, -0.066, tail); move.push([tail, 'z', 0.22, 4]);
    for (const [x, y, z] of [[0.03, 0.09, -0.052], [-0.036, 0.075, -0.056], [0.008, 0.112, -0.048]]) put(ball(0.0085, 1, 1, 0.4), pale, x, y, z);
  }
  if (id === 'tuffet') {
    const cap = soft(0xb0527c), under = soft(0xf4e2c6), stem = soft(0xf0d3b2), hair = soft(0x4a2b38);
    put(lathe([[0.001, 0.048], [0.05, 0.05], [0.06, 0.075], [0.054, 0.105], [0.05, 0.12]]), stem); put(lathe([[0.05, 0.112], [0.085, 0.1], [0.104, 0.112], [0.1, 0.142], [0.07, 0.17], [0.03, 0.182], [0.001, 0.184]]), cap); put(lathe([[0.048, 0.118], [0.08, 0.106], [0.1, 0.111]]), under);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3, r = i % 2 ? 0.062 : 0.08; put(ball(i % 2 ? 0.012 : 0.009, 1, 0.45, 1), under, Math.cos(a) * r, i % 2 ? 0.171 : 0.158, Math.sin(a) * r); } put(ball(0.012, 1, 0.7, 1), new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.8, roughness: 0.3 }), 0, 0.186, 0); const hat = joint(0, 0.112, -0.03); hat.rotation.x = -0.12; for (const m of [...body.children].slice(1)) if (m !== hat) { hat.add(m); m.position.y -= 0.107; m.position.z += 0.03; }
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, l = joint(Math.cos(a) * 0.036, 0.058, Math.sin(a) * 0.036); put(lathe([[0.001, -0.058], [0.014, -0.056], [0.016, -0.045], [0.0105, -0.025], [0.015, 0]]), hair, 0, 0, 0, l); move.push([l, 'x', i % 2 ? 0.3 : -0.3, 9, true]); }
    eye(-0.021, 0.094, 0.052, 0.0085, -0.35); eye(0.021, 0.094, 0.052, 0.0085, 0.35); for (const s of [-1, 1]) { put(tube([V(0, 0, 0.004), V(s * 0.018, -0.006, 0.004), V(s * 0.036, 0.001, -0.004), V(s * 0.044, 0.013, -0.01)], 0.0062), hair, 0, 0.074, 0.059); put(ball(0.0115, 1.5, 0.45, 0.6), hair, s * 0.021, 0.11, 0.051).rotation.z = -s * 0.32; } put(ball(0.0085), soft(0xe58f8f), 0, 0.083, 0.063);
  }
  if (id === 'thimbolt') {
    const brass = new THREE.MeshStandardMaterial({ color: tint(0xe0a93c), metalness: 0.85, roughness: 0.28 }), dark = soft(0x2f3a5c), face = soft(0x4b5c94), spark = new THREE.MeshBasicMaterial({ color: 0xfff08a });
    const shell = joint(0, 0.03, -0.012); shell.rotation.x = -0.5; put(lathe([[0.052, 0], [0.055, 0.004], [0.051, 0.01], [0.045, 0.06], [0.037, 0.085], [0.02, 0.097], [0.001, 0.1]]), brass, 0, 0, 0, shell); const dents = new THREE.InstancedMesh(ball(0.0034), new THREE.MeshStandardMaterial({ color: 0x8a5f1e, metalness: 0.7, roughness: 0.5 }), 72), d = new THREE.Object3D(); for (let i = 0; i < 72; i++) { const row = Math.floor(i / 18), a = ((i % 18) / 18 + row * 0.028) * TAU, y = 0.024 + row * 0.014, r = 0.0497 - row * 0.0019; d.position.set(Math.cos(a) * r, y, Math.sin(a) * r); d.updateMatrix(); dents.setMatrixAt(i, d.matrix); } shell.add(dents);
    put(ball(0.036, 1, 0.75, 1.1), dark, 0, 0.03, 0.004); put(ball(0.031, 1.05, 0.95, 0.9), face, 0, 0.037, 0.046); eye(-0.015, 0.043, 0.069, 0.0095, -0.35); eye(0.015, 0.043, 0.069, 0.0095, 0.35); smile(0.026, 0.074, 0.007);
    for (const s of [-1, 1]) { const a = joint(s * 0.012, 0.062, 0.05); put(tube([V(0, 0, 0), V(s * 0.012, 0.026, 0.006), V(s * 0.03, 0.036, 0.016)], 0.0022), dark, 0, 0, 0, a); put(ball(0.0062), spark, s * 0.032, 0.037, 0.017, a); move.push([a, 'x', 0.25, 7]); for (let i = 0; i < 3; i++) { const l = joint(s * 0.028, 0.02, 0.028 - i * 0.026); put(tube([V(0, 0, 0), V(s * 0.022, 0.008, 0), V(s * 0.036, -0.018, 0)], 0.0046), dark, 0, 0, 0, l); move.push([l, 'y', i % 2 ? 0.35 : -0.35, 12, true]); } }
  }
  if (id === 'whorlo') {
    const skin = soft(0xf2b8a0), ribbon = soft(0x7d6bd6), edge = soft(0xf3d65c);
    put(tube([V(0, 0.016, -0.085), V(0, 0.018, -0.03), V(0, 0.021, 0.035), V(0, 0.045, 0.068), V(0, 0.075, 0.074)], 0.019), skin); put(ball(0.0165, 0.8, 0.8, 2.3), skin, 0, 0.012, -0.09); put(ball(0.029, 1.05, 0.95, 1), skin, 0, 0.09, 0.077); smile(0.082, 0.104, 0.0075);
    for (const s of [-1, 1]) { const st = joint(s * 0.012, 0.108, 0.078); put(tube([V(0, 0, 0), V(s * 0.006, 0.022, 0), V(s * 0.014, 0.036, 0.004)], 0.0048), skin, 0, 0, 0, st); eye(s * 0.0155, 0.041, 0.01, 0.0115, s * 0.2, st); move.push([st, 'z', 0.14 * s, 3]); put(ball(0.0065, 1, 0.7, 0.4), soft(0xe5764c), s * 0.02, 0.085, 0.099); }
    const roll = joint(0, 0.078, -0.022); const p = [], idx = [], n = 220, w = 0.021; for (let i = 0; i <= n; i++) { const t = i / n, a = t * TAU * 4.6, r = 0.008 + 0.05 * t; for (const x of [-w, w]) p.push(x, Math.sin(a) * r, Math.cos(a) * r); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); ribbon.side = THREE.DoubleSide; put(g, ribbon, 0, 0, 0, roll); for (const x of [-w, w]) { const q = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * TAU * 4.6, r = 0.008 + 0.05 * t; q.push(V(x, Math.sin(a) * r, Math.cos(a) * r)); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 240, 0.0022, 6), edge, 0, 0, 0, roll); }
    for (const s of [-1, 1]) put(ball(0.015, 1.3, 0.8, 0.45), edge, s * 0.017, 0.062, -0.002, roll).rotation.z = s * 0.4; put(ball(0.007), edge, 0, 0.06, 0, roll); move.push([roll, 'x', 0.12, 2]);
  }
  if (id === 'lintern') {
    const paper = new THREE.MeshStandardMaterial({ color: tint(0xffe3a8), emissive: tint(0xffa63d), emissiveIntensity: 0.55, roughness: 0.9, side: THREE.DoubleSide }), rib = soft(0x9a5b34), fuzz = soft(0xfff3dc), wing = soft(0xd96a4a, { side: THREE.DoubleSide }), spot = soft(0xffe3a8, { side: THREE.DoubleSide }); root.userData.lamp = paper;
    const cols = 12, pts = [], id2 = []; for (let j = 0; j <= 8; j++) for (let i = 0; i <= cols * 2; i++) { const a = (i / (cols * 2)) * TAU, t = j / 8, r = (0.062 - 0.03 * t) * (i % 2 ? 1 : 0.9); pts.push(Math.cos(a) * r, 0.02 + t * 0.082, Math.sin(a) * r); if (j && i) { const c = cols * 2 + 1, k = j * c + i; id2.push(k, k - 1, k - c, k - 1, k - c - 1, k - c); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(id2); g.computeVertexNormals(); put(g, paper); put(new THREE.TorusGeometry(0.0585, 0.0026, 8, 48).rotateX(Math.PI / 2), rib, 0, 0.02, 0); put(ball(0.012), new THREE.MeshBasicMaterial({ color: 0xfff6cf }), 0, 0.03, 0);
    put(ball(0.034, 1.05, 0.95, 1), fuzz, 0, 0.122, 0.004); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; put(ball(0.0135), fuzz, Math.cos(a) * 0.03, 0.101, Math.sin(a) * 0.03); } eye(-0.0145, 0.126, 0.032, 0.0098, -0.3); eye(0.0145, 0.126, 0.032, 0.0098, 0.3); smile(0.113, 0.0385, 0.006);
    for (const s of [-1, 1]) { const w = joint(s * 0.022, 0.096, -0.02), sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(s * 0.03, 0.07, s * 0.115, 0.075, s * 0.108, 0.024); sh.bezierCurveTo(s * 0.104, 0.004, s * 0.075, 0, s * 0.07, -0.008); sh.bezierCurveTo(s * 0.09, -0.03, s * 0.055, -0.066, s * 0.03, -0.045); sh.bezierCurveTo(s * 0.012, -0.03, 0, -0.012, 0, 0); put(new THREE.ShapeGeometry(sh, 20), wing, 0, 0, 0, w); put(new THREE.CircleGeometry(0.0125, 24), spot, s * 0.076, 0.032, 0.0012, w); put(new THREE.CircleGeometry(0.0075, 24), spot, s * 0.046, -0.026, 0.0012, w); move.push([w, 'y', s * 0.75, 11]); put(tube([V(s * 0.01, 0.15, 0.01), V(s * 0.02, 0.172, 0.016), V(s * 0.036, 0.178, 0.026), V(s * 0.04, 0.168, 0.034)], 0.0024), rib); }
  }
  if (id === 'figwick') {
    const skin = soft(0xe5764c), dark = soft(0x8a3350), leaf = soft(0x5f9e4a, { side: THREE.DoubleSide }), leaf2 = soft(0x86bd57, { side: THREE.DoubleSide });
    put(lathe([[0.001, 0.02], [0.04, 0.024], [0.062, 0.055], [0.056, 0.092], [0.034, 0.128], [0.014, 0.15], [0.007, 0.166], [0.001, 0.168]]), skin); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; put(tube([V(Math.cos(a) * 0.041, 0.028, Math.sin(a) * 0.041), V(Math.cos(a) * 0.0622, 0.062, Math.sin(a) * 0.0622), V(Math.cos(a) * 0.05, 0.1, Math.sin(a) * 0.05), V(Math.cos(a) * 0.022, 0.141, Math.sin(a) * 0.022)], 0.0021), dark); }
    put(ball(0.046, 1.02, 0.84, 0.62), soft(0xffe0bd), 0, 0.074, 0.038); eye(-0.0185, 0.081, 0.0615, 0.0098, -0.25); eye(0.0185, 0.081, 0.0615, 0.0098, 0.25); put(ball(0.0055, 1.3, 0.8, 0.8), dark, 0, 0.07, 0.0665); smile(0.062, 0.0635, 0.0075);
    for (const s of [-1, 1]) { const w = joint(s * 0.042, 0.115, -0.006); [[0.1, 0, leaf], [0.083, 0.5, leaf2], [0.066, 1, leaf]].forEach(([l, a, m], i) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(l * 0.32, -l * 0.2, l * 0.42, -l * 0.7, 0, -l); sh.bezierCurveTo(-l * 0.42, -l * 0.7, -l * 0.32, -l * 0.2, 0, 0); const q = put(new THREE.ShapeGeometry(sh, 14), m, 0, 0, -i * 0.003, w); q.rotation.set(0.12, s * 0.5, s * (0.28 + a * 0.75)); }); move.push([w, 'z', s * 0.3, 4]); put(ball(0.013, 1, 0.7, 1.5), dark, s * 0.02, 0.012, 0.016); const e = joint(s * 0.026, 0.128, 0.004); put(new THREE.ConeGeometry(0.0125, 0.034, 20), skin, 0, 0.012, 0, e); e.rotation.z = -s * 0.5; }
    const top = joint(0, 0.165, 0); put(tube([V(0, 0, 0), V(0.004, 0.012, 0), V(0.016, 0.02, 0)], 0.0036), dark, 0, 0, 0, top);
  }
  if (rare) { const star = new THREE.MeshBasicMaterial({ color: 0xfff3a8 }); for (let i = 0; i < 5; i++) { const s = put(new THREE.OctahedronGeometry(0.005), star, 0, 0, 0, root); move.push([s, 'orbit', i, 1]); } }
  merge(root); let blink = 2;
  root.userData.animate = (dt, t, { hop = 0, happy = 0, busy = 0 } = {}) => {
    blink -= dt; if (blink < -0.12) blink = 1.5 + Math.random() * 3.5; const lid = blink < 0 ? 0.08 : happy > 0.5 ? 0.35 : 1; eyes.forEach((e) => { e.scale.y += (lid - e.scale.y) * Math.min(1, dt * 30); });
    for (const [o, axis, amp, speed, walk] of move) { if (axis === 'orbit') { const a = t * 1.5 + (amp * TAU) / 5; o.position.set(Math.cos(a) * 0.12, 0.09 + Math.sin(t * 2 + amp) * 0.05, Math.sin(a) * 0.12); continue; } o.rotation[axis] = Math.sin(t * speed * (1 + happy)) * amp * (walk ? hop + busy * 0.5 : 0.4 + 0.6 * Math.max(hop, happy)); }
    const breathe = Math.sin(t * 2.4) * 0.018 + Math.sin(t * 13) * 0.05 * (happy + busy * 0.7), stretch = hop > 0 ? Math.sin(hop * Math.PI) * 0.14 : 0; body.scale.set(1 - breathe * 0.6 - stretch * 0.5, 1 + breathe + stretch, 1 - breathe * 0.6 - stretch * 0.5); body.rotation.z = Math.sin(t * 9) * 0.1 * happy;
  };
  return root;
}

// Joins the parts that move together, so a headset draws each creature in a few steps instead of fifty.
function merge(root) {
  const groups = []; root.traverse((o) => { if (o.isGroup) groups.push(o); });
  for (const g of groups) {
    const sets = new Map(); for (const m of g.children) { if (!m.isMesh || m.isInstancedMesh || m.material.emissiveIntensity !== 1 || !m.material.isMeshStandardMaterial) continue; const k = `${m.material.roughness}|${m.material.metalness}|${m.material.side}`; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(m); }
    for (const list of sets.values()) {
      const pos = [], nor = [], col = [], idx = [], first = list[0].material; let base = 0;
      for (const m of list) { m.updateMatrix(); const a = m.geometry.clone().applyMatrix4(m.matrix), n = a.attributes.position.count, c = m.material.color; for (const v of a.attributes.position.array) pos.push(v); for (const v of a.attributes.normal.array) nor.push(v); for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b); if (a.index) for (const i of a.index.array) idx.push(i + base); else for (let i = 0; i < n; i++) idx.push(i + base); base += n; g.remove(m); m.geometry.dispose(); }
      const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.setIndex(idx); g.add(new THREE.Mesh(out, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: first.roughness, metalness: first.metalness, side: first.side })));
    }
  }
}
