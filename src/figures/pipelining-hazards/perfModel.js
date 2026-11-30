// Timing and CPI arithmetic for the pipelining chapter. Every number the figures print comes from here.
//
// Element delays are Harris and Harris's illustrative values (RISC-V edition, Chapter 7 slides), the
// same ones the datapath chapter uses for its 840 ps single-cycle clock. How they are split into five
// stages is this chapter's own model, not a measurement of any real processor.

export const SINGLE_CYCLE_PS = 840; // the datapath chapter's lw path: 40 + 2×200 + 70 + 100 + 120 + 2×25 + 60
export const CLK_TO_Q_PS = 40;
export const SETUP_PS = 50;
export const REG_OVERHEAD_PS = CLK_TO_Q_PS + SETUP_PS; // 90 ps paid by every stage

export const STAGES = [
  {
    id: 'IF',
    name: 'Fetch',
    ps: 200,
    delay: 'instruction memory 200 ps',
    work: 'Read the instruction at the PC (program counter) and work out PC + 4.',
    control: [],
  },
  {
    id: 'ID',
    name: 'Decode',
    ps: 100,
    delay: 'register read 100 ps (the 70 ps decoder runs alongside)',
    work: 'Decode the instruction, read its two source registers, build the immediate.',
    control: [],
  },
  {
    id: 'EX',
    name: 'Execute',
    ps: 170,
    delay: 'forwarding mux 25 + ALU-input mux 25 + ALU 120 ps',
    work: 'The ALU (arithmetic logic unit) adds, compares or works out a memory address; branches are decided here.',
    control: ['alu_op', 'b_sel'],
  },
  {
    id: 'MEM',
    name: 'Memory',
    ps: 200,
    delay: 'data memory 200 ps',
    work: 'A load reads data memory; a store writes it. Other instructions pass through.',
    control: ['mem_write'],
  },
  {
    id: 'WB',
    name: 'Write back',
    ps: 25,
    delay: 'result mux 25 ps, then the register write',
    work: 'Write the result into the destination register.',
    control: ['reg_write', 'result_sel'],
  },
];

/** Clock period of a pipeline: the slowest stage plus the register overhead. 290 ps here. */
export function clockPeriod(stages = STAGES) {
  return Math.max(...stages.map((s) => s.ps)) + REG_OVERHEAD_PS;
}

/** Time for n instructions with no hazards: n + (stages − 1) cycles. */
export function pipelinedTime(n, tc = clockPeriod(), depth = STAGES.length) {
  return n === 0 ? 0 : (n + depth - 1) * tc;
}

export function singleCycleTime(n) {
  return n * SINGLE_CYCLE_PS;
}

/** Speedup of the pipeline over the single-cycle design for n instructions with no hazards. */
export function speedup(n) {
  return singleCycleTime(n) / pipelinedTime(n);
}

/** How many of `n` instructions have finished by time t (ps), on each design. */
export function finishedBy(t, n) {
  const tc = clockPeriod();
  const latency = STAGES.length * tc;
  const single = Math.min(n, Math.floor(t / SINGLE_CYCLE_PS + 1e-9));
  const pipe = t + 1e-9 < latency ? 0 : Math.min(n, Math.floor((t - latency) / tc + 1e-9) + 1);
  return { single, pipe };
}

/** The assumed instruction mix of the chapter's CPI example (not measured from any program). */
export const MIX = { loads: 0.2, stores: 0.1, alu: 0.5, branches: 0.2 };
export const CPI_DEFAULTS = { loadUse: 0.4, taken: 0.6, policy: 'predict' };

/**
 * CPI = 1 + stall and flush cycles per instruction.
 * loadUse: share of loads followed at once by a dependent instruction (1 stall each).
 * taken: share of branches taken. policy 'predict' (predict not taken: a taken branch costs 2) or
 * 'stall' (every branch waits 2 cycles for its outcome).
 */
export function cpiBreakdown({ loadUse, taken, policy }, mix = MIX) {
  const loadTerm = mix.loads * loadUse * 1;
  const branchTerm = policy === 'stall' ? mix.branches * 2 : mix.branches * taken * 2;
  const cpi = 1 + loadTerm + branchTerm;
  const tc = clockPeriod();
  return { base: 1, loadTerm, branchTerm, cpi, tc, timePerInst: cpi * tc, speedup: SINGLE_CYCLE_PS / (cpi * tc) };
}

/**
 * The chapter's toy model of pipeline depth: 700 ps of logic split evenly over n stages plus 90 ps
 * overhead; a taken branch loses round(0.6 n) − 1 cycles; 20 % branches, 60 % taken; load-use ignored.
 */
export const DEPTH = { logicPs: 700, resolveAt: 0.6, branches: 0.2, taken: 0.6, maxStages: 30 };

export function depthPoint(n, d = DEPTH) {
  const tc = d.logicPs / n + REG_OVERHEAD_PS;
  const penalty = Math.round(d.resolveAt * n) - 1;
  const cpi = 1 + d.branches * d.taken * penalty;
  return { n, tc, penalty, cpi, timePerInst: tc * cpi };
}

export function depthCurve(d = DEPTH) {
  return Array.from({ length: d.maxStages }, (_, i) => depthPoint(i + 1, d));
}

export function bestDepth(d = DEPTH) {
  return depthCurve(d).reduce((a, b) => (b.timePerInst < a.timePerInst ? b : a));
}
