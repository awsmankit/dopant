// Model of the EX-stage forwarding unit from the pipelining chapter, plus a tiny three-instruction
// program so the figure can show real values on the wires.
//
// Three instructions are in flight: the oldest in WB, the next in MEM, the youngest in EX. The EX
// instruction read its registers in ID one cycle ago, before either older instruction had written
// back, so the values in ID/EX are stale whenever an older instruction writes one of its sources.

export const INITIAL_REGS = { 0: 0, 1: 10, 2: 20, 3: 3, 4: 40, 5: 5, 6: 6, 7: 70 };
export const MEMORY = { WB: 100, MEM: 200 }; // the word each slot's lw would load

export const OPS = ['add', 'lw', 'sw'];
export const REG_CHOICES = [1, 4, 5, 0];

/** Text of the instruction in a slot ('WB' or 'MEM'). */
export function slotText(slot, { op, rd }) {
  const srcs = slot === 'WB' ? [2, 3] : [5, 6];
  if (op === 'add') return `add x${rd}, x${srcs[0]}, x${srcs[1]}`;
  if (op === 'lw') return `lw x${rd}, ${slot === 'WB' ? 0 : 4}(x2)`;
  return `sw x${srcs[0]}, 8(x2)`;
}

export const exText = ({ rs1, rs2 }) => `add x7, x${rs1}, x${rs2}`;

const writes = (inst) => inst.op !== 'sw';

/** Execute one older instruction architecturally. Returns { value, regWrite, rd, aluResult }. */
function run(slot, inst, regs) {
  const srcs = slot === 'WB' ? [2, 3] : [5, 6];
  if (inst.op === 'add') {
    const v = (regs[srcs[0]] + regs[srcs[1]]) | 0;
    return { value: v, aluResult: v, regWrite: true, rd: inst.rd };
  }
  if (inst.op === 'lw') {
    const addr = regs[2] + (slot === 'WB' ? 0 : 4);
    return { value: MEMORY[slot], aluResult: addr, regWrite: true, rd: inst.rd };
  }
  return { value: null, aluResult: regs[2] + 8, regWrite: false, rd: 0 };
}

/** The forwarding unit, written exactly like the chapter's Verilog. */
export function forwardSelect(exRs, mem, wb) {
  if (mem.regWrite && mem.rd !== 0 && mem.rd === exRs) return 1;
  if (wb.regWrite && wb.rd !== 0 && wb.rd === exRs) return 2;
  return 0;
}

/** Each comparison the hardware makes for one operand, for display. */
export function comparisons(exRs, mem, wb) {
  return [
    { from: 'MEM', regWrite: mem.regWrite, rd: mem.rd, rs: exRs, nonZero: mem.rd !== 0, equal: mem.rd === exRs, match: mem.regWrite && mem.rd !== 0 && mem.rd === exRs },
    { from: 'WB', regWrite: wb.regWrite, rd: wb.rd, rs: exRs, nonZero: wb.rd !== 0, equal: wb.rd === exRs, match: wb.regWrite && wb.rd !== 0 && wb.rd === exRs },
  ];
}

/**
 * Evaluate the whole snapshot. `state` = { wb: { op, rd }, mem: { op, rd }, ex: { rs1, rs2 } }.
 * Returns the pipeline-register contents, both selects, the three candidate values per operand, the
 * chosen ALU inputs, the architecturally correct inputs and whether forwarding got them right.
 */
export function evaluate(state) {
  const regs0 = { ...INITIAL_REGS };
  const wbRun = run('WB', state.wb, regs0);
  const regs1 = { ...regs0 };
  if (wbRun.regWrite && wbRun.rd !== 0) regs1[wbRun.rd] = wbRun.value;
  const memRun = run('MEM', state.mem, regs1);
  const regs2 = { ...regs1 };
  if (memRun.regWrite && memRun.rd !== 0) regs2[memRun.rd] = memRun.value;

  const memBus = memRun.aluResult; // EX/MEM holds the ALU result (for a load: the address)
  const wbBus = wbRun.value; // the value being written back (loaded data or ALU result)
  const memSig = { regWrite: writes(state.mem), rd: writes(state.mem) ? state.mem.rd : 0 };
  const wbSig = { regWrite: writes(state.wb), rd: writes(state.wb) ? state.wb.rd : 0 };

  const operand = (rs) => {
    const sel = forwardSelect(rs, memSig, wbSig);
    const candidates = [regs0[rs], memBus, wbBus];
    const value = candidates[sel];
    const correct = regs2[rs];
    return { rs, sel, candidates, value, correct, stale: regs0[rs], cmp: comparisons(rs, memSig, wbSig) };
  };
  const a = operand(state.ex.rs1);
  const b = operand(state.ex.rs2);
  // A load one ahead cannot be forwarded: its data does not exist yet, so the hazard unit stalls first.
  const loadUse = state.mem.op === 'lw' && state.mem.rd !== 0 && (state.mem.rd === state.ex.rs1 || state.mem.rd === state.ex.rs2);
  return {
    mem: memSig,
    wb: wbSig,
    memBus,
    wbBus,
    a,
    b,
    alu: (a.value + b.value) | 0,
    correctAlu: (a.correct + b.correct) | 0,
    loadUse,
    ok: !loadUse && a.value === a.correct && b.value === b.correct,
  };
}
