import * as THREE from 'three';
import { POINTS } from './rope.js';
const MAX_LINES = 14, UP = new THREE.Vector3(0, 1, 0), M = (POINTS - 1) * 2, CORE = 3, LOOSE = 3, FAN = 8;
const PER_LINE = (CORE + LOOSE) * M + LOOSE * M + FAN * 6, vecs = (n) => Array.from({ length: n }, () => new THREE.Vector3());

// Each line is spider silk: a twisted core, loose threads that billow around it,
// cross threads tying them together, and a webbed fan where it grips.
export class LineBatch extends THREE.InstancedMesh {
  constructor() {
    super(new THREE.CylinderGeometry(1, 1, 1, 4, 1, true), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX_LINES * PER_LINE);
    this.frustumCulled = false; this.d = new THREE.Object3D(); this.e = new THREE.Vector3(); this.c = new THREE.Color(); this.hot = new THREE.Color(0xff8a2b); this.base = new THREE.Color(0.9, 0.95, 1); this.pulse = new THREE.Color(); this.neon = false; this.n = 0;
    this.mid = vecs(M + 1); this.s = vecs(M + 1); this.u = vecs(M + 1); this.threads = Array.from({ length: CORE + LOOSE }, () => vecs(M + 1)); this.fan = Array.from({ length: FAN }, () => vecs(4)); this.setColorAt(0, this.c);
  }
  thread(a, b, r, shade, heat) {
    const { d, e } = this, len = a.distanceTo(b); if (len < 1e-5) return;
    d.position.copy(a).add(b).multiplyScalar(0.5); d.quaternion.setFromUnitVectors(UP, e.subVectors(b, a).divideScalar(len)); d.scale.set(r, len, r); d.updateMatrix(); this.setMatrixAt(this.n, d.matrix);
    this.setColorAt(this.n++, this.c.copy(this.base).multiplyScalar(shade).lerp(this.pulse, this.beat || 0).lerp(this.hot, heat));
  }
  draw(lines, clock) {
    this.n = 0; const { mid, s, u, threads, fan } = this, N = POINTS - 1;
    for (const line of lines.slice(-MAX_LINES)) {
      const f = line.fade, heat = Math.max(0, (line.tension || 0) - 0.45) * 1.5, tight = 1 - 0.65 * (line.tension || 0), ph = line.phase;
      for (let i = 0; i <= M; i++) {
        const t = i / M, k = Math.min(N - 1, Math.floor(t * N)), w = t * N - k, p = line.p[k], q = line.p[k + 1]; mid[i].set(p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w, p[2] + (q[2] - p[2]) * w);
        this.e.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); s[i].crossVectors(this.e, Math.abs(this.e.y) > 0.95 ? s[i].set(1, 0, 0) : UP).normalize(); u[i].crossVectors(s[i], this.e);
        mid[i].addScaledVector(s[i], Math.sin(Math.PI * t) * Math.sin(clock * 95 + t * 9) * 0.007 * (line.vib || 0));
        for (let j = 0; j < CORE + LOOSE; j++) {
          const core = j < CORE, g = core ? t * 30 + j * 2.1 : t * (5 + j) + j * 2.1 + ph, r = core ? 0.001 : 0.012 * tight * Math.sqrt(Math.sin(Math.PI * t)) * (0.65 + 0.35 * Math.sin(t * (13 + j * 4) + ph * j + clock * 1.5));
          threads[j][i].copy(mid[i]).addScaledVector(s[i], Math.cos(g) * r).addScaledVector(u[i], Math.sin(g) * r);
        }
      }
      for (let j = 0; j < CORE + LOOSE; j++) for (let i = 0; i < M; i++, this.beat = 0) { if (this.neon) { const off = ((clock * 1.8 - i / M + 40) % 0.5) - 0.25; this.beat = Math.exp(-off * off * 260); } this.thread(threads[j][i], threads[j][i + 1], (j < CORE ? 0.0008 : 0.00042) * f * (1 + (this.beat || 0) * 0.8), j < CORE ? 0.95 : 0.78, heat); }
      for (let j = 0; j < LOOSE; j++) for (let i = 1; i < M; i++) { const A = threads[CORE + j][i], B = i % 2 ? threads[CORE + ((j + 1) % LOOSE)][i + 1] : threads[j][i]; this.thread(A, B, 0.0003 * f, 0.7, heat); }
      if (line.grip) {
        const at = M - Math.max(1, Math.min(6, Math.round((0.2 / line.total) * M))), end = mid[M];
        line.grip.forEach((o, j) => { const from = threads[j % 6][at]; for (let k = 0; k < 4; k++) { const t = k / 3; fan[j][k].copy(from).lerp(end, t).addScaledVector(o, t * t); } });
        for (let j = 0; j < FAN; j++) { const next = fan[(j + 1) % FAN]; for (let k = 0; k < 3; k++) { this.thread(fan[j][k], fan[j][k + 1], 0.00055 * f, 0.88, heat); if (k) this.thread(fan[j][k], next[k], 0.00035 * f, 0.72, heat); } this.thread(fan[j][3], next[3], 0.0004 * f, 0.75, heat); }
      }
    }
    this.count = this.n; this.instanceMatrix.needsUpdate = true; this.instanceColor.needsUpdate = true;
  }
}
// Where the fan's threads take hold, spread across the surface it hit.
export function gripPoints(normal, size, lift = 0) {
  const a = new THREE.Vector3().crossVectors(normal, Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize(), b = new THREE.Vector3().crossVectors(normal, a);
  return Array.from({ length: FAN }, (_, j) => { const g = ((j + Math.random() * 0.5) / FAN) * Math.PI * 2, r = size * (0.6 + Math.random() * 0.5); return new THREE.Vector3().addScaledVector(a, Math.cos(g) * r).addScaledVector(b, Math.sin(g) * r).addScaledVector(normal, lift); });
}

// A spun web: uneven spokes, a tight hub, many sagging spiral threads, forked anchor lines and dew.
function patchGeometry(seed) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const pos = [], quad = (x0, y0, x1, y1, w0, w1) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l; const A = [x0 + nx * w0, y0 + ny * w0], B = [x0 - nx * w0, y0 - ny * w0], C = [x1 + nx * w1, y1 + ny * w1], D = [x1 - nx * w1, y1 - ny * w1]; for (const p of [A, B, C, C, B, D]) pos.push(p[0], p[1], 0); };
  const dew = (x, y, r) => { for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, b = ((k + 1) / 6) * Math.PI * 2; pos.push(x, y, 0.002, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.002, x + Math.cos(b) * r, y + Math.sin(b) * r, 0.002); } };
  const n = 13 + Math.floor(rnd() * 4), sp = Array.from({ length: n }, (_, i) => ({ a: ((i + rnd() * 0.5) / n) * Math.PI * 2, r: 0.68 + rnd() * 0.32 }));
  sp.forEach(({ a, r }) => {
    const x = Math.cos(a) * r, y = Math.sin(a) * r; quad(0, 0, x, y, 0.0065, 0.0045);
    const fork = 2 + (rnd() > 0.6); for (let k = 0; k < fork; k++) { const b = a + (k - (fork - 1) / 2) * 0.55 + (rnd() - 0.5) * 0.2, l = 0.12 + rnd() * 0.22; quad(x, y, x + Math.cos(b) * l, y + Math.sin(b) * l, 0.004, 0.0015); }
  });
  const rings = [0.05, 0.085, 0.12, 0.2, 0.285, 0.37, 0.455, 0.54, 0.63, 0.72, 0.82, 0.93];
  rings.forEach((f, ri) => sp.forEach((p, i) => {
    if (ri > 5 && rnd() < 0.09) return;                    // a few torn threads
    const q = sp[(i + 1) % n], g = rings[ri + 1] ?? f; let da = q.a - p.a; if (da < 0) da += Math.PI * 2; const f1 = f + ((g - f) * i) / n, f2 = f + ((g - f) * (i + 1)) / n, sag = 0.1 + rnd() * 0.12; let px, py;
    for (let k = 0; k <= 5; k++) { const t = k / 5, r = (p.r * f1 + (q.r * f2 - p.r * f1) * t) * (1 - sag * Math.sin(Math.PI * t)), a = p.a + da * t, x = Math.cos(a) * r, y = Math.sin(a) * r; if (k) quad(px, py, x, y, 0.0034, 0.0034); px = x; py = y; }
    if (rnd() < 0.22) dew(Math.cos(p.a) * p.r * f1, Math.sin(p.a) * p.r * f1, 0.007 + rnd() * 0.006);
  }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
const PATCHES = [11, 57, 203].map(patchGeometry);
export class Patches extends THREE.Group {
  constructor() { super(); this.color = 0xf6fbff; this.neon = false; }
  add2(point, normal, size) {
    const m = new THREE.Mesh(PATCHES[(Math.random() * 3) | 0], new THREE.MeshBasicMaterial({ color: this.color, toneMapped: !this.neon, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    m.position.set(...point).addScaledVector(normal, 0.004); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * 6)); m.userData = { age: 0, size }; this.add(m);
    if (this.children.length > 24) this.drop(this.children[0]);
  }
  drop(m) { m.material.dispose(); this.remove(m); }
  animate(dt) { for (const m of [...this.children]) { const u = m.userData; u.age += dt; m.scale.setScalar(u.size * (1 - Math.exp(-u.age * 16) * Math.cos(u.age * 30))); m.material.opacity = Math.min(0.95, (12 - u.age) / 2); if (u.age > 12) this.drop(m); } }
}

export function lanternMesh(color) {
  const g = new THREE.Group(), pts = []; for (let i = 0; i <= 36; i++) { const t = i / 36, r = Math.sin(Math.PI * (0.1 + 0.8 * t)) * 0.1 + Math.cos(t * Math.PI * 16) * 0.0025; pts.push(new THREE.Vector2(r, (t - 0.5) * 0.17)); }
  const paper = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.38, roughness: 0.9, side: THREE.DoubleSide }));
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 }), cap = new THREE.CylinderGeometry(0.034, 0.034, 0.01, 28), top = new THREE.Mesh(cap, wood), low = new THREE.Mesh(cap, wood); top.position.y = 0.088; low.position.y = -0.088;
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.06, 14), wood); tassel.position.y = -0.12; g.add(paper, top, low, tassel); return g;
}
