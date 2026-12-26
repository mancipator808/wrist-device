import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SPECIES, buildCreature } from './creatures.js';
import { Berry, Acorn, Folk, Pinch, Swing, tossVelocity, assist } from './rules.js';
import { berryMesh, acornMesh, padMesh, shadowMesh, Marker, Banner } from './things.js';
import { Occluder } from './hands.js';
import { Fx, sound } from './fx.js';
import { Room } from './room.js';

const $ = (id) => document.getElementById(id), say = (t) => { $('status').textContent = t; }, V3 = THREE.Vector3, vec = (a) => new V3(...a), UP = new V3(0, 1, 0), WILD = 3;
const prefs = { get(k, d) { try { return JSON.parse(localStorage.getItem('nookfolk-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('nookfolk-' + k, JSON.stringify(v)); } catch { /* fine without it */ } } };
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0, 0); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); $('stage').prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.01, 30), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5; pm.dispose(); const sun = new THREE.DirectionalLight(0xfff0dd, 1.5); sun.position.set(0.6, 2, 1.2); scene.add(sun);
// Real furniture is drawn as invisible depth, so creatures can hide behind it.
const room = new Room(), fx = new Fx(), banner = new Banner(); room.paint(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })); room.renderOrder = -10; scene.add(room, fx, banner);

let clock = 0, folk = [], berries = [], acorns = [], loaded = null, companion = null, nextSpawn = 0, stage = 'berry'; const friends = prefs.get('friends', {}), hands = {}, eye = new V3(0, 1.5, 0), fwd = new V3(0, 0, -1), touches = [];
const size = () => +$('size').value, cast = (p, d, far) => { const h = room.hit(vec(p), vec(d), far, 0); return h && { distance: h.distance, normal: h.normal.toArray() }; };

/* ---------- finding a real spot for each creature ---------- */
function findSpot(home) {
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * 6.283, r = 0.9 + Math.random() * 1.5, side = new V3(Math.sin(a), 0, Math.cos(a)), at = previewRoom.visible ? new V3((Math.random() - 0.5) * 1.7, 1.2, -1.75 + Math.random() * 0.9) : eye.clone().addScaledVector(side, r); let h = null, kind = home;
    if (home === 'floor' || home === 'table') { at.y = 1.5; h = room.hit(at, new V3(0, -1, 0), 3, 0); if (h && (h.normal.y < 0.8 || h.point.y > 0.25 !== (home === 'table'))) h = null; }
    if (home === 'wall') { const o = previewRoom.visible ? at : eye.clone(); o.y = 0.9 + Math.random() * 0.8; h = room.hit(o, previewRoom.visible ? new V3(0, 0, -1) : side, 5, 0.4); if (h && Math.abs(h.normal.y) > 0.3) h = null; }
    if (home === 'ceiling') { at.y = 1.2; h = room.hit(at, UP, 3, 0); if (h && h.normal.y > -0.8) h = null; }
    if (home === 'air') { at.y = 1.2 + Math.random() * 0.45; h = !room.hit(eye, at.clone().sub(eye).normalize(), eye.distanceTo(at), 0.1) && { point: at, normal: UP }; }
    if (h && folk.every((f) => vec(f.folk.p).distanceTo(h.point) > 0.35)) return { point: h.point.toArray(), normal: h.normal.toArray(), kind };
  } return null;
}
function addFolk(spec, spot, rare) {
  const f = new Folk(spec, spot, rare, size()), m = buildCreature(spec.id, rare), pad = padMesh(), shadow = shadowMesh(), marker = new Marker(spec.needs); pad.scale.setScalar(0.001); scene.add(m, pad, shadow, marker);
  const it = { folk: f, mesh: m, pad, shadow, marker, grow: 0, call: 1, spin: 0, purr: 0, fed: 0, quat: null, seat: 0, index: SPECIES.indexOf(spec), spawned: false }; folk.push(it); return it;
}
function spawn(pick) {
  const fresh = SPECIES.filter((s) => !friends[s.id]), list = fresh.length && Math.random() < 0.7 ? fresh : SPECIES, about = folk.map((f) => f.folk.species.id), free = list.filter((s) => !about.includes(s.id)), spec = pick ?? (free.length ? free : SPECIES)[Math.floor(Math.random() * (free.length || SPECIES.length))];
  // A room without a scan has no known walls, tables or ceiling, so those creatures come to the floor.
  const spot = findSpot(spec.home) ?? findSpot('floor'); if (!spot) return null; const it = addFolk(spec, spot, Math.random() < 0.08), at = vec(spot.point); fx.burst(at.clone().addScaledVector(vec(spot.normal), 0.08), UP, 18, { speed: 0.7, spread: 1, color: 0xffe08a, fall: 0.5, life: 0.8 }); sound.play('chirp', at, it.index); return it;
}
function remove(it, puff) { if (puff) { const at = vec(it.folk.p); fx.burst(at.clone().addScaledVector(UP, 0.08), UP, 30, { speed: 1, spread: 1, color: 0xfff0c4, fall: 0.2 }); sound.play('poof', at); } scene.remove(it.mesh, it.pad, it.shadow, it.marker); folk = folk.filter((x) => x !== it); if (companion === it) companion = null; it.mesh.traverse((o) => { o.geometry?.dispose(); if (o.isMesh) o.material.dispose(); }); }

