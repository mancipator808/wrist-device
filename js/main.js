import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WristControls } from './interaction.js';
import { SLOTS, makeSlot, nameFromFile, sortIcons } from './icons.js';
import { buildStandin } from './standin.js';
import { Device, parseModel, listParts, guessParts } from './device.js';
import { Hologram, Aura, sound } from './effects.js';
import { Occluder, WristPose } from './hands.js';
import { files, prefs } from './store.js';

const $ = (id) => document.getElementById(id);
const say = (t) => { $('status').textContent = t; };
const config = await fetch('./config.json').then((r) => r.json());
document.title = $('title').textContent = config.title;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.localClippingEnabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0, 0);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
$('stage').prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20);
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
const sun = new THREE.DirectionalLight(0xfff0dd, 1.6); sun.position.set(0.4, 1, 0.5); scene.add(sun);

// mount follows the wrist; its offset from the wrist is what "Adjust the fit" changes.
const mount = new THREE.Group(), holo = new Hologram(), aura = new Aura(); mount.add(holo); scene.add(mount, aura);
const mock = new THREE.Mesh(new THREE.CapsuleGeometry(1, 6, 12, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7b3a62, roughness: 0.9 }));
mock.scale.set(0.029, 0.0235, 0.029); scene.add(mock);
const occluders = { left: new Occluder(), right: new Occluder() }; Object.values(occluders).forEach((o) => { o.visible = false; scene.add(o); });

let slots = [], device, controls, source, isStandin, names = [], modelFile, parts, fit, fitting = false, carry = null;
const wristPose = new WristPose(), hands = {};
const DEFAULT_MOUNT = { p: [0, 0.002, 0.045], q: [0, 0, 0, 1] };
const wearSide = () => $('wrist').value, mountKey = () => 'mount-' + wearSide();
$('wrist').value = prefs.get('wrist', config.wrist);
$('wrist').onchange = () => prefs.set('wrist', wearSide());

/* ---------- icons ---------- */
let iconFiles = [];
async function loadIcons() {
  iconFiles = (await files.get('icons')) || [];
  if (!iconFiles.length) iconFiles = await Promise.all(config.icons.slice(0, SLOTS).map(async (e) => {
    const file = e.file ?? e, r = await fetch(file); return r.ok ? { name: e.name ?? nameFromFile(file), blob: await r.blob() } : undefined;
  }));
  await drawIcons();
}
async function drawIcons() {
  slots.forEach((s) => s.texture.dispose());
  slots = await Promise.all(Array.from({ length: SLOTS }, (_, i) => makeSlot(i, iconFiles[i])));
  $('slots').replaceChildren(...slots.map((s, i) => {
    const l = document.createElement('label'), input = document.createElement('input'), t = document.createElement('span');
    input.type = 'file'; input.accept = 'image/*'; input.setAttribute('aria-label', `Icon for ${s.name}`); t.textContent = s.name;
    input.onchange = () => { const f = input.files[0]; if (!f) return; const next = Array.from({ length: SLOTS }, (_, k) => iconFiles[k]); next[i] = { name: nameFromFile(f.name), blob: f }; setIcons(next); };
    l.append(s.canvas, input, t); return l;
  }));
  if (controls) refreshSlot();
}
async function setIcons(list) {
  iconFiles = list; await files.set('icons', list); await drawIcons();
  const bad = slots.filter((s) => s.failed).length; say(bad ? `${bad} of those files could not be read as images.` : 'Icons updated.');
}
$('icons').onchange = (e) => { const f = sortIcons(e.target.files).slice(0, SLOTS); if (f.length) setIcons(f.map((x) => ({ name: nameFromFile(x.name), blob: x }))); e.target.value = ''; };
$('clearicons').onclick = async () => { await files.del('icons'); await loadIcons(); say('Icons reset.'); };
function refreshSlot() { holo.set(slots[controls.selected]); [...$('slots').children].forEach((l, i) => l.toggleAttribute('data-on', i === controls.selected)); }

