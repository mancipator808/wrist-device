// The neon look: lit edges, crystal targets, and light that ripples over the room.
import * as THREE from 'three';
export const PINK = 0xff2e88, LIME = 0xc6ff3d, VIOLET = 0x8d4dff;
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const light = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

// Straight glowing edges, all in one draw call. pairs: [a, b, a, b, ...]
export function edges(pairs, r, mat) {
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), mat, pairs.length / 2), d = new THREE.Object3D(); m.frustumCulled = false;
  for (let i = 0; i < pairs.length; i += 2) { const a = pairs[i], b = pairs[i + 1], v = b.clone().sub(a), l = v.length(); d.position.copy(a).add(b).multiplyScalar(0.5); d.quaternion.setFromUnitVectors(UP, v.divideScalar(l)); d.scale.set(r, l + r, r); d.updateMatrix(); m.setMatrixAt(i / 2, d.matrix); }
  return m;
}
export const path = (pts, closed = true) => pts.flatMap((p, i) => (i + 1 < pts.length || closed ? [p, pts[(i + 1) % pts.length]] : []));
export const poly = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => [Math.cos(turn + (i / n) * TAU) * r, Math.sin(turn + (i / n) * TAU) * r]);

// Dark crystals with lit edges and a bright heart.
const SOLIDS = [() => new THREE.IcosahedronGeometry(0.1), () => new THREE.OctahedronGeometry(0.115), () => new THREE.DodecahedronGeometry(0.095), () => new THREE.CylinderGeometry(0.085, 0.085, 0.12, 5), () => new THREE.TetrahedronGeometry(0.125)];
export function crystal(color, i = 0) {
  const g = new THREE.Group(), geo = SOLIDS[i % SOLIDS.length](), p = new THREE.EdgesGeometry(geo, 5).attributes.position, pairs = Array.from({ length: p.count }, (_, k) => new THREE.Vector3().fromBufferAttribute(p, k));
  g.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0x0d0818, emissive: color, emissiveIntensity: 0.1, roughness: 0.15, clearcoat: 1, flatShading: true, transparent: true, opacity: 0.72 })), edges(pairs, 0.0022, light(color)), new THREE.Mesh(new THREE.OctahedronGeometry(0.026), light(0xffffff))); return g;
}
export const CRYSTAL_COLORS = [PINK, LIME, VIOLET, 0xff8a1f, PINK, LIME];

// Every hit sends a wave across the walls and floor, drawing a triangle lattice as it passes.
const WAVES = 6;
export class Ripple {
  constructor() {
    this.waves = Array.from({ length: WAVES }, () => new THREE.Vector4(0, 0, 0, 99)); this.tints = Array.from({ length: WAVES }, () => new THREE.Color(PINK)); this.next = 0;
    this.material = new THREE.ShaderMaterial({ uniforms: { waves: { value: this.waves }, tints: { value: this.tints }, idle: { value: 0.05 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1,
      vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform vec4 waves[${WAVES}]; uniform vec3 tints[${WAVES}]; uniform float idle; varying vec3 w;
        float ln(float v){ float d = abs(fract(v) - .5), f = fwidth(v); return smoothstep(.5 - .03 - f, .5 - .015, d); }
        void main(){ vec3 n = abs(normalize(cross(dFdx(w), dFdy(w)))); vec2 p = n.y > .6 ? w.xz : (n.x > n.z ? w.zy : w.xy); p /= .28;
          float g = max(ln(p.y * 1.1547), max(ln(p.x + p.y * .57735), ln(p.x - p.y * .57735))); vec3 c = vec3(.55,.3,1.) * g * idle;
          for (int i = 0; i < ${WAVES}; i++) { float t = waves[i].w; if (t > 1.8) continue; float d = distance(w, waves[i].xyz), r = t * 2.6, fade = 1. - t / 1.8; float front = exp(-pow((d - r) * 9., 2.)), trail = d < r ? exp(-(r - d) * 1.7) : 0.; c += tints[i] * fade * (g * trail * 1.1 + front * (.16 + g)); }
          gl_FragColor = vec4(c, 1.); }` });
  }
  hit(at, color) { const i = this.next = (this.next + 1) % WAVES; this.waves[i].set(at.x, at.y, at.z, 0); this.tints[i].set(color); }
  animate(dt) { for (const w of this.waves) w.w += dt; }
}
