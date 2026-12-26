import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WEAPONS, Fist, Swing, throwVelocity, Shield, beamPath } from './arsenal.js';
import { Gauntlet, Wheel, shieldMesh } from './gauntlet.js';
import { crystal, Ripple, CRYSTAL_COLORS, edges, light } from './neon.js';
import { Line, Lantern as Target } from './rope.js';
import { LineBatch, Patches, gripPoints } from './scenery.js';
import { Occluder, WristPose } from './hands.js';
import { Fx, sound } from './fx.js';
import { Room } from './room.js';

const $ = (id) => document.getElementById(id), say = (t) => { $('status').textContent = t; }, V3 = THREE.Vector3, vec = (a) => new V3(...a);
const prefs = { get(k, d) { try { return JSON.parse(localStorage.getItem('prism-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('prism-' + k, JSON.stringify(v)); } catch { /* fine without it */ } } };
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0, 0); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); $('stage').prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(44, 1, 0.01, 30), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(0.5, 2, 1); scene.add(sun);
const room = new Room(), batch = new LineBatch(), patches = new Patches(), fx = new Fx(), ripple = new Ripple(); room.paint(ripple.material); batch.neon = patches.neon = true; batch.hot.set(0xffffff); batch.pulse.set(0xffffff); scene.add(room, batch, patches, fx);
const dim = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false })); dim.renderOrder = -20; dim.visible = false; scene.add(dim);
let clock = 0, targets = [], bolts = [], pulses = [], lines = [], combo = 0, lastBurst = -9, score = 0; const hands = {}, centre = new V3(0, 1.4, 0), UP = new V3(0, 1, 0);

/* ---------- gauntlets ---------- */
const arms = {};
for (const side of ['left', 'right']) {
  const g = new Gauntlet(0xc6ff3d), wheel = new Wheel(WEAPONS), occ = new Occluder(), shield = shieldMesh(0xc6ff3d); g.visible = occ.visible = shield.visible = false; scene.add(g, wheel, occ, shield);
  const beam = new THREE.Group(), core = light(0xffffff), glow = new THREE.MeshBasicMaterial({ color: 0x8d4dff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); for (let i = 0; i < 4; i++) beam.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10), core), new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true), glow)); beam.visible = false; scene.add(beam);
  const dot = new THREE.Mesh(new THREE.RingGeometry(0.012, 0.017, 3), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); dot.visible = false; scene.add(dot);
  arms[side] = { side, g, wheel, occ, beam, dot, mesh: shield, shield: new Shield(), pose: new WristPose(), fist: new Fist(), swing: new Swing(), aim: new V3(0, 0, -1), weapon: 0, charge: 0, kick: 0, active: false, energy: 1, line: null, touch: false, spin: 0, trail: 0, boot: 1 };
}
const weaponOf = (arm) => WEAPONS[arm.weapon];
function choose(arm, i, quiet) {
  if (arm.weapon !== i) release(arm, true); arm.weapon = i; arm.g.tint(WEAPONS[i].color); arm.dot.material.color.set(WEAPONS[i].color); prefs.set('weapon-' + arm.side, WEAPONS[i].id); $('w-' + arm.side).value = WEAPONS[i].id;
  if (!quiet) { const at = arm.g.gemAt(); sound.play('pick', at); fx.burst(at, UP, 24, { speed: 0.8, spread: 0.9, color: WEAPONS[i].color }); fx.ring(at, UP, 0.12, WEAPONS[i].color, 0.35); arm.kick = 0.6; }
}