/* ---------- model ---------- */
async function loadModel() {
  modelFile = await files.get('model');
  if (!modelFile && config.model) { const r = await fetch(config.model); if (r.ok) modelFile = { name: config.model, buffer: await r.arrayBuffer(), shipped: true }; }
  if (modelFile) try {
    source = await parseModel(modelFile.name, modelFile.buffer.slice(0)); isStandin = false; names = listParts(source);
    const guess = guessParts(names), preset = modelFile.shipped ? config : {};
    parts = prefs.get('parts', null) ?? (preset.parts && Object.values(preset.parts).some((p) => p.length) ? preset.parts : guess);
    fit = prefs.get('fit', null) ?? structuredClone(preset.fit ?? { scale: 1, rot: [0, 0, 0], pos: [0, 0, 0] });
    $('modelname').textContent = `${modelFile.name.split('/').pop()}: ${names.length} named part${names.length === 1 ? '' : 's'}.`;
  } catch (e) { modelFile = null; say(`That model could not be opened. ${e.message}`); }
  if (!modelFile) {
    const s = buildStandin(); source = s.root; parts = s.parts; names = listParts(source); isStandin = true; fit = { scale: 1, rot: [0, 0, 0], pos: [0, 0, 0] };
    $('modelname').textContent = 'Showing the Petalwork Cuff stand-in.';
  }
  $('fit').hidden = isStandin; $('scale').value = fit.scale; $('posy').value = fit.pos[1];
  for (const k of ['cover', 'dial', 'core']) {
    $(k).replaceChildren(new Option('None', ''), ...names.map((n) => new Option(n, n))); $(k).value = parts[k][0] ?? '';
    $(k).onchange = () => { parts = { ...parts, [k]: $(k).value ? [$(k).value] : [] }; prefs.set('parts', parts); rebuild(); };
  }
  rebuild();
}
function rebuild() {
  if (device) { mount.remove(device); device.dispose(); }
  // Build at the origin so part positions are measured in device space.
  device = new Device(source, { parts, fit, autoFit: !isStandin }); mount.add(device);
  controls = new WristControls(device.geom, SLOTS, config.activeSeconds); refreshSlot();
}
const saveFit = () => { prefs.set('fit', fit); rebuild(); };
$('scale').oninput = () => { fit.scale = +$('scale').value; saveFit(); };
$('posy').oninput = () => { fit.pos[1] = +$('posy').value; saveFit(); };
document.querySelectorAll('[data-turn]').forEach((b) => { b.onclick = () => { const i = +b.dataset.turn; fit.rot[i] = (fit.rot[i] + 90) % 360; saveFit(); }; });
$('model').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; say('Opening the model…');
  const buffer = await f.arrayBuffer();
  try { await parseModel(f.name, buffer.slice(0)); } catch (err) { say(`That model could not be opened. ${err.message}`); return; }
  await files.set('model', { name: f.name, buffer }); prefs.set('parts', null); prefs.set('fit', null); await loadModel(); say('Model loaded.');
};
$('clearmodel').onclick = async () => { await files.del('model'); prefs.set('parts', null); prefs.set('fit', null); await loadModel(); say('Model reset.'); };

/* ---------- shared behaviour ---------- */
function react(events) {
  for (const e of events) {
    sound.play(e); if (e === 'select') refreshSlot();
    if (e === 'activate') { mount.updateMatrixWorld(true); aura.burst(slots[controls.selected].color, mount.matrixWorld); }
  }
}
$('tap').onclick = () => { sound.unlock(); react([controls.press(performance.now())]); };
$('next').onclick = () => { sound.unlock(); if (controls.turn(1, performance.now())) react(['select']); };
$('prev').onclick = () => { sound.unlock(); if (controls.turn(-1, performance.now())) react(['select']); };

/* ---------- headset ---------- */
for (const i of [0, 1]) {
  const hand = renderer.xr.getHand(i); scene.add(hand);
  hand.addEventListener('connected', (e) => { if (e.data.hand) hands[e.data.handedness] = hand; });
  hand.addEventListener('disconnected', () => { for (const k in hands) if (hands[k] === hand) delete hands[k]; });
}
async function start(fitMode) {
  sound.unlock(); fitting = fitMode; carry = null;
  try {
    const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hand-tracking'], optionalFeatures: ['local-floor'] });
    wristPose.fresh = true; wristPose.seen = -1e9; mock.visible = false; mount.visible = false;
    session.addEventListener('end', () => { mock.visible = true; mount.visible = true; mount.position.set(0, 0, 0); mount.quaternion.identity(); Object.values(occluders).forEach((o) => { o.visible = false; }); rebuild(); resize(); say('Welcome back.'); });
    await renderer.xr.setSession(session);
    say(fitMode ? 'Pinch the device with your other hand to move it.' : 'Running in the headset.');
  } catch (e) { say(`The headset did not start: ${e.message} Check that hand tracking is on in the Quest settings and allowed for this site.`); }
}
$('enter').onclick = () => start(false); $('fitxr').onclick = () => start(true);

