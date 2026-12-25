import test from 'node:test';
import assert from 'node:assert/strict';
import { WristControls } from '../js/interaction.js';
const geom = { faceY: 0.037, faceR: 0.016, dialR: 0.021, rise: 0.013 };
const make = () => { const c = new WristControls(geom, 10, 12); let now = 1000; return { c, at: (i, t = [0.2, 0.2, 0], ms = 14) => c.update((now += ms), i, t), wait: (ms) => (now += ms), now: () => now }; };
const jab = (h) => { h.wait(400); const top = h.c.faceY, ev = []; for (const y of [0.04, 0.02, 0.012, 0.004, 0.001, 0.02]) ev.push(...h.at([0, top + y, 0])); return ev; };
const awake = () => { const h = make(); jab(h); h.c.raised = 1; h.wait(400); return h; };
const grip = (h, a, r = 0.024) => { const y = h.c.faceY - 0.003; return h.at([Math.cos(a) * r, y, -Math.sin(a) * r], [-Math.cos(a) * r, y, Math.sin(a) * r]); };

test('press opens, then activates, then finishes', () => { const h = make(); assert.deepEqual(jab(h), ['open']); h.c.raised = 1; assert.deepEqual(jab(h), ['activate']); h.c.raised = 0; assert.deepEqual(jab(h), ['finish']); });
test('resting a finger on the face fires once', () => { const h = make(); jab(h); const ev = []; for (let k = 0; k < 100; k++) ev.push(...h.at([0, h.c.faceY + 0.002, 0])); assert.deepEqual(ev, ['activate']); });
test('a finger from below or the side does nothing', () => { const h = make(); const ev = []; for (let k = 0; k < 30; k++) ev.push(...h.at([0.06 - k * 0.002, 0.03, 0])); assert.deepEqual(ev, []); });
test('a full clockwise turn visits all ten slots and returns', () => { const h = awake(); const seen = []; for (let k = 0; k <= 120; k++) { grip(h, 0.3 - (k / 120) * Math.PI * 2); if (seen.at(-1) !== h.c.selected) seen.push(h.c.selected); } assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0]); assert.equal(h.c.state, 'awake'); });
test('letting go snaps to the slot and does not press', () => { const h = awake(); for (let k = 0; k <= 10; k++) grip(h, -k * 0.075); assert.equal(h.c.selected, 1); const ev = h.at([0, h.c.faceY + 0.03, 0]); assert.deepEqual(ev, []); assert.ok(Math.abs(h.c.dialAngle + h.c.step) < 1e-9); });
test('a tracking jump does not spin the dial', () => { const h = awake(); grip(h, 0); grip(h, 2); assert.equal(h.c.selected, 0); });
test('pinch and slide beside the wrist also changes slot', () => { const h = awake(); for (let k = 0; k <= 20; k++) { const x = -0.05 + k * 0.0055; h.at([x, 0.12, 0.05], [x, 0.11, 0.05]); } assert.equal(h.c.selected, 3); });
test('losing the hand mid-turn is safe', () => { const h = awake(); grip(h, 0); h.at(null, null); assert.equal(h.c.grabbed, false); });
test('it times out', () => { const h = awake(); jab(h); assert.equal(h.c.state, 'active'); h.wait(12000); assert.deepEqual(h.at(null, null), ['finish']); const g = awake(); g.wait(16000); assert.deepEqual(g.at(null, null), ['close']); });
