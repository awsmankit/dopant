import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createNetlist,
  createSim,
  evaluateGate,
  findCombinationalLoops,
  bus,
  halfAdder,
  fullAdder,
  rippleAdder,
  muxN,
  register,
  counter,
  srLatchNor,
} from './logic.js';

// ---- helpers ----------------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function adder(n, delay) {
  const nl = createNetlist();
  const a = bus('a', n);
  const b = bus('b', n);
  const s = bus('s', n);
  rippleAdder(nl, a, b, 'cin', s, 'cout', delay === undefined ? {} : { delay });
  return { nl, a, b, s, sim: createSim(nl) };
}

const V = [0, 1, 'X'];

// ---- gate truth tables ------------------------------------------------------------------------

// Rows: first input 0, 1, X. Columns: second input 0, 1, X.
const TABLES = {
  AND: [[0, 0, 0], [0, 1, 'X'], [0, 'X', 'X']],
  OR: [[0, 1, 'X'], [1, 1, 1], ['X', 1, 'X']],
  NAND: [[1, 1, 1], [1, 0, 'X'], [1, 'X', 'X']],
  NOR: [[1, 0, 'X'], [0, 0, 0], ['X', 0, 'X']],
  XOR: [[0, 1, 'X'], [1, 0, 'X'], ['X', 'X', 'X']],
  XNOR: [[1, 0, 'X'], [0, 1, 'X'], ['X', 'X', 'X']],
};

for (const [type, rows] of Object.entries(TABLES)) {
  test(`${type} truth table including X propagation (pure function)`, () => {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        assert.equal(evaluateGate(type, [V[i], V[j]]), rows[i][j], `${type}(${V[i]},${V[j]})`);
      }
    }
  });

  test(`${type} truth table through the simulator, with delay 1`, () => {
    const nl = createNetlist();
    nl.add(type, 'y', ['a', 'b']);
    const sim = createSim(nl);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        sim.set('a', V[i]);
        sim.set('b', V[j]);
        const before = sim.now;
        sim.settle();
        sim.run(sim.now + 1);
        assert.equal(sim.get('y'), rows[i][j], `${type}(${V[i]},${V[j]})`);
        assert.ok(sim.now > before);
      }
    }
  });
}

test('X dominance examples from the spec', () => {
  assert.equal(evaluateGate('AND', [0, 'X']), 0);
  assert.equal(evaluateGate('AND', [1, 'X']), 'X');
  assert.equal(evaluateGate('OR', [1, 'X']), 1);
  assert.equal(evaluateGate('OR', [0, 'X']), 'X');
  assert.equal(evaluateGate('NAND', [0, 'X']), 1);
  assert.equal(evaluateGate('NOR', [1, 'X']), 0);
});

test('NOT and BUF truth tables', () => {
  assert.deepEqual([0, 1, 'X', 'Z'].map((v) => evaluateGate('NOT', [v])), [1, 0, 'X', 'X']);
  assert.deepEqual([0, 1, 'X', 'Z'].map((v) => evaluateGate('BUF', [v])), [0, 1, 'X', 'X']);
});

test('Z on a gate input reads as X', () => {
  assert.equal(evaluateGate('AND', [1, 'Z']), 'X');
  assert.equal(evaluateGate('AND', [0, 'Z']), 0);
  assert.equal(evaluateGate('OR', ['Z', 1]), 1);
});

test('multi-input gates: 3-input AND/OR/XOR (parity)', () => {
  assert.equal(evaluateGate('AND', [1, 1, 1]), 1);
  assert.equal(evaluateGate('AND', [1, 1, 0]), 0);
  assert.equal(evaluateGate('AND', [1, 'X', 0]), 0);
  assert.equal(evaluateGate('OR', [0, 0, 1]), 1);
  assert.equal(evaluateGate('XOR', [1, 1, 1]), 1);
  assert.equal(evaluateGate('XOR', [1, 1, 0]), 0);
  assert.equal(evaluateGate('NAND', [1, 1, 1]), 0);
  assert.equal(evaluateGate('NOR', [0, 0, 0]), 1);
});

test('tri-state buffer truth table', () => {
  assert.equal(evaluateGate('TRI', [1, 1]), 1);
  assert.equal(evaluateGate('TRI', [0, 1]), 0);
  assert.equal(evaluateGate('TRI', [1, 0]), 'Z');
  assert.equal(evaluateGate('TRI', [0, 0]), 'Z');
  assert.equal(evaluateGate('TRI', [1, 'X']), 'X');
  assert.equal(evaluateGate('TRI', ['X', 1]), 'X');
});

test('2:1 mux truth table and X select behaviour', () => {
  for (const d0 of [0, 1]) {
    for (const d1 of [0, 1]) {
      assert.equal(evaluateGate('MUX', [0, d0, d1]), d0);
      assert.equal(evaluateGate('MUX', [1, d0, d1]), d1);
      // unknown select is fine when both data inputs agree
      assert.equal(evaluateGate('MUX', ['X', d0, d1]), d0 === d1 ? d0 : 'X');
    }
  }
  assert.equal(evaluateGate('MUX', [0, 1, 'X']), 1); // unselected X input does not leak
  assert.equal(evaluateGate('MUX', [1, 1, 'X']), 'X');
});

