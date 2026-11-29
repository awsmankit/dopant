// Checks the drawings' maths against the hand-worked numbers printed in the chapter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  relayTarget, baseNeeded, rbMax, rbMin, baseDrive,
  gateDrive, switchTime, currentFor,
  sideSwitch,
  energyPerCycle, transition, dynamicPower, CHIP,
} from './switchModel.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

test('relay driver: 50 mA coil, 5 mA base, R_B at most 650 Ω', () => {
  near(relayTarget(), 0.05);
  near(baseNeeded(), 0.005);
  near(rbMax(), 650);
  near(rbMin(), 217.5); // (5 − 0.65) / 20 mA
});

test('560 Ω: 5.8 to 7.8 mA, forced gain 8.6, saturated, 48.8 mA in the coil', () => {
  const d = baseDrive(560);
  near(d.ibMin, 3.25 / 560);
  assert.equal(d.ibMin.toFixed(4), '0.0058');
  assert.equal(d.ibMax.toFixed(4), '0.0078');
  assert.equal(d.forcedGain.toFixed(1), '8.6');
  assert.equal(d.status, 'saturated');
  near(d.coilCurrent, 0.04875); // (12 − 0.3) / 240, the chapter's 48.8 mA
  near(d.transistorHeat, 0.015); // 0.3 V × 50 mA
  assert.equal((d.resistorHeat * 1e3).toFixed(0), '34'); // 4.35² / 560
});

test('base resistor too big or too small', () => {
  assert.equal(baseDrive(680).status, 'weak');
  assert.equal(baseDrive(650).status, 'saturated');
  assert.equal(baseDrive(22000).status, 'weak');
  assert.equal(baseDrive(200).status, 'overload'); // 4.35 / 200 = 21.75 mA
  assert.equal(baseDrive(220).status, 'saturated');
});

test('IRLZ44N at 5 V and 5 A: 0.025 Ω, 0.125 V, 0.625 W, 38.75 °C rise', () => {
  const g = gateDrive(5);
  assert.equal(g.state, 'on');
  near(g.rds, 0.025);
  near(g.drop, 0.125);
  near(g.loss, 0.625);
  near(g.rise, 38.75);
});

test('IRLZ44N gate voltage bands follow the datasheet test points', () => {
  assert.equal(gateDrive(0.5).state, 'off');
  assert.equal(gateDrive(1.5).state, 'edge');
  assert.equal(gateDrive(3.3).state, 'unspecified');
  near(gateDrive(4).rds, 0.035);
  near(gateDrive(4.5).rds, 0.035); // the 5 V guarantee does not apply below 5 V
  near(gateDrive(9.9).rds, 0.025);
  near(gateDrive(10).rds, 0.022);
  near(gateDrive(12).rds, 0.022);
});

test('gate charge: 48 nC from a 20 mA pin takes 2.4 µs; 100 ns needs 0.48 A', () => {
  near(switchTime(0.02), 2.4e-6);
  near(currentFor(100e-9), 0.48);
  near(switchTime(0.05, 30e-9), 600e-9); // check-yourself question 4
  near(currentFor(20e-9, 30e-9), 1.5);
});

test('low side follows the pin; high side needs the level shifter to turn off', () => {
  assert.deepEqual(sideSwitch({ side: 'low', pinHigh: true }), { vgs: 5, on: true, current: 0.05 });
  assert.equal(sideSwitch({ side: 'low', pinHigh: false }).on, false);
  const hs = (pinHigh, shifter) => sideSwitch({ side: 'high', pinHigh, shifter });
  assert.equal(hs(true, true).vgs, -12);
  assert.equal(hs(true, true).on, true);
  assert.equal(hs(false, true).vgs, 0);
  assert.equal(hs(false, true).on, false);
  // a 5 V pin on the gate of a 12 V high-side switch: −7 V or −12 V, on either way
  assert.equal(hs(true, false).vgs, -7);
  assert.equal(hs(true, false).on, true);
  assert.equal(hs(false, false).vgs, -12);
  assert.equal(hs(false, false).on, true);
});

test('switching energy: 0.64 fJ, 64 W, and the square law', () => {
  near(energyPerCycle(1e-15, 0.8), 0.64e-15);
  near(dynamicPower({ ...CHIP, v: 0.8 }), 64);
  near(energyPerCycle(1, 0.6) / energyPerCycle(1, 0.8), 0.5625);
  near(dynamicPower({ alpha: 0.2, c: 2e-15, v: 0.9, f: 2e9 }), 0.648e-6); // question 5
  near(dynamicPower({ alpha: 0.2, c: 2e-15, v: 0.7, f: 2e9 }), 0.392e-6);
});

test('switching energy: half heats the PMOS on the way up, half the NMOS on the way down', () => {
  const up = transition(true, 1e-15, 0.8);
  const down = transition(false, 1e-15, 0.8);
  near(up.fromSupply, 0.64e-15);
  near(up.stored + up.heatP, up.fromSupply);
  near(down.heatN, 0.32e-15);
  near(up.fromSupply + down.fromSupply, up.heatP + down.heatN); // a full cycle: everything ends as heat
});
