// RV32I for the instruction-sets-riscv chapter: the six formats and their fields, immediates, an
// assembler and decoder for the base integer instructions (plus `mul` from M), the opcode map, and a
// small simulator used for the register, loop and call traces.
//
// Everything follows The RISC-V Instruction Set Manual, Volume I (Unprivileged), the RV32I chapter
// (formats, immediate variants, immediate types) and the RV32/64G listings (opcode map). Every word
// and trace the chapter prints is checked in riscvModel.test.js against values worked by hand.
// Parts were adapted, after review, from an earlier unreviewed draft (encoder and immediate maps).

const u32 = (x) => x >>> 0;
/** Bits hi..lo of a word, as an unsigned number. */
export const bits = (w, hi, lo) => Math.floor(u32(w) / 2 ** lo) % 2 ** (hi - lo + 1);
export const hex32 = (w) => `0x${u32(w).toString(16).padStart(8, '0')}`;
/** Binary string of the low n bits. */
export const bin = (v, n) => (u32(v) % 2 ** n).toString(2).padStart(n, '0');
/** Treats the low n bits of v as an n-bit two's-complement number. */
export const sext = (v, n) => {
  const m = u32(v) % 2 ** n;
  return m >= 2 ** (n - 1) ? m - 2 ** n : m;
};
/** A 32-bit register value read as a signed number. */
export const signed = (v) => v | 0;

// ---------------------------------------------------------------------------------------------
// Formats: fields from bit 31 down to bit 0 (manual, "Base instruction formats" and "immediate variants").
// kind: 'funct' | 'rs1' | 'rs2' | 'rd' | 'imm' | 'opcode'
export const FORMATS = {
  R: [
    { name: 'funct7', hi: 31, lo: 25, kind: 'funct' },
    { name: 'rs2', hi: 24, lo: 20, kind: 'rs2' },
    { name: 'rs1', hi: 19, lo: 15, kind: 'rs1' },
    { name: 'funct3', hi: 14, lo: 12, kind: 'funct' },
    { name: 'rd', hi: 11, lo: 7, kind: 'rd' },
    { name: 'opcode', hi: 6, lo: 0, kind: 'opcode' },
  ],
  I: [
    { name: 'imm[11:0]', hi: 31, lo: 20, kind: 'imm' },
    { name: 'rs1', hi: 19, lo: 15, kind: 'rs1' },
    { name: 'funct3', hi: 14, lo: 12, kind: 'funct' },
    { name: 'rd', hi: 11, lo: 7, kind: 'rd' },
    { name: 'opcode', hi: 6, lo: 0, kind: 'opcode' },
  ],
  S: [
    { name: 'imm[11:5]', hi: 31, lo: 25, kind: 'imm' },
    { name: 'rs2', hi: 24, lo: 20, kind: 'rs2' },
    { name: 'rs1', hi: 19, lo: 15, kind: 'rs1' },
    { name: 'funct3', hi: 14, lo: 12, kind: 'funct' },
    { name: 'imm[4:0]', hi: 11, lo: 7, kind: 'imm' },
    { name: 'opcode', hi: 6, lo: 0, kind: 'opcode' },
  ],
  B: [
    { name: 'imm[12|10:5]', hi: 31, lo: 25, kind: 'imm' },
    { name: 'rs2', hi: 24, lo: 20, kind: 'rs2' },
    { name: 'rs1', hi: 19, lo: 15, kind: 'rs1' },
    { name: 'funct3', hi: 14, lo: 12, kind: 'funct' },
    { name: 'imm[4:1|11]', hi: 11, lo: 7, kind: 'imm' },
    { name: 'opcode', hi: 6, lo: 0, kind: 'opcode' },
  ],
  U: [
    { name: 'imm[31:12]', hi: 31, lo: 12, kind: 'imm' },
    { name: 'rd', hi: 11, lo: 7, kind: 'rd' },
    { name: 'opcode', hi: 6, lo: 0, kind: 'opcode' },
  ],
  J: [
    { name: 'imm[20|10:1|11|19:12]', hi: 31, lo: 12, kind: 'imm' },
    { name: 'rd', hi: 11, lo: 7, kind: 'rd' },
    { name: 'opcode', hi: 6, lo: 0, kind: 'opcode' },
  ],
};
export const FORMAT_ORDER = ['R', 'I', 'S', 'B', 'U', 'J'];

export const FORMAT_USE = {
  R: 'register with register: add, sub, and, or, xor, shifts, compares',
  I: 'a register and a 12-bit constant: addi and friends, loads, jalr',
  S: 'stores: sw, sh, sb',
  B: 'conditional branches: beq, bne, blt, bge, bltu, bgeu',
  U: 'a 20-bit upper constant: lui, auipc',
  J: 'the long jump: jal',
};

