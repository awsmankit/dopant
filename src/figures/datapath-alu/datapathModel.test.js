import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTROL_ROWS, DELAYS, PROGRAM, adder, alu, branchTaken, clockPeriod, control, controlDiff, decode, encodeB, encodeI,
  encodeJ, encodeR, encodeS, encodeU, ghz, hex32, immediate, pathSegments, pathTotal, readReg, step, trace, writeReg,
} from './datapathModel.js';

// Every word the chapter prints, rebuilt from its fields by hand (RISC-V manual Vol. I, base formats).
test('encodings of the chapter words', () => {
  assert.equal(hex32(encodeR({ rs2: 4, rs1: 1, rd: 3 })), '0x004081b3'); // add x3, x1, x4
  assert.equal(hex32(encodeI({ imm: 8, rs1: 2, funct3: 2, rd: 5, opcode: 0b0000011 })), '0x00812283'); // lw x5, 8(x2)
  assert.equal(hex32(encodeS({ imm: 12, rs2: 5, rs1: 2 })), '0x00512623'); // sw x5, 12(x2)
  assert.equal(hex32(encodeB({ imm: 16, rs2: 0, rs1: 10 })), '0x00050863'); // beq x10, x0, 16
  assert.equal(hex32(encodeJ({ imm: 2048, rd: 1 })), '0x001000ef'); // jal x1, 2048
  assert.equal(hex32(encodeI({ imm: 0, rs1: 1, rd: 0, opcode: 0b1100111 })), '0x00008067'); // jalr x0, 0(x1)
  assert.equal(hex32(encodeI({ imm: -1, rs1: 10, rd: 11 })), '0xfff50593'); // addi x11, x10, -1
  assert.equal(hex32(encodeU({ imm20: 0x12345, rd: 5 })), '0x123452b7'); // lui
  assert.equal(hex32(encodeU({ imm20: 0x12345, rd: 5, opcode: 0b0010111 })), '0x12345297'); // auipc
  assert.equal(hex32(encodeR({ funct7: 0x20, rs2: 7, rs1: 6, rd: 5 })), '0x407302b3'); // sub x5, x6, x7
});

test('decoding gives back the assembly and immediates', () => {
  for (const r of CONTROL_ROWS) assert.equal(decode(r.word).asm, r.example, r.example);
  for (const p of PROGRAM) assert.equal(decode(p.word).asm, p.asm);
  assert.equal(immediate(0x00050863, 'B'), 16);
  assert.equal(immediate(0x00512623, 'S'), 12);
  assert.equal(immediate(0x001000ef, 'J'), 2048);
  assert.equal(immediate(0xfff50593, 'I'), -1);
  assert.equal(decode(0xfff50593).bit30, 1); // the immediate's bit, not a subtract flag
  assert.equal(decode(0x40335293).asm, 'srai x5, x6, 3');
});

test('adder: carry and overflow are different things', () => {
  // 0x7FFFFFFF + 1: signed overflow, no carry
  let r = adder(0x7fffffff, 1, false);
  assert.deepEqual([hex32(r.sum), r.c, r.v], ['0x80000000', 0, 1]);
  // 0xFFFFFFFF + 1 (−1 + 1): carry out, no overflow, result 0
  r = adder(0xffffffff, 1, false);
  assert.deepEqual([r.sum, r.c, r.v, r.zero], [0, 1, 0, 1]);
  // 5 + 9
  r = adder(5, 9, false);
  assert.deepEqual([r.sum, r.c, r.v], [14, 0, 0]);
});

test('ALU flags match the hand-worked chapter examples', () => {
  // 0x7FFFFFFF − (−1): D = 0x80000000, C = 0, N = 1, V = 1 → lt 0, ltu 1
  let a = alu(0x7fffffff, 0xffffffff, 0b1000);
  assert.equal(hex32(a.result), '0x80000000');
  assert.deepEqual([a.adder.c, a.adder.n, a.adder.v, a.lt, a.ltu], [0, 1, 1, 0, 1]);
  // 0x80000000 − 1: D = 0x7FFFFFFF, C = 1, N = 0, V = 1 → lt 1, ltu 0
  a = alu(0x80000000, 1, 0b1000);
  assert.equal(hex32(a.result), '0x7fffffff');
  assert.deepEqual([a.adder.c, a.adder.n, a.adder.v, a.lt, a.ltu], [1, 0, 1, 1, 0]);
  // 5 − 9 = −4: borrow (C = 0), no overflow
  a = alu(5, 9, 0b1000);
  assert.equal(hex32(a.result), '0xfffffffc');
  assert.deepEqual([a.adder.c, a.adder.v, a.lt, a.ltu, a.zero], [0, 0, 1, 1, 0]);
  assert.equal(alu(5, 9, 0b0010).result, 1);
  assert.equal(alu(0x7fffffff, 0xffffffff, 0b0010).result, 0);
  assert.equal(alu(0x7fffffff, 0xffffffff, 0b0011).result, 1);
});

