// Turns any model (stand-in or loaded) into a device whose cover splits open,
// whose dial rises and turns, and whose core carries the icon.
import * as THREE from 'three';
import { clone as cloneScene } from 'three/addons/utils/SkeletonUtils.js';

const DRACO = new URL('../vendor/draco/', import.meta.url).href;
export async function parseModel(name, buffer) {
  const ext = name.split('.').pop().toLowerCase();
  const text = () => new TextDecoder().decode(buffer);
  if (ext === 'glb' || ext === 'gltf') {
    const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
    const draco = new DRACOLoader().setDecoderPath(DRACO);
    const loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
    return (await loader.parseAsync(ext === 'glb' ? buffer : text(), '')).scene;
  }
  if (ext === 'fbx') return new (await import('three/addons/loaders/FBXLoader.js')).FBXLoader().parse(buffer, '');
  if (ext === 'obj') return new (await import('three/addons/loaders/OBJLoader.js')).OBJLoader().parse(text());
  if (ext === 'stl') {
    const g = new (await import('three/addons/loaders/STLLoader.js')).STLLoader().parse(buffer);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb9b2a8, metalness: 0.4, roughness: 0.5 })); m.name = 'whole model';
    return new THREE.Group().add(m);
  }
  throw new Error('Use a .glb, .gltf, .fbx, .obj or .stl file.');
}

// Every named node that holds geometry, for the part pickers.
export function listParts(source) {
  const names = [];
  source.traverse((o) => {
    let mesh = false; o.traverse((c) => { mesh ||= c.isMesh; });
    if (mesh && o !== source && o.name && !names.includes(o.name)) names.push(o.name);
  });
  return names;
}
const GUESS = { cover: /cover|face|lid|shutter|glass|plate/i, dial: /dial|ring|bezel|knob/i, core: /core|button|cent(er|re)|stage/i };
export function guessParts(names) {
  const used = new Set(), out = {};
  for (const k of ['cover', 'dial', 'core']) {
    const hit = names.find((n) => GUESS[k].test(n) && !used.has(n)); out[k] = hit ? [hit] : []; if (hit) used.add(hit);
  }
  return out;
}

const boxIn = (obj, space) => {
  const box = new THREE.Box3(), v = new THREE.Vector3(), inv = space.matrixWorld.clone().invert();
  obj.updateWorldMatrix(true, true);
  obj.traverse((o) => {
    const p = o.isMesh && o.geometry.attributes.position; if (!p) return;
    const m = inv.clone().multiply(o.matrixWorld), skip = Math.max(1, Math.floor(p.count / 4000));
    for (let i = 0; i < p.count; i += skip) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m));
  });
  return box;
};

