// Cycle-by-cycle model of the five-stage in-order pipeline of the pipelining chapter.
// With forwarding (the default): EX/MEM and MEM/WB results go back to the ALU inputs, the register file
// is write-through (a register written in WB can be read by ID in the same cycle), and only a load
// followed at once by its use stalls, for one cycle (detected when the load is in EX and its consumer
// in ID). Without forwarding: an instruction waits in ID until every producer of its sources has
// reached WB, which costs 2 stall cycles for a producer right ahead and 1 for a producer two ahead.
// Branches and jumps resolve in EX with predict-not-taken: a taken one flushes IF and ID (2 cycles).

export const STAGES = ['IF', 'ID', 'EX', 'MEM', 'WB'];

const reg = (s) => {
  const m = /^x(\d+)$/.exec(s.trim());
  if (!m) throw new Error(`bad register ${s}`);
  return Number(m[1]);
};

/**
 * Parse one instruction of the small subset the figures use.
 * Returns { text, op, rd, rs1, rs2, uses: [regs actually read], writes, isLoad, isControl }.
 */
export function parse(text) {
  const t = text.trim();
  const [op, rest = ''] = t.split(/\s+(.*)/);
  const a = rest.split(',').map((s) => s.trim());
  const base = { text: t, op, rd: 0, rs1: 0, rs2: 0, uses: [], writes: false, isLoad: false, isControl: false };
  const mem = (s) => {
    const m = /^(-?\w+)\((x\d+)\)$/.exec(s);
    if (!m) throw new Error(`bad address ${s}`);
    return reg(m[2]);
  };
  switch (op) {
    case 'add': case 'sub': case 'and': case 'or': case 'xor': case 'sll': case 'srl': case 'sra': case 'slt': case 'sltu':
      return { ...base, rd: reg(a[0]), rs1: reg(a[1]), rs2: reg(a[2]), uses: [reg(a[1]), reg(a[2])], writes: true };
    case 'addi': case 'andi': case 'ori': case 'xori': case 'slli': case 'srli': case 'srai': case 'slti': case 'sltiu':
      return { ...base, rd: reg(a[0]), rs1: reg(a[1]), uses: [reg(a[1])], writes: true };
    case 'lw':
      return { ...base, rd: reg(a[0]), rs1: mem(a[1]), uses: [mem(a[1])], writes: true, isLoad: true };
    case 'sw':
      return { ...base, rs2: reg(a[0]), rs1: mem(a[1]), uses: [mem(a[1]), reg(a[0])] };
    case 'beq': case 'bne': case 'blt': case 'bge': case 'bltu': case 'bgeu':
      return { ...base, rs1: reg(a[0]), rs2: reg(a[1]), uses: [reg(a[0]), reg(a[1])], isControl: true };
    case 'lui': case 'auipc':
      return { ...base, rd: reg(a[0]), writes: true };
    case 'jal':
      return { ...base, rd: reg(a[0]), writes: true, isControl: true };
    case 'jalr':
      return { ...base, rd: reg(a[0]), rs1: mem(a[1]), uses: [mem(a[1])], writes: true, isControl: true };
    default:
      throw new Error(`unsupported instruction ${t}`);
  }
}

const writesReg = (inst, r) => inst && inst.writes && inst.rd !== 0 && inst.rd === r;

/**
 * Simulate a dynamic instruction trace. Each trace entry is a string or { text, taken, wrongPath }:
 * `taken` marks a branch that is taken (jumps are always taken); `wrongPath` optionally names the
 * instructions fetched after it and then flushed, for display.
 *
 * Returns {
 *   rows: [{ index, inst, cells: { [cycle]: { stage, held } }, last }],
 *   wrong: [{ text, cells: { [cycle]: { stage } }, flushedAt }],
 *   bubbles: [{ cells: { [cycle]: stage } }],
 *   stalls: [{ cycle, producer, consumer }],   // cycle = the cycle the consumer is held in ID
 *   forwards: [{ consumer, producer, reg, kind: 'EX/MEM' | 'MEM/WB' | 'RF write-through', cycle }],
 *   occupancy: { [cycle]: { IF, ID, EX, MEM, WB } }, // each { kind: 'inst'|'bubble'|'wrong', index }
 *   cycles,
 * }
 */
