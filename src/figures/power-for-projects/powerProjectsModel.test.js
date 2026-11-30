import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AP2112,
  BROWNOUT,
  budget,
  CHARGE,
  chargeAt,
  DISCHARGE,
  ldo,
  lipoZone,
  P28A,
  stack,
  usable,
  voltageAt,
} from './powerProjectsModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b}, got ${a}`);
const [low, mid, high] = DISCHARGE;

test('traced discharge curves are monotonic and end at the 2.5 V cut-off', () => {
  for (const c of DISCHARGE) {
    for (let i = 1; i < c.pts.length; i++) {
      assert.ok(c.pts[i][0] > c.pts[i - 1][0], `${c.id}: charge increases`);
      assert.ok(c.pts[i][1] <= c.pts[i - 1][1], `${c.id}: voltage never rises`);
    }
    assert.equal(c.pts.at(-1)[1], P28A.cutoff);
  }
  // a higher current gives a lower voltage at the same charge drawn
  for (const q of [0, 500, 1500, 2500]) assert.ok(voltageAt(low, q) > voltageAt(mid, q) && voltageAt(mid, q) > voltageAt(high, q));
  near(voltageAt(low, 1950), (3.55 + 3.52) / 2, 1e-12, 'interpolates between traced points');
});

test('energy under the 0.56 A curve matches the data sheet (10.3 Wh typical)', () => {
  // Wh = ∫ V dQ. The traced curve gives 10.39 Wh, within 1 % of the sheet's 10.3 Wh.
  near(usable(low, 2.5).wh, 10.3, 0.1);
  // and the simple estimate V_nominal × Ah = 3.6 × 2.8 = 10.08 Wh is close
  near(P28A.nominal * P28A.mAh / 1000, 10.08, 1e-9);
});

test('a circuit that stops at 3.55 V gets about two-thirds of the cell', () => {
  // 0.56 A curve: crosses 3.55 V exactly at the 1,900 mAh point
  const u = usable(low, 3.55);
  near(u.mAh, 1900, 1e-9);
  near(u.share, 1900 / 2800, 1e-12);
  near(u.hours, 1.9 / 0.56, 1e-9, 'runtime = usable Ah / current');
  // 2.8 A curve crosses 3.55 V at 1,600 mAh; 10 A between 1,100 (3.56) and 1,200 (3.53)
  near(usable(mid, 3.55).mAh, 1600, 1e-9);
  near(usable(high, 3.55).mAh, 1100 + (0.01 / 0.03) * 100, 1e-9);
  // the full discharge to 2.5 V at each current
  assert.equal(usable(low, 2.5).mAh, 2850);
  assert.equal(usable(mid, 2.5).mAh, 2733);
  assert.equal(usable(high, 2.5).mAh, 2727);
});

test('power budget: average = Σ(I × t) / T, plus the regulator all the time', () => {
  // wake every 60 s: 3 s listening at 100 mA, 0.2 s sending at 240 mA, 56.8 s asleep at 10 µA
  // (300 + 48 + 0.568) / 60 = 5.8095 mA, + 0.055 mA for the AP2112 = 5.8645 mA
  const b = budget({ period: 60, tRx: 3, tTx: 0.2 });
  near(b.tSleep, 56.8, 1e-9);
  near(b.avg, 5.864467, 1e-6);
  near(b.hours, 2000 / 5.864467, 1e-3, '341 h on 2000 mAh');
  near(b.parts.reduce((s, p) => s + p.share, 0), 1, 1e-12);
  // the chapter's default: every 300 s, 3 s listening and 0.5 s sending
  // (300 + 120 + 0.01 × 296.5) / 300 + 0.055 = 1.46488 mA -> 1365 h, about 57 days
  const d = budget({ period: 300, tRx: 3, tTx: 0.5 });
  near(d.avg, 1.464883, 1e-6);
  near(d.days, 56.9, 0.05);
  // the same with an LM1117 (5 mA of its own): 6.40988 mA -> 312 h, 13 days
  const l = budget({ period: 300, tRx: 3, tTx: 0.5, reg: 'lm1117' });
  near(l.avg, 6.409883, 1e-6);
  near(l.days, 13.0, 0.05);
  // never sleeping: 100 mA listening all the time -> 20 h
  near(budget({ period: 10, tRx: 10, tTx: 0 }).avg, 100.055, 1e-9);
});

