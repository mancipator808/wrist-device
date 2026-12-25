// Pure reload rules. Positions are [x,y,z] in metres.
export const SHOTS = 8;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Magazine {
  constructor() { this.shots = SHOTS; this.loaded = true; }
  fire() { if (!this.loaded || this.shots < 1) return false; this.shots--; return true; }
  get empty() { return !this.loaded || this.shots < 1; }
  take() { const s = this.shots; this.loaded = false; this.shots = 0; return s; }
  insert(shots) { this.loaded = true; this.shots = shots; }
}

// One hand's pinch: picks up a spare, or pulls the cartridge out of the other
// wrist, then slots it in. Returns 'grab', 'pull', 'insert', 'drop' or null.
export class Loader {
  constructor() { this.pinching = false; this.held = null; this.closed = 99; }
  // spares: [{ at, ready }], slot: { at, mag } for the launcher on the other wrist, or null
  update(index, thumb, spares, slot) {
    if (!index || !thumb) { this.lost = (this.lost || 0) + 1; if (this.held && this.lost > 40) return this.#drop(); return null; }
    this.lost = 0; const gap = dist(index, thumb), at = index.map((v, i) => (v + thumb[i]) / 2); this.at = at; const was = this.pinching;
    this.pinching = gap < (was ? 0.04 : 0.024);
    if (this.held) {
      if (slot) {
        const d = dist(at, slot.at); if (d > 0.09) this.held.clear = true;
        if (this.held.clear && d < 0.055) { const { shots } = this.held; this.held = null; this.closed = 99; this.swapped = slot.mag.loaded; slot.mag.insert(shots); return 'insert'; }
      }
      return this.pinching ? null : this.#drop();
    }
    // A short window after closing the fingers, so a slightly early pinch still catches.
    this.closed = this.pinching ? (was ? this.closed + 1 : 0) : 99; if (this.closed > 30) return null;
    let best = -1, near = 0.075; spares.forEach((s, i) => { const d = dist(at, s.at); if (s.ready && d < near) { near = d; best = i; } });
    if (best >= 0) { this.held = { shots: SHOTS, clear: true }; this.from = best; return 'grab'; }
    if (slot?.mag.loaded && dist(at, slot.at) < 0.035) { this.held = { shots: slot.mag.take(), clear: false }; return 'pull'; }
    return null;
  }
  #drop() { this.dropped = this.held; this.held = null; return 'drop'; }
}
