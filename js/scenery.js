import * as THREE from 'three';
import { POINTS } from './rope.js';
const MAX_LINES = 14, STRANDS = 3, UP = new THREE.Vector3(0, 1, 0);

// Every line is three thin strands twisted together, drawn in one batch.
export class LineBatch extends THREE.InstancedMesh {
  constructor() {
    super(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9fb8c8, emissiveIntensity: 0.55, roughness: 0.4 }), MAX_LINES * STRANDS * (POINTS - 1) * 2);
    this.frustumCulled = false; this.d = new THREE.Object3D(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.e = new THREE.Vector3(); this.s = new THREE.Vector3(); this.u = new THREE.Vector3();
  }
  draw(lines) {
    let n = 0; const { a, b, e, s, u, d } = this;
    const at = (line, out, t, strand) => {
      const N = POINTS - 1, f = Math.min(N - 1e-6, t * N), k = Math.floor(f), w = f - k, p = line.p[k], q = line.p[k + 1]; out.set(p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w, p[2] + (q[2] - p[2]) * w);
      e.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); s.crossVectors(e, Math.abs(e.y) > 0.95 ? this.s.set(1, 0, 0) : UP).normalize(); u.crossVectors(s, e);
      const g = t * 26 + (strand * Math.PI * 2) / STRANDS; return out.addScaledVector(s, Math.cos(g) * 0.0013).addScaledVector(u, Math.sin(g) * 0.0013);
    };
    for (const line of lines.slice(-MAX_LINES)) for (let k = 0; k < STRANDS; k++) {
      const M = (POINTS - 1) * 2; at(line, a, 0, k);
      for (let i = 1; i <= M; i++) { at(line, b, i / M, k); const len = a.distanceTo(b); d.position.copy(a).add(b).multiplyScalar(0.5); if (len > 1e-6) d.quaternion.setFromUnitVectors(UP, e.subVectors(b, a).divideScalar(len)); d.scale.set(0.0009 * line.fade, len, 0.0009 * line.fade); d.updateMatrix(); this.setMatrixAt(n++, d.matrix); a.copy(b); }
    }
    this.count = n; this.instanceMatrix.needsUpdate = true;
  }
}

// Silk patch: uneven spokes joined by sagging threads, as flat ribbons.
function patchGeometry(seed) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const pos = [], quad = (x0, y0, x1, y1, w0, w1) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l; const A = [x0 + nx * w0, y0 + ny * w0], B = [x0 - nx * w0, y0 - ny * w0], C = [x1 + nx * w1, y1 + ny * w1], D = [x1 - nx * w1, y1 - ny * w1]; for (const p of [A, B, C, C, B, D]) pos.push(p[0], p[1], 0); };
  const n = 9 + Math.floor(rnd() * 4), sp = Array.from({ length: n }, (_, i) => ({ a: ((i + rnd() * 0.55) / n) * Math.PI * 2, r: 0.6 + rnd() * 0.4 }));
  sp.forEach(({ a, r }) => quad(0, 0, Math.cos(a) * r, Math.sin(a) * r, 0.034, 0.008));
  for (const f of [0.3, 0.52, 0.76]) sp.forEach((p, i) => {
    const q = sp[(i + 1) % n]; let da = q.a - p.a; if (da < 0) da += Math.PI * 2; let px, py;
    for (let k = 0; k <= 6; k++) { const t = k / 6, r = (p.r + (q.r - p.r) * t) * f * (1 - 0.2 * Math.sin(Math.PI * t)), a = p.a + da * t, x = Math.cos(a) * r, y = Math.sin(a) * r; if (k) quad(px, py, x, y, 0.009, 0.009); px = x; py = y; }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
const PATCHES = [11, 57, 203].map(patchGeometry);
export class Patches extends THREE.Group {
  add2(point, normal, size) {
    const m = new THREE.Mesh(PATCHES[(Math.random() * 3) | 0], new THREE.MeshBasicMaterial({ color: 0xf6fbff, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    m.position.set(...point).addScaledVector(normal, 0.004); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * 6)); m.userData = { age: 0, size }; this.add(m);
    if (this.children.length > 24) this.drop(this.children[0]);
  }
  drop(m) { m.material.dispose(); this.remove(m); }
  animate(dt) { for (const m of [...this.children]) { const u = m.userData; u.age += dt; m.scale.setScalar(u.size * (1 - Math.exp(-u.age * 22))); m.material.opacity = Math.min(0.95, (12 - u.age) / 2); if (u.age > 12) this.drop(m); } }
}

export function lanternMesh(color) {
  const g = new THREE.Group(), pts = []; for (let i = 0; i <= 36; i++) { const t = i / 36, r = Math.sin(Math.PI * (0.1 + 0.8 * t)) * 0.1 + Math.cos(t * Math.PI * 16) * 0.0025; pts.push(new THREE.Vector2(r, (t - 0.5) * 0.17)); }
  const paper = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.38, roughness: 0.9, side: THREE.DoubleSide }));
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 }), cap = new THREE.CylinderGeometry(0.034, 0.034, 0.01, 28), top = new THREE.Mesh(cap, wood), low = new THREE.Mesh(cap, wood); top.position.y = 0.088; low.position.y = -0.088;
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.06, 14), wood); tassel.position.y = -0.12; g.add(paper, top, low, tassel); return g;
}

let ctx;
const noise = (len, from, to, gain) => {
  const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = b;
  const f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); n.connect(f).connect(g).connect(ctx.destination); n.start();
};
const pluck = (hz, len, gain) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = 'triangle'; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 0.6, t + len); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(ctx.destination); o.start(); o.stop(t + len); };
export const sound = {
  unlock() { try { ctx ??= new AudioContext(); ctx.resume(); } catch { /* optional */ } },
  play(e) { if (!ctx) return; if (e === 'fire') { noise(0.2, 900, 5200, 0.5); pluck(420, 0.12, 0.12); } if (e === 'stick') { noise(0.07, 1400, 300, 0.4); pluck(180, 0.16, 0.2); } if (e === 'snag') pluck(660, 0.3, 0.2); if (e === 'release') noise(0.08, 3000, 1200, 0.12); },
};
