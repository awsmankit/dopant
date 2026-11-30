import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bitsToHex,
  changes,
  clockWave,
  dLatch,
  flopWave,
  inWindow,
  latchWave,
  levelAt,
  levelBefore,
  masterSlave,
  registerEdge,
  risingEdges,
  runDLatch,
  shiftEdge,
  srSettle,
  syncRun,
  toggleWave,
} from './seqModel.js';

const pairs = (w) => w.map((e) => [e.time, e.value]);

test('wave helpers', () => {
  const d = toggleWave(0, [6, 13]);
  assert.deepEqual(pairs(d), [[0, 0], [6, 1], [13, 0]]);
  assert.equal(levelAt(d, 6), 1);
  assert.equal(levelBefore(d, 6), 0);
  const clk = clockWave(20, 10, 80);
  assert.deepEqual(risingEdges(clk), [10, 30, 50, 70]);
  assert.deepEqual(pairs(clk).slice(0, 4), [[0, 0], [10, 1], [20, 0], [30, 1]]);
});

test('SR latch from NOR gates: set, hold, reset, forbidden (worked example 1)', () => {
  // start with Q = 0, then S R = 00, 10, 00, 01, 00
  let st = srSettle(0, 0, 0, 1);
  assert.deepEqual([st.q, st.qn], [0, 1]); // hold 0
  st = srSettle(1, 0, st.q, st.qn);
  assert.deepEqual([st.q, st.qn], [1, 0]); // set
  st = srSettle(0, 0, st.q, st.qn);
  assert.deepEqual([st.q, st.qn], [1, 0]); // still 1 after S has gone
  st = srSettle(0, 1, st.q, st.qn);
  assert.deepEqual([st.q, st.qn], [0, 1]); // reset
  st = srSettle(1, 1, 1, 0);
  assert.deepEqual([st.q, st.qn], [0, 0]); // forbidden: both outputs 0
});

test('gated D latch: transparent while EN = 1, holding while EN = 0, never S = R = 1', () => {
  const states = runDLatch([
    { d: 1, en: 1 }, // follows D: 1
    { d: 0, en: 1 }, // follows D: 0
    { d: 1, en: 1 }, // 1
    { d: 1, en: 0 }, // close: holds 1
    { d: 0, en: 0 }, // D changes, Q stays 1
    { d: 0, en: 1 }, // open again: Q = 0
  ]);
  assert.deepEqual(states.map((s) => s.q), [1, 0, 1, 1, 1, 0]);
  for (const d of [0, 1]) for (const en of [0, 1]) for (const q of [0, 1]) {
    const s = dLatch(d, en, q);
    assert.ok(!(s.s === 1 && s.r === 1), 'S and R are never both 1');
    assert.equal(s.qn, s.q ? 0 : 1);
    assert.equal(s.q, en ? d : q);
  }
});

test('latch against flip-flop on the figure waveform (hand-traced)', () => {
  const clk = clockWave(20, 10, 80); // high 10-20, 30-40, 50-60, 70-80
  const d = toggleWave(0, [6, 13, 35, 62]); // 1 at 6, 0 at 13, 1 at 35, 0 at 62
  // latch (enable = CLK): opens at 10 with D = 1, follows D down at 13, closes at 20 on 0, opens at 30 (0),
  // follows D up at 35, holds 1 from 40 to 70 (D falls at 62 while it is closed), opens at 70 and drops to 0
  assert.deepEqual(pairs(latchWave(d, clk)), [[0, 0], [10, 1], [13, 0], [35, 1], [70, 0]]);
  // flip-flop: only the rising edges matter; D before 10 = 1, 30 = 0, 50 = 1, 70 = 0
  assert.deepEqual(pairs(flopWave(d, clk)), [[0, 0], [10, 1], [30, 0], [50, 1], [70, 0]]);
  assert.equal(changes(latchWave(d, clk)), 4);
  // with a clock-to-Q delay every change moves later by that much
  assert.deepEqual(pairs(flopWave(d, clk, 0, 2)), [[0, 0], [12, 1], [32, 0], [52, 1], [72, 0]]);
});