test('gate output appears exactly `delay` units after the input change', () => {
  const nl = createNetlist();
  nl.not('y', 'a', { delay: 3 });
  const sim = createSim(nl);
  sim.set('a', 0);
  sim.settle();
  assert.equal(sim.now, 3);
  assert.equal(sim.get('y'), 1);
  sim.run(10);
  sim.set('a', 1);
  sim.run(12);
  assert.equal(sim.get('y'), 1);
  sim.run(13);
  assert.equal(sim.get('y'), 0);
});

// ---- netlist validation -----------------------------------------------------------------------

test('netlist rejects bad gates', () => {
  const nl = createNetlist();
  assert.throws(() => nl.add('NOT', 'y', ['a', 'b']), /needs 1/);
  assert.throws(() => nl.and('y', ['a']), /at least 2/);
  assert.throws(() => nl.and('y', ['a', 'b'], { delay: 0 }), /delay/);
  assert.throws(() => nl.and('y', ['a', 'b'], { delay: 1.5 }), /delay/);
  assert.throws(() => nl.dff('q', 'd', 'clk', { setup: -1 }), /setup/);
  assert.throws(() => nl.not('', 'a'), /Net names/);
});

test('sim rejects unknown nets, bad values, and setting a gate-driven net', () => {
  const nl = createNetlist();
  nl.not('y', 'a');
  const sim = createSim(nl);
  assert.throws(() => sim.get('nope'), /Unknown net/);
  assert.throws(() => sim.set('a', 2), /Invalid logic value/);
  assert.throws(() => sim.set('y', 1), /driven by a gate/);
});

// ---- adders -----------------------------------------------------------------------------------

test('half adder, exhaustive', () => {
  const nl = createNetlist();
  halfAdder(nl, 'a', 'b', 's', 'c');
  const sim = createSim(nl);
  for (let a = 0; a < 2; a++) {
    for (let b = 0; b < 2; b++) {
      sim.set('a', a);
      sim.set('b', b);
      assert.ok(sim.settle().ok);
      assert.equal(sim.get('s'), (a + b) & 1, `sum ${a}+${b}`);
      assert.equal(sim.get('c'), (a + b) >> 1, `carry ${a}+${b}`);
    }
  }
});

test('full adder, exhaustive', () => {
  const nl = createNetlist();
  fullAdder(nl, 'a', 'b', 'cin', 's', 'cout');
  const sim = createSim(nl);
  for (let k = 0; k < 8; k++) {
    const [a, b, cin] = [k & 1, (k >> 1) & 1, (k >> 2) & 1];
    sim.set('a', a);
    sim.set('b', b);
    sim.set('cin', cin);
    assert.ok(sim.settle().ok);
    assert.equal(sim.get('s'), (a + b + cin) & 1, `sum ${a}${b}${cin}`);
    assert.equal(sim.get('cout'), (a + b + cin) >> 1, `carry ${a}${b}${cin}`);
  }
});

test('4-bit ripple adder: all 512 combinations of a, b, carry-in', () => {
  const { a, b, s, sim } = adder(4);
  let checked = 0;
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 16; y++) {
      for (let cin = 0; cin < 2; cin++) {
        sim.setBus(a, x);
        sim.setBus(b, y);
        sim.set('cin', cin);
        const r = sim.settle();
        assert.ok(r.ok, `settle ${x}+${y}+${cin}`);
        const expected = x + y + cin;
        assert.equal(sim.getBus(s), expected & 15, `${x}+${y}+${cin} sum`);
        assert.equal(sim.get('cout'), expected >> 4, `${x}+${y}+${cin} carry`);
        checked++;
      }
    }
  }
  assert.equal(checked, 512);
});

test('8-bit ripple adder: 200 seeded random pairs', () => {
  const { a, b, s, sim } = adder(8);
  const rnd = mulberry32(20260101);
  for (let i = 0; i < 200; i++) {
    const x = Math.floor(rnd() * 256);
    const y = Math.floor(rnd() * 256);
    const cin = rnd() < 0.5 ? 0 : 1;
    sim.setBus(a, x);
    sim.setBus(b, y);
    sim.set('cin', cin);
    assert.ok(sim.settle().ok);
    assert.equal(sim.getBus(s), (x + y + cin) & 255, `${x}+${y}+${cin}`);
    assert.equal(sim.get('cout'), (x + y + cin) >> 8);
  }
});

test('adder outputs are X until every input is known', () => {
  const { a, b, s, sim } = adder(4);
  sim.settle();
  assert.equal(sim.getBus(s), null);
  assert.equal(sim.get('cout'), 'X');
  sim.setBus(a, 3);
  sim.setBus(b, 4);
  sim.set('cin', 0);
  sim.settle();
  assert.equal(sim.getBus(s), 7);
});

