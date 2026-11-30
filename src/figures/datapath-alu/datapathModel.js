// The single-cycle RV32I datapath of the "datapath-alu" chapter as pure functions: decoding, the ALU
// and its flags, the control table, one clock cycle of execution, the register file and the
// critical-path delays. Decode and execute helpers were reviewed and adapted from an earlier draft
// (riscv.js); every value the figures print is checked in datapathModel.test.js against hand-worked
// values and the RISC-V manual's encoding tables.

export const u32 = (x) => x >>> 0;
export const bits = (w, hi, lo) => (u32(w) >>> lo) & (2 ** (hi - lo + 1) - 1);
export const hex32 = (w) => `0x${u32(w).toString(16).padStart(8, '0')}`;
export const hexShort = (w) => `0x${u32(w).toString(16)}`;
export const bin = (v, n) => u32(v).toString(2).padStart(n, '0').slice(-n);
export const signed = (w) => u32(w) | 0;
const sext = (v, n) => (v & (1 << (n - 1)) ? v - 2 ** n : v);

// ---------------------------------------------------------------------------------------------
// Immediates (RISC-V manual Vol. I, immediate encoding variants).
export function immediate(word, format) {
  const w = u32(word);
  switch (format) {
    case 'I':
      return sext(bits(w, 31, 20), 12);
    case 'S':
      return sext((bits(w, 31, 25) << 5) | bits(w, 11, 7), 12);
    case 'B':
      return sext((bits(w, 31, 31) << 12) | (bits(w, 7, 7) << 11) | (bits(w, 30, 25) << 5) | (bits(w, 11, 8) << 1), 13);
    case 'U':
      return (bits(w, 31, 12) << 12) | 0;
    case 'J':
      return sext((bits(w, 31, 31) << 20) | (bits(w, 19, 12) << 12) | (bits(w, 20, 20) << 11) | (bits(w, 30, 21) << 1), 21);
    default:
      return 0;
  }
}

// Encoders, used by the tests to rebuild every word the chapter prints from its fields.
export const OPC = { OP: 0b0110011, 'OP-IMM': 0b0010011, LOAD: 0b0000011, STORE: 0b0100011, BRANCH: 0b1100011, JAL: 0b1101111, JALR: 0b1100111, LUI: 0b0110111, AUIPC: 0b0010111 };
export const encodeR = ({ funct7 = 0, rs2, rs1, funct3 = 0, rd }) => u32((funct7 << 25) | (rs2 << 20) | (rs1 << 15) | (funct3 << 12) | (rd << 7) | OPC.OP);
export const encodeI = ({ imm, rs1, funct3 = 0, rd, opcode = OPC['OP-IMM'] }) => u32(((imm & 0xfff) << 20) | (rs1 << 15) | (funct3 << 12) | (rd << 7) | opcode);
export const encodeS = ({ imm, rs2, rs1, funct3 = 2 }) =>
  u32((((imm >> 5) & 0x7f) << 25) | (rs2 << 20) | (rs1 << 15) | (funct3 << 12) | ((imm & 0x1f) << 7) | OPC.STORE);
export const encodeB = ({ imm, rs2, rs1, funct3 = 0 }) =>
  u32((((imm >> 12) & 1) << 31) | (((imm >> 5) & 0x3f) << 25) | (rs2 << 20) | (rs1 << 15) | (funct3 << 12) | (((imm >> 1) & 0xf) << 8) | (((imm >> 11) & 1) << 7) | OPC.BRANCH);
export const encodeJ = ({ imm, rd }) =>
  u32((((imm >> 20) & 1) << 31) | (((imm >> 1) & 0x3ff) << 21) | (((imm >> 11) & 1) << 20) | (((imm >> 12) & 0xff) << 12) | (rd << 7) | OPC.JAL);
export const encodeU = ({ imm20, rd, opcode = OPC.LUI }) => u32(((imm20 & 0xfffff) << 12) | (rd << 7) | opcode);