/* ---------- the room ---------- */
// Real surfaces first. With no room scan, an invisible dome around you catches things instead.
function castFrom(o, d, far, near = 0.004) {
  let h = room.hit(o, d, far, near);
  if (!room.scanned) { const oc = o.clone().sub(centre), b = oc.dot(d), t = -b + Math.sqrt(Math.max(0, b * b - oc.lengthSq() + 16)); if (t > near && t < far && (!h || t < h.distance)) { const point = o.clone().addScaledVector(d, t); h = { distance: t, point, normal: centre.clone().sub(point).normalize() }; } }
  if (wall.visible) { const t = (-2.2 - o.z) / d.z; if (t > near && t < far && (!h || t < h.distance)) h = { distance: t, point: o.clone().addScaledVector(d, t), normal: new V3(0, 0, 1) }; }
  return h;
}
const cast = (p, d, far) => { const h = castFrom(vec(p), vec(d), far); return h && { distance: h.distance, normal: h.normal.toArray() }; };
function hangTargets(from, yaw, spots) {
  targets.forEach((l) => scene.remove(l.mesh));
  targets = spots.map(([a, d, h], i) => { const l = new Target([from.x - Math.sin(yaw + a) * d, h, from.z - Math.cos(yaw + a) * d]); l.color = CRYSTAL_COLORS[i % 6]; l.away = l.size = l.heat = 0; l.mesh = crystal(l.color, i); scene.add(l.mesh); return l; });
}
function shatter(l) {
  if (l.away) return; const at = vec(l.at); combo = clock - lastBurst < 4 ? combo + 1 : 0; lastBurst = clock; score += 1 + combo; sound.play('burst', at, combo); $('score').textContent = `${score} point${score === 1 ? '' : 's'}`;
  fx.burst(at, new V3(0, 0.3, 0), 60, { speed: 1.9, spread: 1, color: l.color, size: 0.011, life: 1, fall: 1.4, drag: 2.2 }); fx.burst(at, UP, 24, { speed: 3, spread: 1.4, color: 0xffffff, life: 0.4 }); fx.ring(at, at.clone().sub(centre).normalize(), 0.45 + combo * 0.05, l.color, 0.5); fx.flash(at, l.color, 5); ripple.hit(at, l.color); l.away = 2.6; l.heat = 0;
}
const impact = (at, n, color, size = 0.3) => { fx.burst(at, n, 30, { speed: 1.7, spread: 0.9, color }); fx.ring(at, n, size, color); fx.flash(at.clone().addScaledVector(n, 0.1), color, 2.5); ripple.hit(at, color); };
const standing = () => targets.map((l) => (l.away ? null : l.at));