test('ripple adder critical path: final carry settles long after the first sum bit', () => {
  // Gate delay 1. Per bit, carry-in -> carry-out is AND then OR = 2 gate delays; sum bit i is
  // one XOR after the carry into bit i. With a = 1111, b = 0000, flipping cin 0 -> 1 at T0:
  //   sum[0] = T0 + 1                        (one XOR)
  //   cout of bit i = T0 + 2 (i + 1)         (AND + OR per bit): 2, 4, 6, 8
  //   sum[i]  = cout of bit i-1 + 1 = T0 + 2 i + 1: 1, 3, 5, 7
  const { a, b, s, sim } = adder(4, 1);
  sim.setBus(a, 15);
  sim.setBus(b, 0);
  sim.set('cin', 0);
  assert.ok(sim.settle().ok);
  assert.equal(sim.getBus(s), 15);
  assert.equal(sim.get('cout'), 0);
  sim.run(100);
  sim.set('cin', 1);
  const r = sim.settle();
  assert.ok(r.ok);
  assert.equal(r.time, 108);
  assert.equal(sim.now, 108);
  assert.equal(sim.getBus(s), 0);
  assert.equal(sim.get('cout'), 1);
  const last = (net) => sim.waveform(net).at(-1);
  assert.deepEqual(last('s[0]'), { time: 101, value: 0 });
  assert.deepEqual(last('s[1]'), { time: 103, value: 0 });
  assert.deepEqual(last('s[2]'), { time: 105, value: 0 });
  assert.deepEqual(last('s[3]'), { time: 107, value: 0 });
  assert.deepEqual(last('cout'), { time: 108, value: 1 });
  assert.ok(last('cout').time > last('s[0]').time);
});

test('critical path grows by 2 delay units per bit', () => {
  for (const n of [1, 2, 8, 16]) {
    const { a, b, sim } = adder(n, 1);
    sim.setBus(a, 2 ** n - 1);
    sim.setBus(b, 0);
    sim.set('cin', 0);
    sim.settle();
    sim.run(1000);
    sim.set('cin', 1);
    assert.equal(sim.settle().time, 1000 + 2 * n, `${n}-bit`);
  }
});

test('adder delay option scales the critical path', () => {
  const { a, b, sim } = adder(4, 3);
  sim.setBus(a, 15);
  sim.setBus(b, 0);
  sim.set('cin', 0);
  sim.settle();
  sim.run(100);
  sim.set('cin', 1);
  assert.equal(sim.settle().time, 100 + 8 * 3);
});

// ---- SR latch ---------------------------------------------------------------------------------

function srLatch(opts) {
  const nl = createNetlist();
  srLatchNor(nl, 's', 'r', 'q', 'qn', opts);
  const sim = createSim(nl);
  sim.set('s', 0);
  sim.set('r', 0);
  return sim;
}

test('SR latch: set, hold, reset, hold', () => {
  const sim = srLatch();
  const apply = (s, r) => { sim.set('s', s); sim.set('r', r); return sim.settle(); };
  apply(1, 0);
  assert.equal(sim.get('q'), 1);
  assert.equal(sim.get('qn'), 0);
  assert.ok(apply(0, 0).ok);
  assert.equal(sim.get('q'), 1, 'holds 1');
  assert.equal(sim.get('qn'), 0);
  apply(0, 1);
  assert.equal(sim.get('q'), 0);
  assert.equal(sim.get('qn'), 1);
  assert.ok(apply(0, 0).ok);
  assert.equal(sim.get('q'), 0, 'holds 0');
  assert.equal(sim.get('qn'), 1);
});

test('SR latch power-up state is unknown (X) until set or reset, and is reported', () => {
  const sim = srLatch();
  const r = sim.settle();
  assert.equal(sim.get('q'), 'X');
  assert.equal(sim.get('qn'), 'X');
  assert.equal(r.ok, false);
  assert.equal(r.unresolvedLoops.length, 1);
  assert.deepEqual(sim.loops.map((l) => [...l].sort()), [['q', 'qn']]);
});

test('SR latch forbidden S=R=1: both outputs 0; release order decides the state', () => {
  const sim = srLatch();
  sim.set('s', 1);
  sim.set('r', 1);
  sim.settle();
  assert.equal(sim.get('q'), 0);
  assert.equal(sim.get('qn'), 0);
  // release S first: R wins, latch ends up reset
  sim.run(sim.now + 5);
  sim.set('s', 0);
  assert.ok(sim.settle().ok);
  assert.equal(sim.get('q'), 0);
  assert.equal(sim.get('qn'), 1);
  // same again, release R first: S wins, latch ends up set
  sim.run(sim.now + 5);
  sim.set('s', 1);
  sim.settle();
  assert.equal(sim.get('q'), 0);
  sim.run(sim.now + 5);
  sim.set('r', 0);
  assert.ok(sim.settle().ok);
  assert.equal(sim.get('q'), 1);
  assert.equal(sim.get('qn'), 0);
});

test('SR latch S=R=1 released at the same instant with equal delays oscillates and is flagged', () => {
  const sim = srLatch();
  sim.set('s', 1);
  sim.set('r', 1);
  sim.settle();
  sim.run(sim.now + 5);
  sim.set('s', 0);
  sim.set('r', 0);
  const r = sim.settle();
  assert.equal(r.ok, false);
  assert.equal(r.oscillation, true);
  assert.equal(r.settled, false);
  assert.ok(r.oscillating.includes('q') && r.oscillating.includes('qn'));
  assert.equal(r.unresolvedLoops.length, 1);
});

test('SR latch S=R=1 released together but with unequal gate delays resolves deterministically', () => {
  // The slower gate (Qn, delay 2) has its pending rise cancelled when Q rises first: the
  // latch ends up SET. Real silicon would pick a state depending on tiny delay differences.
  const sim = srLatch({ delayQ: 1, delayQn: 2 });
  sim.set('s', 1);
  sim.set('r', 1);
  sim.settle();
  sim.run(sim.now + 5);
  sim.set('s', 0);
  sim.set('r', 0);
  const r = sim.settle();
  assert.ok(r.ok);
  assert.equal(sim.get('q'), 1);
  assert.equal(sim.get('qn'), 0);
});

// ---- D latch ----------------------------------------------------------------------------------