/* ---------- friends ---------- */
function keep(s, rare) { friends[s.id] = Math.max(friends[s.id] || 0, rare ? 2 : 1); prefs.set('friends', friends); if (stage !== 'done') stage = 'palm'; fillBook(); listFolk(); }
function befriend(it) {
  const { species: s, rare } = it.folk; keep(s, rare); if (companion && companion !== it) remove(companion, true); companion = it;
  const at = vec(it.folk.p).addScaledVector(UP, 0.12); sound.play('friend', at); for (const c of [0xff6f8a, 0xffd166, 0x8fe3a0]) fx.burst(at, UP, 34, { speed: 1.5, spread: 0.9, color: c, size: 0.007, life: 1.1, fall: 1.2 }); fx.ring(at, eye.clone().sub(at).normalize(), 0.35, 0xffd166, 0.6);
  banner.say(`${rare ? 'Starlit ' : ''}${s.name} is your friend!`, s.about, 8); say(`${s.name} is your friend!`);
}
// Picking a friend puts it in your next acorn. Throw it and the friend hops out where it lands.
function load(spec) { if (loaded === spec) return; loaded = spec; sound.play('click', eye); banner.say(`${spec.name} is in your acorn`, 'Throw it at the floor or a table to let it out.', 6); say(`${spec.name} is in your next acorn. Throw it.`); if (!renderer.xr.isPresenting) setTool('acorn'); }
function callOut(spec, spot) { if (companion) remove(companion, true); const it = addFolk(spec, { point: spot, normal: [0, 1, 0], kind: 'air' }, friends[spec.id] === 2); it.folk.state = 'friend'; it.folk.trust = spec.needs; it.folk.happy = 1; companion = it; it.stay = true; const at = vec(spot); fx.burst(at, UP, 30, { speed: 1, spread: 1, color: 0xffe08a }); sound.play('chirp', at, it.index); sound.play('open', at); }
// Where a creature sits when it comes to you: new ones in front, your companion off to the side.
function seatFor(it) { const yaw = Math.atan2(-fwd.x, -fwd.z), others = folk.filter((f) => f.folk.state === 'trust'), k = it && it !== companion ? others.indexOf(it) : -1, a = yaw + (k < 0 ? (previewRoom.visible ? 0.42 : 0.8) : [0, -0.5, -0.95][Math.max(0, k) % 3]), d = k < 0 ? (previewRoom.visible ? 0.62 : 0.8) : 0.5; return [eye.x - Math.sin(a) * d, Math.max(0.5, eye.y - 0.3), eye.z - Math.cos(a) * d]; }

const book = new THREE.Group(), tiles = []; book.visible = false; scene.add(book); let open = 0; const shade = new THREE.MeshBasicMaterial({ color: 0x2c2036, transparent: true, opacity: 0.55 });
function fillBook() { tiles.forEach((t) => book.remove(t.m)); tiles.length = 0; SPECIES.forEach((s, i) => { const m = buildCreature(s.id, friends[s.id] === 2); if (!friends[s.id]) m.traverse((o) => { if (o.isMesh) o.material = shade; }); const a = (i - 2.5) * 0.42; m.position.set(Math.sin(a) * 0.15, 0.05 + Math.cos(a) * 0.1, 0); book.add(m); tiles.push({ m, s, big: 0 }); }); }
function listFolk() { const n = Object.keys(friends).length; $('count').textContent = `Friends: ${n} of ${SPECIES.length}`; const where = { floor: 'Wanders the floor', table: 'Likes tabletops', wall: 'Climbs the walls', air: 'Floats about', ceiling: 'Hangs from the ceiling' }; $('folk').replaceChildren(...SPECIES.map((s) => { const f = document.createElement('figure'), i = new Image(), b = document.createElement('b'), p = document.createElement('span'), got = friends[s.id]; if (got) f.onclick = () => load(s); f.className = got ? '' : 'new'; i.src = shots[s.id]; i.alt = got ? s.name : 'A creature you have not met'; b.textContent = got ? s.name : '???'; p.textContent = where[s.home]; f.append(i, b, p); return f; })); }
const shots = {};
function photograph() { const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setSize(260, 260); r.toneMapping = THREE.ACESFilmicToneMapping; const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(22, 1, 0.01, 5), p = new THREE.PMREMGenerator(r); s.environment = p.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.5; const l = new THREE.DirectionalLight(0xfff0dd, 1.5); l.position.set(0.5, 1, 1); s.add(l); c.position.set(0.18, 0.2, 0.68); c.lookAt(0, 0.092, 0); for (const k of SPECIES) { const m = buildCreature(k.id); m.userData.animate(0.016, 1.2); s.add(m); r.render(s, c); shots[k.id] = r.domElement.toDataURL(); s.remove(m); } p.dispose(); r.dispose(); r.forceContextLoss(); }