/* ---------- weapons ---------- */
// Every weapon works the same way: close your fist, then open your hand.
function grip(arm) {
  const w = weaponOf(arm).id, o = arm.g.muzzle(); arm.active = true; arm.charge = 0;
  if (w === 'line') { const h = castFrom(o, arm.aim, 9, 0.12), t = pickTarget(o, arm.aim, h?.distance ?? 9); const hit = t ? { point: t.at, normal: arm.aim.clone().negate(), target: t } : h && { point: h.point.toArray(), normal: h.normal }; arm.line = new Line(o.toArray(), arm.aim.toArray(), hit); arm.line.arm = arm; arm.line.floor = true; lines.push(arm.line); if (lines.length > 10) lines.shift(); arm.kick = 1; sound.play('line', o); fx.burst(o, arm.aim, 22, { speed: 2.2, spread: 0.45, life: 0.3, color: weaponOf(arm).color }); }
}
function pickTarget(o, dir, far) { let best = null, d = far; for (const l of targets) { if (l.away) continue; const to = vec(l.at).sub(o), a = to.dot(dir), off = Math.sqrt(Math.max(0, to.lengthSq() - a * a)); if (a > 0.1 && a < d && off < 0.13 + a * 0.03) { d = a; best = l; } } return best; }
function release(arm, cancel) {
  if (!arm.active) return; arm.active = false; const w = weaponOf(arm), o = arm.g.muzzle(), c = Math.min(1, arm.charge / 0.8); sound.tension(arm.side, 0); arm.beam.visible = false;
  if (arm.line) { arm.line.release(); if (arm.line.hit?.target) { arm.line.grip = null; arm.line.dropped = true; } arm.line = null; } if (cancel) return;
  if (w.id === 'shield' && arm.shield.state === 'worn') { arm.shield.launch(o.toArray(), throwVelocity(arm.swing.velocity(), arm.aim.toArray())); arm.kick = 1; sound.play('throw', o); fx.ring(o, arm.aim, 0.14, w.color, 0.25); }
  if (w.id === 'bolt') { const m = new THREE.Group().add(edges([new V3(0, 0, -0.07 - c * 0.08), new V3(0, 0, 0.07 + c * 0.08)], 0.0045 + c * 0.006, light(0xffffff)), edges([new V3(0, 0, -0.05), new V3(0, 0, 0.2 + c * 0.25)], 0.009 + c * 0.012, new THREE.MeshBasicMaterial({ color: w.color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))); scene.add(m); bolts.push({ m, p: o.clone(), d: arm.aim.clone(), c, left: c > 0.9 ? 2 : 0, age: 0 }); arm.kick = 0.7 + c * 0.7; sound.play('bolt', o, c); fx.burst(o, arm.aim, 16 + c * 24, { speed: 2.4, spread: 0.5, life: 0.3, color: w.color }); fx.ring(o, arm.aim, 0.08 + c * 0.1, w.color, 0.25); fx.flash(o, w.color, 2 + 3 * c); }
  if (w.id === 'pulse') { pulses.push({ o: o.clone(), d: arm.aim.clone(), c, r: 0, next: 0, hit: new Set() }); arm.kick = 1.3; sound.play('pulse', o, c); fx.burst(o, arm.aim, 50, { speed: 4, spread: 0.6, life: 0.5, color: w.color, size: 0.006 }); fx.flash(o, w.color, 6); }
}
function runWeapon(arm, dt) {
  const w = weaponOf(arm), o = arm.g.muzzle(), fire = arm.active; arm.kick *= Math.exp(-dt * 10); let hum = 0;
  if (fire) arm.charge += dt; const c = fire && w.id !== 'line' ? Math.min(1, arm.charge / 0.8) : 0;
  if (fire && (w.id === 'bolt' || w.id === 'pulse')) { hum = c * 0.8; if (Math.random() < c * 0.8) fx.burst(o.clone().add(new V3().randomDirection().multiplyScalar(0.07)), new V3(), 1, { speed: 0.1, spread: 1, color: w.color, size: 0.004, life: 0.25, fall: 0 }); }
  // Mirror beam: bounces off walls until it finds a target or runs out of power.
  const beaming = fire && w.id === 'beam' && arm.energy > 0.02 && !arm.spent; if (fire && w.id === 'beam' && arm.energy <= 0.02) arm.spent = true; if (!fire) arm.spent = false; arm.energy = Math.min(1, Math.max(0, arm.energy + (beaming ? -dt / 5 : dt / 2.5))); arm.beam.visible = beaming;
  if (beaming) {
    hum = 0.75; const r = beamPath(o.toArray(), arm.aim.toArray(), cast, standing()), y = UP, puls = 1 + 0.25 * Math.sin(clock * 60);
    for (let i = 0; i < 4; i++) { const on = i + 1 < r.points.length; for (const k of [0, 1]) { const m = arm.beam.children[i * 2 + k]; m.visible = on; if (!on) continue; const a = vec(r.points[i]), b = vec(r.points[i + 1]), v = b.clone().sub(a), l = v.length() || 1e-4; m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(y, v.divideScalar(l)); const t = (k ? 0.011 : 0.0032) * puls * (1 - i * 0.12); m.scale.set(t, l, t); } }
    arm.trail += dt; if (arm.trail > 0.05) { arm.trail = 0; r.hits.forEach((h) => fx.burst(vec(h.at), vec(h.normal), 4, { speed: 1.4, spread: 0.8, color: w.color, life: 0.35 })); } arm.wave = (arm.wave || 0) + dt; if (arm.wave > 0.4) { arm.wave = 0; if (r.hits[0]) ripple.hit(vec(r.hits[0].at), w.color); }
    if (r.struck >= 0) { const l = targets[r.struck]; l.heat += dt * 2.6; fx.burst(vec(l.at), new V3(), 2, { speed: 1, spread: 1, color: l.color, life: 0.3 }); if (l.heat > 1) shatter(l); }
  }
  if (arm.line) {
    const line = arm.line; let pull = 0; if (line.state === 'set' && line.hit) { const d = o.distanceTo(vec(line.end)); if (line.hit.target) pull = line.pull || 0; else { line.slack = Math.min(line.slack ?? d, d + 0.02); pull = Math.max(0, d - line.slack) / 0.4; if (pull >= 1) { sound.play('snap', o); impact(vec(line.end), line.hit.normal, w.color, 0.2); line.dropped = true; line.release(); arm.line = null; pull = 0; } } line.tension = (line.tension || 0) + (Math.min(1, pull) - (line.tension || 0)) * (1 - Math.exp(-dt * 16)); line.vib = Math.max(line.vib || 0, line.tension * 0.35); } hum = Math.min(1, pull);
  }
  sound.tension(arm.side, hum); arm.g.animate(dt, clock, beaming ? 1 : c, arm.kick); arm.boot = Math.min(1, arm.boot + dt / 0.7); arm.g.trim.color.set(w.color).multiplyScalar(1 + arm.kick * 0.8 + (1 - arm.boot) * 2 * Math.abs(Math.sin(arm.boot * 20)));
  // Shield: rides on the forearm, moves to the fist, flies, and comes back.
  const s = arm.shield, m = arm.mesh; m.visible = arm.g.visible && (w.id === 'shield' || s.state !== 'worn'); if (!m.visible && s.state === 'worn') return;
  const e = s.update(dt, arm.g.visible ? o.toArray() : null, cast, standing().filter(Boolean));
  if (e.bounce) { const at = vec(e.bounce.at); impact(at, vec(e.bounce.normal), w.id === 'shield' ? w.color : 0xc6ff3d, 0.4); sound.play('bounce', at, e.bounce.count - 1); }
  if (e.caught) { arm.kick = 0.9; sound.play('catch', o); fx.burst(o, UP, 24, { speed: 1, spread: 1, color: 0xc6ff3d }); fx.ring(o, arm.aim, 0.2, 0xc6ff3d, 0.3); }
  if (s.state !== 'worn') {
    m.position.set(...s.p); m.scale.setScalar(1); arm.spin += dt * 24; const v = vec(s.v).normalize(), n = UP.clone().addScaledVector(v, -UP.dot(v)); if (n.lengthSq() < 0.05) n.set(1, 0, 0); m.quaternion.setFromUnitVectors(new V3(0, 0, 1), n.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), arm.spin));
    fx.burst(m.position, new V3(), 2, { speed: 0.25, spread: 1, color: 0xc6ff3d, size: 0.005, life: 0.4, fall: 0.2 }); for (const l of targets) if (!l.away && vec(l.at).distanceTo(m.position) < 0.24) shatter(l);
  } else {
    const q = arm.g.quat, hold = arm.hold = (arm.hold || 0) + ((fire ? 1 : 0) - (arm.hold || 0)) * (1 - Math.exp(-dt * 14)), rest = arm.g.arm.localToWorld(new V3(0, 0.062, 0.1)), front = o.clone().addScaledVector(arm.aim, 0.06); m.position.copy(rest).lerp(front, hold); arm.spin += dt * (0.4 + hold * 9);
    const flat = new THREE.Quaternion().copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), -Math.PI / 2)), face = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), arm.aim); m.quaternion.copy(flat).slerp(face, hold).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), arm.spin)); m.scale.setScalar(0.55 + 0.75 * hold);
  }
}

