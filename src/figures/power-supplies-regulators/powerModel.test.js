import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  batteryTerminal,
  CELL,
  DECAP,
  decouplingDip,
  delivery,
  linearLoss,
  pinVoltage,
  railSchedule,
  railState,
  regulatorChoice,
  STEP_AT_NS,
  switcherLoss,
} from './powerModel.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b}, got ${a}`);

test('battery: 3.7 V cell with 0.1 Ω at 1 A (chapter example)', () => {
  const b = batteryTerminal({ vOpen: 3.7, i: 1 });
  near(b.vTerm, 3.6, 1e-12);
  near(b.pHeat, 0.1, 1e-12);
  near(batteryTerminal({ vOpen: CELL.full, i: CELL.iMax }).vTerm, 3.9, 1e-12);
  assert.equal(batteryTerminal({ vOpen: 4, i: 0 }).vTerm, 4);
});

test('linear regulator losses match the chapter cases (LM1117-3.3)', () => {
  near(linearLoss(5, 0.5), 0.875, 1e-9, 'case 1');
  near(linearLoss(12, 0.5), 4.41, 1e-9, 'case 2');
  near(linearLoss(12, 0.125), 1.1475, 1e-9, 'worked example, about 1.15 W');
  assert.equal(linearLoss(4.5, 0.5), null, 'below 3.3 + 1.3 V it is in dropout');
  near(linearLoss(4.6, 0.5), 0.673, 1e-9);
  const c = regulatorChoice(12, 0.125);
  near(c.linearTj, 25 + 1.1475 * 61.6, 1e-9);
  near(c.linearTj, 95.7, 0.1, 'about 96 °C on a 25 °C bench');
  near(c.linearEfficiency, 0.2644, 0.001, '26 %');
});

test('switching loss at 90 % (chapter planning estimate)', () => {
  near(switcherLoss(0.5), 0.1833, 0.0001, '1.83 W in, 0.18 W wasted');
  near(switcherLoss(0.125), 0.0458, 0.0001, 'worked example 0.046 W');
  near(linearLoss(12, 0.125) / switcherLoss(0.125), 25, 0.1, 'about 25 times less');
  assert.equal(regulatorChoice(3, 0.5).needsBoost, true);
  assert.equal(regulatorChoice(3, 0.5).buck, null);
  assert.equal(regulatorChoice(3.7, 0.5).needsBoost, false);
});

test('decoupling: the chapter numbers', () => {
  const none = decouplingDip(null);
  near(none.dip, 0.2, 1e-12, '10 nH × 20 mA / 1 ns');
  const atPin = decouplingDip(0);
  near(atPin.inductive, 0.04, 1e-12, '2 nH ESL × 20 mA / 1 ns');
  near(atPin.charge, 0.002, 1e-12, '20 mA × 10 ns / 100 nF');
  near(atPin.dip, 0.042, 1e-12);
  near(decouplingDip(0.5).dip, (5e-9 + 2e-9) * 0.02 / 1e-9 + 0.002, 1e-12);
  assert.equal(decouplingDip(0.8).helps, false, 'at 80 % of the way the loop is as long as the path');
  near(decouplingDip(0.9).dip, 0.2, 1e-12);
  // the chapter's other example: 100 mA for 10 ns from 100 nF sags 10 mV
  near(decouplingDip(0, { ...DECAP, dI: 0.1 }).charge, 0.01, 1e-12);
});

test('decoupling waveform: notch during the rise, then the capacitor sag', () => {
  const r = decouplingDip(0);
  assert.equal(pinVoltage(0, r), 3.3);
  near(pinVoltage(STEP_AT_NS + 0.5, r), 3.3 - 0.04 - 0.002 * (0.5 / 11), 1e-12);
  near(pinVoltage(STEP_AT_NS + 11 - 1e-9, r), 3.3 - 0.002, 1e-9);
  assert.ok(pinVoltage(40, r) > 3.2999);
});

test('power tree: chained enables start rails in order', () => {
  const chained = railSchedule(true);
  for (let k = 1; k < chained.length; k++) assert.ok(chained[k].start > chained[k - 1].end, 'waits for PG');
  const loose = railSchedule(false);
  assert.ok(loose.every((r) => r.start === loose[0].start));
  const mid = railState(chained[0], (chained[0].start + chained[0].end) / 2);
  near(mid.v, 2.5, 1e-9);
  assert.equal(mid.good, false);
  assert.equal(railState(chained[0], chained[0].end).good, true);
});

test('delivery losses: the chapter examples', () => {
  const h = delivery({ power: 700, volts: 0.8, r: 100e-6 });
  near(h.current, 875, 1e-9);
  near(h.loss, 76.5625, 1e-9, '77 W');
  near(h.lossShare, 0.109, 0.001, '11 %');
  near(h.drop, 0.0875, 1e-12, '88 mV');
  near(delivery({ power: 1000, volts: 12, r: 0.2e-3 }).loss, 1.389, 0.001);
  near(delivery({ power: 1000, volts: 48, r: 0.2e-3 }).loss, 0.0868, 0.0001);
  near(delivery({ power: 1000, volts: 12, r: 1 }).loss / delivery({ power: 1000, volts: 48, r: 1 }).loss, 16, 1e-9);
  near(delivery({ power: 500 * 0.8, volts: 0.8, r: 400e-6 }).loss, 100, 1e-9, 'eeNews: 500 A through 400 µΩ');
  near(delivery({ power: 1000, volts: 1, r: 5e-6 }).loss, 5, 1e-9, 'eeNews: 1000 A through 5 µΩ');
});