/* ---------- berries ---------- */
function toss(p, v) { const b = new Berry(p, v); b.mesh = berryMesh(); scene.add(b.mesh); berries.push(b); if (berries.length > 8) berries[0].age = 99; return b; }
function runBerries(dt) { berries = berries.filter((b) => { if (b.update(dt, cast) === 'bounce') sound.play('bounce', vec(b.p)); b.mesh.position.set(...b.p); if (!b.landed) b.mesh.rotation.x += dt * 9; const k = b.eaten ? 0 : Math.min(1, Math.max(0, 26 - b.age)); b.mesh.scale.setScalar(Math.max(0.001, k * 1.25)); if (b.eaten || k <= 0) { scene.remove(b.mesh); return false; } return true; }); }

/* ---------- acorns ---------- */
const middle = (f) => vec(f.p).addScaledVector(vec(f.up), 0.09 * f.size);
function throwAcorn(p, v) { const a = new Acorn(p, v, loaded); loaded = null; a.mesh = acornMesh(); a.lid = 0; scene.add(a.mesh); acorns.push(a); sound.play('swing', vec(p)); return a; }
function runAcorns(dt) {
  acorns = acorns.filter((a) => {
    const e = a.update(dt, cast, folk.map((f) => f.folk)), at = vec(a.p), it = a.guest && folk.find((f) => f.folk === a.guest), glow = a.cargo ? a.cargo.color : 0xffd976;
    if (e === 'bounce' || e === 'land') sound.play('nut', at);
    if (e === 'hit') { it.from = vec(a.guest.p); sound.play('nut', at); sound.play('suck', at); fx.ring(at, eye.clone().sub(at).normalize(), 0.3, 0xffe08a, 0.4); fx.flash(at, 0xffd976, 4); fx.burst(at, UP, 40, { speed: 1.4, spread: 1, color: 0xffe08a, fall: 0 }); }
    if (e === 'wobble') { sound.play('wobble', at, a.wobbles); fx.burst(at, UP, 5, { speed: 0.5, spread: 0.7, color: 0xffd976 }); }
    if (e === 'burst') { sound.play('burst', at); fx.burst(at, UP, 46, { speed: 2, spread: 0.9, color: 0xffe08a }); fx.ring(at, UP, 0.3, 0xffe08a, 0.3); if (it) { it.pull = 0; it.grow = 0.1; if (a.guest.state === 'gone') { banner.say(`${a.guest.species.name} got away!`, 'Another one will turn up soon.', 5); remove(it, true); } else banner.say('So close! It broke out.', 'Feed it a berry first and it will be easier to catch.', 5); } }
    if (e === 'caught') { sound.play('click', at); sound.play('friend', at); for (const c of [0xff6f8a, 0xffd166, 0x8fe3a0]) fx.burst(at, UP, 30, { speed: 1.6, spread: 0.8, color: c, size: 0.007, life: 1.1, fall: 1.2 }); fx.ring(at, UP, 0.35, 0xffd166, 0.6); const { species: s, rare } = a.guest; keep(s, rare); banner.say(`You caught ${rare ? 'a Starlit ' : ''}${s.name}!`, s.about, 8); say(`You caught ${s.name}!`); }
    if (e === 'release') { callOut(a.cargo, [a.p[0], a.p[1] - 0.028, a.p[2]]); sound.play('burst', at); fx.ring(at, UP, 0.3, glow, 0.4); }
    if (a.state === 'fly') fx.burst(at, new V3(), 1, { speed: 0.15, spread: 1, color: glow, size: 0.004, life: 0.35, fall: 0 });
    if (a.state === 'pull' && it) { it.pull = Math.min(1, a.t / 0.7); fx.burst(middle(a.guest).lerp(at, Math.random()), new V3(), 2, { speed: 0.25, spread: 1, color: 0xfff0b8, size: 0.004, life: 0.3, fall: 0 }); } else if (it && a.guest.state === 'caught') it.pull = 1;
    const m = a.mesh, wide = a.state === 'pull' ? (a.t < 0.66 ? 1 : 0) : a.state === 'open' ? 1 : 0; a.lid += (wide - a.lid) * (1 - Math.exp(-dt * 22)); m.userData.open(a.lid, a.state === 'caught' ? 0x9dffb0 : a.state === 'wobble' && a.t < 0.4 ? 0xff9a5a : glow); m.position.copy(at);
    if (a.state === 'fly') { m.rotation.x -= dt * 13; m.rotation.z = 0.3; } else { m.rotation.x *= Math.exp(-dt * 14); m.rotation.z = a.state === 'wobble' && a.wobbles ? Math.sin(a.t * 24) * 0.55 * Math.max(0, 1 - a.t / 0.42) : m.rotation.z * Math.exp(-dt * 14); m.rotation.y = Math.atan2(eye.x - a.p[0], eye.z - a.p[2]); }
    const end = a.state === 'open' ? 0.9 : a.state === 'caught' ? 1.7 : a.state === 'rest' ? 3 : 99; m.scale.setScalar(Math.max(0.001, Math.min(1, (end - a.t) * 6)) * 1.15);
    // A first catch hops straight out to sit with you. Later ones wait in your collection.
    if (a.done) { scene.remove(m); if (a.state === 'caught' && it) { if (companion) remove(it); else { const f = a.guest; f.p = [a.p[0], a.p[1] - 0.028, a.p[2]]; f.up = [0, 1, 0]; f.home = [...f.p]; f.state = 'friend'; f.happy = 1; f.cool = 2.2; it.pull = 0; it.grow = 0.05; companion = it; it.stay = false; sound.play('chirp', at, it.index); fx.burst(at, UP, 24, { speed: 1, spread: 1, color: 0xffe08a }); } } return false; } return true;
  });
}

