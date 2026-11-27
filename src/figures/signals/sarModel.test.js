import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sarSteps, idealCode, lsb, bin } from './sarModel.js';

test("2.93 V with a 5 V reference reproduces the chapter's table and ends at code 600", () => {
  const s = sarSteps(2.93);
  assert.deepEqual(s.map((x) => x.trialCode), [512, 768, 640, 576, 608, 592, 600, 604, 602, 601]);
  assert.deepEqual(s.map((x) => x.keep), [true, false, false, true, false, true, true, false, false, false]);
  assert.deepEqual(s.map((x) => Number(x.trialV.toFixed(3))), [2.5, 3.75, 3.125, 2.813, 2.969, 2.891, 2.93, 2.949, 2.939, 2.935]);
  assert.equal(s[9].code, 600);
  assert.equal(bin(600), '1001011000');
  assert.equal(idealCode(2.93), 600);
});

test('each comparison halves the range, ten comparisons reach one LSB', () => {
  const s = sarSteps(1.234);
  s.forEach((x) => assert.ok(Math.abs((x.after[1] - x.after[0]) * 2 - (x.before[1] - x.before[0])) < 1e-12));
  assert.ok(Math.abs(s[9].after[1] - s[9].after[0] - lsb()) < 1e-12);
  assert.equal(Number((lsb() * 1e3).toFixed(3)), 4.883);
});

test('the SAR result equals the ideal code across the range', () => {
  for (let v = 0; v < 5; v += 0.0137) assert.equal(sarSteps(v)[9].code, idealCode(v));
  assert.equal(sarSteps(5)[9].code, 1023);
});
