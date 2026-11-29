import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PARTS, dB, openLoopOut, diffToReach, nonInvertingGain, invertingGain, feedbackFraction, closedLoopGain,
  solveCircuit, CIRCUITS, schmittThresholds, noisyTriangle, runComparator, runSchmitt, openLoopCorner,
  openLoopMag, closedLoopMag, closedLoopBandwidth, sineMaxSlope, fullPowerBandwidth, simulateOutput,
  checkPart, inaGain, rgForGain, rcCutoff, diffAmpWorstCommonMode,
} from './opampModel.js';

const r = (v, d) => Number(v.toFixed(d));
const { LM358B, TLV9061 } = PARTS;

test('open loop: 140,000 is 103 dB, and 93 µV reaches a 13 V limit', () => {
  assert.equal(r(dB(140_000), 1), 102.9);
  assert.equal(r(dB(70_000), 0), 97);
  assert.equal(r(diffToReach(13, 140_000) * 1e6, 0), 93);
  assert.equal(openLoopOut(50e-6, 140_000, -13, 13), 7);
  assert.equal(openLoopOut(200e-6, 140_000, -13, 13), 13);
  assert.equal(openLoopOut(-1e-3, 140_000, -13, 13), -13);
});

test('feedback sets the gain: 1 + 10k/1k = 11, and A barely matters', () => {
  assert.equal(nonInvertingGain(10e3, 1e3), 11);
  assert.equal(invertingGain(100e3, 10e3), -10);
  const beta = feedbackFraction(10e3, 1e3);
  assert.equal(r(1 / beta, 9), 11);
  assert.equal(r(closedLoopGain(140_000, beta), 4), 10.9991);
  assert.equal(r(closedLoopGain(70_000, beta), 4), 10.9983);
  // check question 1 and 2
  assert.equal(r(nonInvertingGain(47e3, 4.7e3), 6), 11);
  assert.equal(r(invertingGain(22e3, 2.2e3), 6), -10);
});

test('the five core circuits with the chapter values', () => {
  const s = (k, inputs = CIRCUITS[k].inputs) => solveCircuit(k, inputs, CIRCUITS[k].parts, -12, 12);
  assert.equal(s('follower').vout, 1);
  assert.equal(r(s('noninv').vout, 6), 5.5);
  assert.equal(r(s('inverting').vout, 6), -3);
  assert.equal(r(s('inverting').i * 1e6, 3), 30); // 0.3 V / 10 kΩ = 30 µA
  assert.equal(r(s('summing').vout, 6), -1.5);
  assert.equal(r(s('difference').vout, 6), 0.5);
  // weighted sum: R2 = 20 kΩ gives −(V1 + 0.5 V2)
  const w = solveCircuit('summing', { v1: 1, v2: 1 }, { r1: 10e3, r2: 20e3, rf: 10e3 }, -12, 12);
  assert.equal(r(w.vout, 6), -1.5);
  // golden rule 2 holds while the output is inside its limits
  for (const k of Object.keys(CIRCUITS)) {
    const x = s(k);
    assert.equal(x.clipped, false);
    assert.ok(Math.abs(x.vminus - x.vplus) < 1e-12, k);
  }
});

test('when the output hits a limit, V− no longer equals V+', () => {
  const x = solveCircuit('noninv', { v1: 2 }, { rf: 10e3, rg: 1e3 }, -12, 12);
  assert.equal(x.ideal, 22);
  assert.equal(x.vout, 12);
  assert.equal(x.clipped, true);
  assert.equal(r(x.vminus, 4), 1.0909); // 12 V × 1/11
  const inv = solveCircuit('inverting', { v1: 2 }, { rin: 10e3, rf: 100e3 }, -12, 12);
  assert.equal(inv.vout, -12);
  assert.equal(r(inv.vminus, 4), r((2 * 100e3 - 12 * 10e3) / 110e3, 4)); // 0.7273 V, not 0
});

test('Schmitt thresholds: the chapter example and check question 5', () => {
  const a = schmittThresholds({ vref: 2.5, r1: 10e3, rf: 100e3, vhigh: 5, vlow: 0 });
  assert.equal(r(a.upper, 3), 2.727);
  assert.equal(r(a.lower, 3), 2.273);
  assert.equal(r(a.width, 3), 0.455);
  const b = schmittThresholds({ vref: 1.65, r1: 10e3, rf: 47e3, vhigh: 3.3, vlow: 0 });
  assert.equal(r(b.upper, 3), 1.939);
  assert.equal(r(b.lower, 3), 1.361);
  assert.equal(r(b.width, 3), 0.579);
  assert.deepEqual(schmittThresholds({ vref: 2.5, r1: 10e3, rf: Infinity, vhigh: 5, vlow: 0 }), { upper: 2.5, lower: 2.5, width: 0 });
});

test('noise makes a plain comparator chatter; hysteresis stops it', () => {
  const th = schmittThresholds({ vref: 2.5, r1: 10e3, rf: 100e3, vhigh: 5, vlow: 0 });
  const clean = noisyTriangle({ noise: 0 });
  assert.equal(runComparator(clean, 2.5).edges, 2);
  const noisy = noisyTriangle({ noise: 0.15 });
  assert.ok(runComparator(noisy, 2.5).edges > 2);
  assert.equal(runSchmitt(noisy, th).edges, 2);
  // the triangle tops out at 3.5 V, so with Rf = 10 kΩ (upper threshold 3.75 V) it never switches
  const wide = schmittThresholds({ vref: 2.5, r1: 10e3, rf: 10e3, vhigh: 5, vlow: 0 });
  assert.equal(wide.upper, 3.75);
  assert.equal(runSchmitt(clean, wide).edges, 0);
  // starts high: the input is below the thresholds
  assert.equal(runSchmitt(clean, th).levels[0], 1);
});

