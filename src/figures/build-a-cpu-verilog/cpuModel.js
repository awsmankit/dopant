// A cycle-level model of the single-cycle RV32I-subset CPU in the build-a-cpu-verilog chapter. The
// functions below are the chapter's Verilog modules (control, imm_gen, alu, cpu, soc) transcribed line
// by line, so every value a figure shows (PC, registers, RAM, LEDs, control signals, immediates) comes
// from running the chapter's sum-to-10 program on this model. cpuModel.test.js checks it against the
// chapter's hand-worked trace and against a per-cycle trace recorded from the Verilog in Icarus.

export const PROGRAM = [
  { addr: 0x00, word: 0x00000093, asm: 'addi x1, x0, 0', note: 'sum = 0' },
  { addr: 0x04, word: 0x00100113, asm: 'addi x2, x0, 1', note: 'i = 1' },
  { addr: 0x08, word: 0x00b00193, asm: 'addi x3, x0, 11', note: 'limit = 11' },
  { addr: 0x0c, word: 0x002080b3, asm: 'add x1, x1, x2', note: 'sum += i', label: 'loop' },
  { addr: 0x10, word: 0x00110113, asm: 'addi x2, x2, 1', note: 'i += 1' },
  { addr: 0x14, word: 0xfe311ce3, asm: 'bne x2, x3, loop', note: 'repeat while i is not 11' },
  { addr: 0x18, word: 0x00102023, asm: 'sw x1, 0(x0)', note: 'RAM word 0 = sum' },
  { addr: 0x1c, word: 0x80000237, asm: 'lui x4, 0x80000', note: 'x4 = LED address' },
  { addr: 0x20, word: 0x00122023, asm: 'sw x1, 0(x4)', note: 'LEDs = sum' },
  { addr: 0x24, word: 0x0000006f, asm: 'jal x0, done', note: 'stop: jump to itself', label: 'done' },
];

export const u32 = (v) => v >>> 0;
export const bits = (w, hi, lo) => (w >>> lo) & (hi - lo === 31 ? 0xffffffff : (1 << (hi - lo + 1)) - 1);
const sext = (v, width) => (v << (32 - width)) >> (32 - width);

/** Hex as a waveform viewer prints it: at least `digits` digits, lower case. */
export const hex = (v, digits = 2) => u32(v).toString(16).padStart(digits, '0');

// ---- control.v ----
export function control(opcode, funct3, funct7_5, bug = 'none') {
  const c = { regWrite: 0, aSel: 0, bSel: 0, immSel: 0, aluOp: 0, memWrite: 0, resultSel: 0, branch: 0, jump: 0, jalr: 0 };
  switch (opcode) {
    case 0b0110011: return { ...c, regWrite: 1, aluOp: (funct7_5 << 3) | funct3 };
    case 0b0010011: {
      const b30 = bug === 'itypeBit30' ? funct7_5 : funct7_5 & (funct3 === 0b101 ? 1 : 0);
      return { ...c, regWrite: 1, bSel: 1, aluOp: (b30 << 3) | funct3 };
    }
    case 0b0000011: return { ...c, regWrite: 1, bSel: 1, resultSel: 1 };
    case 0b0100011: return { ...c, bSel: 1, immSel: 1, memWrite: 1 };
    case 0b1100011: return { ...c, immSel: 2, aluOp: 0b1000, branch: 1 };
    case 0b1101111: return { ...c, regWrite: 1, immSel: 4, resultSel: 2, jump: 1 };
    case 0b1100111: return { ...c, regWrite: 1, bSel: 1, resultSel: 2, jalr: 1 };
    case 0b0110111: return { ...c, regWrite: 1, aSel: 2, bSel: 1, immSel: 3 };
    case 0b0010111: return { ...c, regWrite: 1, aSel: 1, bSel: 1, immSel: 3 };
    default: return c;
  }
}

// ---- imm_gen.v ----
export const IMM_FORMATS = ['I', 'S', 'B', 'U', 'J']; // imm_sel 0..4

