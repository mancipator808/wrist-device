import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildLauncher } from './launcher.js';
import { buildLoomlight, buildTincan } from './designs.js';
import { FireGesture } from './gesture.js';
import { Line, Lantern } from './rope.js';
import { LineBatch, Patches, lanternMesh, gripPoints } from './scenery.js';
import { buildGlasswire, crystal, Ripple, CRYSTAL_COLORS, PINK, LIME, VIOLET } from './neon.js';
import { Fx, sound } from './fx.js';
import { Magazine, Loader, SHOTS } from './reload.js';
import { Belt, Shells } from './cartridges.js';
import { Occluder, WristPose } from './hands.js';
import { Room } from './room.js';

const $ = (id) => document.getElementById(id), say = (t) => { $('status').textContent = t; };
const prefs = { get(k, d) { try { return JSON.parse(localStorage.getItem('bobbinjack-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('bobbinjack-' + k, JSON.stringify(v)); } catch { /* fine without it */ } } };
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0, 0);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); $('stage').prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.01, 30), pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(0.5, 2, 1); scene.add(sun);
const DESIGNS = { glasswire: buildGlasswire, bobbinjack: buildLauncher, loomlight: buildLoomlight, tincan: buildTincan }; let model, glow = 0xff7a1f, neon = true; const V3 = THREE.Vector3, room = new Room(), batch = new LineBatch(), patches = new Patches(), fx = new Fx(); scene.add(room, batch, patches, fx);
const cartridge = () => { const g = new THREE.Group().add(model.getObjectByName('cartridge').clone(true)); g.children[0].position.set(0, 0, 0); g.children[0].visible = true; return g; };
// Darkens the real room a little so the glow stands out.
const dim = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false })); dim.renderOrder = -20; dim.visible = false; scene.add(dim);
const FIT = { p: [0, 0.002, 0.045], q: [0, 0, 0, 1] }, one = new V3(1, 1, 1);

