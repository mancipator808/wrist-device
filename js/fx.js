import * as THREE from 'three';
const N = 420, Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

export class Fx extends THREE.Group {
  constructor() {
    super(); const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };
    this.sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial(add), N); this.sparks.frustumCulled = false; this.add(this.sparks);
    this.p = Array.from({ length: N }, () => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), color: new THREE.Color(), life: 0, max: 1, size: 0, fall: 0, drag: 0 })); this.next = 0; this.d = new THREE.Object3D(); this.c = new THREE.Color(); this.v = new THREE.Vector3();
    this.p.forEach((_, i) => this.sparks.setColorAt(i, this.c.set(0)));
    this.rings = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ ...add, side: THREE.DoubleSide })); m.visible = false; m.userData.t = 9; this.add(m); return m; }); this.nextRing = 0;
    this.light = new THREE.PointLight(0xffa050, 0, 3, 1.6); this.add(this.light);
  }
  burst(at, dir, count, { speed = 1.5, spread = 0.5, color = 0xffa552, size = 0.004, life = 0.45, fall = 3, drag = 2 } = {}) {
    for (let k = 0; k < count; k++) { const q = this.p[this.next = (this.next + 1) % N]; q.pos.copy(at); q.vel.randomDirection().multiplyScalar(spread).add(dir).multiplyScalar(speed * (0.35 + Math.random() * 0.9)); q.color.set(color).offsetHSL((Math.random() - 0.5) * 0.05, 0, (Math.random() - 0.4) * 0.2); q.max = q.life = life * (0.5 + Math.random() * 0.8); q.size = size * (0.6 + Math.random() * 0.8); q.fall = fall; q.drag = drag; }
  }
  ring(at, normal, size, color, time = 0.4) { const m = this.rings[this.nextRing = (this.nextRing + 1) % 8]; m.position.copy(at).addScaledVector(normal, 0.01); m.quaternion.setFromUnitVectors(Z, normal); m.material.color.set(color); m.userData = { t: 0, size, time }; }
  flash(at, color, power) { this.light.position.copy(at); this.light.color.set(color); this.light.intensity = power; }
  animate(dt) {
    const { d, c, v } = this;
    this.p.forEach((q, i) => {
      if (q.life > 0) { q.life -= dt; q.vel.y -= q.fall * dt; q.vel.multiplyScalar(Math.exp(-q.drag * dt)); q.pos.addScaledVector(q.vel, dt); }
      const k = Math.max(0, q.life / q.max), sp = q.vel.length(); d.position.copy(q.pos); if (sp > 0.01) d.quaternion.setFromUnitVectors(Y, v.copy(q.vel).divideScalar(sp)); d.scale.set(q.size * k, q.size * k * (1 + Math.min(5, sp * 2.5)), q.size * k); d.updateMatrix(); this.sparks.setMatrixAt(i, d.matrix); this.sparks.setColorAt(i, c.copy(q.color).multiplyScalar(0.4 + k));
    });
    this.sparks.instanceMatrix.needsUpdate = this.sparks.instanceColor.needsUpdate = true;
    for (const m of this.rings) { const u = m.userData; u.t += dt; const k = u.t / (u.time || 1); m.visible = k < 1; if (m.visible) { m.scale.setScalar(u.size * (1 - (1 - k) ** 3)); m.material.opacity = (1 - k) ** 2; } }
    this.light.intensity *= Math.exp(-dt * 14);
  }
}