test('D latch is transparent while enabled and holds while disabled', () => {
  const nl = createNetlist();
  nl.latch('q', 'd', 'en');
  const sim = createSim(nl);
  sim.set('en', 0);
  sim.set('d', 1);
  sim.settle();
  assert.equal(sim.get('q'), 'X', 'never been transparent');
  sim.run(5);
  sim.set('en', 1);
  sim.run(6);
  assert.equal(sim.get('q'), 1);
  sim.run(10);
  sim.set('d', 0);
  sim.run(11);
  assert.equal(sim.get('q'), 0, 'follows D while transparent');
  sim.run(15);
  sim.set('en', 0);
  sim.run(20);
  sim.set('d', 1);
  sim.run(30);
  assert.equal(sim.get('q'), 0, 'holds while closed');
  sim.set('en', 1);
  sim.run(40);
  assert.equal(sim.get('q'), 1);
});

test('D latch closing at the same instant D changes does not capture the new D', () => {
  const nl = createNetlist();
  nl.latch('q', 'd', 'en');
  const sim = createSim(nl);
  sim.set('en', 1);
  sim.set('d', 0);
  sim.run(10);
  assert.equal(sim.get('q'), 0);
  sim.set('d', 1);
  sim.set('en', 0);
  sim.run(20);
  assert.equal(sim.get('q'), 0);
});

// ---- D flip-flop ------------------------------------------------------------------------------

test('D flip-flop captures only on the rising edge', () => {
  const nl = createNetlist();
  nl.dff('q', 'd', 'clk');
  const sim = createSim(nl);
  sim.set('clk', 0);
  sim.set('d', 1);
  sim.run(10);
  assert.equal(sim.get('q'), 'X', 'nothing captured without an edge');
  sim.set('clk', 1); // rising edge at 10
  sim.run(10);
  assert.equal(sim.get('q'), 'X', 'clock-to-Q delay of 1 has not elapsed');
  sim.run(11);
  assert.equal(sim.get('q'), 1);
  sim.run(15);
  sim.set('d', 0); // data change while clock high
  sim.run(20);
  assert.equal(sim.get('q'), 1, 'data change between edges is ignored');
  sim.set('clk', 0); // falling edge at 20
  sim.run(30);
  assert.equal(sim.get('q'), 1, 'falling edge is ignored');
  sim.set('d', 1);
  sim.run(35);
  sim.set('d', 0);
  sim.run(40);
  assert.equal(sim.get('q'), 1, 'data wiggling while clock low is ignored');
  sim.set('clk', 1); // rising edge at 40 captures d = 0
  sim.run(41);
  assert.equal(sim.get('q'), 0);
  assert.deepEqual(sim.waveform('q'), [
    { time: 0, value: 'X' },
    { time: 11, value: 1 },
    { time: 41, value: 0 },
  ]);
});

test('with ideal setup = hold = 0, D changing in the same instant as the edge is captured', () => {
  const nl = createNetlist();
  nl.dff('q', 'd', 'clk');
  const sim = createSim(nl);
  sim.set('clk', 0);
  sim.set('d', 0);
  sim.run(10);
  // either call order gives the same result
  sim.set('clk', 1);
  sim.set('d', 1);
  sim.run(12);
  assert.equal(sim.get('q'), 1);
  assert.equal(sim.violations.length, 0);
});

test('D flip-flop X handling: X data captured, then recovers', () => {
  const nl = createNetlist();
  nl.dff('q', 'd', 'clk');
  const sim = createSim(nl);
  sim.set('clk', 0);
  sim.set('d', 1);
  sim.run(5);
  sim.set('clk', 1);
  sim.run(10);
  assert.equal(sim.get('q'), 1);
  sim.set('clk', 0);
  sim.set('d', 'X');
  sim.run(15);
  sim.set('clk', 1);
  sim.run(20);
  assert.equal(sim.get('q'), 'X');
});

test('clock that goes X -> 1 is a maybe-edge: Q becomes X unless D equals Q', () => {
  const nl = createNetlist();
  nl.dff('q', 'd', 'clk');
  const sim = createSim(nl);
  sim.set('d', 1);
  sim.run(5);
  sim.set('clk', 1); // from X
  sim.run(10);
  assert.equal(sim.get('q'), 'X');
});

test('async reset clears Q without a clock and overrides the clock', () => {
  const nl = createNetlist();
  nl.dff('q', 'd', 'clk', { reset: 'rst' });
  const sim = createSim(nl);
  sim.set('clk', 0);
  sim.set('d', 1);
  sim.set('rst', 0);
  sim.run(5);
  sim.set('clk', 1);
  sim.run(10);
  assert.equal(sim.get('q'), 1);
  sim.set('clk', 0);
  sim.run(15);
  sim.set('rst', 1); // no clock edge needed
  sim.run(16);
  assert.equal(sim.get('q'), 0);
  sim.run(20);
  sim.set('clk', 1); // edge while reset is held: ignored
  sim.run(25);
  assert.equal(sim.get('q'), 0);
  sim.set('clk', 0);
  sim.run(30);
  sim.set('rst', 0); // release: Q stays 0 until the next edge
  sim.run(35);
  assert.equal(sim.get('q'), 0);
  sim.set('clk', 1);
  sim.run(40);
  assert.equal(sim.get('q'), 1);
});

