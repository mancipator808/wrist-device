// Prism Gauntlets: an original design of stacked black-glass facets with lit edges.
// The forearm hangs off the wrist; plates ride on every finger bone.
import * as THREE from 'three';
import { light, edges, path, poly } from './neon.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const glassy = () => new THREE.MeshPhysicalMaterial({ color: 0x120a22, roughness: 0.18, metalness: 0.45, clearcoat: 1, flatShading: true, side: THREE.DoubleSide });
const prism = (pts, h, bevel = 0.0008) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: h - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, bevel, 0);
const BONES = [...['index', 'middle', 'ring', 'pinky'].flatMap((f) => ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'].map((b, i) => [`${f}-finger-${b}`, `${f}-finger-${['phalanx-intermediate', 'phalanx-distal', 'tip'][i]}`])), ['thumb-phalanx-proximal', 'thumb-phalanx-distal'], ['thumb-phalanx-distal', 'thumb-tip']];

// Unit finger plate, 1 wide, 1 tall, 1 long, as faces plus lit rim.
const plateShape = [[-0.5, 0.42], [-0.36, -0.5], [0.36, -0.5], [0.5, 0.42], [0, 0.56]];
function rimGeometry() {
  const p = plateShape.map(([x, z]) => V(x * 1.02, 0.34, z * 1.02)), pos = [], w = 0.05;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ia = a.clone().multiplyScalar(1 - w * 2).setY(0.36), ib = b.clone().multiplyScalar(1 - w * 2).setY(0.36); for (const q of [a, b, ia, b, ib, ia]) pos.push(q.x, q.y, q.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}

export class Gauntlet extends THREE.Group {
  constructor(color) {
    super(); this.glass = glassy(); this.trim = light(color); this.dimTrim = light(0x8d4dff); this.size = 1;
    this.plates = new THREE.InstancedMesh(prism(plateShape, 0.34, 0.06), this.glass, BONES.length); this.rims = new THREE.InstancedMesh(rimGeometry(), this.trim, BONES.length); this.trim.side = THREE.DoubleSide; this.plates.frustumCulled = this.rims.frustumCulled = false; this.add(this.plates, this.rims);
    this.arm = new THREE.Group(); this.add(this.arm); this.d = new THREE.Object3D(); this.#forearm();
  }
  #put(o, x = 0, y = 0, z = 0, parent = this.arm) { o.position.set(x, y, z); parent.add(o); return o; }
  #forearm() {
    const { glass, trim, dimTrim } = this, put = (...a) => this.#put(...a);
    // Eight-sided sleeve, flaring toward the elbow.
    const ring = (r, z) => poly(8, r, TAU / 16).map(([x, y]) => V(x, y * 0.82, z)), A = ring(0.0385, 0.022), B = ring(0.043, 0.07), C = ring(0.053, 0.165), pos = [], quad = (a, b, c, d) => { for (const p of [a, b, c, b, d, c]) pos.push(p.x, p.y, p.z); };
    for (const [P, Q] of [[A, B], [B, C]]) for (let i = 0; i < 8; i++) quad(P[i], Q[i], P[(i + 1) % 8], Q[(i + 1) % 8]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); put(new THREE.Mesh(g, glass));
    put(edges([...path(A), ...path(C)], 0.0009, trim)); put(edges(path(B), 0.0005, dimTrim)); put(edges([1, 2, 5, 6].flatMap((i) => [A[i], B[i], B[i], C[i]]), 0.0005, dimTrim));
    // Long shard on top, with a lit spine, and swept side vanes.
    const shard = [[0, 0.004], [0.017, 0.032], [0.022, 0.098], [0.012, 0.172], [0, 0.155], [-0.012, 0.172], [-0.022, 0.098], [-0.017, 0.032]], top = put(new THREE.Group(), 0, 0.0335, 0); top.rotation.x = -0.055;
    put(new THREE.Mesh(prism(shard, 0.0085, 0.0014), glass), 0, 0, 0, top); put(edges(path(shard.map(([x, z]) => V(x * 1.03, 0.0082, z))), 0.0008, trim), 0, 0, 0, top);
    for (let i = 0; i < 4; i++) put(edges(path([V(-0.009, 0.0092, 0.112 + i * 0.012), V(0, 0.0092, 0.102 + i * 0.012), V(0.009, 0.0092, 0.112 + i * 0.012)], false), 0.0006, dimTrim), 0, 0, 0, top);
    for (const s of [-1, 1]) { const v = [V(s * 0.0385, 0.004, 0.05), V(s * 0.062, 0.022, 0.15), V(s * 0.078, 0.034, 0.215), V(s * 0.05, 0.008, 0.168)], f = new THREE.BufferGeometry().setFromPoints([v[0], v[1], v[3], v[1], v[2], v[3]]); f.computeVertexNormals(); put(new THREE.Mesh(f, glass)); put(edges(path([v[0], v[1], v[2]], false), 0.0008, trim)); }
    // The gem that opens the weapon wheel.
    this.gem = put(new THREE.Mesh(new THREE.OctahedronGeometry(0.0085).scale(1, 0.6, 1.3), new THREE.MeshStandardMaterial({ color: 0x101010, emissive: 0xffffff, emissiveIntensity: 1, flatShading: true })), 0, 0.0475, 0.066);
    // Back-of-hand plate and three-sided emitter above the knuckles.
    const back = [[0, 0.012], [0.026, -0.002], [0.034, -0.062], [0.012, -0.078], [-0.012, -0.078], [-0.034, -0.062], [-0.026, -0.002]], hand = this.back = put(new THREE.Group(), 0, 0.0165, -0.004); put(new THREE.Mesh(prism(back, 0.0065, 0.0012), glass), 0, 0, 0, hand); put(edges(path(back.map(([x, z]) => V(x * 1.02, 0.0064, z))), 0.0007, trim), 0, 0, 0, hand);
    this.emitter = put(new THREE.Group(), 0, 0.017, -0.062, hand); put(new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0135, 0.026, 3).rotateX(-Math.PI / 2), glass), 0, 0, 0.006, this.emitter);
    this.frames = [[0.0165, -0.004], [0.0135, -0.012], [0.0105, -0.02]].map(([r, z]) => put(edges(path(poly(3, r, TAU / 4).map(([x, y]) => V(x, y, 0))), 0.0008, trim), 0, 0, z, this.emitter)); this.core = put(new THREE.Mesh(new THREE.OctahedronGeometry(0.005), light(0xffffff)), 0, 0, -0.012, this.emitter);
  }
  tint(color) { this.trim.color.set(color); this.gem.material.emissive.set(color); }
  // joints: name -> { position, quaternion, jointRadius, visible }
  wear(joints, side) {
    const d = this.d; BONES.forEach(([a, b], i) => {
      const A = joints?.[a], B = joints?.[b]; if (!A?.visible || !B?.visible) d.scale.setScalar(0); else { const r = (A.jointRadius || 0.009), l = A.position.distanceTo(B.position); d.quaternion.copy(A.quaternion); d.position.copy(A.position).add(V(0, r * 0.72, -l * 0.5).applyQuaternion(A.quaternion)); d.scale.set(r * 2.35, r * 1.5, l * 0.86); }
      d.updateMatrix(); this.plates.setMatrixAt(i, d.matrix); this.rims.setMatrixAt(i, d.matrix);
    }); this.plates.instanceMatrix.needsUpdate = this.rims.instanceMatrix.needsUpdate = true; this.arm.scale.set(this.size * (side === 'left' ? -1 : 1), this.size, this.size);
  }
  animate(dt, clock, charge, kick) {
    this.frames.forEach((f, i) => { f.rotation.z += dt * (0.6 + charge * 14) * (i % 2 ? -1 : 1); f.scale.setScalar(1 + charge * 0.35 + kick * 0.6); f.position.z = [-0.004, -0.012, -0.02][i] * (1 + charge * 0.7) + kick * 0.01; });
    this.core.scale.setScalar(1 + charge * 1.1 + kick); this.core.rotation.y += dt * 3; this.back.position.z = -0.004 + kick * 0.008; this.gem.rotation.y += dt * 1.2; this.gem.material.emissiveIntensity = 0.9 + 0.4 * Math.sin(clock * 3) + charge * 2;
  }
  muzzle() { this.updateMatrixWorld(true); return this.emitter.localToWorld(V(0, 0, -0.026)); }
  gemAt() { this.updateMatrixWorld(true); return this.gem.getWorldPosition(V(0, 0, 0)); }
}