export class Device extends THREE.Group {
  constructor(source, { parts, fit, autoFit }) {
    super();
    const scene = cloneScene(source), holder = new THREE.Group();
    scene.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    const spin = new THREE.Group(); spin.rotation.set(...fit.rot.map((d) => (d * Math.PI) / 180)); spin.add(scene);
    holder.add(spin); this.add(holder); this.updateMatrixWorld(true);
    if (autoFit) {
      const b = boxIn(spin, this), size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const s = (0.072 / (size.x || 1)) * fit.scale;
      holder.scale.setScalar(s); holder.position.set(-c.x * s + fit.pos[0], -c.y * s + 0.006 + fit.pos[1], -c.z * s + fit.pos[2]);
    }
    this.updateMatrixWorld(true);

    const find = (names) => {
      const hits = []; scene.traverse((o) => { if (names.includes(o.name) && !hits.some((h) => { let p = o; while ((p = p.parent)) if (p === h) return true; return false; })) hits.push(o); });
      return hits;
    };
    const group = (nodes) => {
      const g = new THREE.Group(); this.add(g); if (!nodes.length) return null;
      const b = new THREE.Box3(); nodes.forEach((n) => b.union(boxIn(n, this)));
      b.getCenter(g.position); g.updateMatrixWorld(true); nodes.forEach((n) => g.attach(n));
      g.box = b; g.home = g.position.clone(); return g;
    };
    // Core and cover are lifted out first in case they sit inside the dial node.
    const coreN = find(parts.core), coverN = find(parts.cover), dialN = find(parts.dial);
    this.core = group(coreN); this.cover = group(coverN); this.dial = group(dialN.filter((n) => !coreN.includes(n) && !coverN.includes(n)));

    const whole = boxIn(this, this), wide = Math.min(whole.max.x - whole.min.x, whole.max.z - whole.min.z);
    const radius = (g) => Math.min(g.box.max.x - g.box.min.x, g.box.max.z - g.box.min.z) / 2;
    const top = this.core || this.dial;
    this.centre = new THREE.Vector3(); (this.dial || this.core || this.cover)?.getWorldPosition(this.centre); this.worldToLocal(this.centre); this.centre.y = 0;
    const dialR = this.dial ? radius(this.dial) : Math.max(0.018, Math.min(0.026, wide * 0.36));
    const topY = top ? top.box.max.y : whole.max.y;
    const coverTop = this.cover ? this.cover.box.max.y : topY;
    this.geom = { faceY: topY, faceR: this.core ? Math.max(0.012, radius(this.core)) : dialR * 0.78, dialR, rise: 0.013 };
    this.sleepExtra = Math.max(0, coverTop - topY);    // the closed cover sits above the dial

    if (this.cover) this.#splitCover();

    const faceR = this.geom.faceR;
    this.icon = new THREE.Mesh(new THREE.CircleGeometry(faceR * 0.94, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.icon.position.copy(this.centre).setY(topY + 0.0006); this.add(this.icon);
    // Ten ticks around the dial show the slot, whatever the model looks like.
    this.ticks = [];
    const tg = new THREE.SphereGeometry(0.0011, 10, 8);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ transparent: true }));
      m.position.set(Math.sin(a) * (dialR + 0.0035), topY - 0.001, -Math.cos(a) * (dialR + 0.0035)).add(this.centre); this.add(m); this.ticks.push(m);
    }
    this.open = 0; this.lift = 0;
  }

  // One cover or many: two clipped copies, each folding toward its own side.
  #splitCover() {
    const src = this.cover, half = (src.box.max.x - src.box.min.x) / 2;
    this.halves = [-1, 1].map((side) => {
      const pivot = new THREE.Group(), copy = src.clone(true), plane = new THREE.Plane();
      pivot.position.copy(src.position); pivot.position.x += side * half;
      copy.position.set(-side * half, 0, 0); pivot.add(copy); this.add(pivot);
      copy.traverse((o) => {
        if (!o.isMesh) return;
        const own = (m) => { const c = m.clone(); c.clippingPlanes = [plane]; c.side = THREE.DoubleSide; return c; };
        o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
      });
      return { side, pivot, plane, half };
    });
    this.remove(src);
  }

  animate(dt, controls, slot, seconds) {
    const awake = controls.state !== 'asleep';
    const ease = (v, to, rate) => v + (to - v) * (1 - Math.exp(-dt * rate));
    // Opening: cover first, then the dial rises. Closing runs the other way round.
    this.open = ease(this.open, awake || this.lift > 0.15 ? 1 : 0, 11);
    this.lift = ease(this.lift, controls.state === 'awake' && this.open > 0.7 ? 1 : 0, 9);
    controls.raised = this.lift;
    const y = this.lift * this.geom.rise - controls.pressDepth;
    if (this.dial) { this.dial.position.y = this.dial.home.y + y; this.dial.rotation.y = controls.dialAngle; }
    if (this.core) this.core.position.y = this.core.home.y + y;
    this.icon.position.y = this.geom.faceY + 0.0006 + y;
    this.icon.material.map = slot.texture; this.icon.material.opacity = THREE.MathUtils.clamp((this.open - 0.6) / 0.35, 0, 1);
    this.icon.visible = this.icon.material.opacity > 0.01;

    if (this.halves) {
      this.updateWorldMatrix(true, false);
      const n = new THREE.Vector3(), p = new THREE.Vector3(), q = this.getWorldQuaternion(new THREE.Quaternion());
      for (const h of this.halves) {
        const s = Math.max(0.001, 1 - this.open);
        h.pivot.scale.x = s; h.pivot.visible = this.open < 0.985;
        p.set(h.pivot.position.x - h.side * h.half * s, 0, 0).applyMatrix4(this.matrixWorld);
        h.plane.setFromNormalAndCoplanarPoint(n.set(h.side, 0, 0).applyQuaternion(q), p);
      }
    }
    const ending = controls.state === 'active' && controls.activeUntil - seconds * 1000 < 3000;
    const blink = ending && Math.sin(seconds * 14) < 0;
    this.ticks.forEach((t, i) => {
      const on = i === controls.selected;
      t.material.color.copy(slot.color).lerp(new THREE.Color(0xfff6ea), on ? 0 : 0.6);
      t.material.opacity = this.open * (on ? 1 : 0.35) * (blink ? 0.15 : 1); t.scale.setScalar(on ? 1.9 : 1); t.visible = this.open > 0.02;
    });
  }
  dispose() { this.icon.geometry.dispose(); this.icon.material.dispose(); this.ticks[0].geometry.dispose(); }
}