test('active-low reset with a reset value of 1', () => {
  const nl = createNetlist();
  nl.dff('q', 'd', 'clk', { reset: 'rstn', resetActive: 0, resetValue: 1 });
  const sim = createSim(nl);
  sim.set('clk', 0);
  sim.set('d', 0);
  sim.set('rstn', 0);
  sim.run(5);
  assert.equal(sim.get('q'), 1);
  sim.set('rstn', 1);
  sim.run(10);
  sim.set('clk', 1);
  sim.run(15);
  assert.equal(sim.get('q'), 0);
});

test('shift register: each stage sees the previous stage OLD value (no race-through)', () => {
  const nl = createNetlist();
  nl.dff('q0', 'in', 'clk');
  nl.dff('q1', 'q0', 'clk');
  nl.dff('q2', 'q1', 'clk');
  const sim = createSim(nl);
  sim.set('in', 1);
  sim.clock('clk', { period: 10 }); // rising edges at 5, 15, 25
  sim.run(9);
  assert.deepEqual([sim.get('q0'), sim.get('q1'), sim.get('q2')], [1, 'X', 'X']);
  sim.run(19);
  assert.deepEqual([sim.get('q0'), sim.get('q1'), sim.get('q2')], [1, 1, 'X']);
  sim.run(29);
  assert.deepEqual([sim.get('q0'), sim.get('q1'), sim.get('q2')], [1, 1, 1]);
});

test('flip-flop on a waveform: toggle flip-flop divides the clock by two', () => {
  const nl = createNetlist();
  nl.not('nq', 'q');
  nl.dff('q', 'nq', 'clk', { reset: 'rst' });
  const sim = createSim(nl);
  sim.set('rst', 1);
  sim.clock('clk', { period: 10 });
  sim.run(3);
  sim.set('rst', 0);
  sim.run(200);
  const rises = sim.waveform('q').filter((e) => e.value === 1).map((e) => e.time);
  assert.deepEqual(rises.slice(0, 4), [6, 26, 46, 66]); // every other clock edge (5, 25, ...) + 1
});

// ---- counter / register / mux -----------------------------------------------------------------

test('4-bit counter wraps from 15 to 0 over 40 clocks', () => {
  const nl = createNetlist();
  const q = bus('q', 4);
  counter(nl, q, 'clk', { reset: 'rst' });
  const sim = createSim(nl);
  sim.set('rst', 1);
  sim.clock('clk', { period: 10 }); // rising edges at 5, 15, 25, ...
  sim.run(3);
  assert.equal(sim.getBus(q), 0, 'async reset clears the counter without a clock');
  sim.set('rst', 0);
  let sawWrap = false;
  let prev = 0;
  for (let k = 1; k <= 40; k++) {
    sim.run(5 + 10 * (k - 1) + 8); // after edge k, before edge k + 1
    const v = sim.getBus(q);
    assert.equal(v, k % 16, `after clock ${k}`);
    if (prev === 15 && v === 0) sawWrap = true;
    prev = v;
  }
  assert.ok(sawWrap);
  assert.equal(sim.violations.length, 0);
});

test('counter without a reset stays X (uninitialised flip-flops)', () => {
  const nl = createNetlist();
  const q = bus('q', 4);
  counter(nl, q, 'clk');
  const sim = createSim(nl);
  sim.clock('clk', { period: 10 });
  sim.run(100);
  assert.equal(sim.getBus(q), null);
  assert.equal(sim.get('q[0]'), 'X');
});

test('counter enable holds the count', () => {
  const nl = createNetlist();
  const q = bus('q', 3);
  counter(nl, q, 'clk', { reset: 'rst', enable: 'en' });
  const sim = createSim(nl);
  sim.set('rst', 1);
  sim.set('en', 1);
  sim.clock('clk', { period: 20 });
  sim.run(2);
  sim.set('rst', 0);
  sim.run(5 + 20 * 2 + 15); // edges at 10, 30, 50
  assert.equal(sim.getBus(q), 3);
  sim.set('en', 0);
  sim.run(5 + 20 * 6);
  assert.equal(sim.getBus(q), 3);
  sim.set('en', 1);
  sim.run(5 + 20 * 6 + 20);
  assert.equal(sim.getBus(q), 4);
});

test('N-bit register loads on the clock edge only', () => {
  const nl = createNetlist();
  const d = bus('d', 8);
  const q = bus('q', 8);
  register(nl, d, q, 'clk');
  const sim = createSim(nl);
  sim.set('clk', 0);
  sim.setBus(d, 0xa5);
  sim.run(10);
  assert.equal(sim.getBus(q), null);
  sim.set('clk', 1);
  sim.run(12);
  assert.equal(sim.getBus(q), 0xa5);
  sim.set('clk', 0);
  sim.setBus(d, 0x3c);
  sim.run(20);
  assert.equal(sim.getBus(q), 0xa5);
  sim.set('clk', 1);
  sim.run(22);
  assert.equal(sim.getBus(q), 0x3c);
});

test('register with enable holds when enable = 0', () => {
  const nl = createNetlist();
  const d = bus('d', 4);
  const q = bus('q', 4);
  register(nl, d, q, 'clk', { enable: 'en' });
  const sim = createSim(nl);
  sim.set('clk', 0);
  sim.set('en', 1);
  sim.setBus(d, 9);
  sim.run(5);
  sim.set('clk', 1);
  sim.run(10);
  assert.equal(sim.getBus(q), 9);
  sim.set('clk', 0);
  sim.set('en', 0);
  sim.setBus(d, 6);
  sim.run(15);
  sim.set('clk', 1);
  sim.run(20);
  assert.equal(sim.getBus(q), 9);
});

