import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, rowText, dependences, brokenDependences, countLine, describeCycle } from './pipelineModel.js';

const diag = (r) => r.rows.map(rowText);
const seq = (start, stages) => Object.fromEntries(stages.map((s, k) => [start + k, s]));

test('diagram 1: five independent instructions take 9 cycles', () => {
  const r = simulate(['add x1, x2, x3', 'sub x4, x5, x6', 'and x7, x8, x9', 'or x10, x11, x12', 'xor x13, x14, x15']);
  assert.equal(r.cycles, 9);
  assert.equal(r.stalls.length, 0);
  assert.deepEqual(diag(r)[4], seq(5, ['IF', 'ID', 'EX', 'MEM', 'WB']));
});

test('diagram 2: forwarding from EX/MEM, MEM/WB and the write-through register file', () => {
  const r = simulate(['add x1, x2, x3', 'sub x4, x1, x5', 'and x6, x1, x7', 'or x8, x1, x9']);
  assert.equal(r.cycles, 8);
  assert.deepEqual(
    r.forwards.map((f) => [f.consumer, f.kind, f.cycle]),
    [
      [1, 'EX/MEM', 4],
      [2, 'MEM/WB', 5],
      [3, 'RF write-through', 5],
    ],
  );
});

test('diagram 3: the load-use stall, exactly as printed', () => {
  const r = simulate(['lw x1, 0(x2)', 'add x3, x1, x4', 'sub x5, x3, x1', 'or x6, x7, x8']);
  assert.deepEqual(diag(r), [
    seq(1, ['IF', 'ID', 'EX', 'MEM', 'WB']),
    seq(2, ['IF', 'ID', 'ID*', 'EX', 'MEM', 'WB']),
    seq(3, ['IF', 'IF*', 'ID', 'EX', 'MEM', 'WB']),
    seq(5, ['IF', 'ID', 'EX', 'MEM', 'WB']),
  ]);
  assert.equal(r.cycles, 9);
  assert.deepEqual(r.stalls, [{ cycle: 4, producer: 0, consumer: 1, reg: 1 }]);
  // the bubble is in EX in cycle 4 and flows on
  assert.deepEqual(r.bubbles[0].cells, { 4: 'EX', 5: 'MEM', 6: 'WB' });
  assert.equal(r.occupancy[4].EX.kind, 'bubble');
  assert.deepEqual(
    r.forwards.map((f) => [f.consumer, f.producer, f.reg, f.kind, f.cycle]),
    [
      [1, 0, 1, 'MEM/WB', 5],
      [2, 1, 3, 'EX/MEM', 6],
      [2, 0, 1, 'RF write-through', 5],
    ],
  );
  assert.equal(countLine(r), '4 instructions + 4 fill + 1 stall = 9 cycles');
});

test('an independent instruction between the load and its use hides the stall', () => {
  const r = simulate(['lw x1, 0(x2)', 'or x6, x7, x8', 'add x3, x1, x4', 'sub x5, x3, x1']);
  assert.equal(r.stalls.length, 0);
  assert.equal(r.cycles, 8);
  assert.equal(r.forwards.find((f) => f.consumer === 2).kind, 'MEM/WB');
});

test('diagram 4: a taken branch flushes two instructions', () => {
  const r = simulate([{ text: 'beq x0, x0, target', taken: true, wrongPath: ['addi x3, x0, 1', 'addi x4, x0, 2'] }, 'or x5, x6, x7']);
  assert.equal(r.cycles, 8);
  assert.deepEqual(diag(r)[1], seq(4, ['IF', 'ID', 'EX', 'MEM', 'WB']));
  assert.deepEqual(r.wrong.map((w) => [w.text, w.flushedAt]), [
    ['addi x3, x0, 1', 4],
    ['addi x4, x0, 2', 4],
  ]);
  assert.deepEqual(r.wrong[0].cells, { 2: { stage: 'IF' }, 3: { stage: 'ID' } });
});

test('the sum-to-10 loop: the LED store reaches MEM in cycle 57', () => {
  const trace = ['addi x1, x0, 0', 'addi x2, x0, 1', 'addi x3, x0, 11'];
  for (let i = 1; i <= 10; i++) trace.push('add x1, x1, x2', 'addi x2, x2, 1', { text: 'bne x2, x3, loop', taken: i < 10 });
  trace.push('sw x1, 0(x0)', 'lui x4, 0x80000', 'sw x1, 0(x4)');
  assert.equal(trace.length, 36);
  const r = simulate(trace);
  assert.equal(r.stalls.length, 0);
  const ledStore = r.rows[35];
  const memCycle = Number(Object.keys(ledStore.cells).find((c) => ledStore.cells[c].stage === 'MEM'));
  assert.equal(memCycle, 57);
});

test('dependences and illegal reorderings', () => {
  const p = ['lw x1, 0(x2)', 'add x3, x1, x4', 'sub x5, x3, x1', 'or x6, x7, x8'];
  assert.deepEqual(
    dependences(p).map((d) => `${d.kind} ${d.from}->${d.to} x${d.reg}`),
    ['RAW 0->1 x1', 'RAW 1->2 x3', 'RAW 0->2 x1'],
  );
  assert.deepEqual(brokenDependences(p, [0, 3, 1, 2]), []);
  assert.deepEqual(brokenDependences(p, [3, 0, 1, 2]), []);
  assert.deepEqual(brokenDependences(p, [0, 2, 1, 3]).map((d) => d.reg), [3]);
});

