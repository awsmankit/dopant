import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bouncePattern,
  capCurrent,
  capEnergy,
  gapCurrent,
  gapLeft,
  charge,
  coilVoltage,
  cutoff,
  DEBOUNCE,
  highPassGain,
  highPassPhase,
  idealCapImpedance,
  inductorEnergy,
  lowPassGain,
  lowPassPhase,
  nodeTarget,
  realCapImpedance,
  rcVoltage,
  riseRate,
  rlCurrent,
  rlTau,
  segmentCurrents,
  selfResonance,
  simulateDebounce,
  timeToReach,
  toDb,
  voltageAt,
} from './capModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b}, got ${a}`);

test('capacitor basics from the chapter', () => {
  near(charge(10e-6, 5), 50e-6, 1e-12, 'Q = CV'); // 50 µC
  near(capEnergy(100e-6, 5), 1.25e-3, 1e-12, '½CV²'); // 1.25 mJ
  near(capCurrent(10e-6, 5, 50e-3), 1e-3, 1e-12, '1 mA into 10 µF for 50 ms gives 5 V');
  // check question 1: 47 µF, 2 mA, 3 V takes 70.5 ms and stores 211.5 µJ
  near(3 / (2e-3 / 47e-6), 70.5e-3, 0.05e-3);
  near(capEnergy(47e-6, 3), 211.5e-6, 1e-9);
  // decoupling illustration: 0.5 A for 20 ns from 100 nF droops 0.1 V
  near((0.5 * 20e-9) / 100e-9, 0.1, 1e-12);
});

test('piecewise voltage and the current each segment draws', () => {
  const knots = [[0, 0], [25e-3, 2.5], [50e-3, 5], [75e-3, 5], [100e-3, 0]];
  const segs = segmentCurrents(10e-6, knots);
  near(segs[0].i, 1e-3, 1e-12);
  near(segs[1].i, 1e-3, 1e-12);
  assert.equal(segs[2].i, 0);
  near(segs[3].i, -2e-3, 1e-12);
  near(voltageAt(knots, 12.5e-3), 1.25, 1e-12);
  near(voltageAt(knots, 87.5e-3), 2.5, 1e-12);
});

test('RC filter values from the chapter table', () => {
  near(cutoff(1600, 100e-9), 995, 0.5, 'fc for 1.6 kΩ and 100 nF');
  near(cutoff(1e4, 1e-6), 15.9, 0.05, 'coupling capacitor high-pass');
  near(cutoff(4700, 100e-9), 338.6, 0.1, 'check question 3');
  const rows = [
    [0.1, 0.995, -0.04, -5.7],
    [0.5, 0.894, -0.97, -26.6],
    [1, 0.707, -3.01, -45],
    [2, 0.447, -6.99, -63.4],
    [10, 0.0995, -20.04, -84.3],
    [100, 0.01, -40.0, -89.4],
  ];
  for (const [r, g, db, ph] of rows) {
    near(lowPassGain(r, 1), g, 0.0006, `gain at ${r} fc`);
    near(toDb(lowPassGain(r, 1)), db, 0.006, `dB at ${r} fc`);
    near(lowPassPhase(r, 1), ph, 0.06, `phase at ${r} fc`);
  }
  near(highPassGain(1, 1), Math.SQRT1_2, 1e-12);
  near(highPassPhase(1, 1), 45, 1e-9);
  near(toDb(highPassGain(0.1, 1)), -20.04, 0.01);
});

test('RL circuit from the chapter', () => {
  near(rlTau(0.1, 50), 2e-3, 1e-15, '100 mH and 50 Ω');
  near(rlTau(0.01, 20), 0.5e-3, 1e-15, 'check question 5');
  near(inductorEnergy(0.01, 0.6), 1.8e-3, 1e-12);
  near(inductorEnergy(10e-6, 2), 20e-6, 1e-15);
  near(rlCurrent(1, 0, 0.6), 0.379, 0.001, '63 % of 0.6 A after one τ');
  assert.equal(rlCurrent(0, 0, 0.1), 0, 'current cannot jump');
  assert.equal(coilVoltage(5, 0, 50), 5, 'all the voltage is across the coil at the first instant');
  near(coilVoltage(5, 0.1, 50), 0, 1e-12, 'and none once the current has settled');
  near(10e-6 * (1 / 10e-6), 1, 1e-12, '10 µH, 1 A in 10 µs: 1 V');
});

test('self-resonance with an assumed 1 nH', () => {
  near(selfResonance(100e-9, 1e-9), 15.9e6, 0.05e6);
  near(selfResonance(10e-6, 1e-9), 1.59e6, 0.005e6);
  const p = { c: 100e-9, esr: 0.01, esl: 1e-9 };
  near(realCapImpedance(selfResonance(p.c, p.esl), p), 0.01, 1e-9, '|Z| = ESR at resonance');
  near(realCapImpedance(1e3, p), idealCapImpedance(1e3, p.c), 0.01, 'a plain capacitor far below it');
  const big = { ...p, c: 10e-6 };
  near(realCapImpedance(1e9, big), realCapImpedance(1e9, p), 0.01, 'far above, only ESL matters');
});

