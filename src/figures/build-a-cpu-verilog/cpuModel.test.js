import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  run, testbench, firstDifference, immGen, immSources, IMM_PIECES, IMM_FORMATS, pieceWidth, WORD_FIELDS, formatOf,
  PROGRAM, alu, decodeData, MODULES, parsePorts, explain, bits,
} from './cpuModel.js';

const trace = run({ cycles: 38 });
const at = (k) => trace[k - 1];

test("the chapter's hand-worked trace table", () => {
  // [cycle, pc before, x1 after, x2 after, pc after]
  const rows = [
    [1, 0x00, 0, 0, 0x04],
    [2, 0x04, 0, 1, 0x08],
    [3, 0x08, 0, 1, 0x0c],
    [4, 0x0c, 1, 1, 0x10],
    [5, 0x10, 1, 2, 0x14],
    [6, 0x14, 1, 2, 0x0c],
    [7, 0x0c, 3, 2, 0x10],
    [31, 0x0c, 55, 10, 0x10],
    [32, 0x10, 55, 11, 0x14],
    [33, 0x14, 55, 11, 0x18],
    [34, 0x18, 55, 11, 0x1c],
    [36, 0x20, 55, 11, 0x24],
    [37, 0x24, 55, 11, 0x24],
  ];
  for (const [k, pc, x1, x2, pcAfter] of rows) {
    const r = at(k);
    assert.equal(r.pc, pc, `pc at ${k}`);
    assert.equal(r.after.x1, x1, `x1 after ${k}`);
    assert.equal(r.after.x2, x2, `x2 after ${k}`);
    assert.equal(r.after.pc, pcAfter, `pc after ${k}`);
  }
  // 1 + 2 + ... + 10 = 10 × 11 / 2 = 55 = 0x37; first reaches the jal on cycle 3 + 30 + 3 + 1 = 37
  assert.equal(at(37).asm, 'jal x0, done');
  assert.equal(trace.findIndex((r) => r.pc === 0x24) + 1, 37);
  assert.equal(at(37).after.ram0, 55);
  assert.equal(at(37).after.leds, 0x37);
});

// Recorded from the chapter's Verilog with Icarus Verilog 13.0 (iverilog -g2005, vvp): a testbench that
// prints, 3 ns after each rising edge, dut.core.pc, take, branch, dmem_we, x1, x2, leds and ram[0].
// [pc, take, branch, dmem_we, x1, x2, leds, ram0] for cycles 1..38.
const ICARUS = [
  [0x00, 1, 0, 0, 0, 0, 0x00, 0],
  [0x04, 0, 0, 0, 0, 0, 0x00, 0],
  [0x08, 0, 0, 0, 0, 1, 0x00, 0],
  [0x0c, 0, 0, 0, 0, 1, 0x00, 0],
  [0x10, 1, 0, 0, 1, 1, 0x00, 0],
  [0x14, 1, 1, 0, 1, 2, 0x00, 0],
  [0x0c, 0, 0, 0, 1, 2, 0x00, 0],
  [0x10, 0, 0, 0, 3, 2, 0x00, 0],
  [0x14, 1, 1, 0, 3, 3, 0x00, 0],
  [0x0c, 1, 0, 0, 3, 3, 0x00, 0],
  [0x10, 0, 0, 0, 6, 3, 0x00, 0],
  [0x14, 1, 1, 0, 6, 4, 0x00, 0],
  [0x0c, 0, 0, 0, 6, 4, 0x00, 0],
  [0x10, 0, 0, 0, 10, 4, 0x00, 0],
  [0x14, 1, 1, 0, 10, 5, 0x00, 0],
  [0x0c, 0, 0, 0, 10, 5, 0x00, 0],
  [0x10, 0, 0, 0, 15, 5, 0x00, 0],
  [0x14, 1, 1, 0, 15, 6, 0x00, 0],
  [0x0c, 0, 0, 0, 15, 6, 0x00, 0],
  [0x10, 0, 0, 0, 21, 6, 0x00, 0],
  [0x14, 1, 1, 0, 21, 7, 0x00, 0],
  [0x0c, 0, 0, 0, 21, 7, 0x00, 0],
  [0x10, 0, 0, 0, 28, 7, 0x00, 0],
  [0x14, 1, 1, 0, 28, 8, 0x00, 0],
  [0x0c, 0, 0, 0, 28, 8, 0x00, 0],
  [0x10, 0, 0, 0, 36, 8, 0x00, 0],
  [0x14, 1, 1, 0, 36, 9, 0x00, 0],
  [0x0c, 0, 0, 0, 36, 9, 0x00, 0],
  [0x10, 0, 0, 0, 45, 9, 0x00, 0],
  [0x14, 1, 1, 0, 45, 10, 0x00, 0],
  [0x0c, 0, 0, 0, 45, 10, 0x00, 0],
  [0x10, 0, 0, 0, 55, 10, 0x00, 0],
  [0x14, 0, 1, 0, 55, 11, 0x00, 0],
  [0x18, 0, 0, 1, 55, 11, 0x00, 0],
  [0x1c, 0, 0, 0, 55, 11, 0x00, 55],
  [0x20, 0, 0, 1, 55, 11, 0x00, 55],
  [0x24, 1, 0, 0, 55, 11, 0x37, 55],
  [0x24, 1, 0, 0, 55, 11, 0x37, 55],
];