test('8:1 mux selects the right input for every select value', () => {
  const nl = createNetlist();
  const inputs = bus('in', 8);
  const sel = bus('sel', 3);
  muxN(nl, inputs, sel, 'y');
  const sim = createSim(nl);
  const rnd = mulberry32(7);
  for (let round = 0; round < 10; round++) {
    const data = Math.floor(rnd() * 256);
    sim.setBus(inputs, data);
    for (let k = 0; k < 8; k++) {
      sim.setBus(sel, k);
      assert.ok(sim.settle().ok);
      assert.equal(sim.get('y'), (data >> k) & 1, `data ${data} sel ${k}`);
    }
  }
  assert.throws(() => muxN(createNetlist(), bus('i', 3), bus('s', 2), 'y'), /need 4 inputs/);
});

test('2:1 mux gate with X select and matching inputs gives the input', () => {
  const nl = createNetlist();
  nl.mux2('y', 's', 'a', 'b');
  const sim = createSim(nl);
  sim.set('a', 1);
  sim.set('b', 1);
  sim.settle();
  assert.equal(sim.get('y'), 1);
  sim.set('b', 0);
  sim.settle();
  assert.equal(sim.get('y'), 'X');
});

// ---- setup / hold -----------------------------------------------------------------------------

function timingFlop(opts) {
  const nl = createNetlist();
  nl.dff('q', 'd', 'clk', opts);
  const sim = createSim(nl);
  sim.set('clk', 0);
  sim.set('d', 0);
  sim.run(10);
  return sim;
}

test('setup violation: data changes inside the setup window gives X and a record', () => {
  const sim = timingFlop({ setup: 3, hold: 2 });
  sim.run(18);
  sim.set('d', 1); // 2 units before the edge at 20, window is 3
  sim.run(20);
  sim.set('clk', 1);
  sim.run(22);
  assert.equal(sim.get('q'), 'X');
  assert.equal(sim.violations.length, 1);
  assert.deepEqual(sim.violations[0], {
    time: 20, kind: 'setup', element: 'dff0', clk: 'clk', d: 'd', edgeTime: 20, dTime: 18,
  });
});

test('setup: data stable for exactly the setup time is fine', () => {
  const sim = timingFlop({ setup: 3, hold: 2 });
  sim.run(17);
  sim.set('d', 1); // exactly 3 before the edge
  sim.run(20);
  sim.set('clk', 1);
  sim.run(22);
  assert.equal(sim.get('q'), 1);
  assert.equal(sim.violations.length, 0);
});

test('hold violation: data changes just after the edge gives X and a record', () => {
  const sim = timingFlop({ setup: 3, hold: 2 });
  sim.run(20);
  sim.set('clk', 1);
  sim.run(21);
  assert.equal(sim.get('q'), 0, 'captured 0 normally');
  sim.set('d', 1); // 1 unit after the edge, hold is 2
  sim.run(25);
  assert.equal(sim.get('q'), 'X');
  assert.equal(sim.violations.length, 1);
  assert.equal(sim.violations[0].kind, 'hold');
  assert.equal(sim.violations[0].edgeTime, 20);
  assert.equal(sim.violations[0].dTime, 21);
  // the next clean edge recovers
  sim.set('clk', 0);
  sim.run(40);
  sim.set('clk', 1);
  sim.run(42);
  assert.equal(sim.get('q'), 1);
  assert.equal(sim.violations.length, 1);
});

test('hold: data changing exactly `hold` units after the edge is fine', () => {
  const sim = timingFlop({ setup: 3, hold: 2 });
  sim.run(20);
  sim.set('clk', 1);
  sim.run(22);
  sim.set('d', 1);
  sim.run(30);
  assert.equal(sim.get('q'), 0);
  assert.equal(sim.violations.length, 0);
});

test('with setup/hold > 0, D changing in the same instant as the edge is a violation', () => {
  const sim = timingFlop({ setup: 1 });
  sim.run(20);
  sim.set('clk', 1);
  sim.set('d', 1);
  sim.run(25);
  assert.equal(sim.get('q'), 'X');
  assert.equal(sim.violations.length, 1);
  assert.equal(sim.violations[0].kind, 'setup');
});

test('a shift register with hold time longer than clock-to-Q shows a real hold violation', () => {
  const nl = createNetlist();
  nl.dff('q0', 'in', 'clk', { delay: 1 });
  nl.dff('q1', 'q0', 'clk', { delay: 1, hold: 3 });
  const sim = createSim(nl);
  sim.set('in', 1);
  sim.clock('clk', { period: 20 });
  sim.run(30);
  assert.ok(sim.violations.some((v) => v.element === 'dff1' && v.kind === 'hold'));
  assert.equal(sim.get('q1'), 'X');
});

test('default setup = hold = 0 never records violations', () => {
  const nl = createNetlist();
  const q = bus('q', 4);
  counter(nl, q, 'clk', { reset: 'rst' });
  const sim = createSim(nl);
  sim.set('rst', 1);
  sim.clock('clk', { period: 4 }); // very fast clock: wrong values maybe, but never a flagged violation
  sim.run(2);
  sim.set('rst', 0);
  sim.run(100);
  assert.equal(sim.violations.length, 0);
});

// ---- loops and oscillation --------------------------------------------------------------------

