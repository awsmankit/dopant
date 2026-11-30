import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DIE, DIE_BLOCKS, DIE_SENSORS, pllOutput, refNoiseGainDb, loopBandwidthRule, simulatePll, pllCanLock, lockTime, PLL,
  idealSnrDb, enob, jitterSnrDb, combineSnrDb, symbolRate, nyquistOf, unitIntervalOf, pam4EyePenaltyDb, PCIE6_FLIT,
  pulseResponse, deEmphasisDb, ctleBoost, eyeOpening, bestPhase, SERDES,
  thermalVoltage, deltaVbe, ptatSlope, flatGain, vref, vrefSlope, vbe, tempFromDeltaVbe,
  hbmPeakCurrent, hbmEnergy, hbmClass, sigmaDvt, areaForSigma, normalSamples, histogram, stdDev,
} from './amsModel.js';

const r = (v, d) => Number(v.toFixed(d));

test('die map: blocks stay inside the die and do not overlap', () => {
  for (const b of DIE_BLOCKS) {
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= DIE.w && b.y + b.h <= DIE.h, b.id);
  }
  for (const a of DIE_BLOCKS) for (const b of DIE_BLOCKS) {
    if (a === b) continue;
    const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
    assert.ok(apart, `${a.id} overlaps ${b.id}`);
  }
  const compute = DIE_BLOCKS.find((b) => b.id === 'compute');
  for (const [x, y] of DIE_SENSORS) assert.ok(x > compute.x && x < compute.x + compute.w && y > compute.y && y < compute.y + compute.h);
});

test('PLL arithmetic: Fout = N × Fref, noise × N, bandwidth Fref / 10', () => {
  assert.equal(pllOutput(100e6, 160), 16e9); // worked example
  assert.equal(r(refNoiseGainDb(160), 1), 44.1);
  assert.equal(loopBandwidthRule(100e6), 10e6);
  // check question: 50 MHz reference, 12.8 GHz output
  assert.equal(12.8e9 / 50e6, 256);
  assert.equal(r(refNoiseGainDb(256), 1), 48.2);
  assert.equal(loopBandwidthRule(50e6), 5e6);
  // Perrott lecture 17: 1.8 GHz from 20 MHz is N = 90; 200 kHz resolution needs N = 9000
  assert.equal(1.8e9 / 20e6, 90);
  assert.equal(1.8e9 / 200e3, 9000);
});

test('PLL simulation locks to N × Fref inside the VCO range, and pins at the edge outside it', () => {
  const tr = simulatePll({ fref: 100e6, n: 160, fStart: PLL.vcoMin });
  const end = tr.at(-1).f;
  assert.ok(Math.abs(end - 16e9) / 16e9 < 1e-4, `ended at ${end}`);
  const tl = lockTime(tr, 16e9);
  assert.ok(tl !== null && tl > 0 && tl < 0.6e-6, `lock time ${tl}`);
  // Same loop with a 4× slower reference takes 4× longer in seconds.
  const slow = simulatePll({ fref: 25e6, n: 640, fStart: PLL.vcoMin });
  assert.ok(Math.abs(lockTime(slow, 16e9) / tl - 4) < 0.05);
  // 100 MHz × 250 = 25 GHz is above the 20 GHz VCO: the output stays at 20 GHz.
  assert.equal(pllCanLock(100e6, 250), false);
  const stuck = simulatePll({ fref: 100e6, n: 250, fStart: 16e9 });
  assert.equal(stuck.at(-1).f, PLL.vcoMax);
  assert.equal(lockTime(stuck, 25e9), null);
  assert.equal(pllCanLock(50e6, 256), true);
  // A type-II loop with ζ ≈ 0.7 overshoots a frequency step by about a fifth, then settles.
  const peak = Math.max(...tr.map((p) => p.f));
  assert.ok(peak > 16e9 && peak < 16e9 + 0.25 * 6e9);
});

test('ADC limits: ideal SNR and the jitter table', () => {
  assert.equal(r(idealSnrDb(8), 1), 49.9);
  assert.equal(r(idealSnrDb(12), 1), 74.0);
  const rows = [
    [100e6, 1e-12, 64.0, 10.3],
    [1e9, 1e-12, 44.0, 7.0],
    [14e9, 100e-15, 41.1, 6.5],
    [2e9, 200e-15, 52.0, 8.3], // check question
  ];
  for (const [f, tj, snr, bits] of rows) {
    assert.equal(r(jitterSnrDb(f, tj), 1), snr);
    assert.equal(r(enob(jitterSnrDb(f, tj)), 1), bits);
  }
  assert.ok(combineSnrDb(52.0, 74.0) < 52.0);
});