export const FIELD_INFO = {
  opcode: 'The major opcode: says which group the instruction is in, and so which format the other bits use. Always bits 6 to 0.',
  rd: 'The destination register (0 to 31), where the result is written. Always bits 11 to 7.',
  rs1: 'The first source register. Always bits 19 to 15.',
  rs2: 'The second source register. Always bits 24 to 20.',
  funct: 'Extra opcode bits that pick one instruction inside the group, for example add (funct7 = 0000000) or sub (0100000).',
  imm: 'Immediate bits: a constant stored inside the instruction. Their places shift between formats; the sign bit is always bit 31.',
};

/** The field of a format that holds instruction bit b. */
export function fieldAt(format, b) {
  return FORMATS[format].find((f) => b <= f.hi && b >= f.lo);
}

// ---------------------------------------------------------------------------------------------
// Immediates (manual, "Types of immediate produced by RISC-V instructions").

/**
 * Which immediate bit each instruction bit carries, per format: an array indexed by instruction bit
 * (0..31) of an immediate bit number, or null when that instruction bit is not part of the immediate.
 */
export function immBitMap(format) {
  const m = new Array(32).fill(null);
  const put = (instHi, instLo, immHi) => {
    for (let b = instHi, i = immHi; b >= instLo; b--, i--) m[b] = i;
  };
  if (format === 'I') put(31, 20, 11);
  if (format === 'S') {
    put(31, 25, 11);
    put(11, 7, 4);
  }
  if (format === 'B') {
    m[31] = 12;
    put(30, 25, 10);
    put(11, 8, 4);
    m[7] = 11;
  }
  if (format === 'U') put(31, 12, 31);
  if (format === 'J') {
    m[31] = 20;
    put(30, 21, 10);
    m[20] = 11;
    put(19, 12, 19);
  }
  return m;
}

/** Highest immediate bit stored in the instruction; bits above it are copies of inst[31]. */
export const IMM_TOP = { I: 11, S: 11, B: 12, U: 31, J: 20 };

/**
 * For each of the 32 immediate bits, where it comes from: { inst: b } for an instruction bit,
 * { zero: true } for a fixed 0, with `ext: true` on the bits filled by sign extension.
 */
export function immSources(format) {
  const map = immBitMap(format);
  const src = new Array(32).fill(null);
  map.forEach((i, b) => {
    if (i !== null) src[i] = { inst: b };
  });
  for (let i = 0; i < 32; i++) {
    if (src[i]) continue;
    if (i > IMM_TOP[format]) src[i] = { inst: 31, ext: true };
    else src[i] = { zero: true };
  }
  return src;
}

/** Sign-extended immediate of a word in the given format, as a signed number. */
export function immediate(word, format) {
  const w = u32(word);
  switch (format) {
    case 'I':
      return sext(bits(w, 31, 20), 12);
    case 'S':
      return sext(bits(w, 31, 25) * 32 + bits(w, 11, 7), 12);
    case 'B':
      return sext(bits(w, 31, 31) * 4096 + bits(w, 7, 7) * 2048 + bits(w, 30, 25) * 32 + bits(w, 11, 8) * 2, 13);
    case 'U':
      return signed(bits(w, 31, 12) * 4096);
    case 'J':
      return sext(bits(w, 31, 31) * 2 ** 20 + bits(w, 19, 12) * 2 ** 12 + bits(w, 20, 20) * 2048 + bits(w, 30, 21) * 2, 21);
    default:
      return 0;
  }
}

/** Writes an immediate into the immediate bits of a word; the other bits are kept. */
export function withImmediate(word, format, imm) {
  const map = immBitMap(format);
  let w = u32(word);
  for (let b = 0; b < 32; b++) {
    if (map[b] === null) continue;
    const v = bits(u32(imm), map[b], map[b]);
    w = u32(v ? w | (1 << b) : w & ~(1 << b));
  }
  return w;
}

/** Range of each immediate. B and J are byte offsets in steps of 2; U is the 20-bit upper value. */
export const IMM_RANGE = {
  I: { min: -2048, max: 2047, step: 1 },
  S: { min: -2048, max: 2047, step: 1 },
  B: { min: -4096, max: 4094, step: 2 },
  U: { min: 0, max: 0xfffff, step: 1 },
  J: { min: -1048576, max: 1048574, step: 2 },
};

export function immFits(format, imm) {
  const r = IMM_RANGE[format];
  return Number.isInteger(imm) && imm >= r.min && imm <= r.max && imm % r.step === 0;
}

/**
 * Splits a 32-bit constant for `lui rd, upper` then `addi rd, rd, lower`. Because addi sign-extends,
 * upper is one more than the top 20 bits whenever bit 11 of the constant is 1.
 */
export function splitConstant(value) {
  const v = u32(value);
  const lower = sext(v, 12);
  const upper = (bits(v, 31, 12) + (lower < 0 ? 1 : 0)) % 2 ** 20;
  return { upper, lower, check: u32(upper * 4096 + lower) };
}

