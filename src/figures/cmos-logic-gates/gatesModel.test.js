import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GALLERY,
  galleryTable,
  evaluateBuild,
  usedGates,
  compare,
  RECIPES,
  START,
  TARGETS,
  sourcesFor,
  cycleEnergy,
  dynamicPower,
  ledgerStep,
  freshLedger,
  delayFor,
  fallingOutput,
  LOAD_C,
  CHIP,
} from './gatesModel.js';

const close = (a, b, rel = 1e-9) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} is not close to ${b}`);

test('gallery truth tables match the hand-written ones (rows AB = 00, 01, 10, 11)', () => {
  const want = {
    NOT: [1, 1, 0, 0],
    AND: [0, 0, 0, 1],
    OR: [0, 1, 1, 1],
    NAND: [1, 1, 1, 0],
    NOR: [1, 0, 0, 0],
    XOR: [0, 1, 1, 0],
  };
  const rows = galleryTable();
  assert.deepEqual(rows.map((r) => [r.a, r.b]), [[0, 0], [0, 1], [1, 0], [1, 1]]);
  for (const g of GALLERY) assert.deepEqual(rows.map((r) => r.out[g.key]), want[g.key], g.key);
});

test('every NAND-only recipe matches its target on all four rows', () => {
  for (const key of Object.keys(TARGETS)) {
    assert.ok(compare(RECIPES[key], key).every((r) => r.ok), key);
  }
});

test('recipes use the textbook number of NAND gates: NOT 1, AND 2, OR 3, XOR 4', () => {
  assert.equal(usedGates(RECIPES.NOT).size, 1);
  assert.equal(usedGates(RECIPES.AND).size, 2);
  assert.equal(usedGates(RECIPES.OR).size, 3);
  assert.equal(usedGates(RECIPES.XOR).size, 4);
});

test('XOR recipe by hand: a = 1, b = 0 gives m = 1, p = 0, q = 1, y = 1', () => {
  const v = evaluateBuild(RECIPES.XOR, 1, 0);
  assert.deepEqual([v.g1, v.g2, v.g3, v.g4, v.y], [1, 0, 1, 1, 1]);
});

test('the starting build is a NAND, so it gets every AND row wrong and every NAND row right', () => {
  assert.equal(compare(START, 'AND').filter((r) => r.ok).length, 0);
  assert.deepEqual([0, 1].flatMap((a) => [0, 1].map((b) => evaluateBuild(START, a, b).y)), [1, 1, 1, 0]);
});

test('gate k can only use A, B and earlier gates', () => {
  assert.deepEqual(sourcesFor(1), ['A', 'B']);
  assert.deepEqual(sourcesFor(4), ['A', 'B', 'g1', 'g2', 'g3']);
});

test('switching energy: C·V² per cycle, half heat in each transistor (1 fF at 0.8 V = 0.64 fJ)', () => {
  close(cycleEnergy(1e-15, 0.8), 0.64e-15);
  let l = freshLedger(LOAD_C, 0.8);
  l = ledgerStep(l, 1, LOAD_C, 0.8); // output falls: stored 0.32 fJ becomes heat in the N-MOSFET
  close(l.heatN, 0.32e-15);
  assert.equal(l.fromSupply, 0);
  l = ledgerStep(l, 0, LOAD_C, 0.8); // output rises: 0.64 fJ from the supply
  close(l.fromSupply, 0.64e-15);
  close(l.heatP, 0.32e-15);
  close(l.stored, 0.32e-15);
  l = ledgerStep(l, 0, LOAD_C, 0.8); // holding: nothing changes
  close(l.fromSupply, 0.64e-15);
  l = ledgerStep(l, 1, LOAD_C, 0.8);
  close(l.heatN, 0.64e-15);
  close(l.heatP + l.heatN, 0.64e-15 + 0.32e-15); // all supply energy (plus the starting charge) ends as heat
});

test('chapter power examples: 128 W for a billion gates, 1.42 mW for one 74HC00 gate', () => {
  close(dynamicPower({ c: LOAD_C, v: 0.8, f: CHIP.f, alpha: CHIP.alpha, gates: CHIP.gates }), 128);
  close(dynamicPower({ c: LOAD_C, v: 0.8, f: CHIP.f, alpha: CHIP.alpha }), 0.128e-6);
  close(dynamicPower({ c: 70e-12, v: 4.5, f: 1e6 }), 1.4175e-3);
  close(dynamicPower({ c: 30e-15, v: 0.9, f: 1e9 }), 24.3e-6);
  close(cycleEnergy(1, 0.64) / cycleEnergy(1, 0.8), 0.64);
});

test('delay: 5 kΩ and 20 fF give τ = 100 ps, 69 ps to 50 %, about 220 ps 10–90 %; four loads give 277 ps', () => {
  const one = delayFor(1);
  close(one.tau, 100e-12);
  assert.equal(Math.round(one.tp * 1e12), 69);
  assert.equal(Math.round(one.tFall * 1e12), 220);
  assert.equal(Math.round(delayFor(4).tp * 1e12), 277);
  close(fallingOutput(one.tp, one.tau), 0.5);
  assert.equal(fallingOutput(-1, one.tau), 1);
});