test('NOT gate feeding itself with a known start oscillates: flagged, does not hang', () => {
  const nl = createNetlist();
  nl.not('y', 'y', { init: 0 });
  const sim = createSim(nl);
  const r = sim.settle();
  assert.equal(r.ok, false);
  assert.equal(r.oscillation, true);
  assert.equal(r.settled, false);
  assert.deepEqual(r.oscillating, ['y']);
  assert.deepEqual(r.unresolvedLoops, [['y']]);
});

test('NOT gate feeding itself from X is an unresolved loop, not a silent success', () => {
  const nl = createNetlist();
  nl.not('y', 'y');
  assert.deepEqual(findCombinationalLoops(nl), [['y']]);
  const sim = createSim(nl);
  const r = sim.settle();
  assert.equal(r.ok, false);
  assert.equal(sim.get('y'), 'X');
  assert.deepEqual(r.unresolvedLoops, [['y']]);
});

test('settle guard respects maxEvents and maxTime', () => {
  const nl = createNetlist();
  nl.not('y', 'y', { init: 0 });
  assert.equal(createSim(nl).settle({ maxEvents: 5 }).events, 5);
  const r = createSim(nl).settle({ maxTime: 20 });
  assert.equal(r.oscillation, true);
  assert.ok(r.time <= 21);
});

test('ring oscillator with an enable: quiet when disabled, period 6 with three gates of delay 1', () => {
  const nl = createNetlist();
  nl.nand('a', ['en', 'c']);
  nl.not('b', 'a');
  nl.not('c', 'b');
  const sim = createSim(nl);
  sim.set('en', 0);
  const r = sim.settle();
  assert.ok(r.ok);
  assert.deepEqual([sim.get('a'), sim.get('b'), sim.get('c')], [1, 0, 1]);
  sim.run(50);
  sim.set('en', 1);
  sim.run(80);
  const edges = sim.waveform('c').filter((e) => e.time > 50).map((e) => e.time);
  assert.deepEqual(edges.slice(0, 5), [53, 56, 59, 62, 65]);
  assert.equal(sim.waveform('c').at(-1).time - sim.waveform('c').at(-2).time, 3);
});

test('findCombinationalLoops ignores feedback through flip-flops and acyclic logic', () => {
  const nl = createNetlist();
  nl.not('nq', 'q');
  nl.dff('q', 'nq', 'clk');
  assert.deepEqual(findCombinationalLoops(nl), []);
  const { nl: add } = adder(4);
  assert.deepEqual(findCombinationalLoops(add), []);
});

// ---- tri-state bus ----------------------------------------------------------------------------

function triBus() {
  const nl = createNetlist();
  nl.tribuf('bus', 'da', 'ena');
  nl.tribuf('bus', 'db', 'enb');
  const sim = createSim(nl);
  sim.set('da', 1);
  sim.set('db', 0);
  sim.set('ena', 0);
  sim.set('enb', 0);
  sim.settle();
  return sim;
}

test('tri-state bus: no driver enabled floats at Z', () => {
  const sim = triBus();
  assert.equal(sim.get('bus'), 'Z');
});

test('tri-state bus: exactly one enabled driver gives its value', () => {
  const sim = triBus();
  sim.set('ena', 1);
  sim.settle();
  assert.equal(sim.get('bus'), 1);
  sim.set('ena', 0);
  sim.set('enb', 1);
  sim.settle();
  assert.equal(sim.get('bus'), 0);
});

test('tri-state bus: both enabled with different values gives X (contention)', () => {
  const sim = triBus();
  sim.set('ena', 1);
  sim.set('enb', 1);
  sim.settle();
  assert.equal(sim.get('bus'), 'X');
  sim.set('db', 1); // same value from both: no conflict
  sim.settle();
  assert.equal(sim.get('bus'), 1);
});

test('tri-state hand-over with skewed enables shows a Z gap and contention', () => {
  const nl = createNetlist();
  nl.tribuf('bus', 'da', 'ena');
  nl.tribuf('bus', 'db', 'enb', { delay: 3 });
  const sim = createSim(nl);
  sim.set('da', 1);
  sim.set('db', 0);
  sim.set('ena', 1);
  sim.set('enb', 0);
  sim.settle();
  assert.equal(sim.get('bus'), 1);
  sim.run(10);
  sim.set('ena', 0); // A lets go at 11, B takes over at 13
  sim.set('enb', 1);
  sim.settle();
  assert.deepEqual(sim.waveform('bus'), [
    { time: 0, value: 'Z' },
    { time: 1, value: 1 },
    { time: 11, value: 'Z' },
    { time: 13, value: 0 },
  ]);
});

// ---- delays, glitches, recorder, clock --------------------------------------------------------

test('static-1 hazard: a XOR NOT(a) glitches low for one unit', () => {
  const nl = createNetlist();
  nl.not('na', 'a');
  nl.xor('y', ['a', 'na']);
  const sim = createSim(nl);
  sim.set('a', 0);
  sim.settle();
  assert.equal(sim.get('y'), 1);
  sim.run(10);
  sim.set('a', 1);
  sim.settle();
  assert.equal(sim.get('y'), 1);
  assert.deepEqual(sim.waveform('y'), [
    { time: 0, value: 'X' },
    { time: 2, value: 1 },
    { time: 11, value: 0 },
    { time: 12, value: 1 },
  ]);
});