// ---------------------------------------------------------------------------------------------
// Decoding (RV32I subset used by the chapter).
const GROUP = Object.fromEntries(Object.entries(OPC).map(([k, v]) => [v, k]));
const FORMAT = { OP: 'R', 'OP-IMM': 'I', LOAD: 'I', JALR: 'I', STORE: 'S', BRANCH: 'B', JAL: 'J', LUI: 'U', AUIPC: 'U' };
const OP_R = { 0: ['add', 'sub'], 1: ['sll'], 2: ['slt'], 3: ['sltu'], 4: ['xor'], 5: ['srl', 'sra'], 6: ['or'], 7: ['and'] };
const OP_IMM = { 0: 'addi', 2: 'slti', 3: 'sltiu', 4: 'xori', 6: 'ori', 7: 'andi' };
const BRANCHES = { 0: 'beq', 1: 'bne', 4: 'blt', 5: 'bge', 6: 'bltu', 7: 'bgeu' };

export function decode(word) {
  const w = u32(word);
  const opcode = bits(w, 6, 0);
  const group = GROUP[opcode] ?? null;
  const format = group ? FORMAT[group] : null;
  const rd = bits(w, 11, 7);
  const rs1 = bits(w, 19, 15);
  const rs2 = bits(w, 24, 20);
  const funct3 = bits(w, 14, 12);
  const funct7 = bits(w, 31, 25);
  const bit30 = bits(w, 30, 30);
  const imm = format && format !== 'R' ? immediate(w, format) : null;
  let mnemonic = null;
  let asm = null;
  switch (group) {
    case 'OP':
      if (funct7 === 0) mnemonic = OP_R[funct3][0];
      else if (funct7 === 0x20) mnemonic = OP_R[funct3][1] ?? null;
      if (mnemonic) asm = `${mnemonic} x${rd}, x${rs1}, x${rs2}`;
      break;
    case 'OP-IMM':
      if (funct3 === 1 && funct7 === 0) mnemonic = 'slli';
      else if (funct3 === 5) mnemonic = funct7 === 0x20 ? 'srai' : funct7 === 0 ? 'srli' : null;
      else mnemonic = OP_IMM[funct3] ?? null;
      if (mnemonic) asm = `${mnemonic} x${rd}, x${rs1}, ${funct3 === 1 || funct3 === 5 ? rs2 : imm}`;
      break;
    case 'LOAD':
      if (funct3 === 2) mnemonic = 'lw';
      if (mnemonic) asm = `lw x${rd}, ${imm}(x${rs1})`;
      break;
    case 'STORE':
      if (funct3 === 2) mnemonic = 'sw';
      if (mnemonic) asm = `sw x${rs2}, ${imm}(x${rs1})`;
      break;
    case 'BRANCH':
      mnemonic = BRANCHES[funct3] ?? null;
      if (mnemonic) asm = `${mnemonic} x${rs1}, x${rs2}, ${imm}`;
      break;
    case 'JAL':
      mnemonic = 'jal';
      asm = `jal x${rd}, ${imm}`;
      break;
    case 'JALR':
      if (funct3 === 0) {
        mnemonic = 'jalr';
        asm = `jalr x${rd}, ${imm}(x${rs1})`;
      }
      break;
    case 'LUI':
    case 'AUIPC':
      mnemonic = group.toLowerCase();
      asm = `${mnemonic} x${rd}, 0x${bits(w, 31, 12).toString(16)}`;
      break;
    default:
  }
  return { word: w, opcode, group, format, rd, rs1, rs2, funct3, funct7, bit30, imm, mnemonic, asm, valid: !!mnemonic };
}

