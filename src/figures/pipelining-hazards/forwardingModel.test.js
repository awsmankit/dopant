import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, forwardSelect, OPS, REG_CHOICES } from './forwardingModel.js';

test('the default snapshot forwards a from MEM/WB and b from EX/MEM', () => {
  const r = evaluate({ wb: { op: 'add', rd: 1 }, mem: { op: 'add', rd: 4 }, ex: { rs1: 1, rs2: 4 } });
  assert.equal(r.a.sel, 2);
  assert.equal(r.b.sel, 1);
  assert.equal(r.a.value, 23); // x2 + x3 = 20 + 3
  assert.equal(r.b.value, 11); // x5 + x6 = 5 + 6
  assert.equal(r.a.stale, 10);
  assert.equal(r.alu, 34);
  assert.ok(r.ok);
});

test('the newer producer (MEM) wins when both write the register', () => {
  const r = evaluate({ wb: { op: 'add', rd: 4 }, mem: { op: 'add', rd: 4 }, ex: { rs1: 4, rs2: 1 } });
  assert.equal(r.a.sel, 1);
  assert.equal(r.a.value, 11);
  assert.ok(r.ok);
});

test('x0 is never forwarded', () => {
  assert.equal(forwardSelect(0, { regWrite: true, rd: 0 }, { regWrite: true, rd: 0 }), 0);
  const r = evaluate({ wb: { op: 'add', rd: 0 }, mem: { op: 'add', rd: 0 }, ex: { rs1: 0, rs2: 0 } });
  assert.equal(r.alu, 0);
  assert.ok(r.ok);
});

test('a store writes no register, so nothing is forwarded from it', () => {
  const r = evaluate({ wb: { op: 'sw', rd: 1 }, mem: { op: 'sw', rd: 1 }, ex: { rs1: 1, rs2: 1 } });
  assert.equal(r.a.sel, 0);
  assert.equal(r.a.value, 10);
});

test('exhaustively: forwarding always gives the correct operands, except an unstalled load-use', () => {
  let cases = 0;
  for (const wo of OPS) for (const wr of REG_CHOICES) for (const mo of OPS) for (const mr of REG_CHOICES)
    for (const rs1 of REG_CHOICES) for (const rs2 of REG_CHOICES) {
      const r = evaluate({ wb: { op: wo, rd: wr }, mem: { op: mo, rd: mr }, ex: { rs1, rs2 } });
      cases++;
      if (r.loadUse) {
        assert.equal(r.ok, false);
        continue;
      }
      assert.equal(r.a.value, r.a.correct, JSON.stringify({ wo, wr, mo, mr, rs1, rs2 }));
      assert.equal(r.b.value, r.b.correct);
      assert.ok(r.ok);
    }
  assert.equal(cases, 3 * 4 * 3 * 4 * 4 * 4);
});

test('a load two ahead is forwarded from MEM/WB with the loaded data', () => {
  const r = evaluate({ wb: { op: 'lw', rd: 1 }, mem: { op: 'add', rd: 4 }, ex: { rs1: 1, rs2: 5 } });
  assert.equal(r.a.sel, 2);
  assert.equal(r.a.value, 100);
  assert.ok(r.ok);
});
