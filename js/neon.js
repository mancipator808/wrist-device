// The neon look: the Glasswire launcher, crystal targets, and light that ripples over the room.
import * as THREE from 'three';
export const PINK = 0xff2e88, LIME = 0xc6ff3d, VIOLET = 0x8d4dff;
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const light = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

// Straight glowing edges, all in one draw call. pairs: [a, b, a, b, ...]
function edges(pairs, r, mat) {
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), mat, pairs.length / 2), d = new THREE.Object3D(); m.frustumCulled = false;
  for (let i = 0; i < pairs.length; i += 2) { const a = pairs[i], b = pairs[i + 1], v = b.clone().sub(a), l = v.length(); d.position.copy(a).add(b).multiplyScalar(0.5); d.quaternion.setFromUnitVectors(UP, v.divideScalar(l)); d.scale.set(r, l + r, r); d.updateMatrix(); m.setMatrixAt(i / 2, d.matrix); }
  return m;
}
const path = (pts, closed = true) => pts.flatMap((p, i) => (i + 1 < pts.length || closed ? [p, pts[(i + 1) % pts.length]] : []));
const poly = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => [Math.cos(turn + (i / n) * TAU) * r, Math.sin(turn + (i / n) * TAU) * r]);

/* Glasswire: stacked black glass facets, edged in pink and lime. */
export function buildGlasswire() {
  const root = new THREE.Group(); root.name = 'glasswire'; root.userData.glow = LIME;
  const black = new THREE.MeshPhysicalMaterial({ color: 0x0d0818, roughness: 0.16, metalness: 0.5, clearcoat: 1, flatShading: true, side: THREE.DoubleSide }), plate = new THREE.MeshPhysicalMaterial({ color: 0x241540, roughness: 0.35, metalness: 0.6, flatShading: true });
  const pink = light(PINK), lime = light(LIME), violet = light(VIOLET);
  const put = (o, x = 0, y = 0, z = 0, parent = root) => { o.position.set(x, y, z); parent.add(o); return o; }, group = (name, x, y, z, parent) => { const g = new THREE.Group(); g.name = name; return put(g, x, y, z, parent); };
  const prism = (pts, h, bevel = 0.0006) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); return new THREE.ExtrudeGeometry(s, { depth: h - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, bevel, 0); };
  const flat = (pts, y, k = 1) => pts.map(([x, z]) => V(x * k, y, z * k)), along = (pts, z) => pts.map(([x, y]) => V(x, y, z)), across = (pts, x) => pts.map(([z, y]) => V(x, y, z));

  // Ten-sided cuff with a lit rim at each end.
  const outer = poly(10, 0.0348, TAU / 20), cuff = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y * 0.84))); cuff.holes.push(new THREE.Path(poly(40, 0.0312).map(([x, y]) => new THREE.Vector2(x, y * 0.8))));
  put(new THREE.Mesh(new THREE.ExtrudeGeometry(cuff, { depth: 0.026, bevelSize: 0.0005, bevelThickness: 0.0005, bevelSegments: 1 }).translate(0, 0, -0.011), black));
  for (const z of [-0.0117, 0.0157]) put(edges(path(along(outer.map(([x, y]) => [x * 1.005, y * 0.845]), z)), 0.00042, pink)); put(edges(outer.filter((_, i) => i % 2).flatMap(([x, y]) => [V(x * 1.012, y * 0.85, -0.0115), V(x * 1.012, y * 0.85, 0.0155)]), 0.00028, violet));

  // Two stacked shards along the arm.
  const kite = [[0, -0.0295], [0.0135, -0.0135], [0.0172, 0.0095], [0.0085, 0.034], [0, 0.0285], [-0.0085, 0.034], [-0.0172, 0.0095], [-0.0135, -0.0135]];
  put(new THREE.Mesh(prism(kite, 0.0058), black), 0, 0.0282, 0); put(edges(path(flat(kite, 0.0338, 1.02)), 0.00048, pink)); put(edges(path(flat(kite, 0.0288, 1.035)), 0.00026, violet));
  const top = kite.map(([x, z]) => [x * 0.7, z * 0.76 + 0.001]); put(new THREE.Mesh(prism(top, 0.0036), plate), 0, 0.0338, 0);
  const lamp = put(edges(path(flat(top, 0.0374, 1.01)), 0.00046, new THREE.MeshStandardMaterial({ color: 0x18200a, emissive: LIME, emissiveIntensity: 2 }))); lamp.name = 'lamp';
  // Angular traces running out to the edges.
  for (const s of [-1, 1]) put(edges([...path([V(s * 0.0098, 0.0342, -0.0145), V(s * 0.0125, 0.0342, -0.008), V(s * 0.0125, 0.0342, 0.002), V(s * 0.0152, 0.0342, 0.0075)], false), ...path([V(s * 0.0128, 0.0342, 0.0125), V(s * 0.0098, 0.0342, 0.0185), V(s * 0.0075, 0.0342, 0.0285)], false), ...path([V(s * 0.002, 0.0376, -0.018), V(s * 0.005, 0.0376, -0.0125), V(s * 0.005, 0.0376, -0.0075)], false)], 0.00026, violet));
  // Raked fins.
  for (const s of [-1, 1]) { const fin = [[-0.005, 0], [0.027, 0], [0.038, 0.0125], [0.0145, 0.0062]], sh = new THREE.Shape(fin.map(([z, y]) => new THREE.Vector2(z, y))), g = group('fin', s * 0.0128, 0.0332, 0.0035); g.rotation.z = -s * 0.42; put(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.0012, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.0006, 0, 0), black), 0, 0, 0, g); put(edges(path(across(fin.slice(1), 0), false), 0.0004, pink), 0, 0, 0, g); }

  // Six-sided bobbin of light.
  const spool = group('spool', 0, 0.0412, 0.0035), silk = group('silk', 0, 0, 0, spool); put(new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0115, 6).rotateZ(Math.PI / 2), light(0xe9ffb0)), 0, 0, 0, silk);
  for (let i = 0; i < 6; i++) put(edges(path(across(poly(6, 0.0043), -0.005 + i * 0.002)), 0.0003, lime), 0, 0, 0, silk);
  for (const s of [-1, 1]) { put(new THREE.Mesh(new THREE.CylinderGeometry(0.0066, 0.0066, 0.0014, 6).rotateZ(Math.PI / 2), black), s * 0.0072, 0, 0, spool); put(edges([...path(across(poly(6, 0.0067, TAU / 12), s * 0.008)), ...poly(3, 0.0067, TAU / 12).flatMap(([z, y]) => [V(s * 0.0081, 0, 0), V(s * 0.0081, y, z)])], 0.00034, pink), 0, 0, 0, spool); }

  // Three-sided emitter: prongs and twisting triangle frames.
  const nozzle = group('nozzle', 0, 0.0338, -0.028); put(new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0062, 0.008, 3).rotateX(-Math.PI / 2), black), 0, 0, 0, nozzle);
  [[0.0082, -0.0045, 0, pink], [0.0068, -0.0085, 0.35, violet], [0.0054, -0.0122, 0.7, lime]].forEach(([r, z, t, m]) => put(edges(path(along(poly(3, r, TAU / 4 + t), z)), 0.00045, m), 0, 0, 0, nozzle));
  put(edges(poly(3, 1, TAU / 4).flatMap(([x, y], i) => { const [u, v] = poly(3, 1, TAU / 4 + 0.7)[i]; return [V(x * 0.0082, y * 0.0082, -0.0045), V(u * 0.0054, v * 0.0054, -0.0122)]; }), 0.0003, pink), 0, 0, 0, nozzle); put(new THREE.Mesh(new THREE.OctahedronGeometry(0.0019), light(0xffffff)), 0, 0, -0.0075, nozzle);

  // Three-sided power cell.
  const cell = group('cartridge', -0.0212, 0.0325, 0.004), tri = (r, z) => along(poly(3, r, TAU / 4), z); put(new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.027, 3).rotateX(Math.PI / 2), black), 0, 0, 0, cell);
  put(edges([...path(tri(0.0049, -0.0137)), ...path(tri(0.0049, 0.0137)), ...path(tri(0.0049, -0.006)), ...path(tri(0.0049, 0.006))], 0.00036, pink), 0, 0, 0, cell); put(edges(tri(0.0049, -0.0055).flatMap((p) => [p, p.clone().setZ(0.0055)]), 0.0006, lime), 0, 0, 0, cell);
  put(new THREE.Mesh(prism([[-0.0245, -0.0055], [-0.012, -0.0075], [-0.012, 0.0155], [-0.0245, 0.0135]], 0.0022), plate), 0, 0.0278, 0);

  const gauge = group('gauge', 0, 0.0378, 0.0165); put(new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0008, 6), black), 0, 0, 0, gauge); put(edges(path(flat(poly(6, 0.0052, TAU / 12), 0.0006)), 0.0003, violet), 0, 0, 0, gauge);
  const needle = group('needle', 0, 0.0009, 0, gauge); needle.rotation.y = -2.2; put(edges(path([V(-0.0011, 0, -0.0012), V(0, 0, -0.0038), V(0.0011, 0, -0.0012)]), 0.00032, lime), 0, 0, 0, needle);
  group('muzzle', 0, 0.0338, -0.0425); return root;
}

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
