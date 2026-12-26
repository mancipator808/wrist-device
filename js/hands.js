import * as THREE from 'three';
const FINGERS = [['thumb', 'metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'],
  ...['index', 'middle', 'ring', 'pinky'].map((f) => [`${f}-finger`, 'metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'])]
  .map(([f, ...j]) => ['wrist', ...j.map((n) => `${f}-${n}`)]);
const BONES = FINGERS.flatMap((f) => f.slice(1).map((n, i) => [f[i], n]));

// Invisible hands that hide whatever is behind them, so real skin covers the device.
export class Occluder extends THREE.Group {
  constructor() {
    super(); const mat = this.mat = new THREE.MeshBasicMaterial({ colorWrite: false }); this.d = new THREE.Object3D();
    this.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), mat, 25); this.bones = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10), mat, BONES.length);
    // Forearm behind the wrist: only used on the arm that wears the device.
    this.arm = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.82, 0.24, 24).rotateX(Math.PI / 2), mat); this.arm.scale.set(0.028, 0.021, 1); this.arm.position.z = 0.13;
    this.armFrame = new THREE.Group().add(this.arm);
    for (const m of [this.balls, this.bones, this.arm]) { m.renderOrder = -10; m.frustumCulled = false; } this.add(this.balls, this.bones, this.armFrame);
  }
  // The on-screen preview has no real arm, so it shows this one instead.
  skin(color) { const m = color == null ? this.mat : new THREE.MeshStandardMaterial({ color, roughness: 0.8 }); this.balls.material = this.bones.material = this.arm.material = m; }
  update(hand, wearing, wristPose) {
    const d = this.d, js = hand?.joints, ok = !!js?.wrist?.visible; this.balls.visible = this.bones.visible = ok; this.armFrame.visible = wearing && !!wristPose;
    if (this.armFrame.visible) { this.armFrame.position.copy(wristPose.position); this.armFrame.quaternion.copy(wristPose.quaternion); }
    if (!ok) return;
    const zero = (mesh, i) => { d.scale.setScalar(0); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); };
    Object.values(js).slice(0, 25).forEach((j, i) => { if (!j.visible) return zero(this.balls, i); d.position.copy(j.position); d.quaternion.identity(); d.scale.setScalar((j.jointRadius || 0.008) * 0.92); d.updateMatrix(); this.balls.setMatrixAt(i, d.matrix); });
    BONES.forEach(([a, b], i) => {
      const A = js[a], B = js[b]; if (!A?.visible || !B?.visible) return zero(this.bones, i);
      const v = B.position.clone().sub(A.position), len = v.length(); d.position.copy(A.position).addScaledVector(v, 0.5); d.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, v.normalize());
      const r = Math.min(A.jointRadius || 0.008, B.jointRadius || 0.008) * 0.9; d.scale.set(r, len, r); d.updateMatrix(); this.bones.setMatrixAt(i, d.matrix);
    });
    this.balls.instanceMatrix.needsUpdate = this.bones.instanceMatrix.needsUpdate = true;
  }
}

// Steady when the arm is still, quick when it moves, and holds through short tracking gaps.
export class WristPose {
  constructor() { this.position = new THREE.Vector3(); this.quaternion = new THREE.Quaternion(); this.seen = -1e9; this.fresh = true; }
  update(now, dt, joint) {
    if (joint?.visible) {
      if (this.fresh || now - this.seen > 800) { this.position.copy(joint.position); this.quaternion.copy(joint.quaternion); this.fresh = false; }
      else {
        const speed = this.position.distanceTo(joint.position) / 0.01 + this.quaternion.angleTo(joint.quaternion) / 0.12, k = 1 - Math.exp(-dt * (14 + 60 * Math.min(1, speed)));
        this.position.lerp(joint.position, k); this.quaternion.slerp(joint.quaternion, k);
      }
      this.seen = now;
    }
    return now - this.seen < 1200;
  }
}