export function simulate(trace, { forwarding = true } = {}) {
  const insts = trace.map((e, index) => {
    const o = typeof e === 'string' ? { text: e } : e;
    const inst = parse(o.text);
    const taken = inst.op === 'jal' || inst.op === 'jalr' || !!o.taken;
    return { ...inst, index, taken, wrongPathTexts: o.wrongPath ?? [] };
  });
  const rows = insts.map((inst, index) => ({ index, inst, cells: {}, last: 0 }));
  const wrong = [];
  const bubbles = [];
  const stalls = [];
  const occupancy = {};

  let fetchPtr = 0;
  let wrongOwner = null; // the taken control instruction whose shadow is being fetched
  let wrongCount = 0;

  const fetch = () => {
    if (wrongOwner) {
      const text = wrongOwner.wrongPathTexts[wrongCount] ?? '(wrong path)';
      wrongCount += 1;
      const w = { text, cells: {}, flushedAt: null };
      wrong.push(w);
      return { kind: 'wrong', index: wrong.length - 1 };
    }
    if (fetchPtr >= insts.length) return null;
    const inst = insts[fetchPtr++];
    if (inst.isControl && inst.taken) {
      wrongOwner = inst;
      wrongCount = 0;
    }
    return { kind: 'inst', index: inst.index };
  };

  let st = { IF: fetch(), ID: null, EX: null, MEM: null, WB: null };
  let cycle = 1;
  const instOf = (slot) => (slot && slot.kind === 'inst' ? insts[slot.index] : null);

  for (; cycle < 10000; cycle++) {
    if (!STAGES.some((s) => st[s])) break;
    occupancy[cycle] = { ...st };
    for (const s of STAGES) {
      const slot = st[s];
      if (!slot) continue;
      if (slot.kind === 'inst') {
        const row = rows[slot.index];
        const prev = row.cells[cycle - 1];
        row.cells[cycle] = { stage: s, held: !!prev && prev.stage === s };
        row.last = cycle;
      } else if (slot.kind === 'wrong') {
        wrong[slot.index].cells[cycle] = { stage: s };
      } else if (slot.kind === 'bubble') {
        bubbles[slot.index].cells[cycle] = s;
      }
    }

    // Decide the transition to the next cycle.
    const ex = instOf(st.EX);
    const id = instOf(st.ID);
    const mem = instOf(st.MEM);
    let stallReg = null;
    if (id) {
      if (forwarding) stallReg = ex && ex.isLoad ? id.uses.find((r) => writesReg(ex, r)) ?? null : null;
      else stallReg = id.uses.find((r) => writesReg(ex, r) || writesReg(mem, r)) ?? null;
    }
    const stall = stallReg !== null;
    const redirect = !!(ex && ex.isControl && ex.taken);

    const newBubble = () => {
      bubbles.push({ cells: {} });
      return { kind: 'bubble', index: bubbles.length - 1 };
    };
    const next = { WB: st.MEM, MEM: st.EX, EX: null, ID: null, IF: null };
    if (redirect) {
      for (const s of ['IF', 'ID']) {
        if (st[s] && st[s].kind === 'wrong') wrong[st[s].index].flushedAt = cycle + 1;
      }
      next.EX = st.ID ? newBubble() : null;
      next.ID = null;
      wrongOwner = null;
      next.IF = fetch();
    } else if (stall) {
      const producer = writesReg(ex, stallReg) ? ex : mem;
      stalls.push({ cycle: cycle + 1, producer: producer.index, consumer: id.index, reg: stallReg });
      next.EX = newBubble();
      next.ID = st.ID;
      next.IF = st.IF;
    } else {
      next.EX = st.ID;
      next.ID = st.IF;
      next.IF = fetch();
    }
    st = next;
  }
  const cycles = cycle - 1;

  // Where does each source operand come from? Read at the last ID cycle, used at the EX cycle.
  const forwards = [];
  for (const row of rows) {
    const { inst } = row;
    const exCycle = Number(Object.keys(row.cells).find((c) => row.cells[c].stage === 'EX'));
    const idCycles = Object.keys(row.cells).filter((c) => row.cells[c].stage === 'ID').map(Number);
    const lastId = Math.max(...idCycles);
    for (const r of new Set(inst.uses)) {
      if (r === 0) continue;
      const occ = occupancy[exCycle];
      const mem = instOf(occ.MEM);
      const wb = instOf(occ.WB);
      const idOcc = occupancy[lastId];
      const wbAtId = instOf(idOcc.WB);
      if (forwarding && writesReg(mem, r)) forwards.push({ consumer: row.index, producer: mem.index, reg: r, kind: 'EX/MEM', cycle: exCycle });
      else if (forwarding && writesReg(wb, r)) forwards.push({ consumer: row.index, producer: wb.index, reg: r, kind: 'MEM/WB', cycle: exCycle });
      else if (writesReg(wbAtId, r)) forwards.push({ consumer: row.index, producer: wbAtId.index, reg: r, kind: 'RF write-through', cycle: lastId });
    }
  }

  return { rows, wrong, bubbles, stalls, forwards, occupancy, cycles };
}