export function immGen(inst, immSel) {
  switch (immSel) {
    case 0: return sext(bits(inst, 31, 20), 12);
    case 1: return sext((bits(inst, 31, 25) << 5) | bits(inst, 11, 7), 12);
    case 2: return sext((bits(inst, 31, 31) << 12) | (bits(inst, 7, 7) << 11) | (bits(inst, 30, 25) << 5) | (bits(inst, 11, 8) << 1), 13);
    case 3: return inst & 0xfffff000;
    case 4: return sext((bits(inst, 31, 31) << 20) | (bits(inst, 19, 12) << 12) | (bits(inst, 20, 20) << 11) | (bits(inst, 30, 21) << 1), 21);
    default: return 0;
  }
}

/**
 * The concatenation each imm_gen line writes, as pieces from bit 31 down: { from: [hi, lo] of inst,
 * copies } or { zero: n }. `copies` > 1 means the sign bit inst[31] repeated.
 */
export const IMM_PIECES = {
  I: [{ from: [31, 31], copies: 20 }, { from: [31, 20] }],
  S: [{ from: [31, 31], copies: 20 }, { from: [31, 25] }, { from: [11, 7] }],
  B: [{ from: [31, 31], copies: 19 }, { from: [31, 31] }, { from: [7, 7] }, { from: [30, 25] }, { from: [11, 8] }, { zero: 1 }],
  U: [{ from: [31, 12] }, { zero: 12 }],
  J: [{ from: [31, 31], copies: 11 }, { from: [31, 31] }, { from: [19, 12] }, { from: [20, 20] }, { from: [30, 21] }, { zero: 1 }],
};
export const pieceWidth = (p) => (p.zero ? p.zero : (p.from[0] - p.from[1] + 1) * (p.copies ?? 1));

/** For each immediate bit 0..31, where it comes from: { src: instBit, sign: bool } or { zero: true }. */
export function immSources(format) {
  const out = [];
  let bit = 31;
  for (const p of IMM_PIECES[format]) {
    if (p.zero) {
      for (let k = 0; k < p.zero; k++) out[bit--] = { zero: true };
    } else if (p.copies) {
      for (let k = 0; k < p.copies; k++) out[bit--] = { src: 31, sign: true };
    } else {
      for (let s = p.from[0]; s >= p.from[1]; s--) out[bit--] = { src: s, sign: false };
    }
  }
  return out;
}

/** The fields of the instruction word, from bit 31 down, as the RISC-V base formats lay them out. */
export const WORD_FIELDS = {
  R: [['funct7', 31, 25], ['rs2', 24, 20], ['rs1', 19, 15], ['funct3', 14, 12], ['rd', 11, 7], ['opcode', 6, 0]],
  I: [['imm[11:0]', 31, 20], ['rs1', 19, 15], ['funct3', 14, 12], ['rd', 11, 7], ['opcode', 6, 0]],
  S: [['imm[11:5]', 31, 25], ['rs2', 24, 20], ['rs1', 19, 15], ['funct3', 14, 12], ['imm[4:0]', 11, 7], ['opcode', 6, 0]],
  B: [['imm[12]', 31, 31], ['imm[10:5]', 30, 25], ['rs2', 24, 20], ['rs1', 19, 15], ['funct3', 14, 12], ['imm[4:1]', 11, 8], ['imm[11]', 7, 7], ['opcode', 6, 0]],
  U: [['imm[31:12]', 31, 12], ['rd', 11, 7], ['opcode', 6, 0]],
  J: [['imm[20]', 31, 31], ['imm[10:1]', 30, 21], ['imm[11]', 20, 20], ['imm[19:12]', 19, 12], ['rd', 11, 7], ['opcode', 6, 0]],
};

/** Format letter of a word, from its opcode (the formats this CPU decodes). */
export function formatOf(word) {
  const op = bits(word, 6, 0);
  return { 0b0110011: 'R', 0b0010011: 'I', 0b0000011: 'I', 0b1100111: 'I', 0b0100011: 'S', 0b1100011: 'B', 0b0110111: 'U', 0b0010111: 'U', 0b1101111: 'J' }[op] ?? '?';
}