test('data rates: NRZ and PAM4 at 56, 64 and 112 Gb/s', () => {
  assert.equal(symbolRate(56e9, 1), 56e9);
  assert.equal(symbolRate(56e9, 2), 28e9);
  assert.equal(nyquistOf(symbolRate(56e9, 1)), 28e9);
  assert.equal(nyquistOf(symbolRate(56e9, 2)), 14e9);
  assert.equal(r(unitIntervalOf(56e9) * 1e12, 1), 17.9);
  assert.equal(r(unitIntervalOf(28e9) * 1e12, 1), 35.7);
  // PCIe 6.0: 64 GT/s PAM4 = 32 GBd, Nyquist 16 GHz, same as 32 GT/s NRZ
  assert.equal(symbolRate(64e9, 2), 32e9);
  assert.equal(nyquistOf(symbolRate(64e9, 2)), 16e9);
  assert.equal(nyquistOf(symbolRate(32e9, 1)), 16e9);
  // check question: 112 Gb/s
  assert.equal(nyquistOf(symbolRate(112e9, 1)), 56e9);
  assert.equal(nyquistOf(symbolRate(112e9, 2)), 28e9);
  assert.equal(r(pam4EyePenaltyDb, 1), -9.5);
  const { tlp, dllp, crc, fec } = PCIE6_FLIT;
  assert.equal(tlp + dllp + crc + fec, 256);
  assert.equal(tlp + dllp, 242);
});

test('SerDes: FFE taps are 6 dB of de-emphasis; each equaliser opens the eye', () => {
  assert.equal(r(deEmphasisDb(SERDES.ffe), 2), 6.02);
  assert.equal(r(SERDES.ffe.reduce((s, c) => s + Math.abs(c), 0), 6), 1);
  assert.equal(r(ctleBoost(), 2), 3.2);
  // A single pulse through the channel keeps its area (DC gain 1): the cursors sum to about 1.
  let sum = 0;
  for (let k = -3; k <= 20; k++) sum += pulseResponse(1.2 + k);
  assert.ok(Math.abs(sum - 1) < 1e-3);
  const none = bestPhase({});
  assert.ok(none.open < 0, 'unequalised eye is closed');
  for (const eq of [{ dfe: true }, { ctle: true }, { ffe: true }, { ctle: true, dfe: true }]) {
    assert.ok(bestPhase(eq).open > 0, JSON.stringify(eq));
  }
  // CTLE raises the main cursor but multiplies the noise; the DFE does not.
  const t = 1.1;
  assert.ok(eyeOpening(t, { ctle: true }).noise > eyeOpening(t, {}).noise);
  assert.equal(eyeOpening(t, { dfe: true }).noise, eyeOpening(t, {}).noise);
  assert.ok(bestPhase({ ctle: true, dfe: true }).open > bestPhase({ ctle: true }).open);
});

test('bandgap: K = 11.2 flattens the sum at about 1.25 V', () => {
  assert.equal(r(thermalVoltage(300) * 1e3, 2), 25.85);
  assert.equal(r(deltaVbe(300) * 1e3, 1), 53.8);
  assert.equal(r(ptatSlope() * 1e3, 3), 0.179);
  assert.equal(r(flatGain(), 1), 11.2);
  assert.equal(r(vref(300, 11.2), 2), 1.25);
  assert.ok(Math.abs(vrefSlope(flatGain())) < 1e-12);
  assert.equal(r(vbe(250), 2), 0.75);
  // temperature sensor: r = 10 at 300 K gives 59.5 mV, and reading back gives 300 K
  assert.equal(r(deltaVbe(300, 10) * 1e3, 1), 59.5);
  assert.equal(r(tempFromDeltaVbe(deltaVbe(320)), 6), 320);
});

test('ESD: a 2 kV human-body-model zap', () => {
  assert.equal(r(hbmPeakCurrent(2000), 2), 1.33);
  assert.equal(r(hbmEnergy(2000) * 1e6, 1), 200);
  assert.equal(hbmClass(40), '0Z');
  assert.equal(hbmClass(2000), '2');
  assert.equal(hbmClass(1999), '1C');
  assert.equal(hbmClass(8000), '3B');
});

test('mismatch: σ = A_VT / √(WL), and four times the area halves it', () => {
  assert.equal(r(sigmaDvt(20), 2), 1.12);
  assert.equal(r(3 * sigmaDvt(20), 1), 3.4);
  assert.equal(r(sigmaDvt(80), 2), 0.56);
  assert.equal(areaForSigma(0.5), 100);
  assert.equal(areaForSigma(0.25), 400);
  const s = normalSamples(4000, 1.12);
  assert.ok(Math.abs(stdDev(s) - 1.12) / 1.12 < 0.05);
  const h = histogram([-1, 0, 0.5, 2.9, 3], -3, 3, 6);
  assert.deepEqual(h, [0, 0, 1, 2, 0, 1]);
});
