import * as THREE from 'three';

export class Hologram extends THREE.Group {
  constructor() {
    super();
    this.card = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); this.card.scale.setScalar(0.05); this.add(this.card);
    this.canvas = document.createElement('canvas'); this.canvas.width = 512; this.canvas.height = 96;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false })); this.label.scale.set(0.07, 0.0131, 1); this.label.position.y = -0.034; this.add(this.label);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.011, 0.034, 40, 1, true), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.beam.position.y = -0.045; this.add(this.beam); this.show = 0;
  }
  set(slot) {
    this.card.material.map = slot.texture; this.card.material.needsUpdate = true; this.beam.material.color.copy(slot.color);
    const c = this.canvas.getContext('2d'); c.clearRect(0, 0, 512, 96); c.textAlign = 'center'; c.textBaseline = 'middle';
    let px = 60; do { c.font = `600 ${px}px system-ui, sans-serif`; px -= 4; } while (c.measureText(slot.name).width > 460 && px > 20);
    const w = Math.min(508, c.measureText(slot.name).width + 48);
    c.fillStyle = 'rgba(36,16,31,.82)'; c.beginPath(); c.roundRect(256 - w / 2, 4, w, 88, 30); c.fill();
    c.fillStyle = '#fff6ea'; c.fillText(slot.name, 256, 50); this.tex.needsUpdate = true; this.pop = 1;
  }
  animate(dt, visible, t) {
    this.show += ((visible ? 1 : 0) - this.show) * (1 - Math.exp(-dt * 9)); this.pop = (this.pop || 0) * Math.exp(-dt * 10);
    this.visible = this.show > 0.02; this.scale.setScalar(Math.max(0.001, this.show * (1 + 0.18 * this.pop)));
    this.card.position.y = Math.sin(t * 2) * 0.0015;
  }
}

// Particles that stream off the wearer's hand while a slot is active.
const N = 260;
export class Aura extends THREE.Group {
  constructor() {
    super();
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), N);
    this.mesh.frustumCulled = false; this.add(this.mesh);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 10, 64), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.ring.visible = false; this.add(this.ring);
    this.p = Array.from({ length: N }, () => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, max: 1 })); this.level = 0; this.wave = 9; this.d = new THREE.Object3D();
  }
  burst(color, matrix) { this.wave = 0; this.ring.material.color.copy(color); this.ring.position.setFromMatrixPosition(matrix); this.ring.quaternion.setFromRotationMatrix(matrix).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)); }
  animate(dt, on, slotIndex, color, anchors) {
    const style = slotIndex % 5, d = this.d; this.mesh.material.color.copy(color);
    let budget = on && anchors.length ? Math.ceil(dt * 240) : 0;
    this.p.forEach((q, i) => {
      if (q.life <= 0 && budget > 0) {
        budget--; q.pos.copy(anchors[(Math.random() * anchors.length) | 0]).add(d.position.randomDirection().multiplyScalar(0.012));
        q.max = q.life = 0.5 + Math.random() * 0.7; q.vel.randomDirection().multiplyScalar([0.03, 0.05, 0.02, 0.16, 0.04][style]); if (style === 0) q.vel.y += 0.16;
      }
      if (q.life > 0) {
        q.life -= dt; if (style === 1) q.vel.y -= 0.35 * dt;
        if (style === 2) q.vel.applyAxisAngle(THREE.Object3D.DEFAULT_UP, dt * 7).multiplyScalar(1 + dt); if (style === 4) q.vel.addScaledVector(d.position.randomDirection(), dt * 1.4);
        q.pos.addScaledVector(q.vel, dt);
      }
      d.position.copy(q.pos); d.rotation.set(i, q.life * 4, 0); d.scale.setScalar(q.life > 0 ? 0.0045 * Math.sin((Math.PI * q.life) / q.max) : 0); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.wave += dt; this.ring.visible = this.wave < 0.7; this.ring.scale.setScalar(0.02 + this.wave * 0.45); this.ring.material.opacity = Math.max(0, 1 - this.wave / 0.7);
  }
}

let audio;
const tone = (type, from, to, len, gain, delay = 0) => {
  const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain(); o.type = type;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
};
export const sound = {
  unlock() { try { audio ??= new AudioContext(); audio.resume(); } catch { /* sound is optional */ } },
  play(e) {
    if (!audio) return;
    if (e === 'open') { tone('triangle', 330, 494, 0.16, 0.2); tone('triangle', 494, 740, 0.2, 0.16, 0.12); }
    if (e === 'select') tone('square', 1500, 900, 0.03, 0.05);
    if (e === 'activate') { tone('sawtooth', 130, 780, 0.5, 0.12); tone('sine', 392, 392, 0.9, 0.18, 0.4); tone('sine', 587, 587, 0.9, 0.14, 0.4); }
    if (e === 'finish' || e === 'close') tone('triangle', 520, 170, 0.4, 0.18);
  },
};