const ripple = new Ripple(); let belt; const arms = {}, shells = new Shells(cartridge, (at) => sound.play('clink', at)); scene.add(shells);
for (const side of ['left', 'right']) {
  const mount = new THREE.Group(); mount.visible = false; scene.add(mount);
  const occ = new Occluder(); occ.visible = false; scene.add(occ);
  const dot = new THREE.Mesh(new THREE.RingGeometry(0.011, 0.016, 28), new THREE.MeshBasicMaterial({ color: 0xe8792a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); dot.visible = false; scene.add(dot);
  arms[side] = { side, mount, occ, dot, boot: 1, tick: 0, flip: side === 'left' ? -1 : 1, mag: new Magazine(), loader: new Loader(), carry3: null, slide: 0, warn: 0, was: null, pose: new WristPose(), gesture: new FireGesture(), aim: new V3(0, 0, -1), line: null, kick: 0, spin: 0, silkLeft: 1, fit: prefs.get('fit-' + side, FIT), carry: null };
}
// Puts the chosen design on both wrists, with matching spares on the belt.
function dress(name) {
  const build = DESIGNS[name] ?? DESIGNS.bobbinjack; model = build(); glow = model.userData.glow ?? 0xff7a1f;
  for (const arm of Object.values(arms)) {
    if (arm.body) arm.mount.remove(arm.body); const body = build(), part = (n) => body.getObjectByName(n); arm.mount.add(body); part('lamp').material = part('lamp').material.clone();
    Object.assign(arm, { body, spool: part('spool'), silk: part('silk'), nozzle: part('nozzle'), nozzleZ: part('nozzle').position.z, muzzle: part('muzzle'), needle: part('needle'), lamp: part('lamp').material, bottle: part('cartridge'), home: part('cartridge').position.clone(), boot: 0 });
    if (arm.carry3) { scene.remove(arm.carry3); arm.carry3 = null; }
  }
  if (belt) scene.remove(belt); belt = new Belt(cartridge, glow, neon); scene.add(belt);
}
let lanterns = [], lines = [], fitting = false, clock = 0; const hands = {};
const COLORS = [0xf2704f, 0xf6c445, 0x2fa7a0, 0xf59ab0, 0xf6c445, 0xf2704f];
function hangLanterns(centre, yaw, spots) {
  lanterns.forEach((l) => scene.remove(l.mesh)); const colors = neon ? CRYSTAL_COLORS : COLORS;
  lanterns = spots.map(([a, d, h], i) => { const l = new Lantern([centre.x - Math.sin(yaw + a) * d, h, centre.z - Math.cos(yaw + a) * d]); l.color = colors[i % 6]; l.away = 0; l.size = 0; l.mesh = neon ? crystal(l.color, i) : lanternMesh(l.color); scene.add(l.mesh); return l; });
}

function findHit(origin, dir) {
  let best = room.hit(origin, dir), target = null;
  for (const l of lanterns) { if (l.away) continue; const to = new V3(...l.at).sub(origin), along = to.dot(dir), off = Math.sqrt(Math.max(0, to.lengthSq() - along * along)); if (along > 0.1 && off < 0.13 + along * 0.02 && (!best || along < best.distance)) { best = { distance: along, point: new V3(...l.at), normal: dir.clone().negate() }; target = l; } }
  return best && { point: best.point.toArray(), normal: best.normal, target };
}
const muzzleAt = (arm) => { arm.mount.updateMatrixWorld(true); return arm.muzzle.getWorldPosition(new V3()); };
function fire(arm, dir) {
  const o = muzzleAt(arm); if (arm.loader.held) return; if (!arm.mag.fire()) { arm.warn = 1; sound.play('dry', o); return; } arm.line?.release();
  arm.line = new Line(o.toArray(), dir.toArray(), findHit(o, dir)); arm.line.arm = arm; arm.line.floor = true; lines.push(arm.line); arm.kick = 1; sound.play('fire', o);
  fx.burst(o, dir, 26, { speed: 2.4, spread: 0.45, life: 0.28, color: glow }); fx.burst(o, dir, 8, { speed: 0.5, spread: 0.6, color: 0xbfd4e0, size: 0.009, life: 0.5, fall: -0.3 }); fx.ring(o, dir, 0.07, glow, 0.22); fx.flash(o, glow, 2.5);
  if (lines.length > 14) lines.shift();
}
function release(arm) { if (arm.line) { if (arm.line.hit?.target) arm.line.grip = null; arm.line.release(); arm.line = null; sound.play('release', muzzleAt(arm)); } }
// Cartridges: slot position in the room, popping one out, and clicking one in.
const slotAt = (arm) => { arm.mount.updateMatrixWorld(true); return arm.body.localToWorld(arm.home.clone()); };
function eject(arm) {
  const at = slotAt(arm), q = arm.mount.getWorldQuaternion(new THREE.Quaternion()), out = new V3(-0.8 * arm.flip, 0.75, 0.2).applyQuaternion(q); if (arm.mag.loaded) arm.mag.take();
  shells.toss(at, q, out.multiplyScalar(1.1)); sound.play('eject', at); fx.burst(at, out.clone().normalize(), 16, { speed: 0.6, spread: 0.6, color: 0xbfd4e0, size: 0.007, life: 0.45, fall: -0.2 });
}
function loaded(arm) { const at = slotAt(arm); arm.slide = 1; arm.warn = 0; arm.kick = 0.5; sound.play('insert', at); fx.burst(at, new V3(0, 0.6, 0), 22, { speed: 1, spread: 0.8 }); fx.ring(at, new V3(0, 1, 0).applyQuaternion(arm.mount.quaternion), 0.07, glow, 0.3); fx.flash(at, glow, 1.5); }
function handleCartridges(arm, index, thumb, other) {
  const L = arm.loader, slot = other.mount.visible ? { at: slotAt(other).toArray(), mag: other.mag } : null, e = L.update(index?.toArray(), thumb?.toArray(), belt.spares(), slot);
  if (e === 'grab') { belt.take(L.from); sound.play('grab', index); } if (e === 'pull') sound.play('eject', index);
  if (e === 'insert') { if (L.swapped) shells.toss(slotAt(other), other.mount.quaternion, new V3(-0.7 * other.flip, 0.8, 0.2).applyQuaternion(other.mount.quaternion)); loaded(other); }
  if (e === 'drop') shells.toss(arm.carry3.position, arm.carry3.quaternion, new V3(0, -0.2, 0), 1.6);
  if (!arm.carry3) { arm.carry3 = cartridge(); arm.carry3.scale.setScalar(1.6); scene.add(arm.carry3); } arm.carry3.visible = !!L.held;
  if (L.held && L.at) { arm.carry3.position.set(...L.at); const near = slot ? THREE.MathUtils.clamp(1.6 - new V3(...L.at).distanceTo(new V3(...slot.at)) / 0.1, 0, 1) : 0; arm.carry3.quaternion.copy(hands[arm.side]?.joints.wrist.quaternion ?? arm.carry3.quaternion).slerp(other.mount.quaternion, near); }
}
let combo = 0, lastBurst = -9, popAt = 0.38;
// Reeled all the way in: the lantern bursts, and quick catches climb the scale.
function burstLantern(l, arm) {
  const at = new V3(...l.at), up = new V3(0, 0.35, 0); combo = clock - lastBurst < 6 ? combo + 1 : 0; lastBurst = clock; sound.play('burst', at, combo);
  fx.burst(at, up, 70, { speed: 1.5, spread: 1, color: l.color, size: 0.011, life: 1.1, fall: 1.2, drag: 2.6 }); fx.burst(at, up, 40, { speed: 2.8, spread: 1, color: 0xffd9a0, life: 0.5 });
  fx.ring(at, at.clone().sub(muzzleAt(arm)).normalize(), 0.42 + combo * 0.05, l.color, 0.5); fx.flash(at, l.color, 5); l.away = 2.6; ripple.hit(at, l.color); release(arm);
}
function snapLine(arm) { const o = muzzleAt(arm), line = arm.line, e = new V3(...line.end); sound.play('snap', o); fx.burst(e, line.hit.normal, 30, { speed: 1.8, spread: 0.8 }); fx.burst(o, new V3(0, 0.4, 0), 14, { speed: 1.2, spread: 0.8 }); line.dropped = true; release(arm); }

function simulate(dt) {
  clock += dt;
  for (const line of lines) {
    const hand = line.held ? muzzleAt(line.arm).toArray() : null, target = line.hit?.target;
    if (target && !line.held && line.state === 'set') line.dropped = true;   // letting go frees the lantern
    const event = line.update(dt, hand ?? line.p[0], target ? target.at : null);
    line.vib = (line.vib || 0) * Math.exp(-dt * 5);
    if (event === 'stick') { const at = new V3(...line.end), n = line.hit.normal; line.vib = 1; line.grip = target ? gripPoints(n, 0.085, 0.045) : gripPoints(n, 0.11); fx.burst(at, n, 34, { speed: 1.6, spread: 0.9 }); fx.ring(at, n, target ? 0.24 : 0.32, 0xffc890); fx.flash(at.clone().addScaledVector(n, 0.1), 0xffb070, 2);
      if (target) { sound.play('snag', at); target.glow = 1; } else { sound.play('stick', at); ripple.hit(at, lines.length % 2 ? PINK : LIME); patches.add2(line.end, line.hit.normal, line.held ? 0.2 : 0.32); } }
    if (event === 'miss') line.dropped = true;
  }
  lines = lines.filter((l) => !l.done);
  for (const l of lanterns) {
    if (l.away) { l.away = Math.max(0, l.away - dt); l.size = 0; l.mesh.visible = false; if (!l.away) { l.p = [...l.home]; l.v = [0, 0, 0]; l.free = 0; } else continue; }
    l.mesh.visible = true; l.size += (1 - l.size) * (1 - Math.exp(-dt * 6)); const line = lines.find((x) => x.held && x.state === 'set' && x.hit?.target === l);
    l.update(dt, line && { hand: muzzleAt(line.arm).toArray(), rest: line.rest }); if (line && line.reel) line.rest = Math.max(0.3, line.rest - line.reel * dt);
    if (line) { const d = new V3(...l.p).distanceTo(muzzleAt(line.arm)); line.pull = Math.min(1, Math.max(0, d - line.rest) * 7 + Math.hypot(...l.v) * 0.18); if (d < popAt) { burstLantern(l, line.arm); continue; } line.rest = Math.max(0.3, Math.min(line.rest, d + 0.02)); }   // slack is taken up
    l.glow = Math.max(line ? 1 : 0, (l.glow || 0) * Math.exp(-dt * 3)); l.mesh.children[0].material.emissiveIntensity = (neon ? 0.08 : 0.42) + 0.06 * Math.sin(l.t * 5) + l.glow * 0.7; l.mesh.scale.setScalar(l.size); if (Math.hypot(...l.v) > 1.2) fx.burst(l.mesh.position, new V3(), 1, { speed: 0.25, spread: 1, color: l.color, size: 0.006, life: 0.7, fall: 0.4 });
    l.mesh.position.set(...l.at); l.mesh.rotation.set(l.v[2] * 0.25, l.t * 0.2, -l.v[0] * 0.25);
  }
  for (const arm of Object.values(arms)) {
    const line = arm.line; let pull = 0;
    if (line?.state === 'set' && line.hit) {
      if (line.hit.target) pull = line.pull || 0; else { const d = muzzleAt(arm).distanceTo(new V3(...line.end)); line.slack = Math.min(line.slack ?? d, d + 0.02); pull = Math.min(1, Math.max(0, d - line.slack) / 0.4); if (pull >= 1) { snapLine(arm); pull = 0; } }
      line.tension = (line.tension || 0) + (pull - (line.tension || 0)) * (1 - Math.exp(-dt * 16)); line.vib = Math.max(line.vib || 0, line.tension * 0.35);
    }
    sound.tension(arm.side, pull);
    arm.boot = Math.min(1, arm.boot + dt / 0.9); const b = arm.boot, pop = b >= 1 ? 1 : 1 - (1 - b) ** 3 * Math.cos(b * 9); arm.body.scale.set(arm.flip, 1, 1).multiplyScalar(Math.max(0.01, pop)); if (b < 1) arm.spin += dt * 40 * (1 - b);
    arm.lamp.emissiveIntensity = 0.5 + 1.3 * arm.silkLeft + arm.kick * 7 + pull * 5 + (1 - b) * 6 * Math.abs(Math.sin(b * 12)); const click = Math.floor(arm.spin / 1.1); if (click !== arm.tick) { arm.tick = click; if (arm.mount.visible) sound.play('click', arm.mount.position); }
    arm.kick *= Math.exp(-dt * 11); const flying = arm.line?.state === 'flying'; arm.spin += (flying ? 45 : arm.slide > 0.02 ? -30 : 0) * dt; arm.spool.rotation.x = -arm.spin;
    if (arm.mag.loaded && arm.mag.shots < 1 && !arm.line && arm.mount.visible) { arm.spent = (arm.spent || 0) + dt; if (arm.spent > 0.25) { eject(arm); arm.spent = 0; } }
    arm.silkLeft += (arm.mag.shots / SHOTS - arm.silkLeft) * (1 - Math.exp(-dt * 6)); arm.bottle.visible = arm.mag.loaded; arm.slide *= Math.exp(-dt * 13); arm.bottle.position.copy(arm.home); arm.bottle.position.x -= arm.slide * 0.022; arm.bottle.position.y += arm.slide * 0.008;
    arm.warn *= Math.exp(-dt * 4); arm.lamp.emissive.set(arm.mag.empty ? 0xff2a18 : glow); if (arm.mag.empty) arm.lamp.emissiveIntensity = 1.2 + 1.2 * Math.sin(clock * 5) + arm.warn * 5; const s = 0.55 + 0.45 * arm.silkLeft; arm.silk.scale.set(1, s, s); arm.nozzle.position.z = arm.nozzleZ + arm.kick * 0.005;   // recoil
    arm.needle.rotation.y += ((b < 0.6 ? -2.2 : 2.2 - 4.4 * arm.silkLeft) - arm.needle.rotation.y) * (1 - Math.exp(-dt * 8));   // gauge shows line left
  }
  ripple.animate(dt); patches.animate(dt); fx.animate(dt); shells.animate(dt); belt.animate(dt, clock, Object.values(arms).some((a) => a.mount.visible && a.mag.empty)); batch.draw(lines, clock);
}

/* ---------- headset ---------- */
for (const i of [0, 1]) { const h = renderer.xr.getHand(i); scene.add(h); h.addEventListener('connected', (e) => { if (e.data.hand) hands[e.data.handedness] = h; }); h.addEventListener('disconnected', () => { for (const k in hands) if (hands[k] === h) delete hands[k]; }); }
const joint = (h, n) => { const j = h?.joints?.[n]; return j?.visible && h.joints.wrist?.visible ? j.position : null; };
const M = () => new THREE.Matrix4(), wearing = (s) => { const w = $('wrist').value; return w === 'both' || w === s; };
function carryMount(arm, wristM, other) {
  const i = joint(other, 'index-finger-tip'), t = joint(other, 'thumb-tip'); const gap = i && t ? i.distanceTo(t) : 1;
  if (gap > (arm.carry ? 0.035 : 0.02)) { if (arm.carry) { prefs.set('fit-' + arm.side, arm.fit); arm.carry = null; } return; }
  const hm = M().compose(i.clone().lerp(t, 0.5), other.joints.wrist.quaternion, one); if (!arm.carry) { if (i.distanceTo(arm.mount.position) > 0.1) return; arm.carry = hm.clone().invert().multiply(M().compose(arm.mount.position, arm.mount.quaternion, one)); }
  const p = new V3(), q = new THREE.Quaternion(); wristM.clone().invert().multiply(hm).multiply(arm.carry).decompose(p, q, new V3()); arm.fit = { p: p.toArray(), q: q.toArray() };
}
let placed = false, started = 0;
function headset(now, dt, frame) {
  if (frame) room.update(frame, renderer.xr.getReferenceSpace());
  const head = renderer.xr.getCamera(), hp = new V3().setFromMatrixPosition(head.matrixWorld), fwd = new V3(0, 0, -1).transformDirection(head.matrixWorld); started ||= now; sound.listen(hp, fwd); dim.position.copy(hp); dim.visible = true; dim.material.opacity += ((fitting ? 0 : +$('mood').value) - dim.material.opacity) * (1 - Math.exp(-dt * 2));
  if (!placed && !fitting && now - started > 700 && hp.lengthSq() > 0) { placed = true; const y = Math.max(0.9, hp.y); hangLanterns(hp, Math.atan2(-fwd.x, -fwd.z), [[-0.75, 1.7, y - 0.1], [-0.35, 2.1, y + 0.25], [0, 1.8, y - 0.35], [0.35, 2.1, y + 0.1], [0.75, 1.7, y - 0.2]]); }
  belt.visible = !fitting; belt.follow(dt, hp, fwd); if (!fitting) for (const arm of Object.values(arms)) handleCartridges(arm, joint(hands[arm.side], 'index-finger-tip'), joint(hands[arm.side], 'thumb-tip'), arms[arm.side === 'left' ? 'right' : 'left']);
  for (const arm of Object.values(arms)) {
    const h = hands[arm.side], on = wearing(arm.side), held = arm.pose.update(now, dt, h?.joints?.wrist) && on; arm.mount.visible = held; arm.occ.visible = true; arm.occ.update(h, held, held ? arm.pose : null); arm.dot.visible = false;
    if (!held) { release(arm); arm.was = null; continue; }
    if (!arm.was) { arm.was = true; arm.boot = 0; sound.play('boot', arm.pose.position); }
    const wm = M().compose(arm.pose.position, arm.pose.quaternion, one); if (fitting) carryMount(arm, wm, hands[arm.side === 'left' ? 'right' : 'left']);
    wm.clone().multiply(M().compose(new V3(...arm.fit.p), new THREE.Quaternion(...arm.fit.q), one)).decompose(arm.mount.position, arm.mount.quaternion, arm.mount.scale); if (fitting) continue;
    // Aim is mostly the way the hand points, steadied by the line from shoulder to wrist.
    const side = new V3().crossVectors(fwd, new V3(0, 1, 0)).normalize(), shoulder = hp.clone().addScaledVector(side, arm.side === 'left' ? -0.17 : 0.17); shoulder.y -= 0.22;
    const want = new V3(0, 0, -1).applyQuaternion(arm.pose.quaternion).multiplyScalar(0.55).add(arm.pose.position.clone().sub(shoulder).normalize().multiplyScalar(0.45)).normalize(); arm.aim.lerp(want, 1 - Math.exp(-dt * 14)).normalize();
    const g = arm.gesture.update(now, (n) => { const j = joint(h, n); return j && j.toArray(); }); if (g === 'fire') fire(arm, arm.aim.clone()); if (g === 'release') release(arm);
    if (arm.gesture.ready && !arm.line && arm.aim.dot(fwd) > 0.4) { const o = muzzleAt(arm), hit = findHit(o, arm.aim); if (hit) { arm.dot.visible = true; arm.dot.position.set(...hit.point).addScaledVector(hit.normal, hit.target ? 0.13 : 0.006); arm.dot.quaternion.setFromUnitVectors(new V3(0, 0, 1), hit.normal); arm.dot.material.color.set(hit.target ? 0xffffff : 0xe8792a); arm.dot.scale.setScalar((hit.target ? 1.5 + 0.2 * Math.sin(clock * 9) : 1) * Math.max(1, o.distanceTo(arm.dot.position))); } }
  }
}
async function start(fit) {
  sound.unlock(); fitting = fit;
  try {
    const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor', 'hand-tracking'], optionalFeatures: ['plane-detection', 'mesh-detection'] });
    stopPreview(); popAt = 0.38; dim.material.opacity = 0; for (const a of Object.values(arms)) { a.was = null; a.mag.insert(SHOTS); } belt.reset(); placed = false; started = 0; session.addEventListener('end', () => { room.clear2(); preview(); say('Welcome back.'); }); await renderer.xr.setSession(session); say(fit ? 'Pinch a launcher with your other hand to move it.' : 'Running in the headset.');
  } catch (e) { say(`The headset did not start: ${e.message} Check that hand tracking is on in the Quest settings and allowed for this site.`); }
}
$('enter').onclick = () => start(false); $('fit').onclick = () => start(true); $('resetfit').onclick = () => { for (const a of Object.values(arms)) { a.fit = FIT; prefs.set('fit-' + a.side, FIT); } say('Fit reset.'); };
const demo = arms.right, wall = new THREE.Group(); scene.add(wall);
wall.add(new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshStandardMaterial({ color: 0x39434a, roughness: 1 }))); wall.children[0].position.set(0, 1.5, -2.2);
const wallPlain = wall.children[0].material, wallNeon = new THREE.MeshStandardMaterial({ color: 0x120b22, roughness: 0.9 }), lattice = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), ripple.material); lattice.position.set(0, 1.5, -2.195); wall.add(lattice);
const arm3 = new THREE.Mesh(new THREE.CapsuleGeometry(1, 6, 12, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9b8a4, roughness: 0.95 })); arm3.scale.set(0.0302, 0.0238, 0.03); arm3.position.z = 0.05;
// Neon turns webs, targets, belt and room into light; Classic is silk and paper lanterns.
function setLook(name) {
  neon = name !== 'classic'; document.body.dataset.look = neon ? 'neon' : 'classic'; batch.neon = patches.neon = neon; batch.base.set(neon ? PINK : 0xf2f7ff); batch.pulse.set(neon ? 0xf4ffd0 : 0xffffff); batch.hot.set(neon ? LIME : 0xff8a2b); patches.color = neon ? 0xff5fa6 : 0xf6fbff; room.paint(neon ? ripple.material : null); wall.children[0].material = neon ? wallNeon : wallPlain; wall.children[1].visible = neon;
  arm3.material.color.set(neon ? 0x1a1230 : 0xc9b8a4);
}
$('look').value = prefs.get('look', 'neon'); setLook($('look').value);
$('look').onchange = () => { if (renderer.xr.isPresenting) return; prefs.set('look', $('look').value); setLook($('look').value); dress($('design').value); preview(); };
const chosen = prefs.get('design2', 'glasswire'); $('design').value = DESIGNS[chosen] ? chosen : 'glasswire'; dress($('design').value);
$('design').onchange = () => { if (renderer.xr.isPresenting) return; prefs.set('design2', $('design').value); lines = []; for (const a of Object.values(arms)) { a.line = null; a.mag.insert(SHOTS); } dress($('design').value); };
$('mood').value = prefs.get('mood2', '0.65'); $('mood').onchange = () => prefs.set('mood2', $('mood').value);
$('wrist').value = prefs.get('wrist', 'both'); $('wrist').onchange = () => prefs.set('wrist', $('wrist').value);