/* Sound: made on the fly and placed in space around the head. */
let ctx, out, hum = {};
const place = (at) => { if (!at) return out; const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 0.8; p.rolloffFactor = 0.6; p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; p.connect(out); return p; };
function noise(to, len, a, b, gain, q = 1.4, when = 0) {
  const n = ctx.createBufferSource(), buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = buf;
  const f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + when; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); n.connect(f).connect(g).connect(to); n.start(t);
}
function tone(to, type, a, b, len, gain, when = 0) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + when; o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02); }
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
export const sound = {
  unlock() { try { if (!ctx) { ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = 0.9; out.connect(g).connect(ctx.destination); } ctx.resume(); } catch { /* sound is optional */ } },
  listen(p, f) { if (!ctx) return; const l = ctx.listener; if (!l.positionX) return; l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; },
  play(e, at, n = 0) {
    if (!ctx) return; const o = place(at), r = 0.94 + Math.random() * 0.12;
    if (e === 'bolt') { tone(o, 'sawtooth', 1150 + 500 * n, 130, 0.24, 0.22 + 0.2 * n); tone(o, 'sine', 190, 45, 0.18, 0.5 + 0.4 * n); noise(o, 0.12, 5200, 1200, 0.35); }
    if (e === 'throw') { noise(o, 0.35, 500, 3400, 0.7, 2.2); tone(o, 'triangle', 330, 990, 0.25, 0.25); }
    if (e === 'bounce') { const f = 294 * 2 ** (SCALE[n % SCALE.length] / 12); tone(o, 'triangle', f, f, 0.5, 0.5); tone(o, 'square', f * 2.01, f * 2, 0.09, 0.14); tone(o, 'sine', 140, 60, 0.12, 0.8); noise(o, 0.06, 4200, 1300, 0.5); }
    if (e === 'catch') { tone(o, 'square', 220, 110, 0.08, 0.4); tone(o, 'triangle', 880, 1320, 0.18, 0.3, 0.04); noise(o, 0.05, 2600, 800, 0.8); }
    if (e === 'pulse') { tone(o, 'sine', 120, 28, 0.6, 1); noise(o, 0.5, 260, 2600 + 2000 * n, 0.8, 0.6); tone(o, 'sawtooth', 90, 420, 0.3, 0.12); }
    if (e === 'line') { tone(o, 'sine', 170 * r, 48, 0.16, 0.7); noise(o, 0.3, 1100 * r, 6200, 0.5); }
    if (e === 'stick') { tone(o, 'sine', 130 * r, 55, 0.18, 1); noise(o, 0.12, 1700, 260, 0.9); tone(o, 'triangle', 310 * r, 292, 0.5, 0.2); }
    if (e === 'burst') { const f = 392 * 2 ** (SCALE[n % SCALE.length] / 12); tone(o, 'triangle', f, f, 0.7, 0.45); tone(o, 'sine', f * 2, f * 2, 0.9, 0.25, 0.05); tone(o, 'sine', f * 3, f * 3, 0.6, 0.1, 0.1); noise(o, 0.35, 900, 7000, 0.45); tone(o, 'sine', 110, 50, 0.2, 0.7); }
    if (e === 'snap') { noise(o, 0.09, 5200, 900, 1.1, 0.7); tone(o, 'sawtooth', 640, 120, 0.22, 0.2); }
    if (e === 'open') { tone(o, 'triangle', 440, 660, 0.12, 0.25); tone(o, 'triangle', 660, 990, 0.14, 0.2, 0.07); }
    if (e === 'pick') { tone(o, 'square', 520, 1040, 0.05, 0.16); tone(o, 'sawtooth', 110, 260, 0.3, 0.12, 0.04); noise(o, 0.08, 2400, 700, 0.5, 1, 0.1); }
    if (e === 'boot') { tone(o, 'sawtooth', 70, 240, 0.7, 0.12); [0, 1, 2].forEach((k) => tone(o, 'triangle', 294 * 2 ** (SCALE[k * 2] / 12), 294 * 2 ** (SCALE[k * 2] / 12), 0.35, 0.22, 0.35 + k * 0.12)); noise(o, 0.12, 2400, 600, 0.5, 1, 0.75); }
  },
  // A running hum for charging, the beam and a taut line: higher and louder with amount.
  tension(id, amount, at) {
    if (!ctx) return; let h = hum[id];
    if (!h) { if (amount < 0.02) return; const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(out); o.start(); o2.start(); h = hum[id] = { o, o2, f, g }; }
    const t = ctx.currentTime; h.g.gain.setTargetAtTime(amount * 0.13, t, 0.04); h.o.frequency.setTargetAtTime(62 + amount * 120, t, 0.05); h.o2.frequency.setTargetAtTime(93.5 + amount * 181, t, 0.05); h.f.frequency.setTargetAtTime(240 + amount * 1700, t, 0.05);
  },
};