test('debouncer worked example', () => {
  const closed = nodeTarget(true);
  near(closed.v, 0.4545, 0.0001, 'pressed level 0.45 V');
  near(closed.tau, 0.909e-3, 0.001e-3);
  near(timeToReach(5, closed.v, closed.tau, 1.5), 1.3e-3, 0.05e-3, 'press seen after 1.3 ms');
  const open = nodeTarget(false);
  near(open.tau, 10e-3, 1e-12);
  near(5 - 3.5 * Math.exp(-1e-3 / open.tau), 1.83, 0.005, 'a 1 ms bounce reaches only 1.83 V');
  near(timeToReach(closed.v, 5, open.tau, 3.0), 8.2e-3, 0.02e-3, 'release after 8.2 ms');
  const p22 = { ...DEBOUNCE, c: 2.2e-6 };
  near(timeToReach(closed.v, 5, nodeTarget(false, p22).tau, 3.0), 18e-3, 0.2e-3, '2.2 µF: 18 ms');
  // check question 6: R2 = 10 kΩ, the pressed node sits at 2.5 V and never falls to 1.5 V
  const r2big = { ...DEBOUNCE, r2: 10e3 };
  near(nodeTarget(true, r2big).v, 2.5, 1e-12);
  assert.equal(timeToReach(5, 2.5, 1, 1.5), Infinity);
});

test('debounce simulation gives one clean edge each way with 1 µF', () => {
  const iv = bouncePattern({ bounce: 2e-3 });
  for (let k = 1; k < iv.length; k++) assert.equal(iv[k].t0, iv[k - 1].t1, 'intervals are contiguous');
  const sim = simulateDebounce(iv);
  assert.equal(sim.edges.length, 2);
  assert.equal(sim.edges[0].level, 'low');
  assert.equal(sim.edges[1].level, 'high');
  const after = sim.edges[1].t - sim.lastOpen;
  assert.ok(after > 0 && after <= 8.21e-3, 'release reported at most 8.2 ms after the last open');
  // without bounce the node rests at 0.45 V and the release takes exactly the worked example's 8.2 ms
  const clean = simulateDebounce(bouncePattern({ bounce: 0 }));
  assert.equal(clean.edges.length, 2);
  near(clean.edges[0].t - 3e-3, 1.336e-3, 0.001e-3);
  near(clean.edges[1].t - 22e-3, 8.2e-3, 0.02e-3);
  // with a tenth of the capacitance, long bounces leak through as extra edges
  const small = simulateDebounce(bouncePattern({ bounce: 6e-3 }), { ...DEBOUNCE, c: 0.1e-6 });
  assert.ok(small.edges.length > 2, `expected extra edges, got ${small.edges.length}`);
});

test('RC charging closes the same fraction of the gap every time constant', () => {
  near(1 - gapLeft(1), 0.632, 0.0005, '63.2 % after one tau');
  near(1 - gapLeft(5), 0.993, 0.0005, '99.3 % after five');
  near(gapLeft(2), 0.135, 0.0005);
  near(gapLeft(3), 0.050, 0.0005);
  near(10e3 * 100e-9, 1e-3, 1e-15, '10 kΩ × 100 nF = 1 ms (kΩ × µF = ms)');
  near(rcVoltage(1e-3, 1e-3, 0, 5), 3.16, 0.005, '3.16 V after one tau');
  near(rcVoltage(1e-3, 1e-3, 5, 0), 1.84, 0.005, 'discharging: 1.84 V left');
  near(rcVoltage(5e-3, 1e-3, 0, 5), 4.97, 0.005, '4.97 V after five');
  near(rcVoltage(1e-3, 1e-3, 1, 5), 3.53, 0.005, 'from 1 V toward 5 V: 63 % of a 4 V gap');
  // the gap drives the current, the current sets the speed
  near(gapCurrent(5, 10e3), 0.5e-3, 1e-15, '5 V across 10 kΩ = 0.5 mA');
  near(riseRate(gapCurrent(5, 10e3), 100e-9), 5000, 1e-9, '5 V per ms at the start');
  near(gapCurrent(5 - rcVoltage(1e-3, 1e-3, 0, 5), 10e3), 0.184e-3, 0.0005e-3, '0.184 mA after one tau');
  // shortcut: µF × (V per ms) = mA
  near(capCurrent(10e-6, 1, 10e-3), 1e-3, 1e-15, '10 µF rising 1 V in 10 ms: 1 mA');
  near(charge(10e-6, 3), 30e-6, 1e-15, '10 µF at 3 V holds 30 µC');
  near(charge(4.7e-6, 2), 9.4e-6, 1e-15);
});

test("a capacitor's impedance falls as frequency rises, and equals R at the cut-off", () => {
  near(idealCapImpedance(cutoff(1600, 100e-9), 100e-9), 1600, 1e-9);
  near(idealCapImpedance(1e3, 100e-9), 1592, 0.5, '100 nF at 1 kHz');
  near(idealCapImpedance(1e4, 100e-9), 159.2, 0.05, 'ten times the frequency, a tenth of the ohms');
  near(idealCapImpedance(100, 100e-9), 15915, 1, '100 nF at 100 Hz');
  near(lowPassGain(1e4, cutoff(1600, 100e-9)), 0.0990, 0.0005, 'about 10 % at 10 kHz');
});
