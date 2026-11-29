import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRADE_ROWS, HFE_ROWS, maxFreq, minVcc, rowsThatMeet, snap, speedVerdict, zoneAt } from './datasheetModel.js';

const row = (id) => GRADE_ROWS.find((r) => r.id === id);

test('supply-voltage zones follow the ATmega328P datasheet', () => {
  const vcc = row('vcc');
  assert.equal(zoneAt(vcc, 1.0).tone, 'grey');
  assert.equal(zoneAt(vcc, 1.8).tone, 'ok'); // 1.8 V is inside the operating range
  assert.equal(zoneAt(vcc, 3.3).tone, 'ok');
  assert.equal(zoneAt(vcc, 5.5).tone, 'ok');
  assert.equal(zoneAt(vcc, 5.8).tone, 'warn');
  assert.equal(zoneAt(vcc, 6.0).tone, 'warn'); // at the absolute maximum, not beyond it
  assert.equal(zoneAt(vcc, 6.1).tone, 'bad');
});

test('pin-current zones: 20 mA test condition, 40 mA absolute maximum', () => {
  const pin = row('pin');
  assert.equal(zoneAt(pin, 20).tone, 'ok');
  assert.equal(zoneAt(pin, 21).tone, 'warn');
  assert.equal(zoneAt(pin, 40).tone, 'warn');
  assert.equal(zoneAt(pin, 41).tone, 'bad');
});

test('supply-current budget: typical 5.2 mA, maximum 9 mA', () => {
  const icc = row('icc');
  assert.equal(zoneAt(icc, 5).tone, 'bad');
  assert.equal(zoneAt(icc, 5.2).tone, 'warn');
  assert.equal(zoneAt(icc, 8.9).tone, 'warn');
  assert.equal(zoneAt(icc, 9).tone, 'ok');
  // the chapter: the typical is 58 % of the maximum
  assert.equal(Math.round((5.2 / 9) * 100), 58);
});

test('zones tile each ruler without gaps, and snapping stays in range', () => {
  for (const r of GRADE_ROWS) {
    assert.equal(r.zones[0].from, r.min, r.id);
    assert.equal(r.zones[r.zones.length - 1].to, r.max, r.id);
    for (let i = 1; i < r.zones.length; i++) assert.equal(r.zones[i].from, r.zones[i - 1].to, r.id);
    assert.equal(snap(r, r.max + 10), r.max);
    assert.equal(snap(r, -5), r.min);
  }
  assert.equal(snap(row('vcc'), 3.333), 3.3);
});

test('2N3904 gain: 100 to 300 holds only at 10 mA', () => {
  assert.deepEqual(HFE_ROWS.map((r) => r.min), [40, 70, 100, 60, 30]);
  assert.deepEqual(rowsThatMeet(100).map((r) => r.ic), [10]);
  assert.deepEqual(rowsThatMeet(30).map((r) => r.ic), [0.1, 1, 10, 50, 100]);
  assert.equal(rowsThatMeet(101).length, 0);
});

test('ATmega328P speed grade, the chapter worked numbers', () => {
  assert.equal(maxFreq(1.8), 4);
  assert.equal(maxFreq(2.7), 10);
  assert.equal(maxFreq(4.5), 20);
  assert.equal(maxFreq(5.5), 20);
  assert.ok(Math.abs(maxFreq(3.3) - 13.33) < 0.01); // about 13.3 MHz at 3.3 V
  assert.ok(Math.abs(minVcc(16) - 3.78) < 1e-9); // 2.7 + (16 - 10) / 10 × 1.8
  assert.equal(minVcc(2), 1.8);
  assert.equal(minVcc(21), Infinity);
  assert.equal(maxFreq(6), 0);
  assert.deepEqual(speedVerdict(5, 16), { ok: true, why: null });
  assert.deepEqual(speedVerdict(3.3, 16), { ok: false, why: 'clock' });
  assert.deepEqual(speedVerdict(3.3, 8), { ok: true, why: null });
  assert.equal(speedVerdict(1.5, 1).why, 'supply');
});
