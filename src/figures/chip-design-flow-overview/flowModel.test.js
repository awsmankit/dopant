import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOW, GROUPS, TAPEOUT_INDEX, stepIndex, span, bugRework, FAB_WEEKS, FAILURES, failureRerun,
  FILES, TOOLS, toolFiles, FPGA_VS_ASIC, OUTCOMES, hundredGrid, DESIGN_COST, costFrac, RUN_TREE,
} from './flowModel.js';

test('the flow is in the order the chapter teaches', () => {
  assert.deepEqual(FLOW.map((s) => s.id), [
    'spec', 'arch', 'rtl', 'verif', 'synth', 'dft',
    'floorplan', 'place', 'cts', 'route',
    'sta', 'power', 'physv', 'tapeout',
    'fab', 'package', 'test', 'bringup',
  ]);
  assert.equal(TAPEOUT_INDEX, 13);
  const groups = GROUPS.map((g) => g.id);
  // groups never go backwards
  for (let i = 1; i < FLOW.length; i++) assert.ok(groups.indexOf(FLOW[i].group) >= groups.indexOf(FLOW[i - 1].group));
  for (const s of FLOW) assert.ok(s.reads && s.writes && s.question && s.chapter.id, s.id);
});

test('a logic bug: steps to redo, counted by hand', () => {
  assert.deepEqual(bugRework('verif').redo, ['rtl', 'verif']);
  assert.equal(bugRework('synth').count, 3); // rtl, verif, synth
  assert.equal(bugRework('route').count, 8); // rtl .. route
  const at = bugRework('tapeout');
  assert.equal(at.count, 12);
  assert.equal(at.newMasks, false);
  const late = bugRework('bringup');
  assert.equal(late.count, 16); // rtl .. bring-up
  assert.equal(late.newMasks, true);
  assert.equal(late.fabWeeks, 12);
  assert.throws(() => bugRework('arch'));
  // the rework never shrinks as the bug is found later
  let prev = 0;
  for (let i = stepIndex('verif'); i < FLOW.length; i++) {
    const n = bugRework(FLOW[i].id).count;
    assert.ok(n > prev);
    prev = n;
  }
  assert.deepEqual(FAB_WEEKS, { typical: 12, advancedMin: 14, advancedMax: 20 });
});

test('failures go back to an earlier step and re-run up to where they were seen', () => {
  for (const f of FAILURES) {
    for (let k = 0; k < f.fixes.length; k++) {
      assert.ok(stepIndex(f.fixes[k].at) <= stepIndex(f.seen), `${f.id} fix ${k}`);
      // cheapest first: each later fix goes further back
      if (k > 0) assert.ok(stepIndex(f.fixes[k].at) < stepIndex(f.fixes[k - 1].at));
    }
  }
  assert.deepEqual(failureRerun('setup', 0), ['route', 'sta']);
  assert.deepEqual(failureRerun('setup', 2), span(stepIndex('rtl'), stepIndex('sta')));
  assert.equal(failureRerun('setup', 2).length, 9);
  assert.deepEqual(failureRerun('drc', 0), ['route', 'sta', 'power', 'physv']);
  assert.deepEqual(failureRerun('gatesim', 0), ['rtl', 'verif', 'synth']);
});

test('files: who writes and reads them', () => {
  const ids = TOOLS.map((t) => t.id);
  for (const f of FILES) {
    for (const r of f.readBy) assert.ok(ids.includes(r), `${f.id} reader ${r}`);
    if (f.origin === 'tool') assert.ok(ids.includes(f.by), f.id);
    else assert.equal(f.by, null);
  }
  assert.deepEqual(toolFiles('synth'), { reads: ['rtl', 'sdc', 'lib'], writes: ['netlist'] });
  assert.deepEqual(toolFiles('sta'), { reads: ['sdc', 'lib', 'netlist', 'spef'], writes: [] });
  assert.deepEqual(toolFiles('phys'), { reads: ['rules', 'netlist', 'gds'], writes: [] });
  assert.deepEqual(toolFiles('extract'), { reads: ['def'], writes: ['spef'] });
});

test('FPGA against ASIC rows and sourced outcomes', () => {
  assert.equal(FPGA_VS_ASIC.length, 9);
  assert.equal(FPGA_VS_ASIC.filter((r) => r.shared).length, 1);
  assert.deepEqual(OUTCOMES.map((o) => o.mark), [14, 75, 49]);
  const g = hundredGrid(14);
  assert.equal(g.length, 100);
  assert.equal(g.filter((c) => c === 'mark').length, 14);
  assert.equal(DESIGN_COST[0].lo, 20e6);
  assert.equal(DESIGN_COST[0].hi, 200e6);
  assert.equal(DESIGN_COST[1].lo, 1e9);
  assert.equal(costFrac(1e7), 0);
  assert.equal(costFrac(1e10), 1);
  assert.ok(Math.abs(costFrac(1e9) - 2 / 3) < 1e-12);
});

test('run tree reading order goes 1 to 5', () => {
  const orders = [...new Set(RUN_TREE.filter((n) => n.order).map((n) => n.order))].sort();
  assert.deepEqual(orders, [1, 2, 3, 4, 5]);
});
