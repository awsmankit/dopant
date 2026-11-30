// Sv39 address translation (RISC-V privileged specification, section 12.3.2 / 12.4), as used in the
// chapter "Virtual memory, interrupts, I/O and buses". BigInt internally, because Sv39 addresses do
// not fit JavaScript's 32-bit bitwise operators.

export const PAGE = 4096n;
export const PTESIZE = 8n;
export const FLAG_BITS = ['V', 'R', 'W', 'X', 'U', 'G', 'A', 'D'];

const big = (v) => BigInt(v);
export const hex = (v, pad = 0) => `0x${big(v).toString(16).padStart(pad, '0')}`;

/** VPN[2], VPN[1], VPN[0] (9 bits each) and the 12-bit offset of a 39-bit virtual address. */
export function splitVa(va) {
  const v = big(va);
  return {
    vpn: [(v >> 12n) & 511n, (v >> 21n) & 511n, (v >> 30n) & 511n].map(Number), // vpn[i] for level i
    offset: Number(v & 4095n),
  };
}

export function joinVa(vpn2, vpn1, vpn0, offset) {
  return (big(vpn2) << 30n) | (big(vpn1) << 21n) | (big(vpn0) << 12n) | big(offset);
}

export function makePte(ppn, flags) {
  let f = 0n;
  FLAG_BITS.forEach((name, i) => {
    if (flags.includes(name)) f |= 1n << BigInt(i);
  });
  return (big(ppn) << 10n) | f;
}

export function decodePte(pte) {
  const p = big(pte);
  const flags = {};
  FLAG_BITS.forEach((name, i) => {
    flags[name] = Number((p >> BigInt(i)) & 1n);
  });
  const ppn = (p >> 10n) & ((1n << 44n) - 1n);
  const kind = !flags.V || (flags.W && !flags.R) ? 'invalid' : flags.R || flags.X ? 'leaf' : 'pointer';
  return { ppn, flags, kind };
}

/**
 * Walk the tables for `va`. `mem` maps physical addresses (BigInt) to PTE values (BigInt); missing
 * addresses read as 0 (V = 0). Returns { steps, pa, fault }.
 */
export function walk(va, mem, satpPpn, { userMode = true, access = 'load' } = {}) {
  const { vpn, offset } = splitVa(va);
  const steps = [];
  let table = big(satpPpn) * PAGE;
  const cause = { load: 13, store: 15, fetch: 12 }[access];
  for (let i = 2; i >= 0; i--) {
    const pteAddr = table + big(vpn[i]) * PTESIZE;
    const pte = mem.get(pteAddr) ?? 0n;
    const d = decodePte(pte);
    const step = { level: i, table, index: vpn[i], pteAddr, pte, ...d };
    steps.push(step);
    if (d.kind === 'invalid') return { steps, fault: { cause, level: i, reason: 'V = 0: nothing is mapped here' } };
    if (d.kind === 'leaf') {
      const perm = { load: 'R', store: 'W', fetch: 'X' }[access];
      if (userMode && !d.flags.U) return { steps, fault: { cause, level: i, reason: 'U = 0: a user program may not touch this page' } };
      if (!d.flags[perm]) return { steps, fault: { cause, level: i, reason: `${perm} = 0: access not permitted` } };
      // superpage: lower VPN fields are copied into the physical address
      let ppn = d.ppn;
      if (i > 0) {
        const mask = (1n << BigInt(9 * i)) - 1n;
        if (ppn & mask) return { steps, fault: { cause, level: i, reason: 'misaligned superpage' } };
        for (let j = i - 1; j >= 0; j--) ppn |= big(vpn[j]) << BigInt(9 * j);
      }
      return { steps, pa: ppn * PAGE + big(offset), ppn };
    }
    if (i === 0) return { steps, fault: { cause, level: 0, reason: 'pointer at the last level' } };
    table = d.ppn * PAGE;
  }
  return { steps };
}

// The chapter's example process: root at PPN 0x80001 (satp), three regions (code near 0x10000, a heap
// at 0x40123456, a stack near 0x3fffffe000), seven tables. Only the heap walk's numbers are printed in
// the chapter; the code and stack tables are invented here in the same style.
export const SATP_PPN = 0x80001;
export const EXAMPLE_VA = 0x40123456n;

export function exampleMemory() {
  const mem = new Map();
  const put = (tablePpn, index, pte) => mem.set(big(tablePpn) * PAGE + big(index) * PTESIZE, pte);
  const ptr = (ppn) => makePte(ppn, ['V']);
  const data = (ppn) => makePte(ppn, ['V', 'R', 'W', 'U', 'A', 'D']);
  const code = (ppn) => makePte(ppn, ['V', 'R', 'X', 'U', 'A']);
  // heap: VPN[2] = 1 -> L1 table 0x80002 -> VPN[1] = 0 -> L0 table 0x80003 -> pages 0x80120..0x80127
  put(0x80001, 1, ptr(0x80002));
  put(0x80002, 0, ptr(0x80003));
  for (let k = 0; k < 8; k++) put(0x80003, 0x120 + k, data(0x80120 + k));
  // code: VPN[2] = 0 -> 0x80004 -> VPN[1] = 0 -> 0x80005 -> pages for VPN[0] = 16..19 (0x10000..0x13fff)
  put(0x80001, 0, ptr(0x80004));
  put(0x80004, 0, ptr(0x80005));
  for (let k = 0; k < 4; k++) put(0x80005, 16 + k, code(0x80200 + k));
  // stack: VPN[2] = 255 -> 0x80006 -> VPN[1] = 511 -> 0x80007 -> pages for VPN[0] = 504..511
  put(0x80001, 255, ptr(0x80006));
  put(0x80006, 511, ptr(0x80007));
  for (let k = 0; k < 8; k++) put(0x80007, 504 + k, data(0x80300 + k));
  return mem;
}

/** Valid entry indexes of the table at physical page `tablePpn` (for drawing). */
export function validIndexes(mem, tablePpn) {
  const out = [];
  for (const [addr, pte] of mem) {
    if (addr / PAGE === big(tablePpn) && decodePte(pte).flags.V) out.push(Number((addr % PAGE) / PTESIZE));
  }
  return out.sort((a, b) => a - b);
}

export function tableCount(mem) {
  return new Set([...mem.keys()].map((a) => a / PAGE)).size;
}