const tip = (hand, name) => { const j = hand?.joints?.[name]; return j?.visible && hand.joints.wrist?.visible ? j.position : null; };
const local = (v) => v && device.worldToLocal(v.clone()).sub(device.centre).toArray();
const offset = new THREE.Matrix4(), wristM = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);

function placeMount() {
  const m = prefs.current?.[mountKey()] ?? (prefs.current = { ...prefs.current, [mountKey()]: prefs.get(mountKey(), DEFAULT_MOUNT) })[mountKey()];
  offset.compose(new THREE.Vector3(...m.p), new THREE.Quaternion(...m.q), one); wristM.compose(wristPose.position, wristPose.quaternion, one);
  wristM.clone().multiply(offset).decompose(mount.position, mount.quaternion, mount.scale);
}
function carryMount(other) {
  const i = tip(other, 'index-finger-tip'), t = tip(other, 'thumb-tip'), w = other?.joints?.wrist;
  const gap = i && t ? i.distanceTo(t) : 1; if (!i || gap > (carry ? 0.035 : 0.02)) { if (carry) { prefs.set(mountKey(), prefs.current[mountKey()]); carry = null; } return; }
  const handM = new THREE.Matrix4().compose(i.clone().lerp(t, 0.5), w.quaternion, one); mount.updateMatrixWorld(true);
  if (!carry) { if (i.distanceTo(mount.position) > 0.12) return; carry = handM.clone().invert().multiply(mount.matrixWorld); }
  const rel = wristM.clone().invert().multiply(handM).multiply(carry), p = new THREE.Vector3(), q = new THREE.Quaternion(); rel.decompose(p, q, new THREE.Vector3());
  prefs.current[mountKey()] = { p: p.toArray(), q: q.toArray() }; placeMount();
}

let last = 0;
function frame(time) {
  const now = performance.now(), dt = Math.min(0.05, (time - last) / 1000 || 0.016); last = time;
  if (!device || !controls || !slots.length) return;
  const anchors = [];
  if (renderer.xr.isPresenting) {
    const side = wearSide(), worn = hands[side], other = hands[side === 'left' ? 'right' : 'left'];
    const held = wristPose.update(now, dt, worn?.joints?.wrist); mount.visible = held;
    for (const k of ['left', 'right']) { occluders[k].visible = true; occluders[k].update(hands[k], k === side, held ? wristPose : null); }
    if (held) {
      placeMount(); if (fitting) carryMount(other); mount.updateMatrixWorld(true);
      if (!fitting) react(controls.update(now, local(tip(other, 'index-finger-tip')), local(tip(other, 'thumb-tip'))));
    }
    if (worn?.joints?.wrist?.visible) Object.values(worn.joints).forEach((j) => { if (j.isGroup && j.visible) anchors.push(j.position); });
  } else {
    react(controls.update(now, null, null)); const a = Math.sin(time / 4200) * 0.3 + 0.35; camera.position.set(Math.sin(a) * 0.27, 0.23, Math.cos(a) * 0.27); camera.lookAt(0, 0.05, 0);
    for (let i = 0; i < 12; i++) anchors.push(new THREE.Vector3(Math.cos(i * 2.4) * 0.03, Math.sin(i * 2.4) * 0.025, -0.03 - i * 0.012));
  }
  const slot = slots[controls.selected]; device.animate(dt, controls, slot, now / 1000);
  holo.position.copy(device.centre).setY(device.geom.faceY + 0.078); holo.animate(dt, controls.state === 'awake', now / 1000);
  aura.animate(dt, controls.state === 'active' && mount.visible, controls.selected, slot.color, anchors);
  $('tap').textContent = { asleep: 'Press the face', awake: 'Press the dial', active: 'Finish' }[controls.state]; $('prev').disabled = $('next').disabled = controls.state !== 'awake';
  renderer.render(scene, camera);
}
function resize() { if (renderer.xr.isPresenting) return; const { clientWidth: w, clientHeight: h } = $('stage'); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.9 ? 44 : 32; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe($('stage')); resize();

await loadIcons(); await loadModel();
const ar = await navigator.xr?.isSessionSupported('immersive-ar').catch(() => false);
$('enter').disabled = $('fitxr').disabled = !ar;
if (!$('status').textContent.startsWith('That model')) say(ar ? 'Ready.' : 'This is a preview. Passthrough needs this page open in the Quest browser.');
if (new URLSearchParams(location.search).has('debug')) window.app = { get controls() { return controls; }, get device() { return device; }, mount, hands, wristPose, renderer, scene, camera, frame };
renderer.setAnimationLoop(frame);
