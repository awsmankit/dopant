import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mux3Trace,
  mux3Result,
  shiftSources,
  shiftHardware,
  shiftRun,
  SHIFT_YOSYS_BLOCKING,
  fsmNext,
  fsmOutputs,
  FSM_YOSYS,
  lanes,
  accBits,
  pipeTiming,
  bestCut,
  leaveReset,
  leaveSegs,
  resetSync,
  resetDirect,
  bitwiseCapture,
  toggleCapture,
} from './rtlModel.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const ORDERS = ['012', '021', '102', '120', '201', '210'];
const toOrder = (s) => [...s].map(Number);

test('case without a default holds y for sel = 3 (a = 5, b = 9, c = 12)', () => {
  assert.deepEqual(mux3Trace([0, 1, 3, 2, 3], false), [5, 9, 9, 12, 12]);
  assert.deepEqual(mux3Trace([0, 1, 3, 2, 3], true), [5, 9, 0, 12, 0]);
  assert.equal(mux3Result(true, true).cells, 43);
  assert.equal(mux3Result(false, false).cells, 52);
  assert.equal(mux3Result(false, true).verdict, 'error');
});

test('nonblocking shift register matches the Verilog chapter (input 1, 0, 1, 1, 0)', () => {
  const rows = shiftRun([0, 1, 2], false).map((q) => [q.q1, q.q2, q.q3].join(''));
  assert.deepEqual(rows, ['100', '010', '101', '110', '011']);
});

test('blocking in written order collapses to one register', () => {
  const rows = shiftRun([0, 1, 2], true).map((q) => [q.q1, q.q2, q.q3].join(''));
  assert.deepEqual(rows, ['111', '000', '111', '111', '000']);
  assert.deepEqual(shiftSources([0, 1, 2], true), { q1: 'd', q2: 'd', q3: 'd' });
});

test('flip-flop counts match what Yosys printed for every order', () => {
  for (const o of ORDERS) {
    assert.equal(shiftHardware(toOrder(o), true).length, SHIFT_YOSYS_BLOCKING[o], `blocking ${o}`);
    assert.equal(shiftHardware(toOrder(o), false).length, 3, `nonblocking ${o}`);
  }
  // Order 1 3 2 with '=': Yosys printed q1 <= d; q3 <= q1; assign q2 = q1.
  assert.deepEqual(shiftHardware([0, 2, 1], true), [{ names: ['q1', 'q2'] }, { names: ['q3'] }]);
});

test('the drawn hardware behaves exactly like the code, for every order and both operators', () => {
  for (const o of ORDERS) {
    for (const blocking of [false, true]) {
      const chain = shiftHardware(toOrder(o), blocking);
      let regs = chain.map(() => 0);
      const hw = [1, 0, 1, 1, 0].map((d) => {
        regs = regs.map((_, i) => (i === 0 ? d : regs[i - 1]));
        const q = {};
        chain.forEach((g, i) => g.names.forEach((n) => (q[n] = regs[i])));
        return q;
      });
      assert.deepEqual(hw, shiftRun(toOrder(o), blocking), `${o} ${blocking}`);
    }
  }
});

test('the tile controller walks IDLE, LOAD, RUN, STORE and back', () => {
  let s = 'IDLE';
  const seq = [
    { start: 0, loaded: 0, last: 0 },
    { start: 1, loaded: 0, last: 0 },
    { start: 0, loaded: 0, last: 0 },
    { start: 0, loaded: 1, last: 0 },
    { start: 0, loaded: 0, last: 1 },
    { start: 0, loaded: 0, last: 0 },
  ].map((i) => (s = fsmNext(s, i)));
  assert.deepEqual(seq, ['IDLE', 'LOAD', 'LOAD', 'RUN', 'STORE', 'IDLE']);
  assert.deepEqual(fsmOutputs('RUN'), { load_en: 0, run_en: 1, store_en: 0 });
  assert.equal(FSM_YOSYS.binary.flops + FSM_YOSYS.binary.gates, FSM_YOSYS.binary.cells);
  assert.equal(FSM_YOSYS.onehot.flops + FSM_YOSYS.onehot.gates, FSM_YOSYS.onehot.cells);
});