// ---- alu.v ----
export const ALU_NAMES = { 0: 'ADD', 8: 'SUB', 1: 'SLL', 2: 'SLT', 3: 'SLTU', 4: 'XOR', 5: 'SRL', 13: 'SRA', 6: 'OR', 7: 'AND' };

export function alu(a, b, op) {
  const A = u32(a);
  const B = u32(b);
  const sum33 = A + u32(~B) + 1; // a + ~b + 1 in 33 bits, exact in a double
  const diff = u32(sum33);
  const carry = sum33 > 0xffffffff ? 1 : 0;
  const ovf = ((A >>> 31) ^ (B >>> 31)) & ((A >>> 31) ^ (diff >>> 31));
  const zero = diff === 0 ? 1 : 0;
  const lt = (diff >>> 31) ^ ovf;
  const ltu = carry ? 0 : 1;
  let result;
  switch (op) {
    case 0b0000: result = A + B; break;
    case 0b1000: result = diff; break;
    case 0b0001: result = A << (B & 31); break;
    case 0b0010: result = lt; break;
    case 0b0011: result = ltu; break;
    case 0b0100: result = A ^ B; break;
    case 0b0101: result = A >>> (B & 31); break;
    case 0b1101: result = (A | 0) >> (B & 31); break;
    case 0b0110: result = A | B; break;
    case 0b0111: result = A & B; break;
    default: result = 0;
  }
  return { result: u32(result), zero, lt, ltu };
}

// ---- soc.v memory map ----
/** Where a data address goes: bit 31 picks the LED register; otherwise bits 7:2 pick a RAM word. */
export function decodeData(addr) {
  const a = u32(addr);
  return { io: a >>> 31, word: (a >>> 2) & 0x3f };
}

export const BUGS = {
  none: 'Correct CPU',
  bneAsBeq: 'Branch logic ignores funct3 bit 0, so bne acts as beq',
  itypeBit30: 'I-type alu_op uses bit 30 for every funct3',
};

/**
 * Run the SoC from reset. Cycle 1 is the first instruction after reset is released. Each record holds
 * the values during that cycle (what a waveform shows between two rising edges) and the state after
 * the edge that ends it.
 *   bug:   one of BUGS
 *   fetch: 'comb' (the chapter's ROM, read at once) or 'clocked' (a ROM that registers its address at
 *          the clock edge, like FPGA block RAM: in cycle k it shows the word at cycle k-1's PC)
 */