/** Render a row as the chapter prints it: { 1: 'IF', 2: 'ID', 4: 'ID*', ... }. */
export function rowText(row) {
  const out = {};
  for (const [c, cell] of Object.entries(row.cells)) out[c] = cell.stage + (cell.held ? '*' : '');
  return out;
}

/**
 * Register dependences between instructions of a straight-line program (indexes in program order):
 * RAW (j reads what i wrote), WAR and WAW. Only the nearest writer counts for RAW.
 */
export function dependences(program) {
  const insts = program.map((t) => (typeof t === 'string' ? parse(t) : t));
  const deps = [];
  for (let j = 0; j < insts.length; j++) {
    for (let i = j - 1; i >= 0; i--) {
      const a = insts[i];
      const b = insts[j];
      for (const r of new Set(b.uses)) {
        if (r !== 0 && writesReg(a, r) && !insts.slice(i + 1, j).some((m) => writesReg(m, r))) deps.push({ from: i, to: j, reg: r, kind: 'RAW' });
      }
      if (b.writes && b.rd !== 0 && a.uses.includes(b.rd)) deps.push({ from: i, to: j, reg: b.rd, kind: 'WAR' });
      if (b.writes && b.rd !== 0 && writesReg(a, b.rd)) deps.push({ from: i, to: j, reg: b.rd, kind: 'WAW' });
    }
  }
  return deps;
}

/** Dependences of `program` broken by running it in `order` (an array of original indexes). */
export function brokenDependences(program, order) {
  const pos = new Map(order.map((orig, k) => [orig, k]));
  return dependences(program).filter((d) => pos.get(d.from) > pos.get(d.to));
}

/** "4 instructions + 4 fill + 1 stall = 9 cycles" for a straight-line run. */
export function countLine(result) {
  const n = result.rows.length;
  const s = result.stalls.length;
  const taken = result.rows.filter((r) => r.inst.isControl && r.inst.taken).length;
  const parts = [`${n} instruction${n === 1 ? '' : 's'}`, '4 fill'];
  if (s) parts.push(`${s} stall${s === 1 ? '' : 's'}`);
  if (taken) parts.push(`${2 * taken} flush`);
  return `${parts.join(' + ')} = ${result.cycles} cycles`;
}

/** One plain sentence per stage saying what the pipeline holds in `cycle`. */
export function describeCycle(result, cycle) {
  const occ = result.occupancy[cycle];
  if (!occ) return `Cycle ${cycle}: the pipeline is empty.`;
  const name = (slot) => {
    if (!slot) return 'empty';
    if (slot.kind === 'bubble') return 'a bubble (nothing)';
    if (slot.kind === 'wrong') return `${result.wrong[slot.index].text} (wrong path)`;
    return result.rows[slot.index].inst.text;
  };
  const stall = result.stalls.find((s) => s.cycle === cycle);
  const parts = STAGES.map((s) => {
    const slot = occ[s];
    let extra = '';
    if (slot && slot.kind === 'inst') {
      const cell = result.rows[slot.index].cells[cycle];
      if (cell.held) extra = ' (held)';
    }
    return `${s}: ${name(slot)}${extra}`;
  });
  let why = '';
  if (stall) {
    const p = result.rows[stall.producer].inst;
    const c = result.rows[stall.consumer].inst;
    const where = STAGES.find((sg) => occ[sg] && occ[sg].kind === 'inst' && occ[sg].index === stall.producer);
    if (p.isLoad && where === 'MEM') why = ` The ${c.op} waits in ID: the ${p.op} is in MEM and x${stall.reg} only comes out of memory at the end of this cycle.`;
    else if (where === 'WB') why = ` The ${c.op} is still in ID: it reads x${stall.reg} in this cycle, as the ${p.op} writes it back.`;
    else why = ` The ${c.op} waits in ID: the ${p.op} is in ${where} and has not written x${stall.reg} back yet.`;
  }
  const fw = result.forwards.filter((f) => f.cycle === cycle);
  const fwText = fw
    .map((f) => {
      const via = f.kind === 'RF write-through' ? 'through the register file, written and read in the same cycle' : `forwarded from ${f.kind}`;
      return ` ${result.rows[f.consumer].inst.op} gets x${f.reg} from ${result.rows[f.producer].inst.op}, ${via}.`;
    })
    .join('');
  return `Cycle ${cycle}. ${parts.join('; ')}.${why}${fwText}`;
}