test('cycle descriptions name the stall and the forward', async () => {
  const { describeCycle } = await import('./pipelineModel.js');
  const r = simulate(['lw x1, 0(x2)', 'add x3, x1, x4', 'sub x5, x3, x1', 'or x6, x7, x8']);
  const c4 = describeCycle(r, 4);
  assert.match(c4, /EX: a bubble/);
  assert.match(c4, /ID: add x3, x1, x4 \(held\)/);
  assert.match(c4, /x1 only comes out of memory/);
  assert.match(describeCycle(r, 5), /add gets x1 from lw, forwarded from MEM\/WB/);
});

// Hand-worked tables for the same pipeline with forwarding switched off. The register file is still
// write-through, so a consumer may leave ID in the cycle its producer is in WB.
const off = { forwarding: false };

test('no forwarding: a dependent instruction right behind waits 2 cycles, two behind waits 0', () => {
  const r = simulate(['add x1, x2, x3', 'sub x4, x1, x5', 'and x6, x1, x7', 'or x8, x1, x9'], off);
  assert.deepEqual(diag(r), [
    seq(1, ['IF', 'ID', 'EX', 'MEM', 'WB']),
    seq(2, ['IF', 'ID', 'ID*', 'ID*', 'EX', 'MEM', 'WB']),
    seq(3, ['IF', 'IF*', 'IF*', 'ID', 'EX', 'MEM', 'WB']),
    seq(6, ['IF', 'ID', 'EX', 'MEM', 'WB']),
  ]);
  assert.equal(r.cycles, 10);
  assert.deepEqual(r.stalls.map((s) => [s.cycle, s.producer, s.consumer, s.reg]), [[4, 0, 1, 1], [5, 0, 1, 1]]);
  assert.deepEqual(r.forwards.map((f) => [f.consumer, f.kind, f.cycle]), [[1, 'RF write-through', 5]]);
  assert.equal(countLine(r), '4 instructions + 4 fill + 2 stalls = 10 cycles');
});

test('no forwarding: the load-use program takes 12 cycles (4 stalls)', () => {
  const r = simulate(['lw x1, 0(x2)', 'add x3, x1, x4', 'sub x5, x3, x1', 'or x6, x7, x8'], off);
  assert.deepEqual(diag(r), [
    seq(1, ['IF', 'ID', 'EX', 'MEM', 'WB']),
    seq(2, ['IF', 'ID', 'ID*', 'ID*', 'EX', 'MEM', 'WB']),
    seq(3, ['IF', 'IF*', 'IF*', 'ID', 'ID*', 'ID*', 'EX', 'MEM', 'WB']),
    seq(6, ['IF', 'IF*', 'IF*', 'ID', 'EX', 'MEM', 'WB']),
  ]);
  assert.equal(r.cycles, 12);
  assert.deepEqual(r.stalls.map((s) => s.cycle), [4, 5, 7, 8]);
  assert.match(describeCycle(r, 4), /add waits in ID: the lw is in MEM/);
  assert.match(describeCycle(r, 7), /sub waits in ID: the add is in MEM and has not written x3 back yet/);
  assert.match(describeCycle(r, 8), /sub is still in ID: it reads x3 in this cycle/);
});

test('no forwarding: moving the or after the load saves only one cycle (11)', () => {
  const r = simulate(['lw x1, 0(x2)', 'or x6, x7, x8', 'add x3, x1, x4', 'sub x5, x3, x1'], off);
  assert.equal(r.cycles, 11);
  assert.deepEqual(r.stalls.map((s) => [s.cycle, s.consumer]), [[5, 2], [7, 3], [8, 3]]);
});

test('every legal order of the load-use program, with and without forwarding', () => {
  const p = ['lw x1, 0(x2)', 'add x3, x1, x4', 'sub x5, x3, x1', 'or x6, x7, x8'];
  const orders = [[0, 1, 2, 3], [3, 0, 1, 2], [0, 3, 1, 2], [0, 1, 3, 2]];
  for (const o of orders) assert.deepEqual(brokenDependences(p, o), []);
  const cycles = (o, opt) => simulate(o.map((i) => p[i]), opt).cycles;
  assert.deepEqual(orders.map((o) => cycles(o)), [9, 9, 8, 9]);
  assert.deepEqual(orders.map((o) => cycles(o, off)), [12, 12, 11, 11]);
});

test('check yourself: lw, addi, sw takes 8 cycles with one stall; sw data comes from EX/MEM', () => {
  const r = simulate(['lw x5, 0(x10)', 'addi x6, x5, 1', 'sw x6, 4(x10)']);
  assert.equal(r.cycles, 8);
  assert.equal(r.stalls.length, 1);
  assert.deepEqual(r.forwards.map((f) => [f.consumer, f.reg, f.kind, f.cycle]), [[1, 5, 'MEM/WB', 5], [2, 6, 'EX/MEM', 6]]);
});

test('a branch that is not taken costs nothing; taken, it flushes two', () => {
  const prog = (taken) => [{ text: 'beq x5, x6, skip', taken, wrongPath: ['addi x3, x0, 1', 'addi x4, x0, 2'] }, ...(taken ? [] : ['addi x3, x0, 1', 'addi x4, x0, 2']), 'or x7, x8, x9'];
  const nt = simulate(prog(false));
  assert.equal(nt.cycles, 8);
  assert.equal(nt.wrong.length, 0);
  assert.deepEqual(diag(nt)[3], seq(4, ['IF', 'ID', 'EX', 'MEM', 'WB']));
  const t = simulate(prog(true));
  assert.equal(t.cycles, 8);
  assert.equal(t.wrong.length, 2);
  assert.deepEqual(diag(t)[1], seq(4, ['IF', 'ID', 'EX', 'MEM', 'WB']));
  assert.equal(countLine(t), '2 instructions + 4 fill + 2 flush = 8 cycles');
  // the bubble left by the flush passes through EX, MEM and WB
  assert.deepEqual(t.bubbles.map((b) => b.cells), [{ 4: 'EX', 5: 'MEM', 6: 'WB' }]);
});