test('ALU logic and shifts', () => {
  assert.equal(alu(5, 9, 0b0000).result, 14);
  assert.equal(alu(0xf0f0, 0xff00, 0b0111).result, 0xf000);
  assert.equal(alu(0xf0f0, 0xff00, 0b0110).result, 0xfff0);
  assert.equal(alu(0xf0f0, 0xff00, 0b0100).result, 0x0ff0);
  assert.equal(hex32(alu(1, 31, 0b0001).result), '0x80000000');
  assert.equal(hex32(alu(0x80000000, 4, 0b0101).result), '0x08000000');
  assert.equal(hex32(alu(0x80000000, 4, 0b1101).result), '0xf8000000');
  assert.equal(alu(1, 33, 0b0001).result, 2); // only B[4:0] counts
});

test('lt = N xor V and ltu = NOT C agree with direct comparison', () => {
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed;
  };
  const edge = [0, 1, 0x7fffffff, 0x80000000, 0xffffffff, 0x80000001, 0xfffffffe];
  const vals = [...edge];
  for (let i = 0; i < 400; i++) vals.push(((rnd() << 1) ^ rnd()) >>> 0);
  for (let i = 0; i < vals.length; i++) {
    const a = vals[i];
    const b = vals[(i * 7 + 3) % vals.length];
    const f = alu(a, b, 0b1000);
    assert.equal(f.lt, (a | 0) < (b | 0) ? 1 : 0);
    assert.equal(f.ltu, a < b ? 1 : 0);
    assert.equal(f.zero, a === b ? 1 : 0);
  }
});

test('branch conditions', () => {
  const f = alu(3, 0, 0b1000);
  assert.equal(branchTaken(0, f), false); // beq
  assert.equal(branchTaken(1, f), true); // bne
  const g = alu(0x80000000, 1, 0b1000); // signed less, unsigned greater
  assert.equal(branchTaken(4, g), true); // blt
  assert.equal(branchTaken(5, g), false); // bge
  assert.equal(branchTaken(6, g), false); // bltu
  assert.equal(branchTaken(7, g), true); // bgeu
});

test('control table', () => {
  assert.equal(control(decode(0xfff50593)).alu_op, 0); // addi −1 is ADD, not SUB
  assert.equal(control(decode(0x40335293)).alu_op, 0b1101); // srai
  assert.equal(control(decode(0x407302b3)).alu_op, 0b1000); // sub
  const row = (cls) => CONTROL_ROWS.find((r) => r.cls === cls).c;
  assert.deepEqual(row('lw'), { reg_write: 1, a_sel: 'rs1', b_sel: 'imm', imm_sel: 'I', alu_op: 0, mem_write: 0, result_sel: 'memory', branch: 0, jump: 0, jalr: 0 });
  assert.deepEqual(row('sw'), { reg_write: 0, a_sel: 'rs1', b_sel: 'imm', imm_sel: 'S', alu_op: 0, mem_write: 1, result_sel: null, branch: 0, jump: 0, jalr: 0 });
  assert.deepEqual(row('branch'), { reg_write: 0, a_sel: 'rs1', b_sel: 'rs2', imm_sel: 'B', alu_op: 0b1000, mem_write: 0, result_sel: null, branch: 1, jump: 0, jalr: 0 });
  assert.equal(row('lui').a_sel, 'zero');
  assert.equal(row('auipc').a_sel, 'PC');
  assert.deepEqual(controlDiff(row('lw'), row('sw')), ['reg_write', 'imm_sel', 'mem_write', 'result_sel']);
  assert.deepEqual(controlDiff(row('lui'), row('auipc')), ['a_sel']);
});

test('register file: two reads, one write, x0 stays zero', () => {
  let regs = { 1: 5, 4: 9 };
  assert.equal(readReg(regs, 1) + readReg(regs, 4), 14);
  regs = writeReg(regs, 3, 14);
  assert.equal(readReg(regs, 3), 14);
  regs = writeReg(regs, 0, 99);
  assert.equal(readReg(regs, 0), 0);
  assert.equal(writeReg(regs, 7, 1, 0), regs); // reg_write = 0
});

