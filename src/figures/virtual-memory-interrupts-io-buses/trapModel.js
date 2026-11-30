// A trap into machine mode on a 64-bit RISC-V core (RISC-V privileged specification: mepc, mcause,
// mtval, mstatus.MIE, mtvec, mret). For the figure trap-timeline.
//
// The program and its register values are invented. The rules are the specification's:
// - an interrupt is taken between instructions; mepc holds the first instruction that has not run;
// - an exception is caused by one instruction; mepc holds that instruction, which runs again after mret;
// - mcause's top bit (bit 63 on a 64-bit core) is 1 for interrupts; the low bits are the code.

export const PROGRAM = [
  { addr: 0x10000, text: 'addi a0, a0, 1' },
  { addr: 0x10004, text: 'lw   t0, 0(a1)', access: 'load', target: 0x40123450 },
  { addr: 0x10008, text: 'add  t1, t1, t0' },
  { addr: 0x1000c, text: 'sw   t1, 0(a2)', access: 'store', target: 0x40124000 },
  { addr: 0x10010, text: 'addi a1, a1, 4' },
  { addr: 0x10014, text: 'addi a2, a2, 4' },
];
export const MTVEC = 0x80000000; // Direct mode: every trap starts here (invented address)

export const CAUSE = {
  timer: { interrupt: true, code: 7, name: 'machine timer interrupt' },
  load: { interrupt: false, code: 13, name: 'load page fault' },
  store: { interrupt: false, code: 15, name: 'store/AMO page fault' },
};

/** The value a 64-bit mcause register holds: interrupt flag in bit 63, code below. */
export function mcauseValue({ interrupt, code }, xlen = 64) {
  return (interrupt ? 1n << BigInt(xlen - 1) : 0n) | BigInt(code);
}

export const hex = (v) => `0x${BigInt(v).toString(16)}`;

/**
 * kind 'interrupt': a timer interrupt arrives while instruction `at` runs (0..PROGRAM.length - 2), so
 * that instruction finishes and the trap is taken before the next one.
 * kind 'exception': instruction `at` (a load or a store) touches an unmapped page and faults.
 * Returns the handler steps, the order in which rows run, and the trap registers. null if `at` cannot
 * cause that trap.
 */
export function trapRun(kind, at) {
  const n = PROGRAM.length;
  if (kind === 'interrupt') {
    if (at < 0 || at > n - 2) return null;
    const resume = at + 1;
    const cause = CAUSE.timer;
    return {
      kind,
      cause,
      mepc: PROGRAM[resume].addr,
      mcause: mcauseValue(cause),
      mtval: 0,
      resume,
      faulted: null,
      handler: ['Save the registers it will use', 'Handle the timer: set the next tick', 'Restore the registers', 'mret: return to mepc'],
      order: [
        ...PROGRAM.slice(0, resume).map((_, i) => ({ lane: 'program', row: i, status: 'ran' })),
        ...[0, 1, 2, 3].map((i) => ({ lane: 'handler', row: i })),
        ...PROGRAM.slice(resume).map((_, k) => ({ lane: 'program', row: resume + k, status: 'ran' })),
      ],
    };
  }
  const ins = PROGRAM[at];
  if (!ins || !ins.access) return null;
  const cause = CAUSE[ins.access];
  return {
    kind,
    cause,
    mepc: ins.addr,
    mcause: mcauseValue(cause),
    mtval: ins.target,
    resume: at,
    faulted: at,
    handler: ['Save the registers it will use', `Map the page: fill in its page-table entry`, 'Restore the registers', 'mret: return to mepc'],
    order: [
      ...PROGRAM.slice(0, at).map((_, i) => ({ lane: 'program', row: i, status: 'ran' })),
      { lane: 'program', row: at, status: 'faulted' },
      ...[0, 1, 2, 3].map((i) => ({ lane: 'handler', row: i })),
      ...PROGRAM.slice(at).map((_, k) => ({ lane: 'program', row: at + k, status: k === 0 ? 'rerun' : 'ran' })),
    ],
  };
}

/** Vectored mtvec: interrupts jump to base + 4 × cause code; exceptions go to the base. */
export function vectoredTarget(base, { interrupt, code }) {
  return interrupt ? base + 4 * code : base;
}