test('cells in series: volts add, mAh stays, energy adds', () => {
  const s2 = stack('lipo', 2);
  assert.deepEqual([s2.nominal, s2.full, s2.empty, s2.mAh], [7.4, 8.4, 6, 2000]);
  near(s2.wh, 14.8, 1e-9);
  near(s2.cRate, 1, 1e-12, 'PKCELL: 2 A maximum from 2000 mAh is 1C');
  const s3 = stack('liion', 3);
  near(s3.nominal, 10.8, 1e-9);
  near(s3.full, 12.6, 1e-9);
  near(s3.empty, 7.5, 1e-9);
  near(s3.cRate, 12.5, 1e-9, 'P28A: 35 A from 2.8 Ah');
  const a4 = stack('alkaline', 4);
  near(a4.nominal, 6, 1e-9);
  assert.equal(a4.full, null);
  near(stack('nimh', 4).nominal, 4.8, 1e-9);
});

test('CC/CV charge: constant current to 4.2 V, then the current falls to 50 mA', () => {
  assert.equal(chargeAt(0.5).phase, 'cc');
  near(chargeAt(0.5).i, CHARGE.iSet, 1e-12);
  near(chargeAt(0.5).pct, 51, 1e-9);
  const cv = chargeAt(0.95);
  assert.equal(cv.phase, 'cv');
  near(cv.v, 4.2, 1e-12);
  near(cv.i, 1.32, 1e-12);
  assert.equal(chargeAt(1.35).phase, 'done');
  assert.equal(chargeAt(1.35).i, 0);
  // at constant current the charge grows at 2.8 A, so 0.5 h adds 1.4 Ah, half of 2.8 Ah
  near((CHARGE.iSet * 0.5) / 2.8, 0.5, 1e-12);
  for (let k = 1; k < CHARGE.pts.length; k++) assert.ok(CHARGE.pts[k][1] <= CHARGE.vSet + 1e-9, 'never above 4.2 V');
});

test('LiPo zones', () => {
  assert.equal(lipoZone(4.35), 'plating');
  assert.equal(lipoZone(4.25), 'over');
  assert.equal(lipoZone(4.2), 'ok');
  assert.equal(lipoZone(3.0), 'ok');
  assert.equal(lipoZone(2.9), 'low');
  assert.equal(lipoZone(1.9), 'dead');
});

test('AP2112 LDO: heat = (Vin − Vout) × I, dropout from the data sheet', () => {
  near(ldo(4, 0.3).dropout, 0.125, 1e-12, '125 mV at 300 mA');
  near(ldo(4, 0.6).dropout, 0.25, 1e-12, '250 mV at 600 mA');
  // USB 5 V at 500 mA: 1.7 × 0.5 = 0.85 W (+ 5 × 55 µA), 0.85 × 184 = 156 °C rise
  const usb = ldo(5, 0.5);
  near(usb.heat, 0.850275, 1e-9);
  near(usb.tj, 25 + 0.850275 * 184, 1e-9);
  assert.equal(usb.tooHot, true);
  // USB at 100 mA: 0.17 W, a 31 °C rise
  near(ldo(5, 0.1).heat, 0.170275, 1e-9);
  // a full LiPo at 240 mA: 0.9 × 0.24 = 0.216 W
  near(ldo(4.2, 0.24).heat, 0.216231, 1e-9);
  // a nearly empty cell: 3.4 V at 300 mA cannot hold 3.3 V (needs 3.425 V)
  const lowCell = ldo(3.4, 0.3);
  assert.equal(lowCell.regulating, false);
  near(lowCell.vOut, 3.275, 1e-12);
  assert.equal(ldo(7.4, 0.1).tooHighIn, true, '2S LiPo is above the 6.0 V recommended maximum');
  assert.equal(AP2112.vInAbs, 6.5);
});

test('brown-out: a motor start on the shared pack resets the ESP32', async () => {
  const { brownoutRun, boardRail } = await import('./powerProjectsModel.js');
  // the worst moment is the start: 4.5 − (3 + 0.1) × 0.9 = 1.71 V at the pack, 1.668 V after the LDO
  const r = boardRail(BROWNOUT.tStart, { iStall: 3 });
  near(r.vPackOut, 1.71, 1e-9);
  near(r.vBoard, 1.71 - 0.1 * AP2112.rDrop, 1e-9);
  assert.equal(brownoutRun({ iStall: 3 }).reset, true);
  // 1.5 A start: 4.5 − 1.6 × 0.9 = 3.06 V, the board sags to 3.018 V but keeps running
  near(brownoutRun({ iStall: 1.5 }).vMin, 3.06 - 0.1 * AP2112.rDrop, 1e-9);
  assert.equal(brownoutRun({ iStall: 1.5 }).reset, false);
  // with its own supply (grounds joined) the board rail stays at 3.3 V
  near(brownoutRun({ iStall: 3, shared: false }).vMin, 3.3, 1e-12);
  // motor off: no dip
  near(brownoutRun({ iStall: 3, on: false }).vMin, 3.3, 1e-12);
});