test('gain-bandwidth numbers from the chapter', () => {
  assert.equal(r(openLoopCorner(LM358B.aol, LM358B.gbw), 1), 8.6);
  assert.equal(r(closedLoopBandwidth(LM358B.gbw, 11) / 1e3, 0), 109);
  assert.equal(r(closedLoopBandwidth(LM358B.gbw, 101) / 1e3, 1), 11.9);
  assert.equal(r(closedLoopBandwidth(LM358B.gbw, 1001) / 1e3, 1), 1.2);
  assert.equal(r(closedLoopBandwidth(TLV9061.gbw, 11) / 1e3, 0), 909);
  assert.equal(r(closedLoopBandwidth(3e6, 11) / 1e3, 0), 273); // check question 1
  // check question 6: open-loop gain at 100 kHz is about 12
  assert.equal(r(openLoopMag(100e3, LM358B.aol, LM358B.gbw), 1), 12);
  // open-loop gain is 1 at the GBW
  assert.ok(Math.abs(openLoopMag(1.2e6, LM358B.aol, LM358B.gbw) - 1) < 1e-6);
  // closed loop: flat at G, 3 dB down at about GBW / G
  assert.equal(r(closedLoopMag(10, LM358B.aol, LM358B.gbw, 11), 2), 11);
  const at = closedLoopMag(LM358B.gbw / 11, LM358B.aol, LM358B.gbw, 11);
  assert.equal(r(at / 11, 3), r(1 / Math.SQRT2, 3));
});

test('slew rate: full-power bandwidth and check question 4', () => {
  assert.equal(r(fullPowerBandwidth(0.5e6, 5) / 1e3, 1), 15.9);
  assert.equal(r(fullPowerBandwidth(6.5e6, 2.5) / 1e3, 0), 414);
  assert.equal(r(sineMaxSlope(100e3, 3) / 1e6, 3), 1.885);
  assert.equal(r(fullPowerBandwidth(1e6, 3) / 1e3, 0), 53);
});

test('worked example: 2 V peak at 20 kHz, gain 10, 5 V supply', () => {
  const job = { gain: 10, vp: 2, freq: 20e3 };
  const lm = checkPart(LM358B, job);
  assert.equal(lm.bandwidth.have, 120e3);
  assert.equal(lm.bandwidth.ok, true);
  assert.equal(r(lm.swing.ceiling, 2), 3.58);
  assert.equal(lm.swing.top, 4.5);
  assert.equal(lm.swing.ok, false); // clips
  assert.equal(r(lm.slew.need / 1e6, 2), 0.25);
  assert.equal(lm.slew.ok, true);
  assert.equal(r(lm.slew.margin, 1), 2);
  assert.equal(r(lm.offset.volts * 1e3, 1), 30);
  assert.equal(r(lm.offset.share * 100, 1), 1.5);
  const tlv = checkPart(TLV9061, job);
  assert.equal(tlv.bandwidth.have, 1e6);
  assert.equal(tlv.swing.ok, true);
  assert.equal(r(tlv.slew.margin, 0), 26);
});

test('the simulated output clips at the LM358B ceiling and slews into a triangle when too fast', () => {
  const clip = simulateOutput({ part: LM358B, gain: 10, vp: 2, freq: 20e3 });
  assert.equal(r(Math.max(...clip.out), 2), 3.58);
  const fits = simulateOutput({ part: TLV9061, gain: 10, vp: 2, freq: 20e3 });
  assert.ok(Math.max(...fits.out) > 4.45 && Math.max(...fits.out) <= 4.5);
  // 1.5 V peak at 200 kHz needs 1.9 V/µs: the LM358B cannot follow, the TLV9061 can
  const fast = simulateOutput({ part: LM358B, gain: 2, vp: 1.5, freq: 200e3 });
  const swing = Math.max(...fast.out) - Math.min(...fast.out);
  assert.ok(swing < 1.5, `slew-limited swing ${swing}`); // a 0.5 V/µs triangle over half a period: 1.25 V p-p
  assert.equal(r(swing, 2), 1.25);
});

test('sensor front end: INA126 gain resistor, filter and error budget', () => {
  assert.equal(r(rgForGain(100), 1), 842.1);
  assert.equal(r(inaGain(845), 1), 99.7);
  assert.equal(r(rcCutoff(10e3, 15e-9), 0), 1061);
  assert.equal(r(rcCutoff(100e3, 1.59e-9), 0), 1001);
  assert.equal(r(0.25e-3 / 10e-3, 3), 0.025); // 2.5 % of full scale
  assert.equal(r(3e-3 / 10e-3, 2), 0.3); // 30 %
  const cm = diffAmpWorstCommonMode(10e3, 0.01);
  assert.equal(r(cm, 4), 0.0202);
  assert.equal(r(1 / cm, 1), 49.5);
  assert.equal(r(dB(1 / cm), 1), 33.9);
});
