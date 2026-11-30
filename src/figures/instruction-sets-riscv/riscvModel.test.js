import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  assemble, decode, encode, hex32, bits, immediate, withImmediate, immBitMap, immSources, splitConstant,
  opcodeCell, opcodeOf, OPCODE_MAP, FORMATS, FORMAT_ORDER, regInfo, REG_PROGRAM, SUM_ARRAY, runSumArray,
  CALL_PROGRAM, runCall, encodeCustomR, CELL_EXAMPLE, F_UNLINKED, makeState, run, step, loadWord, ENCODE_EXAMPLES, signed,
} from './riscvModel.js';

// Hand-worked words. Each was built on paper from the field tables of the RISC-V manual (Volume I,
// RV32I chapter), bit by bit; the two compiler listings come from GCC's own assembler.
const HAND = {
  'add x3, x1, x2': 0x002081b3, // 0000000 00010 00001 000 00011 0110011
  'sub x5, x6, x7': 0x407302b3, // 0100000 00111 00110 000 00101 0110011
  'addi x10, x0, 5': 0x00500513, // 000000000101 00000 000 01010 0010011
  'addi x11, x10, -1': 0xfff50593, // 111111111111 01010 000 01011 0010011
  'srai x5, x6, 3': 0x40335293, // 0100000 00011 00110 101 00101 0010011
  'lw x5, 8(x2)': 0x00812283, // 000000001000 00010 010 00101 0000011
  'sw x5, 12(x2)': 0x00512623, // 0000000 00101 00010 010 01100 0100011
  'beq x10, x0, 16': 0x00050863, // 0 000000 00000 01010 000 1000 0 1100011
  'lui x5, 0x12345': 0x123452b7, // 00010010001101000101 00101 0110111
  'jal x1, 2048': 0x001000ef, // imm[11] = 1 sits in inst[20]
  'mul x5, x6, x7': 0x027302b3, // 0000001 00111 00110 000 00101 0110011
  'addi x6, x7, -8': 0xff838313, // check-yourself question
  'bne x15, x13, -12': 0xfed79ae3, // 1 111111 01101 01111 001 1010 1 1100011
};

test('every hand-worked encoding', () => {
  for (const [asm, word] of Object.entries(HAND)) assert.equal(hex32(assemble(asm)), hex32(word), asm);
  for (const asm of ENCODE_EXAMPLES) assert.equal(hex32(assemble(asm)), hex32(HAND[asm]), asm);
});

test('decoding gives back the assembly', () => {
  for (const [asm, word] of Object.entries(HAND)) assert.equal(decode(word).asm, asm, asm);
  assert.equal(decode(0x00112623).asmAbi, 'sw ra, 12(sp)');
  const bne = decode(0xfed79ae3);
  assert.equal(bne.format, 'B');
  assert.equal(bne.imm, -12);
  assert.equal(decode(0x0073028b).cell.name, 'custom-0');
  assert.equal(decode(0x0073028b).valid, false);
  assert.equal(decode(0xffffffff).valid, false);
});

test('formats: widths add to 32 and register fields never move', () => {
  for (const f of FORMAT_ORDER) {
    const fields = FORMATS[f];
    assert.equal(fields.reduce((n, x) => n + x.hi - x.lo + 1, 0), 32, f);
    for (const x of fields) {
      if (x.kind === 'rd') assert.deepEqual([x.hi, x.lo], [11, 7]);
      if (x.kind === 'rs1') assert.deepEqual([x.hi, x.lo], [19, 15]);
      if (x.kind === 'rs2') assert.deepEqual([x.hi, x.lo], [24, 20]);
      if (x.kind === 'opcode') assert.deepEqual([x.hi, x.lo], [6, 0]);
    }
  }
});