function simulate(dt) {
  clock += dt;
  bolts = bolts.filter((b) => {
    b.age += dt; let step = 15 * dt; const t = pickTarget(b.p, b.d, step + 0.15); if (t && vec(t.at).distanceTo(b.p) < step + 0.16) { shatter(t); if (b.c < 0.9) { scene.remove(b.m); return false; } }
    const h = castFrom(b.p, b.d, step + 0.02); if (h) { impact(h.point, h.normal, 0xff2e88, 0.2 + b.c * 0.25); sound.play('stick', h.point); if (b.left-- > 0) { b.d.addScaledVector(h.normal, -2 * b.d.dot(h.normal)); b.p.copy(h.point).addScaledVector(h.normal, 0.02); step = 0; } else { scene.remove(b.m); return false; } }
    b.p.addScaledVector(b.d, step); b.m.position.copy(b.p); b.m.quaternion.setFromUnitVectors(new V3(0, 0, -1), b.d); if (b.age > 2) { scene.remove(b.m); return false; } return true;
  });
  pulses = pulses.filter((p) => {
    p.r += dt * 7; const reach = 2.2 + p.c * 2.2; if (p.r > p.next) { fx.ring(p.o.clone().addScaledVector(p.d, p.r), p.d, 0.12 + p.r * 0.45, 0xff8a1f, 0.4); p.next += 0.4; }
    for (const l of targets) { if (l.away || p.hit.has(l)) continue; const to = vec(l.at).sub(p.o), d = to.length(); if (d < p.r && to.dot(p.d) / d > 0.8) { p.hit.add(l); if (p.c > 0.6) shatter(l); else { l.free = 2; l.v = to.normalize().multiplyScalar(4).toArray(); } } }
    if (!p.wall) { const h = castFrom(p.o, p.d, reach); if (h && h.distance < p.r) { p.wall = true; impact(h.point, h.normal, 0xff8a1f, 0.7); ripple.hit(h.point, 0xff8a1f); } } return p.r < reach;
  });
  for (const line of lines) {
    const hand = line.held ? line.arm.g.muzzle().toArray() : null, t = line.hit?.target; line.vib = (line.vib || 0) * Math.exp(-dt * 5); const e = line.update(dt, hand ?? line.p[0], t ? t.at : null);
    if (e === 'stick') { const at = vec(line.end), n = line.hit.normal; line.vib = 1; line.grip = t ? gripPoints(n, 0.085, 0.045) : gripPoints(n, 0.11); impact(at, n, 0x4dffd8); sound.play('stick', at); if (!t) { patches.color = 0x4dffd8; patches.add2(line.end, n, 0.2); } } if (e === 'miss') line.dropped = true;
  }
  lines = lines.filter((l) => !l.done);
  for (const l of targets) {
    if (l.away) { l.away = Math.max(0, l.away - dt); l.size = 0; l.mesh.visible = false; if (l.away) continue; l.p = [...l.home]; l.v = [0, 0, 0]; l.free = 0; }
    l.mesh.visible = true; l.size += (1 - l.size) * (1 - Math.exp(-dt * 6)); const line = lines.find((x) => x.held && x.state === 'set' && x.hit?.target === l), o = line?.arm.g.muzzle(); l.update(dt, line && { hand: o.toArray(), rest: line.rest });
    if (line) { if (wall.visible) line.rest = Math.max(0.3, line.rest - 1.1 * dt); const d = vec(l.p).distanceTo(o); line.pull = Math.min(1, Math.max(0, d - line.rest) * 7 + Math.hypot(...l.v) * 0.18); if (d < (wall.visible ? 0.72 : 0.38)) { line.release(); line.dropped = true; line.grip = null; line.arm.line = null; shatter(l); continue; } line.rest = Math.max(0.3, Math.min(line.rest, d + 0.02)); }
    l.heat = Math.max(0, l.heat - dt * 0.7); l.mesh.children[0].material.emissiveIntensity = 0.1 + 0.05 * Math.sin(l.t * 5) + l.heat * 1.5; l.mesh.position.set(...l.at); l.mesh.rotation.set(l.t * 0.3, l.t * 0.4, 0); l.mesh.scale.setScalar(l.size * (1 + l.heat * 0.25 * Math.sin(clock * 50)));
  }
  batch.base.set(0x4dffd8); for (const arm of Object.values(arms)) if (arm.g.visible || arm.shield.state !== 'worn') runWeapon(arm, dt); ripple.animate(dt); patches.animate(dt); fx.animate(dt); batch.draw(lines, clock);
}
function place(arm, joints) { arm.g.quat = arm.pose.quaternion; arm.g.arm.position.copy(arm.pose.position); arm.g.arm.quaternion.copy(arm.pose.quaternion); arm.g.wear(joints, arm.side); }