// ---------------------------------------------------------------------------------------------
// Registers and the calling convention (RISC-V ELF psABI, riscv-cc).
export const ABI = ['zero', 'ra', 'sp', 'gp', 'tp', 't0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 't3', 't4', 't5', 't6'];
export const abiName = (r) => ABI[r];

export const REG_GROUPS = {
  zero: { label: 'Always 0', role: 'Hardwired to zero. Reading gives 0; writing does nothing.', saved: 'not writable' },
  link: { label: 'Return address, stack', role: '', saved: '' },
  arg: { label: 'Arguments and results', role: 'Arguments to a function; a0 and a1 also carry the return value.', saved: 'no' },
  saved: { label: 'Saved', role: 'Saved registers: a function that uses one must put the old value back before it returns.', saved: 'yes' },
  temp: { label: 'Temporaries', role: 'Temporaries: any call may overwrite them.', saved: 'no' },
  special: { label: 'Special', role: '', saved: 'unallocatable' },
};

export function regInfo(r) {
  const name = ABI[r];
  if (r === 0) return { group: 'zero', name, ...REG_GROUPS.zero };
  if (r === 1) return { group: 'link', name, role: 'Return address: a call puts the address to come back to here.', saved: 'no' };
  if (r === 2) return { group: 'link', name, role: 'Stack pointer: the address of the top of the stack in memory.', saved: 'yes' };
  if (r === 3) return { group: 'special', name, role: 'Global pointer, set up once for the whole program.', saved: 'unallocatable' };
  if (r === 4) return { group: 'special', name, role: 'Thread pointer, set up by the system.', saved: 'unallocatable' };
  if (r >= 10 && r <= 17) return { group: 'arg', name, ...REG_GROUPS.arg };
  if (r === 8 || r === 9 || (r >= 18 && r <= 27)) {
    return { group: 'saved', name, ...REG_GROUPS.saved, role: r === 8 ? 'Saved register; may also be used as the frame pointer.' : REG_GROUPS.saved.role };
  }
  return { group: 'temp', name, ...REG_GROUPS.temp };
}

// ---------------------------------------------------------------------------------------------
// The opcode map (manual, RV32/64G listings: "RISC-V base opcode map, inst[1:0]=11").
// Rows are inst[6:5], columns inst[4:2].
export const OPCODE_MAP = [
  ['LOAD', 'LOAD-FP', 'custom-0', 'MISC-MEM', 'OP-IMM', 'AUIPC', 'OP-IMM-32', 'reserved (>32b)'],
  ['STORE', 'STORE-FP', 'custom-1', 'AMO', 'OP', 'LUI', 'OP-32', 'reserved (>32b)'],
  ['MADD', 'MSUB', 'NMSUB', 'NMADD', 'OP-FP', 'OP-V', 'custom-2', 'reserved (>32b)'],
  ['BRANCH', 'JALR', 'reserved', 'JAL', 'SYSTEM', 'OP-VE', 'custom-3', 'reserved (>32b)'],
];

/** What uses each cell of the opcode map. `base` marks the RV32I cells. */
export const CELL_USE = {
  LOAD: { base: true, text: 'RV32I loads: lb, lh, lw, lbu, lhu (I format).' },
  STORE: { base: true, text: 'RV32I stores: sb, sh, sw (S format).' },
  'OP-IMM': { base: true, text: 'RV32I register-and-constant arithmetic: addi, slti, sltiu, xori, ori, andi, slli, srli, srai (I format).' },
  OP: { base: true, text: 'RV32I register-register arithmetic (R format). The M extension’s mul, div and rem share this opcode with funct7 = 0000001.' },
  LUI: { base: true, text: 'RV32I lui (U format).' },
  AUIPC: { base: true, text: 'RV32I auipc (U format).' },
  BRANCH: { base: true, text: 'RV32I conditional branches (B format).' },
  JALR: { base: true, text: 'RV32I jalr (I format).' },
  JAL: { base: true, text: 'RV32I jal (J format).' },
  'MISC-MEM': { base: true, text: 'RV32I fence, which orders memory accesses.' },
  SYSTEM: { base: true, text: 'RV32I ecall and ebreak, plus the control-register instructions of Zicsr.' },
  'LOAD-FP': { text: 'Floating-point loads (F and D extensions); the V extension’s vector loads use it too.' },
  'STORE-FP': { text: 'Floating-point stores (F and D extensions); the V extension’s vector stores use it too.' },
  MADD: { text: 'Fused multiply-add for the F and D extensions.' },
  MSUB: { text: 'Fused multiply-subtract for the F and D extensions.' },
  NMSUB: { text: 'Negated fused multiply-subtract for the F and D extensions.' },
  NMADD: { text: 'Negated fused multiply-add for the F and D extensions.' },
  'OP-FP': { text: 'Floating-point arithmetic for the F and D extensions.' },
  AMO: { text: 'Atomic memory operations: the A extension.' },
  'OP-V': { text: 'Vector arithmetic: the V extension.' },
  'OP-VE': { text: 'A standard opcode outside the base, left to standard extensions.' },
  'OP-IMM-32': { text: 'Used by the 64-bit base RV64I for 32-bit arithmetic; RV32I does not use it.' },
  'OP-32': { text: 'Used by the 64-bit base RV64I (and M) for 32-bit arithmetic; RV32I does not use it.' },
  reserved: { text: 'Reserved: kept for future standard extensions, so custom designs should avoid it.' },
  'reserved (>32b)': { text: 'Reserved, in the column the manual marks for instructions longer than 32 bits.' },
  custom: { custom: true, text: 'Free for your own instructions. Future standard extensions will avoid it, so an accelerator can add instructions here without clashing.' },
};

export function opcodeCell(opcode) {
  const row = bits(opcode, 6, 5);
  const col = bits(opcode, 4, 2);
  const low = bits(opcode, 1, 0);
  const name = low === 3 ? OPCODE_MAP[row][col] : 'compressed (16-bit)';
  const use = name.startsWith('custom') ? CELL_USE.custom : CELL_USE[name] ?? { text: '16-bit compressed instructions (C extension) have low bits other than 11.' };
  return { row, col, low, name, base: !!use.base, custom: !!use.custom, text: use.text };
}

export const opcodeOf = (row, col) => row * 32 + col * 4 + 3;

// ---------------------------------------------------------------------------------------------
// The instructions: format, opcode, funct3 and funct7 (manual, RV32I listing; mul from the M listing).
const OPC = { OP: 0b0110011, 'OP-IMM': 0b0010011, LOAD: 0b0000011, STORE: 0b0100011, BRANCH: 0b1100011, JAL: 0b1101111, JALR: 0b1100111, LUI: 0b0110111, AUIPC: 0b0010111, CUSTOM0: 0b0001011 };

export const INSTR = {
  add: { fmt: 'R', opcode: OPC.OP, funct3: 0, funct7: 0 },
  sub: { fmt: 'R', opcode: OPC.OP, funct3: 0, funct7: 0x20 },
  sll: { fmt: 'R', opcode: OPC.OP, funct3: 1, funct7: 0 },
  slt: { fmt: 'R', opcode: OPC.OP, funct3: 2, funct7: 0 },
  sltu: { fmt: 'R', opcode: OPC.OP, funct3: 3, funct7: 0 },
  xor: { fmt: 'R', opcode: OPC.OP, funct3: 4, funct7: 0 },
  srl: { fmt: 'R', opcode: OPC.OP, funct3: 5, funct7: 0 },
  sra: { fmt: 'R', opcode: OPC.OP, funct3: 5, funct7: 0x20 },
  or: { fmt: 'R', opcode: OPC.OP, funct3: 6, funct7: 0 },
  and: { fmt: 'R', opcode: OPC.OP, funct3: 7, funct7: 0 },
  mul: { fmt: 'R', opcode: OPC.OP, funct3: 0, funct7: 1, ext: 'M' },
  addi: { fmt: 'I', opcode: OPC['OP-IMM'], funct3: 0 },
  slti: { fmt: 'I', opcode: OPC['OP-IMM'], funct3: 2 },
  sltiu: { fmt: 'I', opcode: OPC['OP-IMM'], funct3: 3 },
  xori: { fmt: 'I', opcode: OPC['OP-IMM'], funct3: 4 },
  ori: { fmt: 'I', opcode: OPC['OP-IMM'], funct3: 6 },
  andi: { fmt: 'I', opcode: OPC['OP-IMM'], funct3: 7 },
  slli: { fmt: 'I', opcode: OPC['OP-IMM'], funct3: 1, funct7: 0, shift: true },
  srli: { fmt: 'I', opcode: OPC['OP-IMM'], funct3: 5, funct7: 0, shift: true },
  srai: { fmt: 'I', opcode: OPC['OP-IMM'], funct3: 5, funct7: 0x20, shift: true },
  lb: { fmt: 'I', opcode: OPC.LOAD, funct3: 0, mem: true },
  lh: { fmt: 'I', opcode: OPC.LOAD, funct3: 1, mem: true },
  lw: { fmt: 'I', opcode: OPC.LOAD, funct3: 2, mem: true },
  lbu: { fmt: 'I', opcode: OPC.LOAD, funct3: 4, mem: true },
  lhu: { fmt: 'I', opcode: OPC.LOAD, funct3: 5, mem: true },
  jalr: { fmt: 'I', opcode: OPC.JALR, funct3: 0, mem: true },
  sb: { fmt: 'S', opcode: OPC.STORE, funct3: 0 },
  sh: { fmt: 'S', opcode: OPC.STORE, funct3: 1 },
  sw: { fmt: 'S', opcode: OPC.STORE, funct3: 2 },
  beq: { fmt: 'B', opcode: OPC.BRANCH, funct3: 0 },
  bne: { fmt: 'B', opcode: OPC.BRANCH, funct3: 1 },
  blt: { fmt: 'B', opcode: OPC.BRANCH, funct3: 4 },
  bge: { fmt: 'B', opcode: OPC.BRANCH, funct3: 5 },
  bltu: { fmt: 'B', opcode: OPC.BRANCH, funct3: 6 },
  bgeu: { fmt: 'B', opcode: OPC.BRANCH, funct3: 7 },
  lui: { fmt: 'U', opcode: OPC.LUI },
  auipc: { fmt: 'U', opcode: OPC.AUIPC },
  jal: { fmt: 'J', opcode: OPC.JAL },
};

/** Builds a word from fields. For U, `imm` is the 20-bit upper value; for the rest, the signed immediate. */
export function encode(mnemonic, { rd = 0, rs1 = 0, rs2 = 0, imm = 0 } = {}) {
  const ins = INSTR[mnemonic];
  if (!ins) throw new Error(`unknown instruction ${mnemonic}`);
  const { fmt, opcode, funct3 = 0, funct7 = 0 } = ins;
  const reg = (r) => {
    if (!Number.isInteger(r) || r < 0 || r > 31) throw new Error(`bad register ${r}`);
    return r;
  };
  let w;
  switch (fmt) {
    case 'R':
      return u32(funct7 * 2 ** 25 + reg(rs2) * 2 ** 20 + reg(rs1) * 2 ** 15 + funct3 * 2 ** 12 + reg(rd) * 128 + opcode);
    case 'I':
      if (ins.shift) {
        if (!(imm >= 0 && imm <= 31)) throw new Error('shift amount must be 0..31');
        return u32(funct7 * 2 ** 25 + imm * 2 ** 20 + reg(rs1) * 2 ** 15 + funct3 * 2 ** 12 + reg(rd) * 128 + opcode);
      }
      if (!immFits('I', imm)) throw new Error(`immediate ${imm} does not fit in 12 bits`);
      return u32((u32(imm) % 4096) * 2 ** 20 + reg(rs1) * 2 ** 15 + funct3 * 2 ** 12 + reg(rd) * 128 + opcode);
    case 'S':
    case 'B':
      if (!immFits(fmt, imm)) throw new Error(`immediate ${imm} out of range for ${fmt}`);
      w = u32(reg(rs2) * 2 ** 20 + reg(rs1) * 2 ** 15 + funct3 * 2 ** 12 + opcode);
      return withImmediate(w, fmt, imm);
    case 'U':
      if (!immFits('U', imm)) throw new Error('upper immediate must be 0..0xfffff');
      return u32(imm * 4096 + reg(rd) * 128 + opcode);
    case 'J':
      if (!immFits('J', imm)) throw new Error(`immediate ${imm} out of range for J`);
      return withImmediate(u32(reg(rd) * 128 + opcode), 'J', imm);
    default:
      throw new Error('bad format');
  }
}

// ---------------------------------------------------------------------------------------------
// A small assembler for single lines: "addi x10, x0, 5", "lw a4, 0(a5)", "beq a0, zero, 16",
// "lui t0, 0x12345". Labels are not supported; branch and jump operands are byte offsets.

export function parseReg(s) {
  const t = s.trim();
  const m = t.match(/^x(\d{1,2})$/);
  if (m && Number(m[1]) <= 31) return Number(m[1]);
  if (t === 'fp') return 8;
  const i = ABI.indexOf(t);
  if (i >= 0) return i;
  throw new Error(`unknown register ${s}`);
}

function parseNum(s) {
  const t = s.trim();
  if (!/^-?(0x[0-9a-f]+|\d+)$/i.test(t)) throw new Error(`bad number ${s}`);
  return t.startsWith('-') ? -Number(t.slice(1)) : Number(t);
}

export function assemble(line) {
  const text = line.replace(/#.*/, '').trim();
  const sp = text.indexOf(' ');
  const mn = (sp < 0 ? text : text.slice(0, sp)).toLowerCase();
  const ops = sp < 0 ? [] : text.slice(sp + 1).split(',').map((s) => s.trim());
  const ins = INSTR[mn];
  if (!ins) throw new Error(`unknown instruction ${mn}`);
  const memOp = (s) => {
    const m = s.match(/^(-?[0-9a-fx]*)\((\w+)\)$/i);
    if (!m) throw new Error(`expected offset(register), got ${s}`);
    return { imm: m[1] === '' ? 0 : parseNum(m[1]), rs1: parseReg(m[2]) };
  };
  switch (ins.fmt) {
    case 'R':
      return encode(mn, { rd: parseReg(ops[0]), rs1: parseReg(ops[1]), rs2: parseReg(ops[2]) });
    case 'I':
      if (ins.mem) return encode(mn, { rd: parseReg(ops[0]), ...memOp(ops[1]) });
      return encode(mn, { rd: parseReg(ops[0]), rs1: parseReg(ops[1]), imm: parseNum(ops[2]) });
    case 'S':
      return encode(mn, { rs2: parseReg(ops[0]), ...memOp(ops[1]) });
    case 'B':
      return encode(mn, { rs1: parseReg(ops[0]), rs2: parseReg(ops[1]), imm: parseNum(ops[2]) });
    case 'U':
      return encode(mn, { rd: parseReg(ops[0]), imm: parseNum(ops[1]) });
    case 'J':
      return encode(mn, { rd: parseReg(ops[0]), imm: parseNum(ops[1]) });
    default:
      throw new Error('bad format');
  }
}

// ---------------------------------------------------------------------------------------------
// Decoding.
const BY_OPCODE = {};
for (const [mn, ins] of Object.entries(INSTR)) (BY_OPCODE[ins.opcode] ??= []).push({ mn, ...ins });

const GROUP_FORMAT = { LOAD: 'I', 'OP-IMM': 'I', JALR: 'I', STORE: 'S', OP: 'R', LUI: 'U', AUIPC: 'U', BRANCH: 'B', JAL: 'J' };

/**
 * Decodes a word: its opcode-map cell, format (null when not a decodable RV32I/M instruction), the
 * fields, the sign-extended immediate, the mnemonic and the assembly text with x-names and ABI names.
 */
export function decode(word) {
  const w = u32(word);
  const opcode = bits(w, 6, 0);
  const cell = opcodeCell(opcode);
  const rd = bits(w, 11, 7);
  const rs1 = bits(w, 19, 15);
  const rs2 = bits(w, 24, 20);
  const funct3 = bits(w, 14, 12);
  const funct7 = bits(w, 31, 25);
  const base = { word: w, opcode, cell, group: cell.name, rd, rs1, rs2, funct3, funct7 };
  const cands = BY_OPCODE[opcode] ?? [];
  const hit = cands.find((c) => {
    if ((c.funct3 ?? funct3) !== funct3) return false;
    if (c.fmt === 'R' || c.shift) return c.funct7 === funct7;
    return true;
  });
  if (!hit) {
    return { ...base, format: cell.custom ? 'R' : GROUP_FORMAT[cell.name] ?? null, valid: false, mnemonic: null, imm: null, asm: null, asmAbi: null };
  }
  const format = hit.fmt;
  const imm = hit.shift ? rs2 : format === 'R' ? null : immediate(w, format);
  const text = (n) => {
    switch (format) {
      case 'R':
        return `${hit.mn} ${n(rd)}, ${n(rs1)}, ${n(rs2)}`;
      case 'I':
        return hit.mem ? `${hit.mn} ${n(rd)}, ${imm}(${n(rs1)})` : `${hit.mn} ${n(rd)}, ${n(rs1)}, ${imm}`;
      case 'S':
        return `${hit.mn} ${n(rs2)}, ${imm}(${n(rs1)})`;
      case 'B':
        return `${hit.mn} ${n(rs1)}, ${n(rs2)}, ${imm}`;
      case 'U':
        return `${hit.mn} ${n(rd)}, 0x${bits(w, 31, 12).toString(16)}`;
      default:
        return `${hit.mn} ${n(rd)}, ${imm}`;
    }
  };
  return { ...base, format, valid: true, mnemonic: hit.mn, ext: hit.ext ?? 'I', imm, asm: text((r) => `x${r}`), asmAbi: text(abiName) };
}

// ---------------------------------------------------------------------------------------------
// A small simulator: state = { pc, regs: number[32] (unsigned), mem: Map<byteAddr, byte> }.

export function makeState({ pc = 0, regs = {}, words = {} } = {}) {
  const r = new Array(32).fill(0);
  for (const [k, v] of Object.entries(regs)) if (Number(k) !== 0) r[Number(k)] = u32(v);
  const mem = new Map();
  for (const [a, v] of Object.entries(words)) storeBytes(mem, Number(a), u32(v), 4);
  return { pc: u32(pc), regs: r, mem };
}

function storeBytes(mem, addr, value, n) {
  for (let i = 0; i < n; i++) mem.set(u32(addr + i), bits(value, 8 * i + 7, 8 * i)); // little-endian
}
function loadBytes(mem, addr, n) {
  let v = 0;
  for (let i = 0; i < n; i++) v += (mem.get(u32(addr + i)) ?? 0) * 2 ** (8 * i);
  return v;
}
export const loadWord = (state, addr) => loadBytes(state.mem, addr, 4);

/**
 * Executes one instruction (a word) and returns { state, wrote, store, taken, note }. `wrote` is
 * { reg, value } when a register really changed slot (never for x0), `dropped` is true when the
 * instruction targeted x0.
 */
export function step(state, word) {
  const d = decode(word);
  if (!d.valid) throw new Error(`cannot execute ${hex32(word)}`);
  const regs = state.regs.slice();
  const mem = new Map(state.mem);
  const r = (n) => (n === 0 ? 0 : regs[n]);
  const a = r(d.rs1);
  const b = r(d.rs2);
  const pc = state.pc;
  let next = u32(pc + 4);
  let result = null;
  let store = null;
  let taken = null;
  const m = d.mnemonic;
  switch (d.format) {
    case 'R':
      result = {
        add: a + b, sub: a - b, sll: a << (b & 31), slt: signed(a) < signed(b) ? 1 : 0, sltu: a < b ? 1 : 0,
        xor: a ^ b, srl: a >>> (b & 31), sra: signed(a) >> (b & 31), or: a | b, and: a & b,
        mul: Math.imul(a, b),
      }[m];
      break;
    case 'I':
      if (d.opcode === OPC.LOAD) {
        const addr = u32(a + d.imm);
        const n = { lb: 1, lbu: 1, lh: 2, lhu: 2, lw: 4 }[m];
        const raw = loadBytes(mem, addr, n);
        result = m === 'lb' || m === 'lh' ? sext(raw, 8 * n) : raw;
      } else if (m === 'jalr') {
        result = next;
        next = u32((a + d.imm) & ~1);
      } else {
        const i = d.imm;
        result = {
          addi: a + i, slti: signed(a) < i ? 1 : 0, sltiu: a < u32(i) ? 1 : 0, xori: a ^ i, ori: a | i, andi: a & i,
          slli: a << i, srli: a >>> i, srai: signed(a) >> i,
        }[m];
      }
      break;
    case 'S': {
      const addr = u32(a + d.imm);
      const n = { sb: 1, sh: 2, sw: 4 }[m];
      storeBytes(mem, addr, b, n);
      store = { addr, value: n === 4 ? b : bits(b, 8 * n - 1, 0), bytes: n };
      break;
    }
    case 'B':
      taken = {
        beq: a === b, bne: a !== b, blt: signed(a) < signed(b), bge: signed(a) >= signed(b), bltu: a < b, bgeu: a >= b,
      }[m];
      if (taken) next = u32(pc + d.imm);
      break;
    case 'U':
      result = m === 'lui' ? d.imm : pc + d.imm;
      break;
    case 'J':
      result = next;
      next = u32(pc + d.imm);
      break;
    default:
  }
  let wrote = null;
  let dropped = false;
  if (result !== null) {
    if (d.rd === 0) dropped = true;
    else {
      regs[d.rd] = u32(result);
      wrote = { reg: d.rd, value: u32(result) };
    }
  }
  return { state: { pc: next, regs, mem }, d, wrote, dropped, store, taken };
}

/**
 * Runs a program laid out from `base` (an array of words) until the pc reaches `stopPc` or leaves
 * the program. Returns the list of steps, each with the state before and after.
 */
export function run(words, start, { base = 0, stopPc = null, maxSteps = 1000 } = {}) {
  const trace = [];
  let s = start;
  for (let i = 0; i < maxSteps; i++) {
    if (stopPc !== null && s.pc === stopPc) break;
    const idx = (s.pc - base) / 4;
    if (!Number.isInteger(idx) || idx < 0 || idx >= words.length) break;
    const out = step(s, words[idx]);
    trace.push({ index: idx, pc: s.pc, before: s, ...out });
    s = out.state;
  }
  return trace;
}

// ---------------------------------------------------------------------------------------------
// The chapter's worked examples.

/** Lesson 1: a few instructions that show x0 and the register file. */
export const REG_PROGRAM = [
  { asm: 'addi a0, zero, 5', note: 'a0 = 0 + 5. x0 (zero) gives the 0.' },
  { asm: 'addi a1, a0, -1', note: 'a1 = a0 + (−1) = 4. There is no subtract-a-constant instruction; a negative constant does it.' },
  { asm: 'add t0, a0, a1', note: 't0 = a0 + a1 = 9.' },
  { asm: 'add zero, a0, a1', note: 'The result 9 is aimed at x0, so it is thrown away. x0 still reads 0.' },
  { asm: 'sub t1, zero, a0', note: 't1 = 0 − a0 = −5. Assemblers call this “neg t1, a0”.' },
].map((p) => ({ ...p, word: assemble(p.asm) }));

/** The encoding table of lesson 3 (and its fold). */
export const ENCODE_EXAMPLES = [
  'add x3, x1, x2',
  'sub x5, x6, x7',
  'addi x10, x0, 5',
  'addi x11, x10, -1',
  'srai x5, x6, 3',
  'lw x5, 8(x2)',
  'sw x5, 12(x2)',
  'beq x10, x0, 16',
  'lui x5, 0x12345',
  'jal x1, 2048',
  'mul x5, x6, x7',
];

/**
 * The compiler's sum_array loop (GCC, -O1 -march=rv32i -mabi=ilp32), at addresses 0 to 44, with the
 * labels .L3 = 20 and .L4 = 40 turned into byte offsets. `shown` is how the listing prints it.
 */
export const SUM_ARRAY = [
  { shown: 'blez  a1, .L4', asm: 'bge zero, a1, 40', note: 'if n ≤ 0, skip to the end (blez is bge with x0)' },
  { shown: 'mv    a5, a0', asm: 'addi a5, a0, 0', note: 'a5 = the pointer, starting at a[0]' },
  { shown: 'slli  a1, a1, 2', asm: 'slli a1, a1, 2', note: 'a1 = n × 4, the array size in bytes' },
  { shown: 'add   a3, a0, a1', asm: 'add a3, a0, a1', note: 'a3 = the end pointer, a + 4n' },
  { shown: 'li    a0, 0', asm: 'addi a0, zero, 0', note: 'sum = 0 (a0 will be the result)' },
  { shown: 'lw    a4, 0(a5)', asm: 'lw a4, 0(a5)', note: 'a4 = the number the pointer points at', label: '.L3' },
  { shown: 'add   a0, a0, a4', asm: 'add a0, a0, a4', note: 'sum += a4' },
  { shown: 'addi  a5, a5, 4', asm: 'addi a5, a5, 4', note: 'step the pointer 4 bytes, one int' },
  { shown: 'bne   a5, a3, .L3', asm: 'bne a5, a3, -12', note: 'not at the end yet? go back 12 bytes to .L3' },
  { shown: 'ret', asm: 'jalr zero, 0(ra)', note: 'return; the sum is in a0' },
  { shown: 'li    a0, 0', asm: 'addi a0, zero, 0', note: 'the n ≤ 0 case: sum = 0', label: '.L4' },
  { shown: 'ret', asm: 'jalr zero, 0(ra)', note: 'return' },
].map((p) => ({ ...p, word: assemble(p.asm) }));

/** Runs sum_array on an array placed at `addr`; returns to `retAddr`. */
export function runSumArray(values, { addr = 0x100, retAddr = 0x80 } = {}) {
  const words = {};
  values.forEach((v, i) => {
    words[addr + 4 * i] = u32(v);
  });
  const start = makeState({ pc: 0, regs: { 1: retAddr, 10: addr, 11: values.length }, words });
  return run(SUM_ARRAY.map((p) => p.word), start, { base: 0, stopPc: retAddr });
}

/**
 * Lesson 6: main calls f(20), f calls g. f is the compiler's output for `int f(int x) { return g(x) + 1; }`
 * with the call's offset filled in as a linker would. g is an illustrative stand-in that doubles x.
 */
export const CALL_PROGRAM = [
  { fn: 'main', asm: 'addi a0, zero, 20', note: 'main: x = 20 in a0, the first argument' },
  { fn: 'main', asm: 'jal ra, 8', shown: 'call f', note: 'main calls f: ra = the address after the call' },
  { fn: 'main', asm: 'jal zero, 0', shown: 'j .', note: 'main is done (a jump to itself)' },
  { fn: 'f', asm: 'addi sp, sp, -16', note: 'f reserves a 16-byte frame: sp moves down' },
  { fn: 'f', asm: 'sw ra, 12(sp)', note: 'save ra in the frame, because the next call overwrites it' },
  { fn: 'f', asm: 'auipc ra, 0', shown: 'call g (part 1)', note: 'ra = the address of this instruction' },
  { fn: 'f', asm: 'jalr ra, 24(ra)', shown: 'call g (part 2)', note: 'jump to g; ra = the address after this one' },
  { fn: 'f', asm: 'addi a0, a0, 1', note: 'g’s result is in a0; add 1' },
  { fn: 'f', asm: 'lw ra, 12(sp)', note: 'restore ra from the frame' },
  { fn: 'f', asm: 'addi sp, sp, 16', note: 'release the frame: sp back where it was' },
  { fn: 'f', asm: 'jalr zero, 0(ra)', shown: 'ret', note: 'return to main' },
  { fn: 'g', asm: 'slli a0, a0, 1', note: 'g (a stand-in): a0 = x × 2' },
  { fn: 'g', asm: 'jalr zero, 0(ra)', shown: 'ret', note: 'return to f' },
].map((p) => ({ ...p, word: assemble(p.asm) }));

export const CALL_START = { pc: 0, sp: 0x1000, ra: 0 };

export function runCall() {
  const start = makeState({ pc: CALL_START.pc, regs: { 2: CALL_START.sp, 1: CALL_START.ra } });
  return run(CALL_PROGRAM.map((p) => p.word), start, { base: 0, stopPc: 8 });
}

/** The same f as the compiler printed it, before linking (the call's offsets are still 0). */
export const F_UNLINKED = ['addi sp, sp, -16', 'sw ra, 12(sp)', 'auipc ra, 0', 'jalr ra, 0(ra)', 'addi a0, a0, 1', 'lw ra, 12(sp)', 'addi sp, sp, 16', 'jalr zero, 0(ra)'];

/**
 * An R-format word with any opcode, as an accelerator might define in custom-0 to custom-3. The
 * fields are only an example layout; a custom instruction may use its bits however it likes.
 */
export function encodeCustomR({ opcode = 0b0001011, funct7 = 0, rs2 = 0, rs1 = 0, funct3 = 0, rd = 0 }) {
  return u32(funct7 * 2 ** 25 + rs2 * 2 ** 20 + rs1 * 2 ** 15 + funct3 * 2 ** 12 + rd * 128 + opcode);
}

/** One worked example per opcode-map cell that has one (used by the opcode-map figure). */
export const CELL_EXAMPLE = {
  OP: 'add x3, x1, x2',
  'OP-IMM': 'addi x10, x0, 5',
  LOAD: 'lw x5, 8(x2)',
  STORE: 'sw x5, 12(x2)',
  BRANCH: 'beq x10, x0, 16',
  JAL: 'jal x1, 2048',
  JALR: 'jalr x0, 0(x1)',
  LUI: 'lui x5, 0x12345',
  AUIPC: 'auipc x1, 0',
};