test('immediates: bit maps from the manual, sign bit always inst[31]', () => {
  assert.equal(immBitMap('B')[31], 12);
  assert.equal(immBitMap('B')[7], 11);
  assert.equal(immBitMap('B')[8], 1);
  assert.equal(immBitMap('J')[31], 20);
  assert.equal(immBitMap('J')[20], 11);
  assert.equal(immBitMap('J')[21], 1);
  assert.equal(immBitMap('J')[12], 12);
  assert.equal(immBitMap('S')[7], 0);
  assert.equal(immBitMap('S')[25], 5);
  assert.equal(immBitMap('U')[12], 12);
  for (const f of ['I', 'S', 'B', 'J']) assert.deepEqual(immSources(f)[31], { inst: 31, ext: true }, f);
  assert.deepEqual(immSources('U')[31], { inst: 31 });
  assert.deepEqual(immSources('B')[0], { zero: true });
  assert.deepEqual(immSources('J')[0], { zero: true });
  assert.deepEqual(immSources('U')[11], { zero: true });
  for (const f of ['I', 'S']) for (const v of [-2048, -1, 0, 1, 2047]) assert.equal(immediate(withImmediate(0, f, v), f), v);
  for (const v of [-4096, -12, 0, 16, 4094]) assert.equal(immediate(withImmediate(0x63, 'B', v), 'B'), v);
  for (const v of [-1048576, 2048, 1048574]) assert.equal(immediate(withImmediate(0x6f, 'J', v), 'J'), v);
  assert.throws(() => encode('beq', { rs1: 1, rs2: 2, imm: 3 }), /out of range/);
  assert.throws(() => encode('beq', { rs1: 1, rs2: 2, imm: 4096 }), /out of range/);
  assert.throws(() => encode('addi', { rd: 1, rs1: 1, imm: 2048 }), /12 bits/);
  assert.equal(immediate(0xfff50593, 'I'), -1);
});

test('lui plus addi constants', () => {
  assert.deepEqual(splitConstant(0x12345678), { upper: 0x12345, lower: 1656, check: 0x12345678 });
  assert.deepEqual(splitConstant(0x12345fff), { upper: 0x12346, lower: -1, check: 0x12345fff });
  assert.deepEqual(splitConstant(0x7ffff800), { upper: 0x80000, lower: -2048, check: 0x7ffff800 });
  const t = run([assemble('lui t0, 0x12346'), assemble('addi t0, t0, -1')], makeState());
  assert.equal(hex32(t[1].state.regs[5]), '0x12345fff');
});

test('opcode map: current manual table', () => {
  assert.deepEqual([opcodeCell(0b0110011).row, opcodeCell(0b0110011).col, opcodeCell(0b0110011).name], [1, 4, 'OP']);
  assert.equal(opcodeCell(0b0000011).name, 'LOAD');
  assert.equal(opcodeCell(0b1100011).name, 'BRANCH');
  assert.equal(opcodeCell(0b1101111).name, 'JAL');
  assert.equal(opcodeCell(0b1100111).name, 'JALR');
  assert.equal(opcodeCell(0b0010111).name, 'AUIPC');
  assert.equal(opcodeCell(0b0110111).name, 'LUI');
  assert.equal(opcodeCell(0b0001011).name, 'custom-0');
  assert.equal(opcodeCell(0b0101011).name, 'custom-1');
  assert.equal(opcodeCell(0b1011011).name, 'custom-2');
  assert.equal(opcodeCell(0b1111011).name, 'custom-3');
  assert.equal(opcodeCell(0b1110011).name, 'SYSTEM');
  assert.equal(opcodeCell(0b0001111).name, 'MISC-MEM');
  assert.equal(opcodeOf(1, 4), 0b0110011);
  const base = OPCODE_MAP.flat().filter((n, i) => opcodeCell(opcodeOf(Math.floor(i / 8), i % 8)).base);
  assert.equal(base.length, 11); // LOAD STORE MISC-MEM OP-IMM OP AUIPC LUI BRANCH JALR JAL SYSTEM
  assert.equal(OPCODE_MAP.flat().filter((n) => n.startsWith('custom')).length, 4);
});