// The ricochet shield: a rounded three-bladed glider, not a plain disc.
export function shieldMesh(color) {
  const g = new THREE.Group(), out = (k, n = 72) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, r = 0.105 * k * (1 + 0.17 * Math.cos(3 * a) + 0.05 * Math.cos(6 * a + 0.9)); return [Math.cos(a) * r, Math.sin(a) * r]; });
  const s = new THREE.Shape(out(1).map(([x, y]) => new THREE.Vector2(x, y))); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.12; s.holes.push(new THREE.Path([[0.05, -0.16], [0.088, 0], [0.05, 0.16]].map(([r, t]) => new THREE.Vector2(Math.cos(a + t) * r, Math.sin(a + t) * r)))); }
  g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }).translate(0, 0, -0.003), glassy())); const glow = light(color), ring = (k, z, r) => g.add(edges(path(out(k).map(([x, y]) => V(x, y, z))), r, glow)); ring(1.045, 0, 0.0022); ring(0.36, 0.0075, 0.0011); ring(0.36, -0.0075, 0.0011);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.12, p = [[0.05, -0.16], [0.088, 0], [0.05, 0.16]].map(([r, t]) => V(Math.cos(a + t) * r, Math.sin(a + t) * r, 0.0072)); g.add(edges(path(p), 0.0009, glow)); }
  g.userData.glow = glow; return g;
}

