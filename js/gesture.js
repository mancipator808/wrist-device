// Pure hand logic. Joints come in as a function name -> [x,y,z] or null.
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const CHAIN = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];

// 1 = straight finger, about 0.5 = curled into the palm.
export function straightness(get, finger) {
  const p = CHAIN.map((n) => get(`${finger}-finger-${n}`)); if (p.some((q) => !q)) return null;
  let len = 0; for (let i = 1; i < 5; i++) len += dist(p[i], p[i - 1]);
  return len ? dist(p[4], p[0]) / len : null;
}

// Fire: middle and ring curl while the index stays out. Opening them lets go.
export class FireGesture {
  constructor() { this.held = false; this.ready = false; this.armed = false; this.since = 0; this.lost = 0; }
  update(now, get) {
    const [i, m, r, p] = ['index', 'middle', 'ring', 'pinky'].map((f) => straightness(get, f));
    if ([i, m, r, p].includes(null)) {
      this.lost ||= now; this.ready = false;
      if (this.held && now - this.lost > 400) { this.held = false; this.armed = false; return 'release'; }
      return null;                                     // ride out short tracking gaps
    }
    this.lost = 0; const pair = (m + r) / 2; this.ready = i > 0.86;
    if (this.held) {
      if (pair > 0.84 || i < 0.66) { this.held = false; this.armed = pair > 0.84; return 'release'; }
      return null;
    }
    if (pair > 0.84) { this.armed = true; this.since = 0; return null; }
    const shape = m < 0.76 && r < 0.76 && i > 0.86 && p > 0.76;
    if (!this.armed || !shape) { this.since = 0; return null; }
    this.since ||= now; if (now - this.since < 25) return null;
    this.held = true; this.armed = false; this.since = 0; return 'fire';
  }
}
