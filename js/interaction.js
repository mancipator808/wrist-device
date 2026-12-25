// Pure touch logic, no rendering. All positions are metres in device space:
// +Y out of the back of the wrist, -Z toward the fingers, origin at the device centre.
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TIP = 0.007;          // fingertip pad radius
const PRESS = 0.003;        // how far past the surface counts as a press

export class WristControls {
  // geom: { faceY, faceR, dialR, rise }
  constructor(geom, count = 10, activeSeconds = 12) {
    this.geom = geom; this.count = count; this.activeMs = activeSeconds * 1000;
    this.state = 'asleep'; this.selected = 0; this.dialAngle = 0;
    this.raised = 0;        // 0..1, animated by the renderer and fed back here
    this.pressDepth = 0; this.grabbed = false; this.dragging = false;
    this.armed = false; this.quietUntil = 0; this.lastTouch = 0; this.activeUntil = 0;
  }
  get step() { return (Math.PI * 2) / this.count; }
  get faceY() { return this.geom.faceY + this.geom.rise * this.raised; }

  // Same result as a fingertip press. Returns the event name.
  press(now) {
    this.quietUntil = now + 350; this.lastTouch = now;
    if (this.state === 'asleep') { this.state = 'awake'; return 'open'; }
    if (this.state === 'awake') { this.state = 'active'; this.activeUntil = now + this.activeMs; return 'activate'; }
    this.state = 'asleep'; return 'finish';
  }
  turn(steps, now) {
    if (this.state !== 'awake') return false;
    this.dialAngle = (Math.round(this.dialAngle / this.step) - steps) * this.step;
    this.lastTouch = now; return this.#pick();
  }
  #pick() {
    const n = Math.round(-this.dialAngle / this.step);
    const next = ((n % this.count) + this.count) % this.count;
    if (next === this.selected) return false;
    this.selected = next; return true;
  }
  #release(now) {
    this.dialAngle = Math.round(this.dialAngle / this.step) * this.step;
    this.grabbed = this.dragging = false; this.quietUntil = now + 300; this.armed = false;
  }

  // index and thumb are [x,y,z] fingertip positions, or null while the hand is not tracked.
  update(now, index, thumb) {
    const events = [];
    if (this.state === 'active' && now >= this.activeUntil) { this.state = 'asleep'; events.push('finish'); }
    if (this.state === 'awake' && !this.grabbed && !this.dragging && now - this.lastTouch > 15000) { this.state = 'asleep'; events.push('close'); }
    if (!index || !thumb) {
      if (this.grabbed || this.dragging) this.#release(now);
      this.armed = false; this.pressDepth = 0; return events;
    }
    if (this.state === 'awake') this.#turning(now, index, thumb, events);
    else if (this.grabbed || this.dragging) this.#release(now);
    if (!this.grabbed && !this.dragging) this.#pressing(now, index, events);
    else this.pressDepth = 0;
    return events;
  }

  #turning(now, i, t, events) {
    const R = this.geom.dialR, y = this.faceY;
    const ri = Math.hypot(i[0], i[2]), rt = Math.hypot(t[0], t[2]);
    const angle = Math.atan2(-(i[2] - t[2]), i[0] - t[0]);
    const spread = Math.abs(wrapAngle(Math.atan2(-i[2], i[0]) - Math.atan2(-t[2], t[0])));
    const near = (r, p, pad) => r > R - 0.008 - pad && r < R + 0.018 + pad && Math.abs(p[1] - y + 0.004) < 0.018 + pad;

    if (this.grabbed) {
      if (!near(ri, i, 0.012) || !near(rt, t, 0.012)) { this.#release(now); return; }
      const d = wrapAngle(angle - this.lastAngle); this.lastAngle = angle;
      if (Math.abs(d) < 0.6) this.dialAngle += d;      // a bigger jump is a tracking glitch
      this.lastTouch = now;
      if (this.#pick()) events.push('select');
      return;
    }
    const pinch = Math.hypot(i[0] - t[0], i[1] - t[1], i[2] - t[2]);
    const mid = [(i[0] + t[0]) / 2, (i[1] + t[1]) / 2, (i[2] + t[2]) / 2];
    const away = Math.hypot(...mid);
    if (this.dragging) {
      if (pinch > 0.032 || away > 0.45) { this.#release(now); return; }
      const dx = mid[0] - this.dragX; this.dragX = mid[0];
      if (Math.abs(dx) < 0.08) this.dialAngle -= (dx / 0.035) * this.step;
      this.lastTouch = now;
      if (this.#pick()) events.push('select');
      return;
    }
    if (now < this.quietUntil) return;
    if (near(ri, i, 0) && near(rt, t, 0) && spread > 1.4) {
      this.grabbed = true; this.lastAngle = angle; this.lastTouch = now; events.push('grab');
    } else if (pinch < 0.018 && away > R + 0.045 && away < 0.35) {
      this.dragging = true; this.dragX = mid[0]; this.lastTouch = now; events.push('grab');
    }
  }

  #pressing(now, i, events) {
    const r = Math.hypot(i[0], i[2]);
    const gap = i[1] - TIP - this.faceY;               // negative once the finger is in the face
    const over = r < this.geom.faceR + 0.003;
    this.pressDepth = over && gap < 0 && gap > -0.045 ? Math.min(-gap, this.geom.rise * this.raised + 0.002) : 0;
    if (gap > 0.008 && r < this.geom.faceR * 3) this.armed = true;
    if (now < this.quietUntil) return;
    if (this.armed && over && gap <= -PRESS && gap > -0.045) {
      this.armed = false; events.push(this.press(now));
    }
  }
}