export function run({ cycles = 38, bug = 'none', fetch = 'comb' } = {}) {
  const rom = PROGRAM.map((p) => p.word);
  const asmOf = new Map(PROGRAM.map((p) => [p.word, p.asm]));
  const regs = new Array(32).fill(0);
  const ram = new Array(64).fill(0);
  let leds = 0;
  let pc = 0; // the PC after the reset edges
  let fetchAddr = 0; // a clocked ROM captured PC = 0 during reset
  const out = [];
  for (let k = 1; k <= cycles; k++) {
    const romIndex = ((fetch === 'clocked' ? fetchAddr : pc) >>> 2) & 0xff;
    const inst = rom[romIndex];
    if (inst === undefined) break; // past the program: the ROM holds x in simulation
    const opcode = bits(inst, 6, 0);
    const rd = bits(inst, 11, 7);
    const funct3 = bits(inst, 14, 12);
    const rs1 = bits(inst, 19, 15);
    const rs2 = bits(inst, 24, 20);
    const c = control(opcode, funct3, bits(inst, 30, 30), bug);
    const imm = immGen(inst, c.immSel);
    const rd1 = rs1 === 0 ? 0 : regs[rs1];
    const rd2 = rs2 === 0 ? 0 : regs[rs2];
    const aluA = c.aSel === 0 ? rd1 : c.aSel === 1 ? pc : 0;
    const aluB = c.bSel ? u32(imm) : rd2;
    const { result: aluResult, zero, lt, ltu } = alu(aluA, aluB, c.aluOp);
    const f3 = bug === 'bneAsBeq' ? funct3 & 0b110 : funct3;
    const take = { 0: zero, 1: 1 - zero, 4: lt, 5: 1 - lt, 6: ltu, 7: 1 - ltu }[f3] ?? 0;
    const dmemAddr = aluResult;
    const { io: isIo, word: ramWord } = decodeData(dmemAddr);
    const dmemRdata = isIo ? leds : ram[ramWord];
    const pcPlus4 = u32(pc + 4);
    const pcTarget = u32(pc + imm);
    const result = c.resultSel === 0 ? aluResult : c.resultSel === 1 ? dmemRdata : pcPlus4;
    const pcSrc = c.jalr ? 'jalr' : c.jump || (c.branch && take) ? 'target' : 'plus4';
    const pcNext = pcSrc === 'jalr' ? u32(aluResult & ~1) : pcSrc === 'target' ? pcTarget : pcPlus4;
    const during = { x1: regs[1], x2: regs[2], x3: regs[3], x4: regs[4], leds, ram0: ram[0] };

    // the rising edge that ends the cycle
    const writes = [];
    if (c.regWrite && rd !== 0) {
      regs[rd] = u32(result);
      writes.push({ what: `x${rd}`, value: regs[rd] });
    }
    if (c.memWrite) {
      if (isIo) leds = rd2 & 0xff;
      else ram[ramWord] = u32(rd2);
      writes.push({ what: isIo ? 'leds' : `RAM word ${ramWord}`, value: isIo ? leds : u32(rd2) });
    }
    out.push({
      cycle: k,
      pc,
      inst,
      asm: asmOf.get(inst) ?? '?',
      ctrl: c,
      rd,
      rs1,
      rs2,
      imm,
      aluA,
      aluB,
      aluOp: c.aluOp,
      aluResult,
      zero,
      branch: c.branch,
      take,
      taken: c.branch & take,
      dmemWe: c.memWrite,
      dmemAddr,
      isIo,
      pcSrc,
      pcNext,
      result,
      writes,
      during,
      after: { x1: regs[1], x2: regs[2], x3: regs[3], x4: regs[4], leds, ram0: ram[0], pc: pcNext },
    });
    fetchAddr = pc;
    pc = pcNext;
  }
  return out;
}

/** The chapter's testbench: release reset, wait 50 rising edges, then check RAM word 0 and the LEDs. */
export function testbench(bug = 'none') {
  const t = run({ cycles: 50, bug });
  const { ram0, leds } = t[t.length - 1].after;
  const pass = ram0 === 55 && leds === 0x37;
  return { pass, ram0, leds, line: `${pass ? 'PASS' : 'FAIL'}: ram[0] = ${ram0}, leds = ${hex(leds)}` };
}

/** Signals the waveform draws, and the value of each in a record (registers: during the cycle). */
export const SIGNALS = ['pc', 'inst', 'taken', 'dmemWe', 'x1', 'x2', 'leds'];
export function valueOf(rec, sig) {
  if (sig === 'x1' || sig === 'x2' || sig === 'leds') return rec.during[sig];
  return rec[sig];
}
/** First cycle and signal at which `b` differs from `a`, in waveform order, or null. */
export function firstDifference(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    for (const s of SIGNALS) if (valueOf(a[i], s) !== valueOf(b[i], s)) return { cycle: a[i].cycle, signal: s };
  }
  return null;
}

/** One plain sentence on what the datapath does in a cycle. */
export function explain(r) {
  const name = ALU_NAMES[r.aluOp];
  const op = r.asm.split(' ')[0];
  if (r.branch) {
    return `The ALU subtracts x${r.rs1} − x${r.rs2} = ${r.aluA} − ${r.aluB}. ${r.taken ? `Not zero, so the branch is taken: next PC = 0x${hex(r.pc)} + (${r.imm}) = 0x${hex(r.pcNext)}.` : `Zero, so the branch is not taken: next PC = 0x${hex(r.pcNext)}.`}`;
  }
  if (r.ctrl.jump) return `jal adds its offset (${r.imm}) to the PC, so the next PC is 0x${hex(r.pcNext)} again: the CPU stays here.`;
  if (r.dmemWe) return `The ALU adds the base and offset: address 0x${hex(r.dmemAddr, 8)}. ${r.isIo ? 'Bit 31 is 1, so the store goes to the LED register' : `Bit 31 is 0, so the store goes to RAM word ${decodeData(r.dmemAddr).word}`}.`;
  if (op === 'lui') return `lui adds 0 and the upper immediate 0x${hex(r.imm, 8)}, and writes it to x${r.rd}.`;
  const b = r.ctrl.bSel ? `${r.imm}` : `x${r.rs2}`;
  return `The ALU does ${name}: x${r.rs1} + ${b} = ${r.aluA} + ${r.aluB} = ${r.aluResult}, written to x${r.rd} at the clock edge.`;
}

