import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALWAYS_START,
  andOr,
  alwaysOutputs,
  alwaysStep,
  alwaysTrace,
  LATCH_EVENTS,
  latchTrace,
  MODULE_LINES,
  MODULE_PARTS,
  runCPass,
  runTestbench,
  START_ORDER,
  swapOrder,
  SYNTH_LINES,
} from './hdlModel.js';

test('the and-or circuit: y = (a AND b) OR c, all eight rows', () => {
  const expected = [0, 1, 0, 1, 0, 1, 1, 1]; // rows abc = 000 … 111
  for (let i = 0; i < 8; i++) {
    const a = (i >> 2) & 1;
    const b = (i >> 1) & 1;
    const c = i & 1;
    assert.equal(andOr({ a, b, c }).y, expected[i], `abc = ${a}${b}${c}`);
  }
});

test('C runs in order: the swapped order reads the old x for one pass', () => {
  const inp = { a: 1, b: 1, c: 0 };
  const prev = { x: 0, y: 0 }; // last pass ran with a = b = 0
  // written order: x first, so y sees the new x
  assert.deepEqual(runCPass(START_ORDER, inp, prev), {
    x: 1,
    y: 1,
    steps: [{ id: 'x', x: 1, y: 0 }, { id: 'y', x: 1, y: 1 }],
  });
  // swapped: y = x | c runs first with the old x = 0, so y = 0 although a AND b is 1
  const swapped = swapOrder(START_ORDER);
  assert.deepEqual(swapped, ['y', 'x']);
  const p1 = runCPass(swapped, inp, prev);
  assert.equal(p1.y, 0);
  assert.equal(p1.x, 1);
  // the next pass of loop() catches up
  assert.equal(runCPass(swapped, inp, p1).y, 1);
  // the hardware is right at once in either order
  assert.equal(andOr(inp).y, 1);
});

test('every module line points at a drawn part, and every part has a line', () => {
  const used = new Set(MODULE_LINES.map((l) => l.part));
  for (const l of MODULE_LINES) assert.ok(MODULE_PARTS.includes(l.part), l.code);
  for (const p of MODULE_PARTS) assert.ok(used.has(p), p);
  assert.equal(MODULE_LINES[0].code.trim().startsWith('module'), true);
  assert.equal(MODULE_LINES.at(-1).code, 'endmodule');
});

test('assign and always @* follow the inputs; the flip-flop waits for the edge', () => {
  let s = ALWAYS_START;
  s = alwaysStep(s, 'a');
  s = alwaysStep(s, 'b'); // a = b = 1
  assert.deepEqual(alwaysOutputs(s), { y1: 1, y2: 1, q: 0 }); // q has not seen an edge
  s = alwaysStep(s, 'edge');
  assert.deepEqual(alwaysOutputs(s), { y1: 1, y2: 1, q: 1 });
  s = alwaysStep(s, 'a'); // a = 0
  assert.deepEqual(alwaysOutputs(s), { y1: 0, y2: 0, q: 1 }); // q still holds 1
  s = alwaysStep(s, 'edge');
  assert.equal(alwaysOutputs(s).q, 0);
});

test('alwaysTrace draws a clock pulse per edge and q changes only at an edge', () => {
  const { waves, end } = alwaysTrace(['a', 'b', 'edge', 'a', 'edge']);
  assert.equal(end, 12);
  assert.deepEqual(waves.clk, [
    { time: 0, value: 0 },
    { time: 6, value: 1 },
    { time: 7, value: 0 },
    { time: 10, value: 1 },
    { time: 11, value: 0 },
  ]);
  assert.deepEqual(waves.y1, [{ time: 0, value: 0 }, { time: 4, value: 1 }, { time: 8, value: 0 }]);
  assert.deepEqual(waves.y2, waves.y1);
  assert.deepEqual(waves.q, [{ time: 0, value: 0 }, { time: 6, value: 1 }, { time: 10, value: 0 }]);
});

test('missing else: the latch holds d after en falls; with else y drops to 0', () => {
  // start d = 0, en = 0; then d -> 1, en -> 1, en -> 0, d -> 0
  const { rows } = latchTrace(LATCH_EVENTS);
  assert.deepEqual(
    rows.map((r) => [r.en, r.d, r.withElse, r.noElse]),
    [
      [0, 0, 0, 0],
      [0, 1, 0, 0], // en is 0: the latch keeps its start value
      [1, 1, 1, 1], // en is 1: both follow d
      [0, 1, 0, 1], // en falls: with else y = 0, the latch remembers 1
      [0, 0, 0, 1], // d changes while en is 0: the latch still holds 1
    ],
  );
  // while en is 1 the latch is see-through
  const more = latchTrace([...LATCH_EVENTS, 'en', 'd']).rows;
  assert.deepEqual(more.at(-2).noElse, 0); // en = 1, d = 0
  assert.deepEqual(more.at(-1).noElse, 1); // en = 1, d = 1
});

test('the testbench prints y = 1 at time 20', () => {
  const r = runTestbench();
  assert.deepEqual(r.timeline, [
    { t: 0, a: 0, b: 0, c: 0, y: 0 },
    { t: 10, a: 1, b: 1, c: 0, y: 1 },
  ]);
  assert.equal(r.printed, 'y = 1');
  assert.equal(r.printedAt, 20);
});

test('synthesis sorting: design lines are hardware, testbench lines are not', () => {
  for (const l of SYNTH_LINES) {
    if (l.file === 'and_or.v') assert.equal(l.kind, 'hw', l.code);
    else assert.notEqual(l.kind, 'hw', l.code);
  }
  for (const l of SYNTH_LINES.filter((x) => /#\d|\$display|\$finish|initial/.test(x.code))) assert.equal(l.kind, 'sim', l.code);
});