test('registers: x0 always reads 0, and the names', () => {
  assert.equal(regInfo(2).name, 'sp');
  assert.equal(regInfo(10).name, 'a0');
  assert.equal(regInfo(18).group, 'saved');
  assert.equal(regInfo(28).name, 't3');
  const t = run(REG_PROGRAM.map((p) => p.word), makeState());
  const last = t[t.length - 1].state.regs;
  assert.equal(last[10], 5);
  assert.equal(last[11], 4);
  assert.equal(last[5], 9);
  assert.equal(signed(last[6]), -5);
  assert.equal(last[0], 0);
  assert.equal(t[3].dropped, true);
  assert.equal(t[3].wrote, null);
  assert.equal(hex32(REG_PROGRAM[4].word), hex32(assemble('sub x6, x0, x10')));
});

test('sum_array: the words match the compiler listing, and the loop runs', () => {
  const gcc = [0x02b05463, 0x00050793, 0x00259593, 0x00b506b3, 0x00000513, 0x0007a703, 0x00e50533, 0x00478793, 0xfed79ae3, 0x00008067, 0x00000513, 0x00008067];
  assert.deepEqual(SUM_ARRAY.map((p) => hex32(p.word)), gcc.map(hex32));
  const ten = runSumArray([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(ten.length, 46); // 5 + 4 × 10 + 1
  assert.equal(ten[ten.length - 1].state.regs[10], 55);
  const four = runSumArray([1, 2, 3, 4]);
  assert.equal(four.length, 22); // 4n + 6
  assert.equal(four[four.length - 1].state.regs[10], 10);
  assert.equal(four[8].taken, true); // first bne goes back
  assert.equal(four[8].state.pc, 20);
  assert.equal(four[20].taken, false); // last bne falls through
  const none = runSumArray([]);
  assert.equal(none.length, 3);
  assert.equal(none[0].state.pc, 40);
});

test('f calls g: the stack frame', () => {
  assert.deepEqual(F_UNLINKED.map((a) => hex32(assemble(a))), [0xff010113, 0x00112623, 0x00000097, 0x000080e7, 0x00150513, 0x00c12083, 0x01010113, 0x00008067].map(hex32));
  assert.equal(hex32(CALL_PROGRAM[6].word), '0x018080e7'); // jalr ra, 24(ra): 24 << 20 | 1 << 15 | 1 << 7 | 0x67
  const t = runCall();
  assert.equal(t.length, 12);
  assert.equal(t[1].state.regs[1], 8); // jal ra, f: ra = 4 + 4
  assert.equal(t[1].state.pc, 12);
  assert.equal(t[2].state.regs[2], 0xff0); // sp - 16
  assert.equal(t[3].store.addr, 0xffc); // ra at sp + 12
  assert.equal(loadWord(t[3].state, 0xffc), 8);
  assert.equal(t[5].state.pc, 44); // jalr reaches g
  assert.equal(t[5].state.regs[1], 28); // ra overwritten
  const end = t[t.length - 1].state;
  assert.equal(end.regs[10], 41); // g(20) + 1 = 2 × 20 + 1
  assert.equal(end.regs[2], 0x1000);
  assert.equal(end.pc, 8);
});

test('simulator details', () => {
  // lb sign-extends, lbu does not (little-endian byte order)
  const s = makeState({ regs: { 5: 0x100 }, words: { 0x100: 0x000000ff } });
  assert.equal(signed(step(s, assemble('lb t1, 0(t0)')).state.regs[6]), -1);
  assert.equal(step(s, assemble('lbu t1, 0(t0)')).state.regs[6], 255);
  // srl vs sra on -8
  const n = makeState({ regs: { 5: -8, 6: 1 } });
  assert.equal(signed(step(n, assemble('sra t2, t0, t1')).state.regs[7]), -4);
  assert.equal(step(n, assemble('srl t2, t0, t1')).state.regs[7], 0x7ffffffc);
  assert.equal(bits(0xfed79ae3, 6, 0), 0b1100011);
});

test('custom-0 example and opcode-map examples', () => {
  assert.equal(hex32(encodeCustomR({ rd: 5, rs1: 6, rs2: 7 })), '0x0073028b');
  for (const [cell, asm] of Object.entries(CELL_EXAMPLE)) assert.equal(decode(assemble(asm)).cell.name, cell, asm);
});