test('two latches back to back behave as the edge-triggered flip-flop', () => {
  const clk = clockWave(20, 10, 80);
  const d = toggleWave(0, [6, 13, 35, 62]);
  const { master, slave } = masterSlave(d, clk);
  // master is open while CLK = 0: follows D from 0 to 10, 20 to 30, 40 to 50, 60 to 70
  assert.deepEqual(pairs(master), [[0, 0], [6, 1], [20, 0], [40, 1], [62, 0]]);
  assert.deepEqual(pairs(slave), pairs(flopWave(d, clk)));
  // and for many other D patterns, including changes exactly on clock edges
  for (let seed = 1; seed < 200; seed++) {
    const edges = [];
    let t = 0;
    let x = seed;
    while (t < 78) {
      x = (x * 1103515245 + 12345) % 2147483648;
      t += 1 + (x % 9);
      if (t < 80) edges.push(t);
    }
    const dd = toggleWave(0, edges);
    assert.deepEqual(pairs(masterSlave(dd, clk).slave), pairs(flopWave(dd, clk)), `pattern ${edges}`);
  }
});

test('synchroniser: clean capture, and both outcomes of a metastable first flip-flop', () => {
  // edges at 10, 20, 30, 40, 50; setup 2, hold 1, clock-to-Q 1, a hang lasts 5
  assert.equal(inWindow(19, 20), true);
  assert.equal(inWindow(18, 20), false); // exactly tsu before: setup met
  assert.equal(inWindow(21, 20), true); // inside the hold time
  assert.equal(inWindow(22, 20), false);

  const clean = syncRun(14);
  assert.equal(clean.metaEdge, null);
  assert.equal(clean.ff1High, 21);
  assert.equal(clean.ff2High, 31);
  assert.equal(clean.cyclesLate, 1);

  const lucky = syncRun(19, 1);
  assert.equal(lucky.metaEdge, 20);
  assert.deepEqual(pairs(lucky.ff1).slice(0, 3), [[0, 0], [21, 'X'], [26, 1]]);
  assert.equal(lucky.ff2High, 31);
  assert.ok(!lucky.ff2.some((e) => e.value === 'X'), 'FF2 never sees the hang');
  assert.equal(lucky.cyclesLate, 1);

  const unlucky = syncRun(19, 0);
  assert.deepEqual(pairs(unlucky.ff1), [[0, 0], [21, 'X'], [26, 0], [31, 1]]);
  assert.equal(unlucky.ff2High, 41);
  assert.equal(unlucky.cyclesLate, 2);

  const after = syncRun(22); // just after the window of edge 20: caught at edge 30
  assert.equal(after.metaEdge, null);
  assert.equal(after.ff1High, 31);
  assert.equal(after.ff2High, 41);
  assert.equal(after.cyclesLate, 1);
});

test('register: every bit loads on the same edge', () => {
  assert.deepEqual(registerEdge([0, 1, 0, 1], [1, 0, 1, 0]), [1, 0, 1, 0]);
  assert.deepEqual(registerEdge([0, 1, 0, 1], [1, 0, 1, 0], 0), [0, 1, 0, 1]);
  assert.equal(bitsToHex([1, 0, 1, 0]), '0xA');
  assert.equal(bitsToHex([0, 1, 0, 1]), '0x5');
});

test('shift register table from the chapter (input 1, 0, 1, 1, 0, 0, 0, 0)', () => {
  const expected = ['1000', '0100', '1010', '1101', '0110', '0011', '0001', '0000'];
  let q = [0, 0, 0, 0];
  [1, 0, 1, 1, 0, 0, 0, 0].forEach((bit, i) => {
    q = shiftEdge(q, bit);
    assert.equal(q.join(''), expected[i], `edge ${i + 1}`);
  });
});
