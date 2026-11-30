// Hand-worked checks for every slack the chapter prints.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GRAPH,
  propagate,
  countPaths,
  setupCheck,
  holdCheck,
  pathChecks,
  cornerCheck,
  timingReport,
  applyFixes,
  irDrop,
  emLifeRatio,
  runChecks,
  mhz,
} from './signoffModel.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);

test('STA graph: arrival = latest input + own delay; worst path traced back', () => {
  const { at, ends } = propagate(GRAPH);
  // A, B, C at 200 (clock-to-Q). g1 = 200 + 120, g2 = 200 + 180, g3 = 200 + 150.
  assert.equal(at.g1, 320);
  assert.equal(at.g2, 380);
  assert.equal(at.g3, 350);
  assert.equal(at.g4, 580); // max(320, 380) + 200
  assert.equal(at.g5, 500); // max(380, 350) + 120
  assert.equal(at.g6, 740); // max(580, 500) + 160
  const [x, y] = ends;
  assert.equal(x.required, 930); // 1000 − 70
  assert.equal(x.slack, 190);
  assert.deepEqual(x.path, ['B', 'g2', 'g4', 'g6']);
  assert.equal(y.slack, 430);
  assert.equal(countPaths(GRAPH), 7);
  // Slowing g2 to 280 ps and g4, g6 to 280 ps makes X fail: 480 + 280 + 280 = 1040, slack −110.
  const slow = propagate(GRAPH, { g2: 280, g4: 280, g6: 280 });
  assert.equal(slow.ends[0].slack, -110);
});

test('nominal path: setup +40 ps, hold +150 ps, and skew moves them equally in opposite directions', () => {
  const p = pathChecks();
  assert.deepEqual(p.setup, { arrival: 1280, required: 1320, slack: 40 });
  assert.deepEqual(p.hold, { arrival: 630, required: 480, slack: 150 });
  assert.equal(p.skew, 40);
  assert.equal(p.minPeriod, 960);
  const later = pathChecks({ capture: 540 });
  assert.equal(later.setup.slack, 140);
  assert.equal(later.hold.slack, 50);
  // Hold slack does not depend on the period.
  assert.equal(pathChecks({ period: 700 }).hold.slack, 150);
  assert.equal(pathChecks({ period: 700 }).setup.slack, -260);
  near(mhz(1016), 984.252, 1e-3);
});

test('slow corner setup: +40 nominal, −46 with derates, −16 with the CRPR credit', () => {
  assert.equal(cornerCheck('slow', { ocv: false }).slack, 40);
  assert.equal(cornerCheck('slow', { crpr: false }).slack, -46);
  const k = cornerCheck('slow');
  assert.equal(k.launch, 420);
  assert.equal(k.clkToQ, 210);
  assert.deepEqual(k.stages, [105, 147, 168, 84, 210]);
  assert.equal(k.logic, 714);
  assert.equal(k.arrival, 1344);
  assert.equal(k.capture, 418);
  assert.equal(k.crpr, 30);
  assert.equal(k.required, 1328);
  assert.equal(k.slack, -16);
  // A fully shared 400 ps trunk gives 40 ps of credit: −46 + 40 = −6.
  assert.equal(cornerCheck('slow', { trunk: 400 }).slack, -6);
});

test('fast corner hold: +10 nominal, −24.5 with derates, −6.5 with the CRPR credit', () => {
  assert.equal(cornerCheck('fast', { ocv: false }).slack, 10);
  assert.equal(cornerCheck('fast', { crpr: false }).slack, -24.5);
  const k = cornerCheck('fast');
  assert.equal(k.launch, 228);
  assert.equal(k.clkToQ, 95);
  assert.equal(k.logic, 28.5);
  assert.equal(k.arrival, 351.5);
  assert.equal(k.capture, 336);
  assert.equal(k.crpr, 18);
  assert.equal(k.required, 358);
  assert.equal(k.slack, -6.5);
});

