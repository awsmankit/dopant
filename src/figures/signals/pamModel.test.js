import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unitInterval, nyquist, traces, eyeHeights, db, deBruijnK, GRAY } from './pamModel.js';

test('56 Gb/s: NRZ UI 17.9 ps and Nyquist 28 GHz; PAM4 UI 35.7 ps and Nyquist 14 GHz', () => {
  assert.equal(Number((unitInterval('nrz') * 1e12).toFixed(1)), 17.9);
  assert.equal(Number((unitInterval('pam4') * 1e12).toFixed(1)), 35.7);
  assert.equal(nyquist('nrz'), 28e9);
  assert.equal(nyquist('pam4'), 14e9);
});

test('Gray code: neighbouring levels differ in one bit', () => {
  const order = Object.entries(GRAY).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  for (let i = 1; i < order.length; i++) assert.equal([...order[i]].filter((c, j) => c !== order[i - 1][j]).length, 1);
  assert.equal(deBruijnK(4, 4).length, 256);
});

test('with no loss each PAM4 eye is a third of the NRZ eye: -9.5 dB', () => {
  const nrz = eyeHeights('nrz', traces('nrz', 0));
  const pam = eyeHeights('pam4', traces('pam4', 0));
  assert.ok(Math.abs(nrz[0] - 2) < 0.01);
  pam.forEach((h) => assert.ok(Math.abs(h - 2 / 3) < 0.01));
  assert.equal(Number(db(pam[0] / nrz[0]).toFixed(1)), -9.5);
});

test('a little loss takes a bigger share of the NRZ eye (its Nyquist is twice as high)', () => {
  const share = (fmt, l) => Math.min(...eyeHeights(fmt, traces(fmt, l))) / Math.min(...eyeHeights(fmt, traces(fmt, 0)));
  assert.ok(share('nrz', 3) < share('pam4', 3));
  // but PAM4 starts with a third of the height, so it has less to lose and needs equalisation and FEC
  assert.ok(Math.min(...eyeHeights('pam4', traces('pam4', 6))) < eyeHeights('nrz', traces('nrz', 6))[0]);
});