// ---------------------------------------------------------------------------------------------
// The ALU. alu_op = {bit 30, funct3} (a design choice of the chapter, not part of the ISA).
export const ALU_OPS = [
  { code: 0b0000, name: 'ADD', text: 'A + B' },
  { code: 0b1000, name: 'SUB', text: 'A − B' },
  { code: 0b0001, name: 'SLL', text: 'A << B[4:0]' },
  { code: 0b0010, name: 'SLT', text: 'A < B signed ? 1 : 0' },
  { code: 0b0011, name: 'SLTU', text: 'A < B unsigned ? 1 : 0' },
  { code: 0b0100, name: 'XOR', text: 'A ^ B' },
  { code: 0b0101, name: 'SRL', text: 'A >> B[4:0], zeros in' },
  { code: 0b1101, name: 'SRA', text: 'A >> B[4:0], sign copied in' },
  { code: 0b0110, name: 'OR', text: 'A | B' },
  { code: 0b0111, name: 'AND', text: 'A & B' },
];
export const ALU_NAME = Object.fromEntries(ALU_OPS.map((o) => [o.code, o.name]));
export const aluOpBits = (code) => bin(code, 4);

/** Does this operation run the adder as a subtractor (B inverted, carry-in 1)? */
export const usesSubtract = (code) => code === 0b1000 || code === 0b0010 || code === 0b0011;
export const usesAdder = (code) => code === 0b0000 || usesSubtract(code);

/**
 * The shared adder. sub = false: A + B. sub = true: A + ~B + 1. Returns the 32-bit sum, the carry
 * out C of the top bit, the sign N, the signed overflow V and zero.
 */
export function adder(a, b, sub) {
  a = u32(a);
  const bIn = sub ? u32(~b) : u32(b);
  const full = a + bIn + (sub ? 1 : 0); // up to 33 bits, exact in a JS number
  const sum = u32(full);
  const c = full > 0xffffffff ? 1 : 0;
  const n = sum >>> 31;
  const a31 = a >>> 31;
  const b31 = bIn >>> 31;
  const v = a31 === b31 && n !== a31 ? 1 : 0; // same-sign inputs, other-sign result
  return { bIn, sum, c, n, v, zero: sum === 0 ? 1 : 0 };
}

/** The ALU: result plus the flags zero, lt (signed, N xor V) and ltu (unsigned, NOT C) of A − B. */
export function alu(a, b, op) {
  a = u32(a);
  b = u32(b);
  const diff = adder(a, b, true);
  const flags = { zero: diff.zero, lt: diff.n ^ diff.v, ltu: 1 - diff.c };
  const sh = b & 31;
  let result;
  switch (op) {
    case 0b0000: result = adder(a, b, false).sum; break;
    case 0b1000: result = diff.sum; break;
    case 0b0001: result = a << sh; break;
    case 0b0010: result = flags.lt; break;
    case 0b0011: result = flags.ltu; break;
    case 0b0100: result = a ^ b; break;
    case 0b0101: result = a >>> sh; break;
    case 0b1101: result = (a | 0) >> sh; break;
    case 0b0110: result = a | b; break;
    case 0b0111: result = a & b; break;
    default: result = 0;
  }
  return { result: u32(result), ...flags, adder: usesAdder(op) ? adder(a, b, op !== 0b0000) : null };
}

/** Branch condition from funct3: bit 2 = 0 picks zero, else bit 1 picks ltu or lt; bit 0 inverts. */
export function branchTaken(funct3, f) {
  const flag = (funct3 & 4) === 0 ? f.zero : funct3 & 2 ? f.ltu : f.lt;
  return (funct3 & 1 ? 1 - flag : flag) === 1;
}
export const BRANCH_RULES = [
  { funct3: 0, name: 'beq', when: 'zero' },
  { funct3: 1, name: 'bne', when: 'NOT zero' },
  { funct3: 4, name: 'blt', when: 'lt' },
  { funct3: 5, name: 'bge', when: 'NOT lt' },
  { funct3: 6, name: 'bltu', when: 'ltu' },
  { funct3: 7, name: 'bgeu', when: 'NOT ltu' },
];

