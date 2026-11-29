import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COND_ROWS, GRADE_ROWS, LED, ledJunction, ledMaxCurrent, ledMaxTemp, snap, zoneAt } from './datasheetModel.js';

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

test('TLHR5400 derating (Vishay 83012 Fig. 1): 30 mA to 65 °C, then a straight line to 0 at 100 °C', () => {
  assert.equal(ledMaxCurrent(25), 30);
  assert.equal(ledMaxCurrent(65), 30);
  assert.equal(ledMaxCurrent(100), 0);
  assert.equal(ledMaxCurrent(120), 0);
  // the chapter's worked reads
  assert.equal(Math.round(ledMaxCurrent(80) * 10) / 10, 17.1); // 30 × 20 / 35
  assert.equal(Math.round(ledMaxCurrent(85) * 10) / 10, 12.9); // 30 × 15 / 35
  assert.equal(Math.round(ledMaxTemp(20) * 10) / 10, 76.7); // 100 − 35 × 20 / 30
  assert.equal(ledMaxTemp(30), 65);
  assert.equal(ledMaxTemp(31), null);
});

test('TLHR5400 heat: the 100 mW limit at 65 °C lands exactly on the 100 °C junction limit', () => {
  assert.equal(ledJunction(LED.tFlat, LED.pMax), LED.tjMax); // 65 + 350 × 0.1
  assert.equal(ledJunction(25, 40), 39); // 2 V × 20 mA = 40 mW: 14 °C above the air
  assert.equal(ledJunction(25, 60), 46); // 3 V × 20 mA, worst case
  // the derating line's slope is the same heat limit expressed as current: 30 mA over 35 °C
  assert.ok(Math.abs((LED.tjMax - LED.tFlat) - (LED.rthJA * LED.pMax) / 1000) < 1e-9);
});

test('conditions rows: a printed number applies only at its own conditions', () => {
  const row = (id) => COND_ROWS.find((r) => r.id === id);
  assert.equal(row('if').check(20, 50).tone, 'ok');
  assert.equal(row('if').check(35, 25).tone, 'bad');
  assert.equal(row('if').check(20, 80).tone, 'warn');
  assert.equal(row('vf').check(20, 25).tone, 'ok');
  assert.equal(row('vf').check(10, 25).tone, 'warn');
  assert.equal(row('iv').check(10, 25).tone, 'ok');
  assert.equal(row('iv').check(10, 50).tone, 'warn');
});
