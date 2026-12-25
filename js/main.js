import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildLauncher } from './launcher.js';
import { FireGesture } from './gesture.js';
import { Line, Lantern } from './rope.js';
import { LineBatch, Patches, lanternMesh, sound } from './scenery.js';
import { Occluder, WristPose } from './hands.js';
import { Room } from './room.js';

const $ = (id) => document.getElementById(id), say = (t) => { $('status').textContent = t; };
const prefs = { get(k, d) { try { return JSON.parse(localStorage.getItem('dewline-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('dewline-' + k, JSON.stringify(v)); } catch { /* fine without it */ } } };
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0, 0);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); $('stage').prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.01, 30), pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(0.5, 2, 1); scene.add(sun);
const V3 = THREE.Vector3, room = new Room(), batch = new LineBatch(), patches = new Patches(); scene.add(room, batch, patches);
const FIT = { p: [0, 0.002, 0.045], q: [0, 0, 0, 1] }, one = new V3(1, 1, 1);

const model = buildLauncher(), arms = {};
for (const side of ['left', 'right']) {
  const mount = new THREE.Group(), launcher = side === 'left' ? model : model.clone(true); mount.add(launcher); mount.visible = false; scene.add(mount);
  const occ = new Occluder(); occ.visible = false; scene.add(occ);
  const dot = new THREE.Mesh(new THREE.RingGeometry(0.011, 0.016, 28), new THREE.MeshBasicMaterial({ color: 0xf2704f, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); dot.visible = false; scene.add(dot);
  arms[side] = { side, mount, occ, dot, spool: launcher.getObjectByName('spool'), silk: launcher.getObjectByName('silk'), nozzle: launcher.getObjectByName('nozzle'), muzzle: launcher.getObjectByName('muzzle'), pose: new WristPose(), gesture: new FireGesture(), aim: new V3(0, 0, -1), line: null, kick: 0, spin: 0, silkLeft: 1, fit: prefs.get('fit-' + side, FIT), carry: null };
}
let lanterns = [], lines = [], fitting = false, clock = 0; const hands = {};
const COLORS = [0xf2704f, 0xf6c445, 0x2fa7a0, 0xf59ab0, 0xf6c445, 0xf2704f];
function hangLanterns(centre, yaw, spots) {
  lanterns.forEach((l) => scene.remove(l.mesh));
  lanterns = spots.map(([a, d, h], i) => { const l = new Lantern([centre.x - Math.sin(yaw + a) * d, h, centre.z - Math.cos(yaw + a) * d]); l.mesh = lanternMesh(COLORS[i % 6]); scene.add(l.mesh); return l; });
}

function findHit(origin, dir) {
  let best = room.hit(origin, dir), target = null;
  for (const l of lanterns) { const to = new V3(...l.at).sub(origin), along = to.dot(dir), off = Math.sqrt(Math.max(0, to.lengthSq() - along * along)); if (along > 0.1 && off < 0.13 + along * 0.02 && (!best || along < best.distance)) { best = { distance: along, point: new V3(...l.at), normal: dir.clone().negate() }; target = l; } }
  return best && { point: best.point.toArray(), normal: best.normal, target };
}
const muzzleAt = (arm) => { arm.mount.updateMatrixWorld(true); return arm.muzzle.getWorldPosition(new V3()); };
function fire(arm, dir) {
  if (arm.silkLeft < 0.12) return; const o = muzzleAt(arm); arm.line?.release();
  arm.line = new Line(o.toArray(), dir.toArray(), findHit(o, dir)); arm.line.arm = arm; arm.line.floor = true; lines.push(arm.line); arm.kick = 1; arm.silkLeft = Math.max(0.05, arm.silkLeft - 0.13); sound.play('fire');
  if (lines.length > 14) lines.shift();
}
function release(arm) { if (arm.line) { arm.line.release(); arm.line = null; sound.play('release'); } }

function simulate(dt) {
  clock += dt;
  for (const line of lines) {
    const hand = line.held ? muzzleAt(line.arm).toArray() : null, target = line.hit?.target;
    if (target && !line.held && line.state === 'set') line.dropped = true;   // letting go frees the lantern
    const event = line.update(dt, hand ?? line.p[0], target ? target.at : null);
    if (event === 'stick') { if (target) sound.play('snag'); else { sound.play('stick'); patches.add2(line.end, line.hit.normal, line.held ? 0.11 : 0.24); } }
    if (event === 'miss') line.dropped = true;
  }
  lines = lines.filter((l) => !l.done);
  for (const l of lanterns) {
    const line = lines.find((x) => x.held && x.state === 'set' && x.hit?.target === l);
    l.update(dt, line && { hand: muzzleAt(line.arm).toArray(), rest: line.rest }); if (line && line.reel) line.rest = Math.max(0.3, line.rest - line.reel * dt);
    if (line) { const d = new V3(...l.p).distanceTo(muzzleAt(line.arm)); line.rest = Math.max(0.3, Math.min(line.rest, d + 0.02)); }   // slack is taken up
    l.mesh.position.set(...l.at); l.mesh.rotation.set(l.v[2] * 0.25, l.t * 0.2, -l.v[0] * 0.25);
  }
  for (const arm of Object.values(arms)) {
    arm.kick *= Math.exp(-dt * 11); const flying = arm.line?.state === 'flying'; arm.spin += (flying ? 45 : arm.silkLeft < 1 && !arm.line ? -6 : 0) * dt; arm.spool.rotation.x = -arm.spin;
    if (!arm.line) arm.silkLeft = Math.min(1, arm.silkLeft + dt * 0.3); const s = 0.55 + 0.45 * arm.silkLeft; arm.silk.scale.set(s, s, 1).setZ(1); arm.silk.scale.set(1, s, s); arm.nozzle.scale.setScalar(1 + arm.kick * 0.28); arm.nozzle.position.z = -0.0205 + arm.kick * 0.004;
  }
  patches.animate(dt); batch.draw(lines);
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
  const head = renderer.xr.getCamera(), hp = new V3().setFromMatrixPosition(head.matrixWorld), fwd = new V3(0, 0, -1).transformDirection(head.matrixWorld); started ||= now;
  if (!placed && !fitting && now - started > 700 && hp.lengthSq() > 0) { placed = true; const y = Math.max(0.9, hp.y); hangLanterns(hp, Math.atan2(-fwd.x, -fwd.z), [[-0.75, 1.7, y - 0.1], [-0.35, 2.1, y + 0.25], [0, 1.8, y - 0.35], [0.35, 2.1, y + 0.1], [0.75, 1.7, y - 0.2]]); }
  for (const arm of Object.values(arms)) {
    const h = hands[arm.side], on = wearing(arm.side), held = arm.pose.update(now, dt, h?.joints?.wrist) && on; arm.mount.visible = held; arm.occ.visible = true; arm.occ.update(h, held, held ? arm.pose : null); arm.dot.visible = false;
    if (!held) { release(arm); continue; }
    const wm = M().compose(arm.pose.position, arm.pose.quaternion, one); if (fitting) carryMount(arm, wm, hands[arm.side === 'left' ? 'right' : 'left']);
    wm.clone().multiply(M().compose(new V3(...arm.fit.p), new THREE.Quaternion(...arm.fit.q), one)).decompose(arm.mount.position, arm.mount.quaternion, arm.mount.scale); if (fitting) continue;
    // Aim is mostly the way the hand points, steadied by the line from shoulder to wrist.
    const side = new V3().crossVectors(fwd, new V3(0, 1, 0)).normalize(), shoulder = hp.clone().addScaledVector(side, arm.side === 'left' ? -0.17 : 0.17); shoulder.y -= 0.22;
    const want = new V3(0, 0, -1).applyQuaternion(arm.pose.quaternion).multiplyScalar(0.55).add(arm.pose.position.clone().sub(shoulder).normalize().multiplyScalar(0.45)).normalize(); arm.aim.lerp(want, 1 - Math.exp(-dt * 14)).normalize();
    const g = arm.gesture.update(now, (n) => { const j = joint(h, n); return j && j.toArray(); }); if (g === 'fire') fire(arm, arm.aim.clone()); if (g === 'release') release(arm);
    if (arm.gesture.ready && !arm.line && arm.aim.dot(fwd) > 0.4) { const o = muzzleAt(arm), hit = findHit(o, arm.aim); if (hit) { arm.dot.visible = true; arm.dot.position.set(...hit.point).addScaledVector(hit.normal, hit.target ? 0.13 : 0.006); arm.dot.quaternion.setFromUnitVectors(new V3(0, 0, 1), hit.normal); arm.dot.scale.setScalar(Math.max(1, o.distanceTo(arm.dot.position))); } }
  }
}
async function start(fit) {
  sound.unlock(); fitting = fit;
  try {
    const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor', 'hand-tracking'], optionalFeatures: ['plane-detection', 'mesh-detection'] });
    stopPreview(); placed = false; started = 0; session.addEventListener('end', () => { room.clear2(); preview(); say('Welcome back.'); }); await renderer.xr.setSession(session); say(fit ? 'Pinch a launcher with your other hand to move it.' : 'Running in the headset.');
  } catch (e) { say(`The headset did not start: ${e.message} Check that hand tracking is on in the Quest settings and allowed for this site.`); }
}
$('enter').onclick = () => start(false); $('fit').onclick = () => start(true); $('resetfit').onclick = () => { for (const a of Object.values(arms)) { a.fit = FIT; prefs.set('fit-' + a.side, FIT); } say('Fit reset.'); };
$('wrist').value = prefs.get('wrist', 'both'); $('wrist').onchange = () => prefs.set('wrist', $('wrist').value);

/* ---------- on-screen preview ---------- */
const demo = arms.right, wall = new THREE.Group(); scene.add(wall); let down = false;
wall.add(new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshStandardMaterial({ color: 0xf6cf6b, roughness: 1 }))); wall.children[0].position.set(0, 1.5, -2.2);
const arm3 = new THREE.Mesh(new THREE.CapsuleGeometry(1, 6, 12, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9b8a4, roughness: 0.95 })); arm3.scale.set(0.0302, 0.0238, 0.03); arm3.position.z = 0.05;
function preview() {
  lines = []; for (const a of Object.values(arms)) { a.line = null; a.mount.visible = a === demo; a.occ.visible = a.dot.visible = false; }
  wall.visible = true; demo.mount.add(arm3); demo.mount.position.set(0.1, 1.16, -0.45); demo.mount.quaternion.setFromEuler(new THREE.Euler(0.12, 0.22, 0)); camera.position.set(0, 1.4, 0); camera.lookAt(0, 1.33, -1);
  hangLanterns(new V3(0, 0, 0), 0, [[0.32, 1.5, 1.62], [-0.02, 1.7, 1.75], [-0.3, 1.45, 1.5]]); resize();
}
function stopPreview() { release(demo); lines = []; wall.visible = false; demo.mount.remove(arm3); demo.mount.visible = false; lanterns.forEach((l) => scene.remove(l.mesh)); lanterns = []; }
function shootAt(x, y) {
  const r = renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera); let to = ray.ray.intersectPlane(new THREE.Plane(new V3(0, 0, 1), 2.2), new V3()); if (!to) return;
  for (const l of lanterns) if (ray.ray.distanceToPoint(new V3(...l.at)) < 0.12) to = new V3(...l.at);
  demo.mount.lookAt(demo.mount.position.clone().multiplyScalar(2).sub(to)); const o = muzzleAt(demo), dir = to.clone().sub(o).normalize(), saved = room.hit; room.hit = () => { const t = (-2.2 - o.z) / dir.z; return { distance: t, point: o.clone().addScaledVector(dir, t), normal: new V3(0, 0, 1) }; }; fire(demo, dir); room.hit = saved; if (demo.line) demo.line.reel = 1.1;
}
const cv = renderer.domElement; cv.onpointerdown = (e) => { if (renderer.xr.isPresenting) return; sound.unlock(); down = true; cv.setPointerCapture(e.pointerId); shootAt(e.clientX, e.clientY); }; cv.onpointerup = cv.onpointercancel = () => { if (down) release(demo); down = false; };
$('shoot').onclick = () => { sound.unlock(); const r = cv.getBoundingClientRect(), v = new V3(...lanterns[(Math.random() * 3) | 0].at).project(camera); shootAt(r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height); setTimeout(() => release(demo), 1500); };
function resize() { if (renderer.xr.isPresenting) return; const { clientWidth: w, clientHeight: h } = $('stage'); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 56 : 44; camera.updateProjectionMatrix(); } new ResizeObserver(resize).observe($('stage'));

let last = 0; renderer.setAnimationLoop((time, frame) => { const dt = Math.min(0.033, (time - last) / 1000 || 0.016); last = time; if (renderer.xr.isPresenting) headset(performance.now(), dt, frame); simulate(dt); renderer.render(scene, camera); });
preview(); const ar = await navigator.xr?.isSessionSupported('immersive-ar').catch(() => false); $('enter').disabled = $('fit').disabled = !ar; say(ar ? 'Ready.' : 'This is a preview. Open this page in the Quest browser to wear it.');
if (new URLSearchParams(location.search).has('debug')) window.app = { arms, hands, room, get lines() { return lines; }, get lanterns() { return lanterns; }, renderer };