// Weapon glyphs, drawn with simple strokes.
const DRAW = {
  shield: (c) => { c.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * TAU, r = 62 * (1 + 0.2 * Math.cos(3 * a)); c.lineTo(128 + Math.sin(a) * r, 104 - Math.cos(a) * r); } c.closePath(); c.moveTo(150, 104); c.arc(128, 104, 22, 0, TAU); c.stroke(); },
  bolt: (c) => { for (const [x, y, l] of [[70, 128, 70], [104, 92, 92], [152, 122, 60]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * 0.6, y - l * 0.6); c.stroke(); } },
  beam: (c) => { c.beginPath(); c.moveTo(56, 150); c.lineTo(108, 58); c.lineTo(152, 142); c.lineTo(200, 58); c.moveTo(90, 50); c.lineTo(126, 50); c.moveTo(134, 152); c.lineTo(170, 152); c.stroke(); },
  pulse: (c) => { for (const r of [26, 54, 82]) { c.beginPath(); c.arc(82, 104, r, -0.85, 0.85); c.stroke(); } },
  line: (c) => { c.beginPath(); c.moveTo(62, 150); c.bezierCurveTo(100, 60, 130, 160, 182, 66); c.stroke(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.beginPath(); c.moveTo(182, 66); c.lineTo(182 + Math.cos(a) * 26, 66 + Math.sin(a) * 26); c.stroke(); } },
};
export class Wheel extends THREE.Group {
  constructor(weapons) {
    super(); this.weapons = weapons; this.open = 0; this.shown = false; this.visible = false;
    this.items = weapons.map((w, i) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), css = '#' + new THREE.Color(w.color).getHexString(); c.fillStyle = 'rgba(13,8,24,.86)'; c.strokeStyle = css; c.lineWidth = 7; c.lineJoin = c.lineCap = 'round'; c.beginPath(); poly(6, 120, TAU / 12).forEach(([x, y]) => c.lineTo(128 + x, 128 + y)); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 11; DRAW[w.id](c); c.fillStyle = '#f6efff'; c.font = '600 25px system-ui, sans-serif'; c.textAlign = 'center'; const words = w.name.split(' '); words.forEach((t, k) => c.fillText(t, 128, (words.length > 1 ? 188 : 200) + k * 26));
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.062), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })), a = Math.PI / 2 - (i - (weapons.length - 1) / 2) * 0.72; m.userData.at = V(Math.cos(a) * 0.098, Math.sin(a) * 0.098 - 0.01, 0); this.add(m); return m;
    });
  }
  toggle(on = !this.shown) { this.shown = on; this.idle = 0; }
  // Returns the index touched by the fingertip, or -1.
  update(dt, at, head, finger, chosen) {
    this.open += ((this.shown ? 1 : 0) - this.open) * (1 - Math.exp(-dt * 13)); this.visible = this.open > 0.02; if (!this.visible) return -1;
    this.position.copy(at).add(V(0, 0.035, 0)); this.lookAt(head); this.updateMatrixWorld(true); this.idle += dt; if (this.idle > 7) this.shown = false; let hit = -1, near = 0.034;
    this.items.forEach((m, i) => { m.position.copy(m.userData.at).multiplyScalar(this.open); const d = finger ? m.getWorldPosition(V(0, 0, 0)).distanceTo(finger) : 9; m.scale.setScalar(Math.max(0.01, this.open) * (i === chosen ? 1.12 : 1) * (1 + 0.25 * Math.max(0, 1 - d / 0.07))); m.material.opacity = i === chosen ? 1 : 0.8; if (d < near) { near = d; hit = i; } });
    return this.shown && this.open > 0.8 ? hit : -1;
  }
}