test('inertial delay swallows a pulse shorter than the gate delay; transport passes it', () => {
  const nl = createNetlist();
  nl.buf('y', 'a', { delay: 3 });
  for (const [model, expected] of [['inertial', 0], ['transport', 2]]) {
    const sim = createSim(nl, { delayModel: model });
    sim.set('a', 0);
    sim.settle();
    sim.run(10);
    sim.set('a', 1);
    sim.run(11);
    sim.set('a', 0); // 1-unit pulse into a delay-3 buffer
    sim.run(30);
    assert.equal(sim.waveform('y').filter((e) => e.time >= 10).length, expected, model);
  }
});

test('waveform recorder: initial X, changes only, subset recording, copies', () => {
  const nl = createNetlist();
  nl.and('y', ['a', 'b']);
  const sim = createSim(nl, { record: ['a', 'y'] });
  sim.set('a', 1);
  sim.set('b', 1);
  sim.settle();
  sim.run(5);
  sim.set('a', 0);
  sim.settle();
  assert.deepEqual(sim.waveform('a'), [{ time: 0, value: 1 }, { time: 5, value: 0 }]);
  assert.deepEqual(sim.waveform('y'), [{ time: 0, value: 'X' }, { time: 1, value: 1 }, { time: 6, value: 0 }]);
  assert.throws(() => sim.waveform('b'), /not being recorded/);
  const w = sim.waveform('y');
  w.pop();
  assert.equal(sim.waveform('y').length, 3);
  assert.deepEqual(Object.keys(sim.waveforms()).sort(), ['a', 'y']);
  assert.deepEqual(Object.keys(createSim(nl, { record: false }).waveforms()), []);
});

test('step() returns event times in order; null when idle', () => {
  const nl = createNetlist();
  nl.buf('b', 'a', { delay: 2 });
  nl.buf('c', 'b', { delay: 3 });
  const sim = createSim(nl);
  sim.set('a', 1);
  assert.equal(sim.step(), 2);
  assert.equal(sim.get('b'), 1);
  assert.equal(sim.get('c'), 'X');
  assert.equal(sim.step(), 5);
  assert.equal(sim.get('c'), 1);
  assert.equal(sim.step(), null);
  assert.equal(sim.now, 5);
});

test('schedule() applies a stimulus at a future time', () => {
  const nl = createNetlist();
  nl.buf('y', 'a');
  const sim = createSim(nl);
  sim.schedule('a', 1, 10);
  sim.schedule('a', 0, 20);
  sim.run(9);
  assert.equal(sim.get('a'), 'X');
  sim.run(11);
  assert.equal(sim.get('y'), 1);
  const r = sim.settle();
  assert.equal(r.time, 21);
  assert.equal(sim.get('y'), 0);
  assert.throws(() => sim.schedule('a', 1, 5), /past/);
});

test('clock helper toggles every half period; stopClock stops it; settle ignores a running clock', () => {
  const nl = createNetlist();
  nl.buf('y', 'clk');
  const sim = createSim(nl);
  sim.clock('clk', { period: 10 });
  sim.run(32);
  const times = sim.waveform('clk').map((e) => e.time);
  assert.deepEqual(times, [0, 5, 10, 15, 20, 25, 30]);
  const r = sim.settle(); // would hang if the clock counted as activity
  assert.ok(r.settled);
  assert.throws(() => sim.set('clk', 1), /clock/);
  sim.stopClock('clk');
  sim.run(100);
  assert.equal(sim.waveform('clk').at(-1).time, 30);
  sim.set('clk', 1);
  assert.equal(sim.get('clk'), 1);
  assert.throws(() => sim.clock('clk', { period: 3 }), /even/);
});

test('setBus / getBus round trip, BigInt above 52 bits, masking', () => {
  const nl = createNetlist();
  const names = bus('x', 64);
  for (const n of names) nl.net(n);
  const sim = createSim(nl);
  assert.equal(sim.getBus(names), null);
  sim.setBus(names, 0xdeadbeefcafef00dn);
  assert.equal(sim.getBus(names), 0xdeadbeefcafef00dn);
  const small = names.slice(0, 8);
  sim.setBus(small, 0x1ff); // masked to 8 bits
  assert.equal(sim.getBus(small), 0xff);
  sim.setBus(small, -1);
  assert.equal(sim.getBus(small), 0xff);
});

// ---- performance ------------------------------------------------------------------------------

test('64-bit accumulator (adder + register + clock) runs 1000 cycles quickly and correctly', () => {
  const W = 64;
  const nl = createNetlist();
  const acc = bus('acc', W);
  const b = bus('b', W);
  const sum = bus('sum', W);
  rippleAdder(nl, acc, b, 'zero', sum, 'cout');
  register(nl, sum, acc, 'clk', { reset: 'rst' });
  const addend = 0x9e3779b97f4a7c15n;
  const t0 = performance.now();
  const sim = createSim(nl);
  sim.set('zero', 0);
  sim.setBus(b, addend);
  sim.set('rst', 1);
  sim.clock('clk', { period: 200 }); // adder worst case is about 130 units; edges at 100, 300, ...
  sim.run(50);
  sim.set('rst', 0);
  sim.run(100 + 200 * 999 + 150);
  const elapsed = performance.now() - t0;
  assert.equal(sim.getBus(acc), (addend * 1000n) % 2n ** 64n);
  assert.equal(sim.violations.length, 0);
  assert.ok(elapsed < 1000, `took ${elapsed.toFixed(0)} ms`);
});