// ---------------------------------------------------------------------------------------------
// Control: the chapter's table. null = not used (a don't-care).
export function control(d) {
  const base = { reg_write: 0, a_sel: null, b_sel: null, imm_sel: null, alu_op: null, mem_write: 0, result_sel: null, branch: 0, jump: 0, jalr: 0 };
  switch (d.group) {
    case 'OP':
      return { ...base, reg_write: 1, a_sel: 'rs1', b_sel: 'rs2', alu_op: (d.bit30 << 3) | d.funct3, result_sel: 'ALU' };
    case 'OP-IMM':
      // bit 30 only selects SRAI over SRLI; for every other I-type it is an immediate bit.
      return { ...base, reg_write: 1, a_sel: 'rs1', b_sel: 'imm', imm_sel: 'I', alu_op: ((d.funct3 === 5 ? d.bit30 : 0) << 3) | d.funct3, result_sel: 'ALU' };
    case 'LOAD':
      return { ...base, reg_write: 1, a_sel: 'rs1', b_sel: 'imm', imm_sel: 'I', alu_op: 0, result_sel: 'memory' };
    case 'STORE':
      return { ...base, a_sel: 'rs1', b_sel: 'imm', imm_sel: 'S', alu_op: 0, mem_write: 1 };
    case 'BRANCH':
      return { ...base, a_sel: 'rs1', b_sel: 'rs2', imm_sel: 'B', alu_op: 0b1000, branch: 1 };
    case 'JAL':
      return { ...base, reg_write: 1, imm_sel: 'J', result_sel: 'PC + 4', jump: 1 };
    case 'JALR':
      return { ...base, reg_write: 1, a_sel: 'rs1', b_sel: 'imm', imm_sel: 'I', alu_op: 0, result_sel: 'PC + 4', jalr: 1 };
    case 'LUI':
      return { ...base, reg_write: 1, a_sel: 'zero', b_sel: 'imm', imm_sel: 'U', alu_op: 0, result_sel: 'ALU' };
    case 'AUIPC':
      return { ...base, reg_write: 1, a_sel: 'PC', b_sel: 'imm', imm_sel: 'U', alu_op: 0, result_sel: 'ALU' };
    default:
      return base;
  }
}

// One example word per row of the control table (all from the chapter; checked in the tests).
export const CONTROL_ROWS = [
  { cls: 'R-type', example: 'add x3, x1, x4', word: 0x004081b3 },
  { cls: 'I-type arithmetic', example: 'addi x11, x10, -1', word: 0xfff50593 },
  { cls: 'lw', example: 'lw x5, 8(x2)', word: 0x00812283 },
  { cls: 'sw', example: 'sw x5, 12(x2)', word: 0x00512623 },
  { cls: 'branch', example: 'beq x10, x0, 16', word: 0x00050863 },
  { cls: 'jal', example: 'jal x1, 2048', word: 0x001000ef },
  { cls: 'jalr', example: 'jalr x0, 0(x1)', word: 0x00008067 },
  { cls: 'lui', example: 'lui x5, 0x12345', word: 0x123452b7 },
  { cls: 'auipc', example: 'auipc x5, 0x12345', word: 0x12345297 },
].map((r) => {
  const d = decode(r.word);
  return { ...r, d, c: control(d) };
});

export const CONTROL_COLUMNS = ['reg_write', 'a_sel', 'b_sel', 'imm_sel', 'alu_op', 'mem_write', 'result_sel', 'branch', 'jump', 'jalr'];

/** A printable control value: alu_op as a name, null as an em dash. */
export function controlText(key, v) {
  if (v === null || v === undefined) return '—';
  if (key === 'alu_op') return ALU_NAME[v] ?? bin(v, 4);
  return String(v);
}

/** Columns in which two control rows differ (don't-cares count as a difference only against a value). */
export function controlDiff(a, b) {
  return CONTROL_COLUMNS.filter((k) => a[k] !== b[k]);
}

// ---------------------------------------------------------------------------------------------
// The register file: two combinational read ports and one write port that acts at the clock edge.
export const readReg = (regs, r) => (r === 0 ? 0 : u32(regs[r] ?? 0));
export function writeReg(regs, rd, value, regWrite = 1) {
  if (!regWrite || rd === 0) return regs; // x0 ignores writes
  return { ...regs, [rd]: u32(value) };
}

