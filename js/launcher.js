// The Dewline: an original wrist-worn silk launcher, modelled entirely in code.
// Metres. Origin at the wrist centre, +Y out of the back of the wrist, -Z toward the fingers.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lathe = (pts, mat, seg = 64) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
const tube = (pts, r, mat, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 80, r, 12, closed), mat);

export function buildLauncher() {
  const root = new THREE.Group(); root.name = 'dewline';
  const teal = new THREE.MeshPhysicalMaterial({ color: 0x0f6f73, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.27 });
  const coral = new THREE.MeshPhysicalMaterial({ color: 0xf2704f, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf0e4cc, roughness: 0.85 });
  const stitch = new THREE.MeshStandardMaterial({ color: 0xd08b52, roughness: 0.8 });
  const silk = new THREE.MeshPhysicalMaterial({ color: 0xfbf7ff, roughness: 0.35, sheen: 1, sheenColor: new THREE.Color(0xbfe8ff) });
  const dark = new THREE.MeshStandardMaterial({ color: 0x12343a, roughness: 0.6 });

  // Woven strap: a cream cuff with stitched edges and a brass buckle underneath.
  const ring = (r, z, mat, t) => { const g = new THREE.TorusGeometry(r, t, 10, 90); g.scale(1, 0.8, 1); const m = new THREE.Mesh(g, mat); m.position.z = z; return m; };
  const band = new THREE.Shape(); band.absarc(0, 0, 0.0332, 0, Math.PI * 2); band.holes.push(new THREE.Path().absarc(0, 0, 0.0308, 0, Math.PI * 2, true));
  const bg = new THREE.ExtrudeGeometry(band, { depth: 0.026, bevelSize: 0.0006, bevelThickness: 0.0006, curveSegments: 72 }); bg.translate(0, 0, -0.013); bg.scale(1, 0.8, 1);
  root.add(new THREE.Mesh(bg, cream), ring(0.0337, -0.0095, stitch, 0.0005), ring(0.0337, 0.0095, stitch, 0.0005));
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.0014, 12, 4).rotateZ(Math.PI / 4).rotateX(Math.PI / 2), brass); buckle.scale.set(1, 1, 1.35); buckle.position.y = -0.0278; root.add(buckle);

  // Seed-pod saddle: a pointed teal body, longer toward the elbow.
  const pod = new THREE.SphereGeometry(1, 64, 40), p = pod.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), taper = z > 0 ? 1 - 0.62 * z * z : 1 - 0.25 * z * z;
    p.setXYZ(i, x * 0.0205 * taper, Math.max(y, -0.35) * 0.0085 * taper, z > 0 ? z * 0.041 : z * 0.026);
  }
  pod.computeVertexNormals(); const body = new THREE.Mesh(pod, teal); body.position.y = 0.0295; root.add(body);
  // Brass vein along the tail, with side ribs like a leaf.
  const on = (x, z) => { const nz = z / 0.041, t = 1 - 0.62 * nz * nz, nx = x / (0.0205 * t); return V(x, 0.0296 + 0.0085 * t * Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)), z); };
  root.add(tube([0.017, 0.022, 0.027, 0.032, 0.037, 0.04].map((z) => on(0, z)), 0.0009, brass));
  for (const s of [-1, 1]) for (const k of [0, 1, 2]) { const z = 0.018 + k * 0.006, w = 0.0125 - k * 0.0027; root.add(tube([0, 0.33, 0.66, 1].map((u) => on(s * w * u, z + 0.006 * u)), 0.0005, brass)); }

  // Open silk spool lying across the wrist between two brass wheels.
  const spool = new THREE.Group(); spool.name = 'spool'; spool.position.set(0, 0.0455, 0.004); root.add(spool);
  const wound = lathe([[0.0001, -0.0105], [0.0058, -0.0105], [0.0072, -0.007], [0.0079, 0], [0.0072, 0.007], [0.0058, 0.0105], [0.0001, 0.0105]], silk).rotateZ(Math.PI / 2); wound.name = 'silk'; spool.add(wound);
  const turns = []; for (let i = 0; i <= 700; i++) { const t = i / 700, x = -0.0102 + 0.0204 * t, r = 0.0081 - 0.0021 * (x / 0.0102) ** 2, a = t * Math.PI * 2 * 17; turns.push(V(x, Math.cos(a) * r, Math.sin(a) * r)); }
  const thread = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(turns), 900, 0.00042, 6), silk); wound.add(thread); thread.rotation.z = -Math.PI / 2;
  for (const s of [-1, 1]) {
    const wheel = new THREE.Group(); wheel.position.x = s * 0.0118; wheel.rotation.y = Math.PI / 2; spool.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.0108, 0.0011, 12, 60), brass), new THREE.Mesh(new THREE.SphereGeometry(0.0024, 20, 14), coral));
    for (let k = 0; k < 6; k++) { const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.0106, 8), brass), a = (k / 6) * Math.PI * 2; spoke.position.set(Math.cos(a) * 0.0053, Math.sin(a) * 0.0053, 0); spoke.rotation.z = a - Math.PI / 2; wheel.add(spoke); }
    root.add(tube([V(s * 0.0145, 0.0318, 0.0105), V(s * 0.0158, 0.039, 0.0085), V(s * 0.0128, 0.0455, 0.004)], 0.0013, teal));
  }

  // Bell-flower nozzle, fed by a thread from the spool.
  const flower = new THREE.Group(); flower.name = 'nozzle'; flower.position.set(0, 0.0385, -0.0205); flower.rotation.x = -Math.PI / 2; root.add(flower);
  flower.add(lathe([[0.0036, -0.004], [0.0044, -0.002], [0.0044, 0.002], [0.0036, 0.004]], brass, 40));
  const bell = new THREE.CylinderGeometry(0.0082, 0.0032, 0.0135, 80, 16, true), b = bell.attributes.position;
  for (let i = 0; i < b.count; i++) {
    const x = b.getX(i), y = b.getY(i), z = b.getZ(i), t = y / 0.0135 + 0.5, a = Math.atan2(z, x), k = 1 + t * t * (0.16 * Math.cos(a * 6) - 0.12) + 0.28 * t ** 5;
    b.setXYZ(i, x * k, y + t ** 4 * 0.0016 * Math.cos(a * 6), z * k);
  }
  bell.computeVertexNormals(); const petals = new THREE.Mesh(bell, coral); petals.position.y = 0.0102; flower.add(petals);
  flower.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.006, 24).translate(0, 0.006, 0), dark));
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0021, 24, 16), silk); bead.position.y = 0.0105; bead.name = 'bead'; flower.add(bead);
  root.add(tube([V(0, 0.0528, 0.001), V(0, 0.0495, -0.0085), V(0, 0.0425, -0.0145), V(0, 0.0388, -0.0185)], 0.0005, silk));

  root.add(tube([V(0, 0.0335, -0.012), V(0, 0.0372, -0.0165), V(0, 0.0385, -0.0215)], 0.0032, brass));
  const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle'; muzzle.position.set(0, 0.0385, -0.037); root.add(muzzle);
  return root;
}