/* ---------- on-screen preview ---------- */
let down = false;
function preview() {
  popAt = 0.72; dim.visible = false; sound.listen(new V3(0, 1.4, 0), new V3(0, 0, -1)); demo.boot = 0; lines = []; for (const a of Object.values(arms)) { a.line = null; a.mount.visible = a === demo; a.occ.visible = a.dot.visible = false; a.mag.insert(SHOTS); a.loader.held = null; if (a.carry3) a.carry3.visible = false; } belt.visible = false;
  wall.visible = true; demo.mount.add(arm3); demo.mount.position.set(0.1, 1.16, -0.45); demo.mount.quaternion.setFromEuler(new THREE.Euler(0.12, 0.22, 0)); camera.position.set(0, 1.4, 0); camera.lookAt(0, 1.33, -1);
  hangLanterns(new V3(0, 0, 0), 0, [[0.32, 1.5, 1.62], [-0.02, 1.7, 1.75], [-0.3, 1.45, 1.5]]); resize();
}
function stopPreview() { release(demo); lines = []; wall.visible = false; demo.mount.remove(arm3); demo.mount.visible = false; lanterns.forEach((l) => scene.remove(l.mesh)); lanterns = []; }
function shootAt(x, y) {
  const r = renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera); let to = ray.ray.intersectPlane(new THREE.Plane(new V3(0, 0, 1), 2.2), new V3()); if (!to) return;
  for (const l of lanterns) if (!l.away && ray.ray.distanceToPoint(new V3(...l.at)) < 0.12) to = new V3(...l.at);
  demo.mount.lookAt(demo.mount.position.clone().multiplyScalar(2).sub(to)); const o = muzzleAt(demo), dir = to.clone().sub(o).normalize(), saved = room.hit; room.hit = () => { const t = (-2.2 - o.z) / dir.z; return { distance: t, point: o.clone().addScaledVector(dir, t), normal: new V3(0, 0, 1) }; }; fire(demo, dir); room.hit = saved; if (demo.line) demo.line.reel = 1.1;
}
const cv = renderer.domElement; cv.onpointerdown = (e) => { if (renderer.xr.isPresenting) return; sound.unlock(); down = true; cv.setPointerCapture(e.pointerId); shootAt(e.clientX, e.clientY); }; cv.onpointerup = cv.onpointercancel = () => { if (down) release(demo); down = false; };
$('reload').onclick = () => { sound.unlock(); if (renderer.xr.isPresenting) return; release(demo); if (demo.mag.loaded) eject(demo); demo.spent = 0; setTimeout(() => { if (!renderer.xr.isPresenting) { demo.mag.insert(SHOTS); loaded(demo); } }, 550); };
$('shoot').onclick = () => { sound.unlock(); const r = cv.getBoundingClientRect(), up = lanterns.filter((l) => !l.away), v = new V3(...(up[(Math.random() * up.length) | 0] ?? { at: [0, 1.7, -2] }).at).project(camera); shootAt(r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height); setTimeout(() => release(demo), 1500); };
function resize() { if (renderer.xr.isPresenting) return; const { clientWidth: w, clientHeight: h } = $('stage'); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 56 : 44; camera.updateProjectionMatrix(); } new ResizeObserver(resize).observe($('stage'));

let last = 0; renderer.setAnimationLoop((time, frame) => { const dt = Math.min(0.033, (time - last) / 1000 || 0.016); last = time; if (renderer.xr.isPresenting) headset(performance.now(), dt, frame); simulate(dt); renderer.render(scene, camera); });
preview(); const ar = await navigator.xr?.isSessionSupported('immersive-ar').catch(() => false); $('enter').disabled = $('fit').disabled = !ar; say(ar ? 'Ready.' : 'This is a preview. Open this page in the Quest browser to wear it.');
if (new URLSearchParams(location.search).has('debug')) window.app = { get belt() { return belt; }, shells, V3, arms, hands, room, get lines() { return lines; }, get lanterns() { return lanterns; }, renderer };
