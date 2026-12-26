// Pure weapon rules: fists, throws and the ricochet. Metres and seconds, no rendering.
const CHAIN = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), len = (v) => Math.hypot(...v), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => { const l = len(v) || 1; return v.map((x) => x / l); }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

export const WEAPONS = [
  { id: 'shield', name: 'Ricochet shield', color: 0xc6ff3d, tip: 'Make a fist to grab it, swing and open your hand to throw. It bounces and comes back.' },
  { id: 'bolt', name: 'Bolts', color: 0xff2e88, tip: 'Make a fist to charge, open your hand to fire.' },
  { id: 'beam', name: 'Mirror beam', color: 0x8d4dff, tip: 'Hold a fist. The beam bounces off your walls.' },
  { id: 'pulse', name: 'Shockwave', color: 0xff8a1f, tip: 'Make a fist to charge, open your hand to blast.' },
  { id: 'line', name: 'Light line', color: 0x4dffd8, tip: 'Make a fist to fire and hold on, open your hand to let go.' },
];

// 1 = straight finger, about 0.5 = curled into the palm.
export function straightness(get, finger) {
  const p = CHAIN.map((n) => get(`${finger}-finger-${n}`)); if (p.some((q) => !q)) return null;
  let l = 0; for (let i = 1; i < 5; i++) l += dist(p[i], p[i - 1]); return l ? dist(p[4], p[0]) / l : null;
}

// Fist and open hand, with hysteresis. Returns 'close', 'open' or null.
export class Fist {
  constructor() { this.closed = false; this.since = 0; this.lost = 0; this.ready = false; }
  update(now, get) {
    const s = ['index', 'middle', 'ring', 'pinky'].map((f) => straightness(get, f));
    if (s.includes(null)) { this.lost ||= now; if (this.closed && now - this.lost > 350) { this.closed = this.ready = false; return 'open'; } return null; }
    this.lost = 0; const front = (s[0] + s[1]) / 2, all = (s[0] + s[1] + s[2] + s[3]) / 4;
    if (this.closed) { if (front > 0.8 || all > 0.82) { this.closed = false; return 'open'; } return null; }
    if (all > 0.82) this.ready = true;                      // the hand has to have been open first
    if (!this.ready || s[0] > 0.72 || s[1] > 0.72 || all > 0.72) { this.since = 0; return null; }
    this.since ||= now; if (now - this.since < 30) return null; this.since = 0; this.closed = true; this.ready = false; return 'close';
  }
}

// Remembers the last tenth of a second of movement, so the throw uses the swing and not the finger flick.
export class Swing {
  constructor() { this.h = []; }
  push(t, p) { this.h.push([t, [...p]]); while (this.h.length > 2 && t - this.h[0][0] > 110) this.h.shift(); }
  velocity() { if (this.h.length < 2) return [0, 0, 0]; const [a, b] = [this.h[0], this.h.at(-1)], dt = (b[0] - a[0]) / 1000 || 1; return b[1].map((v, i) => (v - a[1][i]) / dt); }
}
export function throwVelocity(swing, aim) {
  const s = len(swing); if (s < 0.6) return aim.map((v) => v * 5);
  return unit(mix(unit(swing), aim, 0.5)).map((v) => v * Math.min(12, Math.max(5, s * 3)));
}

export const MAX_BOUNCES = 7;
export class Shield {
  constructor() { this.state = 'worn'; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.bounces = 0; this.age = 0; }
  launch(p, v) { this.state = 'flying'; this.p = [...p]; this.v = [...v]; this.bounces = 0; this.age = 0; }
  // cast(p, dir, far) -> { distance, normal } or null; targets: [[x,y,z], ...] still standing
  // Returns { bounce } or { caught } or {}.
  update(dt, hand, cast, targets = []) {
    if (this.state === 'worn') return {}; this.age += dt; const out = {};
    if (this.state === 'flying') {
      let left = len(this.v) * dt;
      for (let k = 0; k < 3 && left > 1e-5; k++) {
        const d = unit(this.v), hit = cast(this.p, d, left + 0.1);
        if (!hit || hit.distance - 0.1 > left) { this.p = this.p.map((x, i) => x + d[i] * left); break; }
        const go = Math.max(0, hit.distance - 0.1); this.p = this.p.map((x, i) => x + d[i] * go); left -= go;
        const n = hit.normal, vn = dot(this.v, n); if (vn < 0) this.v = this.v.map((x, i) => x - 2 * vn * n[i]);
        this.bounces++; out.bounce = { at: this.p.map((x, i) => x - n[i] * 0.09), normal: n, count: this.bounces };
        // Leans toward a target that is roughly where the bounce was going anyway.
        const now = unit(this.v); let best = null, score = 0.78; for (const t of targets) { const to = unit(t.map((x, i) => x - this.p[i])), c = dot(to, now); if (c > score && dot(to, n) > 0.05) { score = c; best = to; } }
        if (best) { const s = len(this.v); this.v = best.map((x) => x * s); }
        if (this.bounces >= MAX_BOUNCES) { this.state = 'returning'; break; }
      }
      if (this.age > 3.5) this.state = 'returning'; return out;
    }
    if (!hand) return out;
    const to = hand.map((x, i) => x - this.p[i]), d = len(to), s = Math.min(13, 5 + this.age * 2.2), k = 1 - Math.exp(-dt * (5 + 6 / Math.max(0.3, d)));
    this.v = mix(this.v, unit(to).map((x) => x * s), k); const step = len(this.v) * dt; if (d < 0.17 || step >= d) { this.state = 'worn'; out.caught = true; return out; }
    this.p = this.p.map((x, i) => x + this.v[i] * dt); return out;
  }
}

// Path of a beam that reflects. Stops early at a target. Returns points, hits and the target index.
export function beamPath(from, dir, cast, targets, bounces = 3, reach = 9) {
  const points = [[...from]], hits = []; let p = [...from], d = unit(dir), left = reach, struck = -1;
  for (let k = 0; k <= bounces && left > 0.05; k++) {
    const hit = cast(p, d, left); let end = hit ? hit.distance : left; struck = -1;
    targets.forEach((t, i) => { if (!t) return; const to = t.map((x, j) => x - p[j]), a = dot(to, d), off = Math.sqrt(Math.max(0, dot(to, to) - a * a)); if (a > 0.05 && a < end && off < 0.13) { end = a; struck = i; } });
    p = p.map((x, i) => x + d[i] * end); points.push([...p]); left -= end; if (struck >= 0 || !hit) break;
    hits.push({ at: [...p], normal: hit.normal }); const n = dot(d, hit.normal); d = d.map((x, i) => x - 2 * n * hit.normal[i]); p = p.map((x, i) => x + hit.normal[i] * 0.004);
  }
  return { points, hits, struck };
}
