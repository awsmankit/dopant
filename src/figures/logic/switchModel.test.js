import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNetlist, createSim } from '../../sim/logic.js';
import { GATES, badPatterns, conductingLeaves, countTransistors, dual, evaluate, layout, networks, patterns } from './switchModel.js';

// Reference: the same functions built from gates in the project's logic simulator.
function gateLevel(key, p) {
  const nl = createNetlist();
  if (key === 'NOT') nl.not('y', 'A');
  if (key === 'NAND2') nl.nand('y', ['A', 'B']);
  if (key === 'NOR2') nl.nor('y', ['A', 'B']);
  if (key === 'AOI21') {
    nl.and('ab', ['A', 'B']);
    nl.nor('y', ['ab', 'C']);
  }
  if (key === 'OAI21') {
    nl.or('ab', ['A', 'B']);
    nl.nand('y', ['ab', 'C']);
  }
  if (key === 'AOI22') {
    nl.and('ab', ['A', 'B']);
    nl.and('cd', ['C', 'D']);
    nl.nor('y', ['ab', 'cd']);
  }
  const sim = createSim(nl);
  for (const [k, v] of Object.entries(p)) sim.set(k, v);
  sim.settle();
  return sim.get('y');
}

test('every gate: switch-level output equals the gate-level function for all inputs', () => {
  for (const key of Object.keys(GATES)) {
    for (const p of patterns(key)) {
      const r = evaluate(key, p);
      assert.ok(r.state === 'high' || r.state === 'low', `${key} ${JSON.stringify(p)} exactly one network conducts`);
      assert.equal(r.y, gateLevel(key, p), `${key} ${JSON.stringify(p)}`);
    }
    assert.equal(badPatterns(key), 0);
  }
});

test('transistor counts match the chapter (NOT 2, NAND2 4, NOR2 4, AOI21 6, AOI22 8)', () => {
  const total = (k) => 2 * countTransistors(GATES[k].pdn);
  assert.equal(total('NOT'), 2);
  assert.equal(total('NAND2'), 4);
  assert.equal(total('NOR2'), 4);
  assert.equal(total('AOI21'), 6);
  assert.equal(total('OAI21'), 6);
  assert.equal(total('AOI22'), 8);
});

test('the dual swaps series and parallel: NAND2 pull-up is two PMOS in parallel, AOI21 pull-up is (A || B) then C', () => {
  assert.equal(dual(GATES.NAND2.pdn).t, 'par');
  const pu = dual(GATES.AOI21.pdn);
  assert.equal(pu.t, 'ser');
  assert.equal(pu.ch[0].t, 'par');
});

test("chapter's AOI22 checks: A=B=1, C=D=0 gives 0; A=1, B=0, C=0, D=1 gives 1", () => {
  assert.equal(evaluate('AOI22', { A: 1, B: 1, C: 0, D: 0 }).y, 0);
  assert.equal(evaluate('AOI22', { A: 1, B: 0, C: 0, D: 1 }).y, 1);
});

test('a pull-up that copies the pull-down instead of its dual shorts or floats', () => {
  // NAND2 with series PMOS: A=1,B=0 and A=0,B=1 leave the output floating
  assert.equal(badPatterns('NAND2', 'copy'), 2);
  assert.equal(evaluate('NAND2', { A: 1, B: 0 }, 'copy').state, 'float');
  assert.equal(evaluate('NOR2', { A: 1, B: 0 }, 'copy').state, 'short');
  assert.ok(badPatterns('AOI22', 'copy') > 0);
  assert.equal(badPatterns('NOT', 'copy'), 0); // one transistor is its own dual
});

test('conducting leaves: only transistors on a complete path count', () => {
  const { pdn, pun } = networks('AOI21');
  // A=1, B=0, C=1: NMOS A is on but its series partner B is off, so only C carries current
  const on = conductingLeaves(pdn, { A: 1, B: 0, C: 1 }, 'n');
  assert.deepEqual([...on], [2]);
  assert.equal(conductingLeaves(pun, { A: 1, B: 0, C: 1 }, 'p').size, 0);
});

test('layout: series stacks, parallel spreads', () => {
  const l = layout(networks('AOI22').pdn, 70, 60);
  assert.equal(l.w, 140);
  assert.equal(l.h, 120);
  assert.equal(l.leaves.length, 4);
});
