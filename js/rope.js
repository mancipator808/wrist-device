// Pure line physics: flying, then stuck, then loose. Positions are metres.
export const POINTS = 18; const SPEED = 24, LIFE = 5, G = 9.8;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Line {
  // hit: { point, normal, target } or null for a miss
  constructor(origin, dir, hit, reach = 9) {
    this.end = hit ? [...hit.point] : origin.map((v, i) => v + dir[i] * reach); this.hit = hit; this.from = [...origin];
    this.total = Math.max(0.01, dist(origin, this.end)); this.gone = 0; this.state = 'flying'; this.held = true; this.age = 0; this.fade = 1; this.rest = 0; this.phase = Math.random() * 6;
    this.p = Array.from({ length: POINTS }, () => [...origin]); this.q = this.p.map((v) => [...v]);
  }
  release() { this.held = false; }
  // Returns 'stick' or 'miss' on the frame the tip arrives. anchor may move (a snagged lantern).
  update(dt, hand, anchor) {
    const N = POINTS - 1;
    if (this.state === 'flying') {
      this.gone += SPEED * dt; const t = Math.min(1, this.gone / this.total), start = this.held ? hand : this.p[0]; if (anchor) this.end = [...anchor];
      for (let k = 0; k <= N; k++) {
        const u = k / N, wob = Math.sin(u * 15 - this.gone * 5 + this.phase) * 0.035 * Math.sin(Math.PI * u) * (1 - t);
        for (let i = 0; i < 3; i++) { this.p[k][i] = start[i] + (this.end[i] - start[i]) * t * u; } this.p[k][1] += wob; this.p[k][0] += wob * 0.6; this.q[k] = [...this.p[k]];
      }
      if (t < 1) return null;
      this.rest = dist(start, this.end); this.state = 'set'; return this.hit ? 'stick' : 'miss';
    }
    const tied = this.hit && !this.dropped;
    if (!this.held) { this.age += dt; this.fade = Math.max(0, Math.min(1, (LIFE - this.age) / 1.2)); }
    if (this.held) this.rest = Math.max(this.rest, 0.05);
    const seg = (this.held ? Math.min(this.rest, dist(hand, anchor || this.end)) * 1.003 : this.rest * 1.06) / N, drag = 0.985;
    for (let k = 0; k <= N; k++) { const p = this.p[k], q = this.q[k]; for (let i = 0; i < 3; i++) { const v = (p[i] - q[i]) * drag; q[i] = p[i]; p[i] += v; } p[1] -= G * (this.held ? 0.2 : 1) * dt * dt; }
    for (let it = 0; it < (this.held ? 30 : 14); it++) {
      if (this.held) this.p[0] = [...hand]; if (tied) this.p[N] = [...(anchor || this.end)];
      for (let k = 0; k < N; k++) {
        const a = this.p[k], b = this.p[k + 1], d = dist(a, b) || 1e-6; if (d <= seg) continue;
        const wa = k === 0 && this.held ? 0 : 1, wb = k + 1 === N && tied ? 0 : 1; if (!(wa + wb)) continue; const c = (d - seg) / d / (wa + wb);
        for (let i = 0; i < 3; i++) { const e = (b[i] - a[i]) * c; a[i] += e * wa; b[i] -= e * wb; }
      }
    }
    if (this.held) this.p[0] = [...hand]; if (tied) this.p[N] = [...(anchor || this.end)];
    for (const p of this.p) if (p[1] < 0.004 && this.floor) p[1] = 0.004;
    return null;
  }
  get done() { return this.fade <= 0; }
}

// A paper lantern that bobs at home, can be snagged and yanked, then drifts back.
export class Lantern {
  constructor(home) { this.home = [...home]; this.p = [...home]; this.v = [0, 0, 0]; this.free = 0; this.t = Math.random() * 6; }
  update(dt, pull) {
    this.t += dt; const { p, v } = this;
    if (pull) {                                          // { hand, rest }: a taut line drags it along
      const d = dist(p, pull.hand) || 1e-6, over = d - pull.rest; this.free = 2.5;
      if (over > 0) for (let i = 0; i < 3; i++) v[i] += ((pull.hand[i] - p[i]) / d) * Math.min(over, 0.5) * 95 * dt;
      if (d < 0.35) for (let i = 0; i < 3; i++) v[i] *= Math.exp(-dt * 9);
    } else this.free = Math.max(0, this.free - dt);
    const home = this.free > 0 ? 0 : 3.2, damp = Math.exp(-dt * (pull ? 1.6 : this.free > 0 ? 0.9 : 2.4));
    for (let i = 0; i < 3; i++) { v[i] = (v[i] + (this.home[i] - p[i]) * home * dt) * damp; p[i] += v[i] * dt; }
    if (this.free > 0 && !pull) v[1] -= 0.5 * dt; if (p[1] < 0.15) { p[1] = 0.15; v[1] = Math.abs(v[1]) * 0.5; }
  }
  get at() { return [this.p[0], this.p[1] + Math.sin(this.t * 1.3) * 0.015, this.p[2]]; }
}
