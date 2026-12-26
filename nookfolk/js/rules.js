// Pure game rules: berries, moods and friendship. Metres and seconds, no rendering.
export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), len = (v) => Math.hypot(...v), dist = (a, b) => len(sub(a, b)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const l = len(v) || 1; return v.map((x) => x / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export class Berry {
  constructor(p, v) { this.p = [...p]; this.v = [...v]; this.age = 0; this.landed = false; this.eaten = false; }
  update(dt, cast) {
    this.age += dt; if (this.landed) return null; this.v[1] -= 6.5 * dt; const step = len(this.v) * dt, d = unit(this.v), h = step > 1e-6 && cast(this.p, d, step + 0.02);
    if (!h) { this.p = add(this.p, this.v, dt); if (this.p[1] < 0.018) { this.p[1] = 0.018; this.landed = true; } return null; }
    this.p = add(add(this.p, d, h.distance), h.normal, 0.018); const n = dot(this.v, h.normal); this.v = add(this.v, h.normal, -1.45 * n).map((x) => x * 0.6); if (h.normal[1] > 0.7 && len(this.v) < 0.8) { this.landed = true; this.v = [0, 0, 0]; } return 'bounce';
  }
}

// Works out a gentle, throwable speed from how the hand was moving. A still hand just drops the berry.
export function tossVelocity(swing) { const s = len(swing); if (s < 0.35) return [...swing]; const k = Math.min(5.5, s * 1.35) / s; return add(swing.map((v) => v * k), [0, 1, 0], 0.5); }

export class Folk {
  // surface: { point, normal, kind }
  constructor(species, surface, rare = false, size = 1) { this.size = size; this.cool = 2.2; this.species = species; this.rare = rare; this.p = [...surface.point]; this.up = [...surface.normal]; this.home = [...surface.point]; this.homeUp = [...surface.normal]; this.kind = surface.kind; this.state = 'peek'; this.t = 0; this.trust = 0; this.pet = 0; this.wait = 1 + Math.random() * 2; this.hop = null; this.age = 0; this.happy = 0; this.face = [0, 0, 1]; }
  leap(to, up, pace = 1) { const d = dist(this.p, to); this.hop = { from: [...this.p], to: [...to], up0: [...this.up], up1: [...up], t: 0, len: Math.max(0.3, d / (1.5 * pace)), high: Math.min(0.35, 0.05 + d * 0.22) }; if (d > 0.02) this.face = unit(sub(to, this.p)); }
  get hopping() { return this.hop ? this.hop.t / this.hop.len : 0; }
  // world: { berries, hands: [{ p, speed }], spot, eye }. spot is where a trusting creature waits in front of you.
  // Returns 'notice', 'eat', 'trusts', 'friend', 'scared', 'leave', 'land' or null.
  update(dt, world) {
    this.t += dt; this.age += dt; this.happy = Math.max(0, this.happy - dt * 0.6); const near = world.hands.reduce((m, h) => (dist(h.p, this.p) < (m ? dist(m.p, this.p) : 9) ? h : m), null), gap = near ? dist(near.p, add(this.p, this.up, 0.09 * this.size)) : 9;
    if (this.hop) { const h = this.hop; h.t += dt; const k = Math.min(1, h.t / h.len), e = k * k * (3 - 2 * k); this.up = unit(add(mix(h.up0, h.up1, e), [0, 1e-4, 1e-4])); this.p = add(mix(h.from, h.to, k), h.up1[1] > 0.5 || h.up0[1] > 0.5 ? [0, 1, 0] : this.up, Math.sin(Math.PI * k) * h.high); if (k >= 1) { this.p = [...h.to]; this.up = [...h.up1]; this.hop = null; return 'land'; } return null; }
    if (world.eye && this.state !== 'eat') { const to = sub(world.eye, this.p); if (this.state === 'trust' || this.state === 'friend' || this.t % 6 < 3) this.face = unit(to); }
    if (this.state === 'gone' || this.state === 'caught') return null;
    if (this.state === 'peek') { if (this.t > 1) this.#set('idle'); return null; }
    if (this.state === 'idle') {
      if (gap < 0.28 && near.speed > 1.1) { this.#set('gone'); return 'scared'; }
      const b = this.#berry(world.berries); if (b) { this.goal = b; b.for = this; this.#set('seek'); return 'notice'; }
      if (this.age > 75 && !this.trust) { this.#set('gone'); return 'leave'; }
      if (this.kind !== 'air' && (this.wait -= dt) < 0) { this.wait = 2 + Math.random() * 3; const a = Math.random() * 6.28, s = unit(Math.abs(this.homeUp[1]) > 0.8 ? [1, 0, 0] : [-this.homeUp[2], 0, this.homeUp[0]]), u = [this.homeUp[1] * s[2] - this.homeUp[2] * s[1], this.homeUp[2] * s[0] - this.homeUp[0] * s[2], this.homeUp[0] * s[1] - this.homeUp[1] * s[0]]; this.leap(add(add(this.home, s, Math.cos(a) * 0.1), u, Math.sin(a) * 0.1), this.homeUp, 0.6); } return null;
    }
    if (this.state === 'seek') {
      const b = this.goal; if (b.eaten || b.age > 25) { this.#set('idle'); return null; } const flat = sub(this.p, b.p), side = unit([flat[0], 0, flat[2] || 0.01]), at = add([b.p[0], b.p[1] - 0.018, b.p[2]], side, 0.1 * this.size), d = dist(this.p, at);
      if (d < 0.05) { this.face = unit(sub(b.p, this.p)); this.#set('eat'); return null; } const same = Math.abs(this.p[1] - at[1]) < 0.12 && this.up[1] > 0.8; this.leap(same && d > 0.4 ? add(this.p, unit(sub(at, this.p)), 0.34) : at, [0, 1, 0], same ? 1 : 1.2); return null;
    }
    if (this.state === 'eat') { if (this.t < 1.1) return null; this.goal.eaten = true; this.home = [...this.p]; this.homeUp = [0, 1, 0]; return this.feed(); }
    if (this.state === 'trust') {
      if (world.spot && dist(this.p, world.spot) > (this.t < 0.1 ? 0.05 : 0.6)) { this.leap(world.spot, [0, 1, 0]); return null; }
      if (gap < 0.13 * this.size && near.speed > 0.03 && near.speed < 1.4) { this.pet += dt; this.happy = Math.min(1, this.happy + dt * 3); } else this.pet = Math.max(0, this.pet - dt * 0.15);
      if (this.pet > 1.2) { this.#set('friend'); this.happy = 1; return 'friend'; } return null;
    }
    if (this.state === 'friend') { if (world.spot && dist(this.p, world.spot) > 0.8) this.leap(world.spot, [0, 1, 0]); else if (world.stroll && (this.wait -= dt) < 0) { this.wait = 1.5 + Math.random() * 3; const a = Math.random() * 6.28; this.leap(add(this.home, [Math.cos(a), 0, Math.sin(a)], 0.16), [0, 1, 0], 0.7); } this.cool = Math.max(0, this.cool - dt); if (gap < 0.12 * this.size) { this.happy = Math.min(1, this.happy + dt * 2); if (!this.cool) { this.cool = 2.2; return 'trick'; } } const b = world.berries.find((x) => x.landed && !x.eaten && !x.for && dist(x.p, this.p) < 0.9); if (b) { b.eaten = true; this.happy = 1; return 'treat'; } }
    return null;
  }
  capture() { this.goal = null; this.hop = null; this.#set('caught'); }
  // Out of a burst acorn. After three escapes it has had enough and leaves.
  escape(p) { this.p = [p[0], p[1] - 0.028, p[2]]; this.up = [0, 1, 0]; this.home = [...this.p]; this.homeUp = [0, 1, 0]; this.escapes = (this.escapes || 0) + 1; this.#set(this.escapes > 2 ? 'gone' : 'idle'); this.wait = 0.8; this.age = 0; }
  // One berry eaten, from the floor or straight from your fingers.
  feed() { this.trust++; this.happy = 1; this.age = 0; if (this.trust >= this.species.needs) { this.#set('trust'); return 'trusts'; } this.#set('idle'); this.wait = 1.5; return 'eat'; }
  #berry(list) { let best = null, d = 2.8; for (const b of list) { if (!b.landed || b.eaten || (b.for && b.for !== this)) continue; const k = dist(b.p, this.p); if (k < d) { d = k; best = b; } } return best; }
  #set(s) { this.state = s; this.t = 0; }
}

// How likely one wobble is to hold: shy kinds are harder, and every berry helps. Full trust never fails.
export const holdChance = (folk) => (folk.state === 'trust' || folk.trust >= folk.species.needs ? 1 : Math.min(0.97, [0.93, 0.88, 0.8, 0.72][folk.species.needs] + folk.trust * 0.08));

// Bends a throw a little toward a creature it was nearly going to hit.
export function assist(p, v, targets) {
  const s = len(v); if (s < 1) return v; const d = unit(v); let best = null, score = 0.93;
  for (const t of targets) { const to = sub(t, p), l = len(to), c = dot(unit([to[0], to[1] * 0.4, to[2]]), unit([d[0], d[1] * 0.4, d[2]])); if (l < 5 && c > score) { score = c; best = to; } }
  if (!best) return v; const T = Math.max(0.12, len(best) / s), ideal = add(best.map((x) => x / T), [0, 1, 0], 3.25 * T); return mix(v, ideal, 0.85);
}

// The catching acorn: it flies, opens on a creature, drops, wobbles up to three times, then clicks shut or bursts.
export class Acorn {
  constructor(p, v, cargo = null, rand = Math.random) { this.p = [...p]; this.v = [...v]; this.cargo = cargo; this.rand = rand; this.state = 'fly'; this.t = 0; this.age = 0; this.wobbles = 0; this.guest = null; this.done = false; this.normal = [0, 1, 0]; }
  #set(s) { this.state = s; this.t = 0; }
  // Returns 'hit', 'bounce', 'land', 'wobble', 'caught', 'burst', 'release' or null.
  update(dt, cast, folk) {
    this.t += dt; this.age += dt; if (this.done) return null;
    if (this.state === 'fly' && !this.cargo) for (const f of folk) { if (!['peek', 'idle', 'seek', 'eat', 'trust'].includes(f.state)) continue; const c = add(f.p, f.up, 0.09 * f.size), step = this.v.map((x) => x * dt), k = Math.max(0, Math.min(1, dot(sub(c, this.p), step) / (dot(step, step) || 1))); if (dist(add(this.p, step, k), c) < 0.11 * f.size + 0.03) { this.p = add(this.p, step, k); this.guest = f; this.chance = holdChance(f); f.capture(); const away = unit([-this.v[0], 0, -this.v[2] || 0.01]); this.v = [0, 0, 0]; this.rest = add(add(c, away, 0.12), [0, 1, 0], 0.12); this.#set('pull'); return 'hit'; } }
    if (this.state === 'pull') { this.p = mix(this.p, this.rest, 1 - Math.exp(-dt * 10)); if (this.t > 0.75) this.#set('drop'); return null; }
    if (this.state === 'fly' || this.state === 'drop') {
      this.v[1] -= 6.5 * dt; const step = len(this.v) * dt, d = unit(this.v); let h = step > 1e-6 && cast(this.p, d, step + 0.03); if (!h && this.p[1] + this.v[1] * dt < 0.028) h = { distance: Math.max(0, this.p[1] - 0.028), normal: [0, 1, 0] };
      if (!h) { this.p = add(this.p, this.v, dt); if (this.age > 12) this.done = true; return null; }
      this.p = add(this.p, d, Math.max(0, h.distance - 0.028)); const floor = h.normal[1] > 0.7; if (floor && this.cargo) { this.#set('open'); return 'release'; } const n = dot(this.v, h.normal); this.v = add(this.v, h.normal, -1.4 * n).map((x) => x * 0.55); this.p = add(this.p, h.normal, 0.004);
      if (floor && Math.abs(this.v[1]) < 0.75) { this.v = [0, 0, 0]; this.#set(this.guest ? 'wobble' : 'rest'); this.wait = 0.7; return 'land'; } return 'bounce';
    }
    if (this.state === 'wobble' && this.t > this.wait) { if (this.wobbles === 3) { this.#set('caught'); return 'caught'; } if (this.wobbles && this.rand() > this.chance) { this.#set('open'); this.guest.escape(this.p); return 'burst'; } this.wobbles++; this.t = 0; this.wait = 0.95; return 'wobble'; }
    if ((this.state === 'rest' && this.t > 3) || (this.state === 'open' && this.t > 0.9) || (this.state === 'caught' && this.t > 1.7)) this.done = true; return null;
  }
}

// Closed below 2 cm, open again above 3.5 cm.
export class Pinch { constructor() { this.on = false; this.lost = 0; } update(i, t) { if (!i || !t) { if (this.on && ++this.lost > 25) { this.on = false; return 'open'; } return null; } this.lost = 0; const d = dist(i, t); if (!this.on && d < 0.02) { this.on = true; return 'close'; } if (this.on && d > 0.035) { this.on = false; return 'open'; } return null; } }
export class Swing { constructor() { this.h = []; } push(t, p) { this.h.push([t, [...p]]); while (this.h.length > 2 && t - this.h[0][0] > 110) this.h.shift(); } get velocity() { if (this.h.length < 2) return [0, 0, 0]; const a = this.h[0], b = this.h.at(-1), dt = (b[0] - a[0]) / 1000 || 1; return sub(b[1], a[1]).map((v) => v / dt); } get speed() { return len(this.velocity); } }