test('the model matches the Icarus run of the Verilog on every cycle', () => {
  assert.equal(trace.length, ICARUS.length);
  ICARUS.forEach(([pc, take, br, we, x1, x2, leds, ram0], i) => {
    const r = trace[i];
    const got = [r.pc, r.take, r.branch, r.dmemWe, r.during.x1, r.during.x2, r.during.leds, r.during.ram0];
    assert.deepEqual(got, [pc, take, br, we, x1, x2, leds, ram0], `cycle ${i + 1}`);
  });
});

test('taken branches, store pulses and the x1 sequence', () => {
  assert.deepEqual(trace.filter((r) => r.taken).map((r) => r.cycle), [6, 9, 12, 15, 18, 21, 24, 27, 30]);
  assert.equal(at(33).branch, 1);
  assert.equal(at(33).taken, 0);
  assert.deepEqual(trace.filter((r) => r.dmemWe).map((r) => r.cycle), [34, 36]);
  assert.deepEqual([...new Set(trace.map((r) => r.during.x1))], [0, 1, 3, 6, 10, 15, 21, 28, 36, 45, 55]);
  assert.deepEqual(at(36).writes, [{ what: 'leds', value: 0x37 }]);
  assert.deepEqual(at(34).writes, [{ what: 'RAM word 0', value: 55 }]);
  assert.equal(at(35).after.x4, 0x80000000);
});

test('the testbench verdicts match Icarus for the correct CPU and both planted bugs', () => {
  // Icarus printed these three lines for the chapter's code, the bne-as-beq edit and the bit-30 edit.
  assert.equal(testbench('none').line, 'PASS: ram[0] = 55, leds = 37');
  assert.equal(testbench('bneAsBeq').line, 'FAIL: ram[0] = 1, leds = 01');
  assert.equal(testbench('itypeBit30').line, 'PASS: ram[0] = 55, leds = 37');
});

test('the bne-as-beq bug first shows in cycle 6; the bit-30 bug never shows in this program', () => {
  const bad = run({ cycles: 38, bug: 'bneAsBeq' });
  assert.deepEqual(firstDifference(trace, bad), { cycle: 6, signal: 'taken' });
  assert.equal(bad[6].pc, 0x18);
  assert.equal(firstDifference(trace, run({ cycles: 38, bug: 'itypeBit30' })), null);
});

test('the bit-30 bug example: addi x1, x0, 5 then addi x2, x1, -1 gives x2 = 6 (Icarus gave 6, and 4 when fixed)', () => {
  // decode the two words the chapter gives, then run them through the transcribed control and ALU
  const words = [0x00500093, 0xfff08113];
  const regs = [0, 0, 0];
  const runOnce = (bug) => {
    regs.fill(0);
    for (const w of words) {
      const imm = immGen(w, 0);
      const f3 = bits(w, 14, 12);
      const b30 = bits(w, 30, 30);
      const aluOp = bug ? (b30 << 3) | f3 : ((b30 & (f3 === 5 ? 1 : 0)) << 3) | f3;
      regs[bits(w, 11, 7)] = alu(regs[bits(w, 19, 15)], imm >>> 0, aluOp).result;
    }
    return regs[2];
  };
  assert.equal(runOnce(false), 4);
  assert.equal(runOnce(true), 6);
});