/* ---------- creatures, every frame ---------- */
const seat2 = (f) => (f.state === 'trust' || f.state === 'friend') && !f.hop, basis = new THREE.Matrix4(), want = new THREE.Quaternion();
function runFolk(dt, palm) {
  for (const it of [...folk]) {
    const f = it.folk, mine = it === companion, onPalm = mine && palm && f.state === 'friend', before = f.state; f.size = size() * (onPalm ? 0.7 : 1);
    if (onPalm) { const d = vec(f.p).distanceTo(palm); if (f.hop) f.hop.to = palm.toArray(); else if (it.held || d < 0.05) { f.p = palm.toArray(); f.up = [0, 1, 0]; it.held = true; } else f.leap(palm.toArray(), [0, 1, 0]); it.stay = false; } else if (it.held) { it.held = false; f.leap(seatFor(it), [0, 1, 0]); }
    const spot = onPalm || it.stay ? null : f.state === 'trust' || f.state === 'friend' ? seatFor(it) : null, e = f.update(dt, { berries, hands: touches, spot, eye: eye.toArray(), stroll: it.stay && !onPalm }), at = vec(f.p).addScaledVector(vec(f.up), 0.1 * f.size);
    if (it.stay) f.kind = 'floor'; if (e === 'notice') { sound.play('notice', at); it.spin = 0.35; } if (e === 'land') sound.play('land', at); if (e === 'eat' || e === 'trusts' || e === 'treat') { sound.play('eat', at); fx.burst(at, UP, 16, { speed: 0.8, spread: 0.8, color: 0xffb52e, life: 0.5 }); }
    if (e === 'trusts') { sound.play('trusts', at); banner.say(`${f.species.name} trusts you!`, 'Stroke it gently until the heart fills.', 7); say(`${f.species.name} trusts you. Rub it gently.`); }
    if (e === 'eat') { const more = f.species.needs - f.trust; banner.say('It likes that!', `${more} more berr${more === 1 ? 'y' : 'ies'} and it will trust you.`, 4); }
    if (e === 'friend') befriend(it); if (e === 'trick') { it.spin = 0.7; sound.play('trick', at); fx.burst(at, UP, 20, { speed: 1, spread: 1, color: 0xff8fa3 }); } if (e === 'scared' || e === 'leave') { if (e === 'scared') banner.say('Oh! You startled it.', 'Move slowly, or toss a berry from further away.', 5); remove(it, true); continue; }
    if (f.state === 'trust' && f.pet > 0.05 && (it.purr -= dt) < 0) { it.purr = 0.34; sound.play('purr', at); fx.burst(at, UP, 3, { speed: 0.5, spread: 0.6, color: 0xff6f8a, fall: -0.4, life: 0.8, size: 0.006 }); }
    if ((it.call -= dt) < 0) { it.call = 4 + Math.random() * 5; if (f.state === 'idle') sound.play('chirp', at, it.index); }
    if (f.state !== before && f.state === 'eat') it.call = 3;
    // Turn to face where it is looking, whatever surface it is standing on.
    const y = vec(f.up).normalize(), z = vec(f.face); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-4) z.set(y.y, 0, -y.x + 0.01).addScaledVector(y, -z.dot(y)); z.normalize(); basis.makeBasis(new V3().crossVectors(y, z), y, z); want.setFromRotationMatrix(basis); it.quat ? it.quat.slerp(want, 1 - Math.exp(-dt * 9)) : (it.quat = want.clone());
    it.spin = Math.max(0, it.spin - dt); it.grow += (1 - it.grow) * (1 - Math.exp(-dt * 6)); it.shown = (it.shown ?? f.size) + (f.size - (it.shown ?? f.size)) * (1 - Math.exp(-dt * 8)); const m = it.mesh, pull = it.pull || 0, s = it.grow * it.shown * (1 - pull * 0.98), floaty = f.species.home === 'air' && !it.held && !f.hop ? 0.02 + Math.sin(clock * 2 + it.index) * 0.015 : 0, jump = Math.sin(Math.min(1, it.spin / 0.7) * Math.PI) * 0.06;
    m.position.set(...f.p).addScaledVector(y, floaty + jump); m.quaternion.copy(it.quat); if (seat2(f)) m.rotateX(-0.22); if (it.spin > 0 && f.state === 'friend') m.rotateY((it.spin / 0.7) * 6.283); m.scale.set(Math.max(0.001, s * (1 - Math.sin(pull * 3.14) * 0.35)), Math.max(0.001, s * (1 + Math.sin(pull * 3.14) * 0.6)), Math.max(0.001, s * (1 - Math.sin(pull * 3.14) * 0.35))); if (f.state === 'caught') { const ac = acorns.find((a) => a.guest === f); if (ac) { m.position.lerp(vec(ac.p), pull * pull); m.rotateY(pull * 9); } m.visible = pull < 0.99; } else m.visible = true; m.userData.animate(dt, clock, { hop: f.hopping, happy: f.happy, busy: f.state === 'eat' ? 1 : 0 });
    if (m.userData.lamp) m.userData.lamp.emissiveIntensity = 0.35 + 0.5 * f.happy + 0.12 * Math.sin(clock * 3);
    const seated = !it.stay && (f.state === 'trust' || f.state === 'friend') && !onPalm && !f.hop; it.seat += ((seated ? 1 : 0) - it.seat) * (1 - Math.exp(-dt * 12)); it.pad.visible = it.seat > 0.02; it.pad.position.set(...f.p); it.pad.position.y -= 0.012; it.pad.scale.setScalar(Math.max(0.001, it.seat * it.shown)); it.pad.rotation.y = Math.sin(clock * 0.7) * 0.3;
    const flat = !f.hop && f.state !== 'trust' && f.state !== 'caught' && (f.state !== 'friend' || (it.stay && !onPalm)); it.shadow.visible = flat && f.kind !== 'air' || flat && f.trust > 0; it.shadow.position.set(...f.p).addScaledVector(y, 0.004); it.shadow.quaternion.setFromUnitVectors(UP, y); it.shadow.scale.setScalar(Math.max(0.001, s));
    it.marker.show(f, clock); it.marker.position.set(...f.p).addScaledVector(y, 0.235 * it.shown); it.marker.lookAt(eye);
  }
  const wild = folk.filter((f) => f !== companion).length; if (wild < WILD && (nextSpawn -= dt) < 0) { nextSpawn = wild ? 7 : 1.5; spawn(); }
}