// ---------------------------------------------------------------------------------------------
// One clock cycle on the single-cycle datapath. state = { pc, regs: {n: value}, mem: {addr: word} }.
export function step(word, state) {
  const d = decode(word);
  const c = control(d);
  const pc = u32(state.pc);
  const rs1v = readReg(state.regs, d.rs1);
  const rs2v = readReg(state.regs, d.rs2);
  const imm = c.imm_sel ? immediate(d.word, c.imm_sel) : null;
  const aluA = c.a_sel === 'rs1' ? rs1v : c.a_sel === 'PC' ? pc : c.a_sel === 'zero' ? 0 : null;
  const aluB = c.b_sel === 'rs2' ? rs2v : c.b_sel === 'imm' ? u32(imm) : null;
  const out = c.alu_op === null ? null : alu(aluA, aluB, c.alu_op);
  const pc4 = u32(pc + 4);
  const pcImm = imm === null ? null : u32(pc + imm);
  const isMem = d.group === 'LOAD' || d.group === 'STORE';
  const memAddr = isMem ? out.result : null;
  const memData = d.group === 'LOAD' ? u32(state.mem[memAddr] ?? 0) : null;
  const taken = c.branch ? branchTaken(d.funct3, out) : false;
  const result = c.result_sel === 'ALU' ? out.result : c.result_sel === 'memory' ? memData : c.result_sel === 'PC + 4' ? pc4 : null;
  const nextPcSel = c.jalr ? 'jalr' : c.jump || taken ? 'PC + imm' : 'PC + 4';
  const nextPc = nextPcSel === 'jalr' ? u32(out.result & ~1) : nextPcSel === 'PC + imm' ? pcImm : pc4;
  const regs = writeReg(state.regs, d.rd, result, c.reg_write);
  const mem = c.mem_write ? { ...state.mem, [memAddr]: rs2v } : state.mem;
  return { d, c, pc, rs1v, rs2v, imm, aluA, aluB, alu: out, pc4, pcImm, memAddr, memData, storeData: c.mem_write ? rs2v : null, taken, result, nextPcSel, nextPc, next: { pc: nextPc, regs, mem } };
}

// The chapter's worked example: four instructions at 0x100, run in order from this state.
export const PROGRAM = [
  { pc: 0x100, asm: 'add x3, x1, x4', word: 0x004081b3 },
  { pc: 0x104, asm: 'lw x5, 8(x2)', word: 0x00812283 },
  { pc: 0x108, asm: 'sw x5, 12(x2)', word: 0x00512623 },
  { pc: 0x10c, asm: 'beq x10, x0, 16', word: 0x00050863 },
];
export const START = { pc: 0x100, regs: { 1: 5, 4: 9, 2: 0x2000, 10: 0 }, mem: { 0x2008: 42 } };

/** Runs the program in order from START (x10 may be changed to see beq not taken). */
export function trace(x10 = 0) {
  let s = { ...START, regs: { ...START.regs, 10: x10 } };
  return PROGRAM.map((p) => {
    const t = step(p.word, s);
    const row = { before: s, ...t };
    s = t.next;
    return row;
  });
}

// ---------------------------------------------------------------------------------------------
// Critical path. Element delays from Harris and Harris, Digital Design and Computer Architecture,
// RISC-V Edition, Chapter 7 slides ("Single-Cycle Performance Example"): illustrative values for a
// hypothetical technology.
export const DELAYS = { tpcq: 40, mem: 200, dec: 70, rfRead: 100, mux: 25, alu: 120, rfSetup: 60 };