// ---- The module map: every module's ports, as declared in the chapter's Verilog ----
// [name, direction, width]. cpuModel.test.js parses the chapter's code blocks and checks these.
export const MODULES = {
  fpga_top: {
    job: 'Board wrapper: synchronises the reset button with two flip-flops and drives the LED pins.',
    ports: [['clk_in', 'in', 1], ['btn_rst', 'in', 1], ['led', 'out', 8]],
  },
  soc: {
    job: 'The CPU plus an instruction ROM (256 words), a data RAM (64 words) and the LED register.',
    ports: [['clk', 'in', 1], ['rst', 'in', 1], ['leds', 'out', 8]],
  },
  cpu: {
    job: 'The PC, the next-PC logic and the muxes, wiring the four blocks below together.',
    ports: [['clk', 'in', 1], ['rst', 'in', 1], ['imem_addr', 'out', 32], ['imem_data', 'in', 32], ['dmem_addr', 'out', 32], ['dmem_wdata', 'out', 32], ['dmem_we', 'out', 1], ['dmem_rdata', 'in', 32]],
  },
  control: {
    job: 'Reads opcode, funct3 and bit 30; sets every select and enable signal.',
    ports: [['opcode', 'in', 7], ['funct3', 'in', 3], ['funct7_5', 'in', 1], ['reg_write', 'out', 1], ['a_sel', 'out', 2], ['b_sel', 'out', 1], ['imm_sel', 'out', 3], ['alu_op', 'out', 4], ['mem_write', 'out', 1], ['result_sel', 'out', 2], ['branch', 'out', 1], ['jump', 'out', 1], ['jalr', 'out', 1]],
  },
  imm_gen: {
    job: 'Rebuilds the 32-bit immediate from the bits scattered through the instruction.',
    ports: [['inst', 'in', 32], ['imm_sel', 'in', 3], ['imm', 'out', 32]],
  },
  regfile: {
    job: '32 registers: two reads at once, one write at the clock edge, x0 always 0.',
    ports: [['clk', 'in', 1], ['we', 'in', 1], ['ra1', 'in', 5], ['ra2', 'in', 5], ['wa', 'in', 5], ['wd', 'in', 32], ['rd1', 'out', 32], ['rd2', 'out', 32]],
  },
  alu: {
    job: 'Adds, subtracts, shifts and compares; the zero, lt and ltu flags decide branches.',
    ports: [['a', 'in', 32], ['b', 'in', 32], ['alu_op', 'in', 4], ['result', 'out', 32], ['zero', 'out', 1], ['lt', 'out', 1], ['ltu', 'out', 1]],
  },
};

/** Parse `module name ( ... );` port lists from Verilog source: { name: [[port, dir, width]] }. */
export function parsePorts(src) {
  const out = {};
  for (const m of src.matchAll(/^\s*module\s+(\w+)\s*\(([\s\S]*?)\);/gm)) {
    const ports = [];
    for (const raw of m[2].split('\n')) {
      const line = raw.replace(/\/\/.*$/, '').trim().replace(/,$/, '');
      const p = line.match(/^(input|output)\s+(?:reg\s+|wire\s+)?(?:\[(\d+):(\d+)\]\s*)?(\w+)$/);
      if (p) ports.push([p[4], p[1] === 'input' ? 'in' : 'out', p[2] ? Number(p[2]) - Number(p[3]) + 1 : 1]);
    }
    out[m[1]] = ports;
  }
  return out;
}