test('lanes trade multipliers for cycles', () => {
  assert.deepEqual([1, 8, 64].map((n) => lanes(n).cycles), [64, 8, 1]);
  assert.equal(lanes(8).flops, 208); // Yosys: 208 $_SDFFE_PP0P_
  assert.equal(lanes(64).flops, 1664); // Yosys: 1664
  assert.equal(lanes(8).finalAdders, 7);
});

test('accumulator widths from the worked examples', () => {
  assert.equal(accBits(8, 8, 1), 16);
  assert.equal(accBits(8, 8, 64), 22);
  assert.equal(accBits(8, 8, 1024), 26);
  assert.equal(accBits(12, 12, 4096), 36);
});

test('pipelining the multiply-add: 3.10 ns, then 2.20 ns with a register after the multiplier', () => {
  const one = pipeTiming(null);
  close(one.period, 3.1);
  assert.equal(Math.round(one.mhz), 323);
  const two = pipeTiming(1.8);
  close(two.stages[0], 2.2);
  close(two.stages[1], 1.3);
  assert.equal(Math.round(two.mhz), 455);
  close(two.speedup, 3.1 / 2.2);
  assert.equal(two.inLoop, false);
  close(pipeTiming(0).period, 3.1); // a register before the multiplier gains nothing
  close(bestCut(), 1.35);
  close(pipeTiming(bestCut()).period, 1.75);
  assert.equal(pipeTiming(2.2).inLoop, true);
});

test('reset release: clean, inside the window, and the synchroniser output', () => {
  assert.deepEqual(leaveReset(2.5), { k: 3, meta: false, high: 3, settleAt: 3 });
  assert.equal(leaveReset(2.9).meta, true);
  assert.equal(leaveReset(2.9, 1).high, 3);
  assert.equal(leaveReset(2.9, 0).high, 4);
  assert.equal(leaveReset(3.15).k, 4);
  assert.equal(resetSync(2.5).srstHigh, 4);
  assert.equal(resetSync(2.9, 0).srstHigh, 5);
});

test('without a synchroniser, two flops can leave reset a cycle apart', () => {
  const r = resetDirect(2.82);
  assert.equal(r.a.high, 3);
  assert.equal(r.b.high, 4);
  assert.equal(r.split, true);
  assert.equal(resetDirect(2.4).split, false);
});

test('bit by bit, the receiver can see values that were never sent', () => {
  assert.equal(bitwiseCapture(0.1)[1].value, 3); // 0011
  assert.equal(bitwiseCapture(0.2)[1].value, 2); // 0010
  assert.equal(bitwiseCapture(0.3)[1].value, 10); // 1010
  assert.equal(bitwiseCapture(0.4)[1].value, 8);
  assert.equal(bitwiseCapture(0.2)[1].neverSent, true);
  assert.equal(bitwiseCapture(0.4)[1].neverSent, false);
});

test('held value plus a synchronised toggle only ever shows 7 then 8', () => {
  assert.deepEqual(toggleCapture(0.2).data, [7, 7, 7, 8, 8, 8]);
  const m = toggleCapture(0.05);
  assert.equal(m.meta, true);
  assert.equal(m.loadAt, 4);
  assert.equal(toggleCapture(0.05, false).loadAt, 3);
  for (let p = 0; p < 1; p += 0.01) assert.ok(toggleCapture(p).data.every((v) => v === 7 || v === 8));
});

test('a late-settling flip-flop draws 0, metastable, 0, then 1', () => {
  const r = leaveReset(2.9, 0);
  const segs = leaveSegs(r, 0.4, 8, 0, 0.45);
  assert.deepEqual(segs.map((s) => s.v), ['X', 0, 'M', 0, 1]);
  close(segs[4].t0, 4);
});