test('a clocked-read ROM runs every instruction one cycle late, with the wrong PC', () => {
  const late = run({ cycles: 12, fetch: 'clocked' });
  const asm = late.map((r) => r.asm);
  assert.deepEqual(asm.slice(0, 8), [
    'addi x1, x0, 0', 'addi x1, x0, 0', 'addi x2, x0, 1', 'addi x3, x0, 11',
    'add x1, x1, x2', 'addi x2, x2, 1', 'bne x2, x3, loop', 'sw x1, 0(x0)',
  ]);
  // cycle 7: the bne sits at PC 0x18, so its target is 0x18 - 8 = 0x10, not 0x0c
  assert.equal(late[6].pc, 0x18);
  assert.equal(late[6].pcNext, 0x10);
  // cycle 8: the store runs while x1 is 1, and the add never runs again
  assert.deepEqual(late[7].writes, [{ what: 'RAM word 0', value: 1 }]);
  assert.ok(!asm.slice(5).includes('add x1, x1, x2'));
  assert.equal(firstDifference(trace, late).cycle, 2);
  // Icarus, with soc's ROM read changed to `always @(posedge clk) imem_q <= rom[imem_addr[9:2]];`
  const icarusPc = [0x00, 0x04, 0x08, 0x0c, 0x10, 0x14, 0x18, 0x10, 0x14, 0x18, 0x10, 0x14];
  const icarusInst = [0x00000093, 0x00000093, 0x00100113, 0x00b00193, 0x002080b3, 0x00110113, 0xfe311ce3, 0x00102023, 0x00110113, 0xfe311ce3, 0x00102023, 0x00110113];
  assert.deepEqual(late.map((r) => r.pc), icarusPc);
  assert.deepEqual(late.map((r) => r.inst), icarusInst);
  assert.deepEqual(late.map((r) => r.during.ram0), [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
});

test('machine words decode to the immediates the chapter gives', () => {
  assert.equal(immGen(0xfe311ce3, 2), -8);
  assert.equal(immGen(0x80000237, 3) >>> 0, 0x80000000);
  assert.equal(immGen(0x0000006f, 4), 0);
  assert.equal(immGen(0x00b00193, 0), 11);
  assert.equal(immGen(0x00122023, 1), 0);
  assert.equal(PROGRAM.length, 10);
  assert.deepEqual(PROGRAM.map((p) => formatOf(p.word)), ['I', 'I', 'I', 'R', 'I', 'B', 'S', 'U', 'S', 'J']);
  const { lt, ltu } = alu(0x7fffffff, 0xffffffff, 0b1000);
  assert.deepEqual([lt, ltu], [0, 1]); // 2147483647 > -1 signed, < 0xffffffff unsigned
});

test('the bne word by hand: 1 111111 00011 00010 001 1100 1 1100011 = 0xfe311ce3', () => {
  assert.equal(parseInt('1' + '111111' + '00011' + '00010' + '001' + '1100' + '1' + '1100011', 2), 0xfe311ce3);
});

test('imm_gen concatenations are 32 bits wide and the bit map reproduces imm_gen', () => {
  const widths = Object.fromEntries(IMM_FORMATS.map((f) => [f, IMM_PIECES[f].map(pieceWidth)]));
  assert.deepEqual(widths.B, [19, 1, 1, 6, 4, 1]);
  assert.deepEqual(widths.J, [11, 1, 8, 1, 10, 1]);
  for (const f of IMM_FORMATS) assert.equal(widths[f].reduce((a, b) => a + b, 0), 32, f);
  for (const f of Object.keys(WORD_FIELDS)) assert.equal(WORD_FIELDS[f].reduce((n, [, hi, lo]) => n + hi - lo + 1, 0), 32, f);
  let seed = 12345;
  const rand = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0);
  for (let n = 0; n < 500; n++) {
    const w = rand() ^ (rand() << 16);
    IMM_FORMATS.forEach((f, sel) => {
      const src = immSources(f);
      assert.equal(src.length, 32);
      let v = 0;
      src.forEach((s, bit) => {
        if (!s.zero && (w >>> s.src) & 1) v |= 1 << bit;
      });
      assert.equal(v | 0, immGen(w, sel) | 0, `${f} ${w.toString(16)}`);
    });
  }
});

test('data addresses: bit 31 picks the LEDs, bits 7:2 pick the RAM word, the rest are ignored', () => {
  assert.deepEqual(decodeData(0x00000000), { io: 0, word: 0 });
  assert.deepEqual(decodeData(0x80000000), { io: 1, word: 0 });
  assert.deepEqual(decodeData(0x000000fc), { io: 0, word: 63 });
  assert.deepEqual(decodeData(0x00000100), { io: 0, word: 0 }); // wraps: same word as 0x000
  assert.deepEqual(decodeData(0x00000104), { io: 0, word: 1 });
  assert.equal(decodeData(0x80001234).io, 1);
});

test('the module map lists exactly the ports declared in the chapter', () => {
  const md = readFileSync(new URL('../../content/build-a-cpu-verilog.md', import.meta.url), 'utf8');
  const code = [...md.matchAll(/^```verilog\s*\n([\s\S]*?)^```/gm)].map((m) => m[1]).join('\n');
  const parsed = parsePorts(code);
  for (const [name, m] of Object.entries(MODULES)) assert.deepEqual(parsed[name], m.ports, name);
});

test('every step has a plain explanation', () => {
  for (const r of trace) assert.ok(explain(r).length > 20);
  assert.match(explain(at(6)), /taken: next PC = 0x14 \+ \(-8\) = 0x0c/);
  assert.match(explain(at(33)), /not taken: next PC = 0x18/);
  assert.match(explain(at(36)), /LED register/);
  assert.match(explain(at(4)), /= 0 \+ 1 = 1/);
});
