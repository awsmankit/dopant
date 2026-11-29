import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  psPerMm,
  PS_PER_IN,
  traceDelay,
  edgeLength,
  edgeBandwidthGHz,
  voltageAlong,
  endsDiffer,
  verdict,
  lengthForFraction,
  gamma,
  zFromGamma,
  launched,
  loadReflection,
  roundOhms,
} from './siModel.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('delay per length matches the chapter: 6.70 ps/mm, 170 ps/in', () => {
  near(psPerMm(), 6.70, 0.005); // √4.04 / 0.2998 = 6.704
  near(PS_PER_IN, 170, 0.5); // 6.704 × 25.4 = 170.3
  near(traceDelay(10), 1703, 1);
});

test('edge length and bandwidth', () => {
  near(edgeLength(1000), 5.87, 0.01); // a 1 ns edge spans 5.9 inches of board
  near(edgeLength(100), 0.587, 0.001);
  near(edgeBandwidthGHz(1000), 0.35, 1e-12); // 1 ns -> 350 MHz
  near(edgeBandwidthGHz(100), 3.5, 1e-12); // 100 ps -> 3.5 GHz
});

test('rule-of-thumb lengths from the chapter', () => {
  near(lengthForFraction(1000, 1 / 6), 0.98, 0.01); // about 1 inch at one sixth
  near(lengthForFraction(1000, 1 / 2), 2.94, 0.01); // about 3 inches at one half
  near(lengthForFraction(200, 1 / 6), 0.196, 0.001); // check question 2: 0.196 inch, about 5 mm
  near(lengthForFraction(200, 1 / 6) * 25.4, 4.98, 0.02);
  assert.equal(verdict(0.5, 1000), 'wire');
  assert.equal(verdict(2, 1000), 'grey');
  assert.equal(verdict(4, 1000), 'line');
  assert.equal(verdict(0.5, 100), 'line');
});

test('the ends of a matched trace differ by delay / rise time', () => {
  // 1 inch, 1 ns edge: 170 ps / 1000 ps = 17 % of the swing.
  near(endsDiffer(1, 1000), 0.17, 0.001);
  assert.equal(endsDiffer(12, 100), 1);
  // the snapshot agrees: driver end at full swing, the far end lower by the same fraction
  near(voltageAlong(0, 1000) - voltageAlong(1, 1000), endsDiffer(1, 1000), 1e-12);
  assert.equal(voltageAlong(10, 1000), 0);
});

test('reflection coefficient: the three cases and the inverse', () => {
  assert.equal(gamma(50), 0);
  assert.equal(gamma(0), -1);
  assert.equal(gamma(Infinity), 1);
  near(gamma(100), 1 / 3, 1e-12);
  near(gamma(25), -1 / 3, 1e-12);
  near(gamma(20), -0.4286, 1e-4); // the chapter's 20 Ω source: −0.429
  near(zFromGamma(1 / 3), 100, 1e-9);
  near(zFromGamma(-1 / 3), 25, 1e-9);
  assert.equal(zFromGamma(1), Infinity);
  assert.equal(zFromGamma(-1), 0);
});

test('load reflection with a matched 50 Ω source and a 3.3 V step', () => {
  near(launched(), 1.65, 1e-12);
  const open = loadReflection(Infinity);
  near(open.final, 3.3, 1e-12); // the open end doubles the wave
  const matched = loadReflection(50);
  assert.equal(matched.reflected, 0);
  near(matched.final, 1.65, 1e-12);
  near(matched.current, 0.033, 1e-12); // 3.3 V across 50 + 50 Ω
  const short = loadReflection(0);
  near(short.final, 0, 1e-12);
  // The settled voltage must equal the DC divider 3.3 × RL / (50 + RL).
  for (const rl of [10, 25, 75, 100, 200, 1000]) near(loadReflection(rl).final, (3.3 * rl) / (50 + rl), 1e-12);
});

test('rounding resistances', () => {
  assert.equal(roundOhms(47.3), 47);
  assert.equal(roundOhms(1234), 1200);
  assert.equal(roundOhms(Infinity), Infinity);
  assert.equal(roundOhms(0), 0);
});