/* ---------- headset ---------- */
for (const i of [0, 1]) { const h = renderer.xr.getHand(i); scene.add(h); h.addEventListener('connected', (e) => { if (e.data.hand) hands[e.data.handedness] = h; }); h.addEventListener('disconnected', () => { for (const k in hands) if (hands[k] === h) delete hands[k]; }); }
const joint = (h, n) => { const j = h?.joints?.[n]; return j?.visible && h.joints.wrist?.visible ? j.position : null; };
let placed = false, started = 0;
function headset(now, dt, frame) {
  if (frame) room.update(frame, renderer.xr.getReferenceSpace()); const head = renderer.xr.getCamera(), hp = new V3().setFromMatrixPosition(head.matrixWorld), fwd = new V3(0, 0, -1).transformDirection(head.matrixWorld); started ||= now; sound.listen(hp, fwd); dim.position.copy(hp); dim.visible = true; dim.material.opacity += (+$('mood').value - dim.material.opacity) * (1 - Math.exp(-dt * 2)); if (!room.scanned) centre.lerp(hp, 1 - Math.exp(-dt));
  if (!placed && now - started > 700 && hp.lengthSq() > 0) { placed = true; centre.copy(hp); const y = Math.max(0.9, hp.y); hangTargets(hp, Math.atan2(-fwd.x, -fwd.z), [[-0.8, 1.6, y - 0.1], [-0.4, 2, y + 0.25], [0, 1.8, y - 0.3], [0.4, 2, y + 0.1], [0.8, 1.6, y - 0.2], [Math.PI, 1.7, y]]); }
  for (const arm of Object.values(arms)) {
    const h = hands[arm.side], other = hands[arm.side === 'left' ? 'right' : 'left'], held = arm.pose.update(now, dt, h?.joints?.wrist); arm.g.visible = held; arm.occ.visible = true; arm.occ.update(h, held, held ? arm.pose : null); arm.dot.visible = false; if (!held) { release(arm, true); arm.worn = false; arm.wheel.visible = arm.wheel.shown = false; continue; }
    place(arm, h?.joints); if (!arm.worn) { arm.worn = true; arm.boot = 0; sound.play('boot', arm.pose.position); }
    const side = new V3().crossVectors(fwd, UP).normalize(), shoulder = hp.clone().addScaledVector(side, arm.side === 'left' ? -0.17 : 0.17); shoulder.y -= 0.22; const want = new V3(0, 0, -1).applyQuaternion(arm.pose.quaternion).multiplyScalar(0.55).add(arm.pose.position.clone().sub(shoulder).normalize().multiplyScalar(0.45)).normalize(); arm.aim.lerp(want, 1 - Math.exp(-dt * 14)).normalize(); if (h?.joints?.wrist?.visible) arm.swing.push(now, h.joints.wrist.position.toArray());
    // Touch the gem with the other hand to open the wheel, then touch a weapon.
    const finger = joint(other, 'index-finger-tip'), gem = arm.g.gemAt(), near = !!finger && finger.distanceTo(gem) < 0.03; if (near && !arm.touch) { arm.wheel.toggle(); sound.play('open', gem); } arm.touch = near || (arm.touch && !!finger && finger.distanceTo(gem) < 0.05); const pick = arm.wheel.update(dt, gem, hp, near ? null : finger, arm.weapon); if (pick >= 0) { choose(arm, pick); arm.wheel.toggle(false); }
    const busy = arm.wheel.shown || (finger && arms[arm.side === 'left' ? 'right' : 'left'].wheel.shown), f = arm.fist.update(now, (n) => { const j = joint(h, n); return j && j.toArray(); }); if (f === 'close' && !busy && arm.aim.dot(fwd) > -0.2) grip(arm); if (f === 'open') release(arm);
    if (!arm.active && !busy && arm.aim.dot(fwd) > 0.4) { const o = arm.g.muzzle(), hit = castFrom(o, arm.aim, 9, 0.12), t = pickTarget(o, arm.aim, hit?.distance ?? 9); if (t || hit) { arm.dot.visible = true; const n = t ? arm.aim.clone().negate() : hit.normal; arm.dot.position.copy(t ? vec(t.at) : hit.point).addScaledVector(n, t ? 0.15 : 0.008); arm.dot.quaternion.setFromUnitVectors(new V3(0, 0, 1), n); arm.dot.rotateZ(clock); arm.dot.scale.setScalar((t ? 1.7 : 1) * Math.max(1, o.distanceTo(arm.dot.position))); } }
  }
}
function clearAll() { for (const a of Object.values(arms)) { release(a, true); a.g.visible = a.occ.visible = a.dot.visible = a.beam.visible = a.mesh.visible = false; a.wheel.shown = a.wheel.visible = false; a.shield.state = 'worn'; a.worn = false; a.pose = new WristPose(); a.fist = new Fist(); } bolts.forEach((b) => scene.remove(b.m)); bolts = []; pulses = []; lines = []; targets.forEach((l) => scene.remove(l.mesh)); targets = []; score = 0; $('score').textContent = ''; }
$('enter').onclick = async () => {
  sound.unlock();
  try { const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor', 'hand-tracking'], optionalFeatures: ['plane-detection', 'mesh-detection'] }); clearAll(); wall.visible = false; demo.occ.skin(null); placed = false; started = 0; dim.material.opacity = 0; session.addEventListener('end', () => { room.clear2(); preview(); say('Welcome back.'); }); await renderer.xr.setSession(session); say('Running in the headset.'); }
  catch (e) { say(`The headset did not start: ${e.message} Check that hand tracking is on in the Quest settings and allowed for this site.`); }
};

/* ---------- on-screen preview, with a pretend hand ---------- */
const demo = arms.right, wall = new THREE.Group(); scene.add(wall); wall.add(new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshStandardMaterial({ color: 0x120b22, roughness: 0.9 })), new THREE.Mesh(new THREE.PlaneGeometry(9, 5), ripple.material)); wall.children.forEach((m, i) => m.position.set(0, 1.5, -2.2 + i * 0.005));
let curl = 0, press = null; const fake = {};
function fakeHand(w, q, c) {
  const set = (n, p, rot, r) => { const j = fake[n] ??= { position: new V3(), quaternion: new THREE.Quaternion(), visible: true }; j.jointRadius = r; j.position.copy(p).applyQuaternion(q).add(w); j.quaternion.copy(q).multiply(rot); }, turn = (a, y = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a, y, 0, 'YXZ')); set('wrist', new V3(), turn(0), 0.022);
  [['index', -0.026, 0.09, 0], ['middle', -0.005, 0.094, 0.004], ['ring', 0.015, 0.088, 0], ['pinky', 0.033, 0.078, -0.012]].forEach(([f, x, z, k]) => { let p = new V3(x * 0.7, -0.002, -0.03), a = 0; set(`${f}-finger-metacarpal`, p, turn(0), 0.011); p = new V3(x, 0, -z); ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].forEach((b, i) => { if (i < 3) a -= c * [1.35, 1.6, 1.0][i] + 0.06; const rot = turn(a); set(`${f}-finger-${b}`, p, rot, [0.0105, 0.0095, 0.0085, 0.0075][i]); p = p.clone().add(new V3(0, 0, -[0.044, 0.027, 0.022, 0][i] - k * 0.6).applyQuaternion(rot)); }); });
  let p = new V3(-0.022, -0.012, -0.028); [['metacarpal', 0.044, 0.75], ['phalanx-proximal', 0.034, 0.55 - c * 0.7], ['phalanx-distal', 0.026, 0.4 - c * 1.4], ['tip', 0, 0.4 - c * 1.4]].forEach(([b, l, y], i) => { const rot = turn(-0.25 - c * 0.35, y); set(`thumb-${b}`, p, rot, [0.013, 0.0115, 0.0105, 0.009][i]); p = p.clone().add(new V3(0, 0, -l).applyQuaternion(rot)); }); return fake;
}
const look = new V3(0, 1.45, -2.2), eased = look.clone();
function drivePreview(now, dt) {
  curl += ((press ? 1 : 0) - curl) * (1 - Math.exp(-dt * 16)); eased.lerp(look, 1 - Math.exp(-dt * 12)); const w = new V3(0.13, 1.2, -0.5), m = new THREE.Matrix4().lookAt(w, eased, UP), q = new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.25))); fakeHand(w, q, curl); demo.pose.update(now, dt, fake.wrist); demo.g.visible = true; place(demo, fake); demo.occ.visible = true; demo.occ.update({ joints: fake }, true, demo.pose); demo.aim.copy(eased).sub(demo.g.muzzle()).normalize();
}
function preview() { clearAll(); wall.visible = true; dim.visible = false; demo.occ.skin(0x5a4a78); demo.boot = 0; centre.set(0, 1.4, 0); camera.position.set(0, 1.42, 0); camera.lookAt(0, 1.36, -1); sound.listen(new V3(0, 1.4, 0), new V3(0, 0, -1)); hangTargets(new V3(), 0, [[0.32, 1.5, 1.66], [0, 1.75, 1.78], [-0.32, 1.5, 1.62]]); resize(); }
const cv = renderer.domElement, aimAt = (e) => { const r = cv.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); for (const l of targets) if (!l.away && ray.ray.distanceToPoint(vec(l.at)) < 0.13) { look.set(...l.at); return; } ray.ray.intersectPlane(new THREE.Plane(new V3(0, 0, 1), 2.2), look); };
cv.onpointermove = (e) => { if (!renderer.xr.isPresenting) aimAt(e); }; cv.onpointerdown = (e) => { if (renderer.xr.isPresenting) return; sound.unlock(); aimAt(e); eased.copy(look); demo.aim.copy(eased).sub(demo.g.muzzle()).normalize(); cv.setPointerCapture(e.pointerId); press = true; grip(demo); }; cv.onpointerup = cv.onpointercancel = () => { if (!press) return; press = null; demo.swing = new Swing(); release(demo); };
function resize() { if (renderer.xr.isPresenting) return; const { clientWidth: w, clientHeight: h } = $('stage'); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 54 : 44; camera.updateProjectionMatrix(); } new ResizeObserver(resize).observe($('stage'));

