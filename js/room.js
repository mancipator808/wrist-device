// Turns the headset's saved room (planes and meshes) into invisible surfaces to hit.
import * as THREE from 'three';
export class Room extends THREE.Group {
  constructor() { super(); this.known = new Map(); this.mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); this.visible = false; this.floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), this.mat); this.floor.position.y = 0.002; this.add(this.floor); this.ray = new THREE.Raycaster(); }
  update(frame, space) {
    const seen = new Set();
    const take = (item, poseSpace, build) => {
      seen.add(item); let e = this.known.get(item);
      if (!e || e.time !== item.lastChangedTime) { if (e) this.forget(item); const mesh = new THREE.Mesh(build(), this.mat); mesh.matrixAutoUpdate = false; this.add(mesh); e = { mesh, time: item.lastChangedTime }; this.known.set(item, e); }
      const pose = frame.getPose(poseSpace, space); if (pose) { e.mesh.matrix.fromArray(pose.transform.matrix); e.mesh.matrixWorld.copy(e.mesh.matrix); }
    };
    frame.detectedPlanes?.forEach((p) => take(p, p.planeSpace, () => { const s = new THREE.Shape(p.polygon.map((v) => new THREE.Vector2(v.x, -v.z))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); }));
    frame.detectedMeshes?.forEach((m) => take(m, m.meshSpace, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.vertices), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(m.indices), 1)); return g; }));
    for (const k of [...this.known.keys()]) if (!seen.has(k)) this.forget(k);
  }
  forget(k) { const e = this.known.get(k); this.remove(e.mesh); e.mesh.geometry.dispose(); this.known.delete(k); }
  // Shows the surfaces with the given material, or hides them again.
  paint(mat) { this.visible = !!mat; this.mat = mat ?? new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); for (const c of this.children) c.material = this.mat; }
  clear2() { for (const k of [...this.known.keys()]) this.forget(k); }
  get scanned() { return this.known.size > 0; }
  // Nearest surface, or the floor when the room has not been scanned.
  hit(origin, dir, far = 9, near = 0.12) {
    this.ray.set(origin, dir); this.ray.near = near; this.ray.far = far; let best = null;
    for (const { mesh } of this.known.values()) { const h = this.ray.intersectObject(mesh, false)[0]; if (h && (!best || h.distance < best.distance)) best = { distance: h.distance, point: h.point, normal: h.face.normal.clone().transformDirection(mesh.matrixWorld) }; }
    if (dir.y < -0.02) { const t = -origin.y / dir.y; if (t > near && t < far && (!best || t < best.distance)) best = { distance: t, point: origin.clone().addScaledVector(dir, t), normal: new THREE.Vector3(0, 1, 0) }; }
    if (best && best.normal.dot(dir) > 0) best.normal.negate(); return best;
  }
}
