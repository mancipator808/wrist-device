import * as THREE from 'three';
const SPARES = 4;

// A belt of spare cartridges that hangs at the waist and turns with the wearer.
export class Belt extends THREE.Group {
  constructor(make, glow = 0xff7a1f, neon = false) {
    super(); this.visible = false; this.yaw = null; const leather = new THREE.MeshStandardMaterial({ color: neon ? 0x0d0818 : 0x5b3b25, roughness: neon ? 0.2 : 0.9 }), steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a3, roughness: 0.4, metalness: 1 });
    this.glow = new THREE.MeshStandardMaterial({ color: 0x3a1a08, emissive: glow, emissiveIntensity: 0.6 });
    const arc = (r, h, mat, y, t) => { const s = new THREE.Shape(); s.absarc(0, 0, r + t, Math.PI * 0.27, Math.PI * 0.73); s.absarc(0, 0, r, Math.PI * 0.73, Math.PI * 0.27, true); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2), mat); m.position.y = y; this.add(m); };
    arc(0.3, 0.042, leather, -0.021, 0.004); arc(0.3045, 0.0025, this.glow, 0.0135, 0.0004); arc(0.3045, 0.0025, this.glow, -0.016, 0.0004);
    this.slots = Array.from({ length: SPARES }, (_, i) => {
      const a = (i - (SPARES - 1) / 2) * 0.27, g = new THREE.Group(), c = make(); g.position.set(Math.sin(a) * 0.313, 0.012, -Math.cos(a) * 0.313); g.rotation.y = -a; c.rotation.x = -Math.PI / 2; c.scale.setScalar(2.1); g.add(c);
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.0078, 0.0012, 8, 28).rotateX(Math.PI / 2), steel); loop.position.y = -0.012; g.add(loop); this.add(g); return { g, c, wait: 0, size: 1 };
    });
  }
  reset() { this.yaw = null; for (const s of this.slots) s.wait = 0; }
  follow(dt, head, forward) {
    const flat = Math.hypot(forward.x, forward.z); if (flat < 0.05 && this.yaw === null) return;
    const want = flat > 0.2 ? Math.atan2(-forward.x, -forward.z) : this.yaw ?? 0; if (this.yaw === null) { this.yaw = want; this.position.copy(head).y -= 0.52; }
    // Stays put while you look down or glance around, and catches up when you turn.
    const off = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)), k = 1 - Math.exp(-dt * 5); if (Math.abs(off) > 0.6) this.yaw += (off - Math.sign(off) * 0.6) * k;
    this.position.x += (head.x - this.position.x) * k; this.position.z += (head.z - this.position.z) * k; this.position.y += (head.y - 0.52 - this.position.y) * k * 0.5; this.rotation.y = this.yaw;
  }
  spares() { this.updateMatrixWorld(true); return this.slots.map((s) => ({ at: s.c.getWorldPosition(new THREE.Vector3()).toArray(), ready: this.visible && s.wait <= 0 })); }
  take(i) { this.slots[i].wait = 2.5; this.slots[i].size = 0; }
  animate(dt, clock, wanted) {
    this.glow.emissiveIntensity = wanted ? 2 + 1.4 * Math.sin(clock * 6) : 0.5;
    for (const s of this.slots) { s.wait = Math.max(0, s.wait - dt); if (!s.wait) s.size += (1 - s.size) * (1 - Math.exp(-dt * 9)); s.c.visible = s.size > 0.02; s.c.scale.setScalar(2.1 * Math.max(0.01, s.size)); s.c.position.y = wanted ? 0.006 + 0.004 * Math.sin(clock * 6) : 0; }
  }
}

// Used cartridges tumble, bounce on the floor and fade away.
export class Shells extends THREE.Group {
  constructor(make, onBounce) { super(); this.make = make; this.onBounce = onBounce; this.live = []; }
  toss(at, quat, vel, scale = 1) { const m = this.make(); m.position.copy(at); m.quaternion.copy(quat); m.scale.setScalar(scale); this.add(m); this.live.push({ m, v: vel.clone(), w: new THREE.Vector3().randomDirection(), spin: 11, age: 0, scale }); if (this.live.length > 8) this.remove(this.live.shift().m); }
  animate(dt) {
    for (const s of this.live) {
      s.age += dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotateOnWorldAxis(s.w, s.spin * dt);
      if (s.m.position.y < 0.006) { s.m.position.y = 0.006; if (s.v.y < -0.5) this.onBounce(s.m.position); s.v.set(s.v.x * 0.55, s.v.y < -0.5 ? -s.v.y * 0.4 : 0, s.v.z * 0.55); s.spin *= 0.5; }
      s.m.scale.setScalar(s.scale * Math.max(0.01, Math.min(1, (5 - s.age) * 2)));
    }
    this.live = this.live.filter((s) => s.age < 5 || (this.remove(s.m), false));
  }
}