/* ---------- page ---------- */
for (const side of ['left', 'right']) { const el = $('w-' + side); el.replaceChildren(...WEAPONS.map((w) => new Option(w.name, w.id))); const saved = WEAPONS.findIndex((w) => w.id === prefs.get('weapon-' + side, side === 'right' ? 'shield' : 'bolt')); choose(arms[side], Math.max(0, saved), true); el.onchange = () => { sound.unlock(); choose(arms[side], WEAPONS.findIndex((w) => w.id === el.value), side === 'left'); tryTip(); }; }
const tryTip = () => { $('tip').textContent = weaponOf(demo).tip; document.querySelectorAll('[data-w]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.w === weaponOf(demo).id)); };
$('pick').replaceChildren(...WEAPONS.map((w, i) => { const b = document.createElement('button'); b.dataset.w = w.id; b.textContent = w.name; b.style.setProperty('--c', '#' + new THREE.Color(w.color).getHexString()); b.onclick = () => { sound.unlock(); choose(demo, i); tryTip(); }; return b; })); tryTip();
for (const [id, d] of [['mood', '0.65'], ['size', '1']]) { $(id).value = prefs.get(id, d); } const resizeArms = () => { for (const a of Object.values(arms)) a.g.size = +$('size').value; }; resizeArms(); $('mood').onchange = () => prefs.set('mood', $('mood').value); $('size').onchange = () => { prefs.set('size', $('size').value); resizeArms(); };
let last = 0; preview(); renderer.setAnimationLoop((time, frame) => { const dt = Math.min(0.033, (time - last) / 1000 || 0.016), now = performance.now(); last = time; if (renderer.xr.isPresenting) headset(now, dt, frame); else drivePreview(now, dt); simulate(dt); renderer.render(scene, camera); });
const ar = await navigator.xr?.isSessionSupported('immersive-ar').catch(() => false); $('enter').disabled = !ar; say(ar ? 'Ready.' : 'This is a preview. Open this page in the Quest browser to wear them.');
if (new URLSearchParams(location.search).has('debug')) window.app = { arms, hands, room, V3, choose, WEAPONS, get targets() { return targets; }, get bolts() { return bolts; }, get score() { return score; }, renderer };
