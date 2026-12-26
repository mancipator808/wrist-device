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
let ctx, out;
const place = (at) => { if (!at) return out; const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.refDistance = 0.8; p.rolloffFactor = 0.6; p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; p.connect(out); return p; };
function noise(to, len, a, b, gain, q = 1.4, when = 0) {
  const n = ctx.createBufferSource(), buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = buf;
  const f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + when; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); n.connect(f).connect(g).connect(to); n.start(t);
}
function tone(to, type, a, b, len, gain, when = 0) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + when; o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + 0.02); }
export const sound = {
  unlock() { try { if (!ctx) { ctx = new AudioContext(); out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = 0.9; out.connect(g).connect(ctx.destination); } ctx.resume(); } catch { /* sound is optional */ } },
  listen(p, f) { if (!ctx) return; const l = ctx.listener; if (!l.positionX) return; l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; },
  play(e, at, n = 0) {
    if (!ctx) return; const o = place(at), r = 0.94 + Math.random() * 0.12;
    const note = (semi, len = 0.3, gain = 0.3, when = 0, type = 'triangle') => { const f = 392 * 2 ** (semi / 12); tone(o, type, f, f, len, gain, when); };
    // Each creature has its own voice: n is its place in the list.
    if (e === 'chirp') { const f = [420, 210, 980, 330, 1250, 620][n] * r; tone(o, n === 1 ? 'sawtooth' : 'triangle', f, f * 1.45, 0.11, n === 1 ? 0.12 : 0.3); tone(o, 'triangle', f * 1.5, f * 1.15, 0.14, 0.25, 0.13); }
    if (e === 'notice') { note(12, 0.1, 0.3); note(19, 0.18, 0.3, 0.08); }
    if (e === 'pluck') { tone(o, 'sine', 380, 900, 0.09, 0.4); noise(o, 0.05, 2600, 4200, 0.2); }
    if (e === 'toss') noise(o, 0.2, 600, 2400, 0.35, 2);
    if (e === 'bounce') { tone(o, 'sine', 240 * r, 110, 0.12, 0.5); noise(o, 0.04, 1500, 500, 0.3); }
    if (e === 'land') { tone(o, 'sine', 150 * r, 80, 0.08, 0.25); }
    if (e === 'eat') [0, 0.16, 0.32].forEach((w) => { noise(o, 0.07, 1900 * r, 700, 0.6, 1.2, w); tone(o, 'sine', 320, 180, 0.07, 0.2, w); });
    if (e === 'trusts') [0, 4, 7, 12].forEach((k, i) => note(k, 0.35, 0.28, i * 0.09));
    if (e === 'purr') { for (let i = 0; i < 5; i++) tone(o, 'triangle', 92, 78, 0.05, 0.3, i * 0.055); }
    if (e === 'friend') { [0, 7, 4, 9, 12, 16].forEach((k, i) => note(k, 0.5, 0.3, i * 0.11)); [0, 4, 7].forEach((k) => note(k - 12, 1.2, 0.18, 0.66, 'sine')); }
    if (e === 'trick') { tone(o, 'sine', 260, 820, 0.22, 0.4); note(16, 0.25, 0.2, 0.2); }
    if (e === 'poof') { noise(o, 0.3, 1800, 300, 0.5, 0.8); tone(o, 'sine', 700, 160, 0.2, 0.25); }
    if (e === 'swing') { noise(o, 0.28, 500, 3200, 0.5, 2.4); tone(o, 'triangle', 300, 620, 0.2, 0.15); }
    if (e === 'nut') { tone(o, 'triangle', 760 * r, 420, 0.07, 0.4); noise(o, 0.04, 2400, 900, 0.4); }
    if (e === 'suck') { tone(o, 'sine', 240, 1300, 0.65, 0.35); tone(o, 'triangle', 480, 2300, 0.65, 0.12); noise(o, 0.6, 500, 5200, 0.35, 1.8); tone(o, 'sine', 900, 300, 0.09, 0.4, 0.68); }
    if (e === 'wobble') { [0, 0.13, 0.27].forEach((w, i) => { tone(o, 'triangle', 300 + n * 50 + (i % 2) * 70, 210, 0.08, 0.45, w); noise(o, 0.03, 1300, 700, 0.3, 1, w); }); }
    if (e === 'click') { noise(o, 0.03, 4200, 2200, 0.9); tone(o, 'square', 1500, 1100, 0.03, 0.2); }
    if (e === 'burst') { noise(o, 0.25, 3200, 500, 0.8, 0.8); tone(o, 'sine', 300, 900, 0.16, 0.4); }
    if (e === 'open') { note(0, 0.2, 0.2); note(7, 0.3, 0.2, 0.07); }
  },
};