/* ---------- hands ---------- */
for (const i of [0, 1]) { const h = renderer.xr.getHand(i); scene.add(h); h.addEventListener('connected', (e) => { if (e.data.hand) hands[e.data.handedness] = h; }); h.addEventListener('disconnected', () => { for (const k in hands) if (hands[k] === h) delete hands[k]; }); }
const grips = {}; for (const side of ['left', 'right']) { const occ = new Occluder(), berry = berryMesh(), nut = acornMesh(); berry.visible = nut.visible = false; berry.scale.setScalar(1.25); nut.scale.setScalar(1.15); scene.add(occ, berry, nut); grips[side] = { side, occ, berry, nut, pinch: new Pinch(), swing: new Swing(), up: 0, has: false }; }
const throwing = (side) => $('hand').value === side, joint = (h, n) => { const j = h?.joints?.[n]; return j?.visible && h.joints.wrist?.visible ? j.position : null; }, Y = new V3();
let started = 0, hinted = -99;
function headset(now, dt, frame) {
  if (frame) room.update(frame, renderer.xr.getReferenceSpace()); const head = renderer.xr.getCamera(); eye.setFromMatrixPosition(head.matrixWorld); fwd.set(0, 0, -1).transformDirection(head.matrixWorld); started ||= now; sound.listen(eye, fwd); touches.length = 0; let palm = null, showBook = null;
  for (const g of Object.values(grips)) {
    const h = hands[g.side], w = h?.joints?.wrist, tip = joint(h, 'index-finger-tip'), thumb = joint(h, 'thumb-tip'), mid = joint(h, 'middle-finger-tip'); g.occ.visible = !!tip; g.occ.update(h, false, null); if (tip) g.swing.push(now, tip.toArray());
    // Palm to the ceiling with the fingers open.
    const flat = w?.visible && mid && !g.has && Y.set(0, 1, 0).applyQuaternion(w.quaternion).y < -0.62 && mid.distanceTo(w.position) > 0.12; g.up = Math.max(0, Math.min(0.35, g.up + (flat ? dt : -dt * 2)));
    const base = joint(h, 'middle-finger-metacarpal'), knuckle = joint(h, 'middle-finger-phalanx-proximal'); if (g.up > 0.15 && base && knuckle) { const c = base.clone().lerp(knuckle, 0.55); c.y += 0.02; if (!throwing(g.side)) showBook = c; else palm = c; }
    const nutty = throwing(g.side), curl = tip && mid ? (mid.distanceTo(w.position) + (joint(h, 'ring-finger-tip') ?? mid).distanceTo(w.position)) / 2 : 1; g.fist = curl < (g.fist ? 0.115 : 0.095); let e = g.pinch.update(tip?.toArray(), thumb?.toArray()); const grab = g.pinch.on || (nutty && g.fist && !!tip); e = grab !== !!g.grab ? (grab ? 'close' : 'open') : null; if (!tip && g.grab) e = g.pinch.on ? null : e; g.grab = e ? grab : g.grab; if (e === 'close' && g.up < 0.1 && now - started > 1200) { g.has = true; g.t0 = now; sound.play(nutty ? 'nut' : 'pluck', tip); }
    if (g.has && tip && thumb) { g.berry.position.copy(tip).lerp(thumb, 0.5); g.berry.visible = !nutty; g.nut.visible = nutty; if (nutty) { g.nut.position.copy(g.berry.position).addScaledVector(Y.set(0, 0, -1).applyQuaternion(w.quaternion), 0.012); g.nut.quaternion.copy(w.quaternion); g.nut.userData.open(0, loaded ? loaded.color : 0xffd976); } const near = !nutty && folk.find((f) => f.folk.state === 'idle' && !f.folk.hop && vec(f.folk.p).addScaledVector(vec(f.folk.up), 0.09 * f.folk.size).distanceTo(g.berry.position) < 0.17 * f.folk.size); if (near && g.swing.speed < 0.5) { near.fed += dt; near.folk.happy = Math.min(1, near.folk.happy + dt * 2); if (near.fed > 0.7) { near.fed = 0; g.has = false; const r = near.folk.feed(), at = g.berry.position.clone(); near.folk.t = 0; sound.play('eat', at); fx.burst(at, UP, 16, { speed: 0.8, spread: 0.8, color: 0xffb52e, life: 0.5 }); if (r === 'trusts') { sound.play('trusts', at); banner.say(`${near.folk.species.name} trusts you!`, 'Stroke it gently until the heart fills.', 7); } if (stage === 'berry') stage = 'acorn'; } } }
    if (g.has && e === 'open') { g.has = false; if (nutty) { const v = g.swing.velocity.map((x) => x * 1.5), p = g.nut.position.toArray(); v[1] += Math.min(0.7, Math.hypot(...v) * 0.2); if (g.swing.speed > 0.45) throwAcorn(p, loaded ? v : assist(p, v, folk.filter((f) => f !== companion).map((f) => middle(f.folk).toArray()))); else sound.play('nut', g.nut.position); } else { const v = tossVelocity(g.swing.velocity); toss(g.berry.position.toArray(), v); if (Math.hypot(...v) > 0.6) sound.play('toss', g.berry.position); if (stage === 'berry') { stage = 'acorn'; hinted = clock - 9; } } } if (!g.has) g.berry.visible = g.nut.visible = false;
    if (tip && !g.has) touches.push({ p: tip.toArray(), speed: g.swing.speed }); const k = !g.has && joint(h, 'middle-finger-phalanx-proximal'); if (k) touches.push({ p: k.toArray(), speed: g.swing.speed });
  }
  runBook(dt, showBook, joint(hands[$('hand').value], 'index-finger-tip'));
  // Tips, only until each thing has been done once.
  if (now - started > 1500 && banner.left < -1 && clock - hinted > 14) { hinted = clock; const T = $('hand').value, O = T === 'left' ? 'right' : 'left'; if (stage === 'berry') banner.say('Someone is hiding in your room', `Pinch with your ${O} hand for a berry, and toss it near a creature.`, 7); if (stage === 'acorn') banner.say('Now catch it!', `Close your ${T} hand to hold an acorn. Swing and let go.`, 7); if (stage === 'palm') banner.say(`Hold your ${O} palm up`, 'Touch a friend to put it in your next acorn, then throw it.', 7); }
  if (showBook || palm) if (stage === 'palm') { stage = 'done'; prefs.set('taught', true); }
  const goal = eye.clone().addScaledVector(fwd, 1.05); goal.y -= 0.24; if (banner.material.opacity < 0.05) banner.position.copy(goal); else banner.position.lerp(goal, 1 - Math.exp(-dt * 3)); banner.lookAt(eye); return palm;
}
function runBook(dt, at, finger) {
  open += ((at ? 1 : 0) - open) * (1 - Math.exp(-dt * 12)); if (at && !book.visible) { sound.play('open', at); book.position.copy(at); } book.visible = open > 0.03; if (!book.visible) return; if (at) book.position.lerp(at, 1 - Math.exp(-dt * 16)); book.rotation.y = Math.atan2(eye.x - book.position.x, eye.z - book.position.z); book.scale.setScalar(open); book.updateMatrixWorld(true);
  tiles.forEach((t, i) => { const p = t.m.getWorldPosition(new V3()); p.y += 0.02; const near = finger && open > 0.8 && p.distanceTo(finger) < 0.032 && friends[t.s.id]; t.big += ((near ? 1 : 0) - t.big) * (1 - Math.exp(-dt * 14)); t.m.scale.setScalar(0.27 + t.big * 0.1); t.m.rotation.y = Math.sin(clock + i) * 0.35; if (friends[t.s.id]) t.m.userData.animate(dt, clock + i, { happy: t.big }); if (near && !t.on) load(t.s); t.on = near; });
}
function clearAll() { [...folk].forEach((f) => remove(f)); berries.forEach((b) => scene.remove(b.mesh)); berries = []; acorns.forEach((a) => scene.remove(a.mesh)); acorns = []; loaded = null; touches.length = 0; nextSpawn = 0; open = 0; book.visible = false; banner.left = 0; banner.material.opacity = 0; for (const g of Object.values(grips)) { g.has = false; g.grab = g.fist = false; g.berry.visible = g.nut.visible = g.occ.visible = false; g.pinch = new Pinch(); g.swing = new Swing(); g.up = 0; } }
$('enter').onclick = async () => {
  sound.unlock();
  try { const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor', 'hand-tracking'], optionalFeatures: ['plane-detection', 'mesh-detection'] }); clearAll(); previewRoom.visible = false; room.clear2(); started = 0; hinted = -99; nextSpawn = 2; stage = prefs.get('taught', false) ? 'done' : 'berry'; session.addEventListener('end', () => { room.clear2(); preview(); say('Welcome back.'); }); await renderer.xr.setSession(session); renderer.xr.setFoveation(1); say('Running in the headset.'); }
  catch (e) { say(`The headset did not start: ${e.message} Check that hand tracking is on in the Quest settings and allowed for this site.`); }
};

/* ---------- on-screen room to try it in ---------- */
const previewRoom = new THREE.Group(); scene.add(previewRoom); { const box = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })); m.position.set(x, y, z); previewRoom.add(m); }; box(7, 0.1, 5, 0, -0.05, -0.2, 0x8a5a44); box(7, 2, 0.1, 0, 1, -2.05, 0x6d8f86); box(7, 0.1, 5, 0, 1.75, -0.2, 0xe9dcc4); box(0.75, 0.05, 0.5, 0.75, 0.5, -1.6, 0xd9a066); for (const [x, z] of [[0.42, -1.8], [1.08, -1.8], [0.42, -1.4], [1.08, -1.4]]) box(0.05, 0.48, 0.05, x, 0.24, z, 0xb07d4a); box(1.9, 0.012, 1, -0.15, 0.004, -1.15, 0xc65f58); }
let rub = null, tool = 'berry'; function setTool(t) { tool = t; for (const k of ['berry', 'acorn']) $('t-' + k).setAttribute('aria-pressed', k === t); } for (const k of ['berry', 'acorn']) $('t-' + k).onclick = () => setTool(k); setTool('berry'); const pt = new V3(), last = new V3();
function preview() { clearAll(); previewRoom.visible = true; previewRoom.updateMatrixWorld(true); previewRoom.children.forEach((m, i) => { const g = m.geometry; room.known.set('p' + i, { mesh: m, time: 0 }); g.computeBoundingSphere(); }); camera.position.set(0, 1.2, 1.15); camera.lookAt(0, 0.66, -1.4); eye.set(0, 1.2, 0.35); fwd.set(0, 0, -1); sound.listen(camera.position, fwd); ['floor', 'table', 'wall'].forEach((h) => { const s = SPECIES.filter((x) => x.home === h); spawn(s[Math.floor(Math.random() * s.length)]); }); resize(); }
const cv = renderer.domElement, ray = new THREE.Raycaster(), aim = (e) => { const r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); }, petted = () => folk.find((f) => ['trust', 'friend'].includes(f.folk.state) && ray.ray.distanceToPoint(vec(f.folk.p).addScaledVector(UP, 0.09)) < 0.13 * f.folk.size);
cv.onpointerdown = (e) => {
  if (renderer.xr.isPresenting) return; sound.unlock(); aim(e); cv.setPointerCapture(e.pointerId); rub = petted() ?? null; if (rub) return movePet(e);
  const h = room.hit(ray.ray.origin, ray.ray.direction, 9, 0.1); if (!h) return; const nutty = tool === 'acorn', aimed = nutty && !loaded && folk.find((f) => f !== companion && ray.ray.distanceToPoint(middle(f.folk)) < 0.15 * f.folk.size), o = new V3(0.15, 0.95, 0.35), T = nutty ? 0.55 : 0.75, v = (aimed ? middle(aimed.folk) : h.point.clone()).sub(o).divideScalar(T); v.y += 0.5 * 6.5 * T; if (nutty) throwAcorn(o.toArray(), v.toArray()); else { toss(o.toArray(), v.toArray()); sound.play('toss', o); }
};
function movePet() { ray.ray.closestPointToPoint(vec(rub.folk.p).addScaledVector(UP, 0.09 * rub.folk.size), pt); }
cv.onpointermove = (e) => { if (rub && !renderer.xr.isPresenting) { aim(e); movePet(); } }; cv.onpointerup = cv.onpointercancel = () => { rub = null; };
function drivePreview(dt) { touches.length = 0; if (rub) { touches.push({ p: pt.toArray(), speed: Math.min(1.2, pt.distanceTo(last) / dt) }); last.copy(pt); } banner.position.set(0, 1.42, -0.6); banner.lookAt(camera.position); }

