// Small things around the creatures: berries, leaf pads, trust markers, shadows and floating text.
import * as THREE from 'three';
const std = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...more });
const drupe = new THREE.SphereGeometry(0.0068, 12, 8), berryMat = std(0xffb52e, { emissive: 0xff7a1a, emissiveIntensity: 0.35, roughness: 0.25 }), leafMat = std(0x4f9a52, { side: THREE.DoubleSide });
const leafShape = (l, w) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(w, l * 0.45, 0, l); s.quadraticCurveTo(-w, l * 0.45, 0, 0); return new THREE.ShapeGeometry(s, 10); }, small = leafShape(0.02, 0.009);

export function berryMesh() {
  const g = new THREE.Group(), n = 20, m = new THREE.InstancedMesh(drupe, berryMat, n), d = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; d.position.set(Math.cos(a) * r * 0.013, y * 0.0145, Math.sin(a) * r * 0.013); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }
  g.add(m); for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(small, leafMat); l.position.y = 0.017; l.rotation.set(-1.1, 0, 0); const p = new THREE.Group(); p.rotation.y = (i / 3) * 6.283; p.add(l); g.add(p); } return g;
}

// The hovering leaf a creature sits on when it comes up to you.
export function padMesh() {
  const s = new THREE.Shape(); s.moveTo(0, 0.02); s.absarc(0, 0, 0.102, 1.35, 1.79, true); s.lineTo(0, 0.02);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 40 }).rotateX(Math.PI / 2); return new THREE.Mesh(g, std(0x6bb35c, { roughness: 0.6 }));
}

// The catching acorn: a teal seed with a glowing seam and a scaly copper cap that flips open.
const nutLine = new THREE.SplineCurve([[0.0008, -0.036], [0.004, -0.031], [0.017, -0.02], [0.0255, -0.003], [0.0245, 0.009]].map(([x, y]) => new THREE.Vector2(x, y))), nutBody = new THREE.LatheGeometry(nutLine.getPoints(24), 32), capShell = new THREE.SphereGeometry(0.0275, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), scale = new THREE.SphereGeometry(0.0056, 10, 8).scale(1, 0.55, 1), seamGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * 9.4, at = nutLine.getPoint(0.9 - t * 0.72), y = at.y, r = at.x + 0.0003; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); })), 90, 0.0011, 6);
const nutMat = std(0x18808a, { roughness: 0.22 }), capMat = std(0xb8652f, { roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide }), stemMat = std(0x5f9e4a);
export function acornMesh() {
  const g = new THREE.Group(), lid = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: 0xffd976, toneMapped: false }), light = new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0, toneMapped: false }); g.add(new THREE.Mesh(nutBody, nutMat), new THREE.Mesh(seamGeo, glow), lid); const core = new THREE.Mesh(new THREE.CircleGeometry(0.0235, 28).rotateX(-Math.PI / 2), light); core.position.y = 0.0085; g.add(core); lid.position.set(0, 0.008, -0.026);
  const cap = new THREE.Mesh(capShell, capMat); cap.position.z = 0.026; lid.add(cap); const n = 46, m = new THREE.InstancedMesh(scale, capMat, n), d = new THREE.Object3D(); for (let i = 0; i < n; i++) { const y = 0.06 + 0.9 * ((i + 0.5) / n), r = Math.sqrt(1 - y * y), a = i * 2.39996; d.position.set(Math.cos(a) * r * 0.0275, y * 0.0198, Math.sin(a) * r * 0.0275 + 0.026); d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } lid.add(m);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.018, 0.026), new THREE.Vector3(0.001, 0.027, 0.026), new THREE.Vector3(0.007, 0.034, 0.026)]), 10, 0.0024, 8), stemMat), leaf = new THREE.Mesh(small, leafMat); leaf.position.set(0.003, 0.029, 0.026); leaf.rotation.set(-0.9, -0.9, 0); lid.add(stem, leaf);
  // open: 0 shut, 1 wide open. color: the seam's glow.
  g.userData.open = (k, color = 0xffd976) => { lid.rotation.x = -k * 1.9; core.visible = k > 0.02; light.opacity = k; glow.color.set(color); }; g.userData.open(0); return g;
}

const blur = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
export const shadowMesh = () => new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.19).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blur, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

const pipGeo = new THREE.SphereGeometry(0.009, 16, 12), heartGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.02); s.bezierCurveTo(-0.04, 0.008, -0.022, 0.032, 0, 0.012); s.bezierCurveTo(0.022, 0.032, 0.04, 0.008, 0, -0.02); return new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 3 }).translate(0, 0, -0.003); })();
// Seeds fill up as you feed it. Then a heart fills up as you pet it.
export class Marker extends THREE.Group {
  constructor(needs) { super(); this.pips = Array.from({ length: needs }, (_, i) => { const m = new THREE.Mesh(pipGeo, std(0xffffff, { transparent: true, opacity: 0.4 })); m.position.x = (i - (needs - 1) / 2) * 0.026; this.add(m); return m; }); this.heart = new THREE.Mesh(heartGeo, std(0xff5d73, { emissive: 0xff2a4a, emissiveIntensity: 0.35 })); this.add(this.heart); }
  show(folk, t) { const wild = folk.state !== 'trust' && folk.state !== 'friend'; this.visible = folk.state !== 'friend' && folk.state !== 'gone' && (folk.trust > 0 || folk.state === 'seek' || folk.state === 'eat'); this.pips.forEach((m, i) => { m.visible = wild; const on = i < folk.trust; m.material.color.set(on ? 0xffb52e : 0xffffff); m.material.opacity = on ? 1 : 0.4; m.scale.setScalar(on ? 1.25 : 1); }); this.heart.visible = !wild; this.heart.scale.setScalar(0.45 + Math.min(1, folk.pet / 1.2) * 1.1 + Math.sin(t * 7) * 0.05); }
}

// A line or two of text that floats in front of you.
export class Banner extends THREE.Mesh {
  constructor() { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; super(new THREE.PlaneGeometry(0.52, 0.13), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.c = c; this.left = 0; this.renderOrder = 5; this.said = ''; }
  say(title, small = '', time = 5) {
    const key = title + small; this.left = time; if (key === this.said) return; this.said = key; const x = this.c.getContext('2d'); x.clearRect(0, 0, 1024, 256); x.fillStyle = 'rgba(38,24,44,.88)'; x.beginPath(); x.roundRect(8, 8, 1008, 240, 56); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; const fit = (t, s, w, y, col) => { do x.font = `${w} ${s}px "Trebuchet MS", system-ui, sans-serif`; while (x.measureText(t).width > 930 && (s -= 2) > 20); x.fillStyle = col; x.fillText(t, 512, y); };
    fit(title, 66, 700, small ? 92 : 130, '#ffd98a'); if (small) { const w = small.split(' '); let a = small, b = ''; if (small.length > 52) { let k = 0, n = 0; while (n < small.length / 2) n += w[k++].length + 1; a = w.slice(0, k).join(' '); b = w.slice(k).join(' '); } fit(a, 38, 400, b ? 158 : 172, '#fff6e6'); if (b) fit(b, 38, 400, 204, '#fff6e6'); } this.material.map.needsUpdate = true;
  }
  animate(dt) { this.left -= dt; const m = this.material; m.opacity += ((this.left > 0 ? 1 : 0) - m.opacity) * (1 - Math.exp(-dt * 8)); this.visible = m.opacity > 0.01; }
}