test('worked trace: add, lw, sw, beq', () => {
  const [add, lw, sw, beq] = trace();
  assert.deepEqual([add.rs1v, add.rs2v, add.alu.result, add.next.regs[3], add.nextPc], [5, 9, 14, 14, 0x104]);
  assert.deepEqual([lw.aluA, lw.aluB, lw.memAddr, lw.memData, lw.next.regs[5], lw.nextPc], [0x2000, 8, 0x2008, 42, 42, 0x108]);
  assert.deepEqual([sw.memAddr, sw.storeData, sw.next.mem[0x200c], sw.c.reg_write, sw.nextPc], [0x200c, 42, 42, 0, 0x10c]);
  assert.deepEqual([beq.alu.zero, beq.taken, beq.pcImm, beq.nextPc], [1, true, 0x11c, 0x11c]);
  const notTaken = trace(3)[3];
  assert.deepEqual([notTaken.alu.result, notTaken.alu.zero, notTaken.taken, notTaken.nextPc], [3, 0, false, 0x110]);
  const jal = step(0x001000ef, { pc: 0x100, regs: {}, mem: {} });
  assert.deepEqual([jal.next.regs[1], jal.nextPc], [0x104, 0x900]);
  const jalr = step(0x00008067, { pc: 0x200, regs: { 1: 0x105 }, mem: {} });
  assert.equal(jalr.nextPc, 0x104);
});

test('critical path: Harris and Harris example', () => {
  // 40 + 200 + 70 + 100 + 25 + 120 + 200 + 25 + 60
  assert.equal(pathTotal('lw'), 840);
  assert.equal(pathTotal('R'), 640);
  assert.equal(clockPeriod(), 840);
  assert.equal(ghz(840).toFixed(2), '1.19');
  assert.equal(pathSegments('lw').at(-1).end, 840);
  // fetch + decode share of the period, and the ALU's share
  assert.equal(Math.round(((DELAYS.mem + DELAYS.dec) / 840) * 100), 32);
  assert.equal(Math.round((DELAYS.alu / 840) * 100), 14);
  // check question: 20 % faster memories versus a 20 % faster ALU
  assert.equal(clockPeriod({ ...DELAYS, mem: 160 }), 760);
  assert.equal(clockPeriod({ ...DELAYS, alu: 96 }), 816);
  // 100 billion instructions × 1 cycle × 840 ps = 84 s
  assert.equal(Math.round(100e9 * 840e-12), 84);
});

test('control table cells as displayed', async () => {
  const { controlCells, cellDiff } = await import('./datapathModel.js');
  const row = (cls) => CONTROL_ROWS.find((r) => r.cls === cls);
  assert.equal(controlCells(row('R-type')).alu_op, '{bit 30, funct3}');
  assert.equal(controlCells(row('branch')).alu_op, 'SUB');
  assert.equal(controlCells(row('sw')).result_sel, '—');
  assert.deepEqual(cellDiff(row('lw'), row('sw')), ['reg_write', 'imm_sel', 'mem_write', 'result_sel']);
  assert.deepEqual(cellDiff(row('R-type'), row('I-type arithmetic')), ['b_sel', 'imm_sel', 'alu_op']);
  assert.deepEqual(cellDiff(row('jal'), row('jalr')), ['a_sel', 'b_sel', 'imm_sel', 'alu_op', 'jump', 'jalr']);
});

test('datapath drawing: active wires per instruction', async () => {
  const { activity } = await import('./datapathModel.js');
  const [add, lw, sw, beq] = trace().map(activity);
  assert.deepEqual([add.bSel, add.resultSel, add.nextSel], [0, 0, 0]);
  assert.ok(add.on.has('wb') && !add.on.has('imm') && !add.on.has('memAddr'));
  assert.deepEqual([lw.bSel, lw.resultSel], [1, 1]);
  assert.ok(lw.on.has('memRD') && !lw.on.has('rs2') && lw.on.has('wb'));
  assert.deepEqual([sw.bSel, sw.resultSel], [1, null]);
  assert.ok(sw.on.has('memWD') && sw.on.has('rs2') && !sw.on.has('wb'));
  assert.deepEqual([beq.bSel, beq.resultSel, beq.nextSel], [0, null, 1]);
  assert.ok(beq.on.has('zero') && !beq.on.has('wb'));
  assert.equal(activity(trace(3)[3]).nextSel, 0);
});

test('period helpers', async () => {
  const { fetchDecodeShare, runSeconds } = await import('./datapathModel.js');
  assert.equal(Math.round(fetchDecodeShare()), 32);
  assert.equal(Math.round(runSeconds(100e9)), 84);
});