function resize() { if (renderer.xr.isPresenting) return; const r = $('stage').getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.fov = camera.aspect < 0.9 ? 56 : 46; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); for (const k of ['size', 'hand']) { $(k).value = prefs.get(k, k === 'size' ? '1.35' : 'right'); $(k).onchange = () => prefs.set(k, $(k).value); }
let before = 0; function step(dt, now, frame) { clock += dt; let palm = null; if (renderer.xr.isPresenting) palm = headset(now, dt, frame); else drivePreview(dt); runBerries(dt); runAcorns(dt); runFolk(dt, palm); banner.animate(dt); fx.animate(dt); }
photograph(); fillBook(); listFolk(); preview(); renderer.setAnimationLoop((now, frame) => { const dt = Math.min(0.05, Math.max(0.001, (now - before) / 1000)); before = now; step(dt, now, frame); renderer.render(scene, camera); });
(async () => { const ok = await navigator.xr?.isSessionSupported('immersive-ar').catch(() => false); $('enter').disabled = !ok; say(ok ? 'Ready. Put the controllers down.' : 'Open this page in the Quest browser to play in your room.'); })();
if (new URLSearchParams(location.search).has('debug')) window.app = { V3, SPECIES, hands, grips, room, friends, eye, tiles, book, step, toss, spawn, banner, throwAcorn, load, setTool, get acorns() { return acorns; }, get loaded() { return loaded; }, renderer, get folk() { return folk; }, get companion() { return companion; }, get berries() { return berries; } };