test('timing report rows add up to the same arrival, required and slack', () => {
  const s = timingReport('slow');
  assert.equal(s.arrival, 1344);
  assert.equal(s.required, 1328);
  assert.equal(s.slack, -16);
  assert.equal(s.rows.at(-1).desc, 'slack (VIOLATED)');
  const times = s.rows.filter((x) => x.half === 'launch' && x.delay !== null).map((x) => x.time);
  assert.deepEqual(times, [0, 420, 420, 630, 735, 882, 1050, 1134, 1344, 1344]);
  const cap = s.rows.filter((x) => x.half === 'capture' && x.delay !== null).map((x) => x.time);
  assert.deepEqual(cap, [1000, 1418, 1368, 1398, 1398, 1328]);
  const h = timingReport('fast');
  assert.equal(h.arrival, 351.5);
  assert.equal(h.required, 358);
  assert.equal(h.slack, -6.5);
  assert.equal(h.pathType, 'min');
});

test('fixes: each one computed from the worked example', () => {
  assert.deepEqual(applyFixes([]), { setup: -16, hold: -6.5, signoff: false });
  assert.equal(applyFixes(['upsize']).setup, 5); // 210 → 189 ps derated
  assert.equal(applyFixes(['holdcell']).hold, 12.5); // + 20 × 0.95
  assert.equal(applyFixes(['slowclock']).setup, 0);
  assert.equal(applyFixes(['slowclock']).hold, -6.5);
  assert.equal(applyFixes(['pipeline']).setup, 278); // 1328 − (420 + 210 + 420)
  const skew = applyFixes(['skew']);
  assert.equal(skew.setup, 3); // capture 460 × 0.95 = 437
  assert.equal(skew.hold, -27.5); // capture 340 × 1.05 = 357
  assert.deepEqual(applyFixes(['upsize', 'holdcell']), { setup: 5, hold: 12.5, signoff: true });
});

test('setup and hold equations on the Check yourself numbers', () => {
  const q1 = setupCheck({ period: 1250, launch: 300, clkToQ: 180, logic: 1020, capture: 340, uncertainty: 40, setup: 60, crpr: 20 });
  assert.deepEqual(q1, { arrival: 1500, required: 1510, slack: 10 });
  assert.equal(setupCheck({ period: 1250, launch: 300, clkToQ: 180, logic: 1020, capture: 340, uncertainty: 40, setup: 60 }).slack, -10);
  const q2 = holdCheck({ launch: 200, clkToQ: 120, logic: 40, capture: 350, hold: 30, uncertainty: 20 });
  assert.equal(q2.slack, -40);
});

test('IR drop: 4 A through 6 mΩ is 24 mV, 3.2 %, about 3.9 % slower, about 28 ps on 700 ps', () => {
  const a = irDrop(4, 0.006);
  near(a.dropMv, 24);
  near(a.percent, 3.2, 1e-9);
  near(a.slowdown, 3.9, 0.05);
  near(a.extraPs, 27.6, 0.05); // the old text rounded this to 27 ps
  const b = irDrop(50 / 6, 0.006); // 50 mV
  near(b.dropMv, 50, 1e-6);
  near(b.slowdown, 8.8, 0.05);
  near(b.extraPs, 61.5, 0.5);
  near(irDrop(2, 0.01).dropMv, 20); // Check yourself: 2 A × 10 mΩ
});

test("Black's equation: 105 → 115 °C halves life; 2 × current density with n = 1.2 leaves 0.44", () => {
  near(1 / emLifeRatio({ tempC: 115 }), 2.04, 0.005);
  near(emLifeRatio({ jRatio: 2, tempC: 105 }), 0.435, 0.001);
  near(emLifeRatio({ jRatio: 0.553, tempC: 115 }), 1, 0.01);
  near(emLifeRatio({ jRatio: 1.5, tempC: 105, n: 2 }), 0.444, 0.001);
  near(emLifeRatio({ jRatio: 1.5, tempC: 105, n: 1.2 }), 0.615, 0.001);
});

test('signoff checks: each planted mistake fails a different check', () => {
  const fails = (id) => runChecks(id).filter((c) => c.fails).map((c) => c.id);
  assert.deepEqual(fails('spacing'), ['drc']);
  assert.deepEqual(fails('open'), ['lvs']);
  assert.deepEqual(fails('eco'), ['lec']);
  assert.deepEqual(fails('droop'), ['sta', 'ir']);
  assert.deepEqual(fails('none'), []);
});