/** The segments of the lw and R-type paths, in order. lw reads memory twice; R-type skips the data memory. */
export function pathSegments(kind, t = DELAYS) {
  const segs = [
    { key: 'tpcq', label: 'PC clock-to-Q', short: 'PC', ps: t.tpcq },
    { key: 'imem', label: 'instruction memory', short: 'instr mem', ps: t.mem, delay: 'mem' },
    { key: 'dec', label: 'decode (control)', short: 'decode', ps: t.dec },
    { key: 'rf', label: 'register file read', short: 'reg read', ps: t.rfRead, delay: 'rfRead' },
    { key: 'mux1', label: 'ALU-input mux', short: 'mux', ps: t.mux },
    { key: 'alu', label: 'ALU', short: 'ALU', ps: t.alu, delay: 'alu' },
    { key: 'dmem', label: 'data memory', short: 'data mem', ps: t.mem, delay: 'mem' },
    { key: 'mux2', label: 'result mux', short: 'mux', ps: t.mux },
    { key: 'setup', label: 'register file setup', short: 'setup', ps: t.rfSetup },
  ];
  const list = kind === 'R' ? segs.filter((s) => s.key !== 'dmem') : segs;
  let at = 0;
  return list.map((s) => {
    const seg = { ...s, start: at, end: at + s.ps };
    at += s.ps;
    return seg;
  });
}
export const pathTotal = (kind, t = DELAYS) => pathSegments(kind, t).reduce((n, s) => n + s.ps, 0);
export const clockPeriod = (t = DELAYS) => Math.max(pathTotal('lw', t), pathTotal('R', t));
export const ghz = (ps) => 1000 / ps;

/**
 * What the control table shows for a row: the class's value in every column. For R-type and I-type
 * arithmetic alu_op comes from the instruction's own bits, so it is shown as a rule, not one value.
 */
export function controlCells(row) {
  const cells = {};
  for (const k of CONTROL_COLUMNS) cells[k] = controlText(k, row.c[k]);
  if (row.d.group === 'OP') cells.alu_op = '{bit 30, funct3}';
  if (row.d.group === 'OP-IMM') cells.alu_op = 'funct3 (+ bit 30 for shifts)';
  return cells;
}
export const cellDiff = (a, b) => {
  const ca = controlCells(a);
  const cb = controlCells(b);
  return CONTROL_COLUMNS.filter((k) => ca[k] !== cb[k]);
};

/**
 * Which wires of the datapath drawing carry a value the instruction uses, from one step() result.
 * Mux selects: bSel (0 = rs2, 1 = imm), resultSel (0 = ALU, 1 = memory, 2 = PC + 4), nextSel (0 = PC + 4, 1 = PC + imm).
 */
export function activity(t) {
  const { c, d } = t;
  const isMem = d.group === 'LOAD' || d.group === 'STORE';
  const on = new Set(['pc', 'imem', 'ctrl', 'pc4', 'nextPc']);
  if (c.a_sel === 'rs1') on.add('rs1').add('rd1');
  if (c.b_sel === 'rs2') on.add('rs2').add('rd2').add('bsel0');
  if (c.mem_write) on.add('rs2').add('rd2').add('memWD');
  if (c.imm_sel) on.add('imm');
  if (c.b_sel === 'imm') on.add('bsel1');
  if (c.b_sel) on.add('aluB');
  if (c.alu_op !== null) on.add('alu');
  if (isMem) on.add('memAddr');
  if (c.result_sel === 'ALU') on.add('res0');
  if (c.result_sel === 'memory') on.add('memRD').add('res1');
  if (c.result_sel === 'PC + 4') on.add('res2');
  if (c.reg_write) on.add('rd').add('wb');
  if (c.branch) on.add('zero').add('pcImm');
  if (c.jump) on.add('pcImm');
  const nextSel = t.nextPcSel === 'PC + imm' ? 1 : 0;
  on.add(nextSel ? 'next1' : 'next0');
  return {
    on,
    bSel: c.b_sel === 'imm' ? 1 : c.b_sel === 'rs2' ? 0 : null,
    resultSel: { ALU: 0, memory: 1, 'PC + 4': 2 }[c.result_sel] ?? null,
    nextSel,
  };
}

/** Share of the clock period spent fetching and decoding (instruction memory + decoder), in percent. */
export const fetchDecodeShare = (t = DELAYS) => (100 * (t.mem + t.dec)) / clockPeriod(t);
/** Run time in seconds of n instructions at one instruction per cycle. */
export const runSeconds = (n, t = DELAYS) => n * clockPeriod(t) * 1e-12;
