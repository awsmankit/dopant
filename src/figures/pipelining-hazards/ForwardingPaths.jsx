import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { Mux } from './parts.jsx';
import { useWidth } from './chartUtils.js';
import { evaluate, slotText, exText, OPS, REG_CHOICES } from './forwardingModel.js';

// The EX stage with its two forwarding multiplexers. Three instructions are in flight; the learner
// clicks the registers (and the opcodes) of the instructions in EX, MEM and WB, and the forwarding
// unit's comparisons, the mux selects and the active loop-back wire update with real values.

const DEFAULT = { wb: { op: 'add', rd: 1 }, mem: { op: 'add', rd: 4 }, ex: { rs1: 1, rs2: 4 } };
const SEL_NAME = ['register value from ID/EX', 'EX/MEM result (one instruction ahead)', 'MEM/WB result (two instructions ahead)'];
const SEL_SHORT = ['ID/EX', 'EX/MEM', 'MEM/WB'];
const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];

function Token({ x, y, w, h = 24, text, label, onClick, fs = 13 }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      className="fk-drag"
      style={{ cursor: 'pointer' }}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <rect x={x} y={y} width={w} height={h} rx={5} fill="#fff3df" stroke={ui.accent} strokeWidth="1.6" />
      <text x={x + w / 2} y={y + h / 2 + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.link} style={{ fontFamily: 'var(--mono)' }}>
        {text}
      </text>
      <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx={7} fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
    </g>
  );
}

/** One instruction card with clickable fields. `fields` is a list of strings and token specs. */
function Card({ x, y, w, stage, parts, fs, active }) {
  const cw = fs * 0.632; // advance of the site's monospace font (Atkinson Hyperlegible Mono)
  const h = fs * 2 + 18;
  const widthOf = (p) => (typeof p === 'string' ? p.length * cw : p.text.length * cw + 13);
  const xs = parts.map((_, i) => x + 10 + parts.slice(0, i).reduce((acc, p) => acc + widthOf(p), 0));
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} fill="#fffaf0" stroke={active ? ui.ink : '#dfc59a'} strokeWidth={active ? 1.8 : 1.3} />
      <text x={x + 10} y={y + fs + 4} fontSize={fs - 2} fontWeight="700" fill={ui.ink2}>
        {stage}
      </text>
      {parts.map((p, i) => {
        const ty = y + fs + 10;
        if (typeof p === 'string') {
          return (
            <text key={i} x={xs[i]} y={ty + fs} fontSize={fs} fill={ui.ink} style={{ whiteSpace: 'pre', fontFamily: 'var(--mono)' }}>
              {p}
            </text>
          );
        }
        return <Token key={i} x={xs[i]} y={ty - 2} w={p.text.length * cw + 10} h={fs + 10} fs={fs} text={p.text} label={p.label} onClick={p.onClick} />;
      })}
    </g>
  );
}

export default function ForwardingPaths() {
  const [wrapRef, width] = useWidth(800);
  const [s, setS] = useState(DEFAULT);
  const r = evaluate(s);
  const narrow = width < 560;

  const set = (slot, key, v) => setS({ ...s, [slot]: { ...s[slot], [key]: v } });

  // Card contents with clickable fields.
  const olderParts = (slot) => {
    const inst = s[slot];
    const name = slot === 'wb' ? 'WB' : 'MEM';
    const opTok = { text: inst.op, label: `Opcode of the instruction in ${name}: ${inst.op}. Click to change.`, onClick: () => set(slot, 'op', next(OPS, inst.op)) };
    const rdTok = { text: `x${inst.rd}`, label: `Destination register of the instruction in ${name}: x${inst.rd}. Click to change.`, onClick: () => set(slot, 'rd', next(REG_CHOICES, inst.rd)) };
    const rest = slotText(name, inst).split(' ').slice(1).join(' ');
    if (inst.op === 'sw') return [opTok, ` ${rest}`];
    const tail = rest.slice(rest.indexOf(','));
    return [opTok, ' ', rdTok, tail];
  };
  const exParts = [
    'add x7, ',
    { text: `x${s.ex.rs1}`, label: `First source register of the instruction in EX: x${s.ex.rs1}. Click to change.`, onClick: () => set('ex', 'rs1', next(REG_CHOICES, s.ex.rs1)) },
    ', ',
    { text: `x${s.ex.rs2}`, label: `Second source register of the instruction in EX: x${s.ex.rs2}. Click to change.`, onClick: () => set('ex', 'rs2', next(REG_CHOICES, s.ex.rs2)) },
  ];

  const desc = (op, rs) => {
    const c = op.cmp;
    const part = (k) => (k.regWrite ? `${k.from} writes x${k.rd}${k.rd === 0 ? ' (x0, ignored)' : ''} ${k.match ? 'match' : 'no match'}` : `${k.from} writes no register`);
    return `${rs}: ${part(c[0])}; ${part(c[1])}`;
  };

  // --- schematic geometry (viewBox units) ---
  const fsS = narrow ? 19 : 12;
  const VB_W = 760;
  const muxA = { x: 150, y: 140 };
  const muxB = { x: 150, y: 240 };
  const inY = (m, i) => m.y + ((i + 1) * 80) / 4;
  const on = ui.accent;
  const off = '#b9a58c';
  const wire = (active) => ({ stroke: active ? on : off, strokeWidth: active ? 4 : 2.2, fill: 'none' });
  const useMem = r.a.sel === 1 || r.b.sel === 1;
  const useWb = r.a.sel === 2 || r.b.sel === 2;
  const cardsInside = !narrow;
  const H = cardsInside ? 480 : 456;
  const fmt = (v) => (v === null ? '—' : String(v));

  const cardSpecs = [
    { stage: 'In EX (youngest)', parts: exParts, active: true },
    { stage: 'In MEM (one ahead)', parts: olderParts('mem'), active: r.a.sel === 1 || r.b.sel === 1 },
    { stage: 'In WB (two ahead)', parts: olderParts('wb'), active: r.a.sel === 2 || r.b.sel === 2 },
  ];

  const fuLine = (op, name, rs) => {
    const c = op.cmp;
    const mark = (k) => (!k.regWrite ? `${k.from}: no write` : k.rd === 0 ? `${k.from}: x0 ✗` : `${k.from}: x${k.rd} ${k.equal ? '=' : '≠'} x${rs} ${k.match ? '✓' : '✗'}`);
    return `${name} = ${op.sel}   (${mark(c[0])}   ${mark(c[1])})`;
  };

  return (
    <FigureFrame
      title="Forwarding paths into the ALU"
      kind="interactive"
      hint="Click a register in the instruction cards to change it, and watch which wire feeds the ALU."
      caption="The forwarding unit compares the source registers of the instruction in EX with the destinations of the two instructions ahead of it. On a match it switches the ALU input to the newer result on its way down the pipeline, instead of the stale value read from the register file."
      description={`EX stage schematic. In EX: ${exText(s.ex)}. In MEM: ${slotText('MEM', s.mem)}. In WB: ${slotText('WB', s.wb)}. fwd_a = ${r.a.sel} (${SEL_NAME[r.a.sel]}), giving A = ${r.a.value}; fwd_b = ${r.b.sel} (${SEL_NAME[r.b.sel]}), giving B = ${r.b.value}. Without forwarding the ALU would see ${r.a.stale} and ${r.b.stale}. ${desc(r.a, 'rs1')}. ${desc(r.b, 'rs2')}. ${r.loadUse ? 'The instruction in MEM is a load whose result the EX instruction needs: forwarding cannot supply it, so the hazard unit would have stalled a cycle earlier.' : r.ok ? 'The ALU gets the correct values.' : ''}`}
      controls={
        <>
          <Readout label="fwd_a" value={`${r.a.sel}: ${SEL_SHORT[r.a.sel]}`} />
          <Readout label="fwd_b" value={`${r.b.sel}: ${SEL_SHORT[r.b.sel]}`} />
          <Readout label="ALU A + B" value={`${r.a.value} + ${r.b.value} = ${r.alu}`} tone={r.ok ? 'good' : 'bad'} />
          <Readout label="Without forwarding" value={`${r.a.stale} + ${r.b.stale} = ${r.a.stale + r.b.stale}`} tone={r.a.stale + r.b.stale !== r.correctAlu ? 'bad' : undefined} />
          <Button onClick={() => setS(DEFAULT)}>Reset</Button>
          {narrow && (
            <p className="fk-steps__caption" style={{ flexBasis: '100%' }}>
              {fuLine(r.a, 'fwd_a', s.ex.rs1)}
              <br />
              {fuLine(r.b, 'fwd_b', s.ex.rs2)}
            </p>
          )}
        </>
      }
    >
      <div ref={wrapRef}>
        {narrow && (
          <svg className="fk-svg" viewBox={`0 0 ${Math.max(320, width)} 222`} role="group" aria-label="The three instructions in flight; click a register to change it">
            {cardSpecs.map((c, i) => (
              <Card key={i} x={8} y={6 + i * 72} w={Math.max(320, width) - 16} fs={14} {...c} />
            ))}
          </svg>
        )}
        <svg className="fk-svg" viewBox={narrow ? `24 0 636 ${H}` : `0 0 ${VB_W} ${H}`} role="group" aria-label="EX stage with two forwarding multiplexers">
          <defs>
            <marker id="fwd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill={ui.blue} />
            </marker>
          </defs>

          {/* forwarding unit */}
          <rect x={140} y={12} width={420} height={88} rx={8} fill="#eef3fb" stroke={ui.blue} strokeWidth="1.6" />
          <text x={152} y={12 + fsS + 6} fontSize={fsS} fontWeight="800" fill={ui.blue}>
            forwarding unit
          </text>
          {!narrow ? (
            <>
              <text x={152} y={52} fontSize={12} style={{ fontFamily: 'var(--mono)' }} fill={ui.ink}>
                {fuLine(r.a, 'fwd_a', s.ex.rs1)}
              </text>
              <text x={152} y={70} fontSize={12} style={{ fontFamily: 'var(--mono)' }} fill={ui.ink}>
                {fuLine(r.b, 'fwd_b', s.ex.rs2)}
              </text>
              <text x={152} y={90} fontSize={9.5} style={{ fontFamily: 'var(--mono)' }} fill={ui.ink2}>
                rule: mem_reg_write &amp;&amp; mem_rd != 0 &amp;&amp; mem_rd == ex_rs1 → fwd_a = 1
              </text>
            </>
          ) : (
            <text x={152} y={84} fontSize={fsS + 2} fontWeight="800" style={{ fontFamily: 'var(--mono)' }} fill={ui.ink}>
              fwd_a = {r.a.sel}   fwd_b = {r.b.sel}
            </text>
          )}

          {/* control inputs into the forwarding unit */}
          <path d={`M52,120 V56 H140`} stroke={ui.blue} strokeWidth="1.5" fill="none" markerEnd="url(#fwd-arrow)" />
          <path d={`M392,120 V100`} stroke={ui.blue} strokeWidth="1.5" fill="none" markerEnd="url(#fwd-arrow)" />
          <path d={`M612,120 V56 H560`} stroke={ui.blue} strokeWidth="1.5" fill="none" markerEnd="url(#fwd-arrow)" />
          {!narrow && (
            <>
              <text x={58} y={84} fontSize={10.5} fill={ui.blue} style={{ fontFamily: 'var(--mono)' }}>ex_rs1 = x{s.ex.rs1}</text>
              <text x={58} y={98} fontSize={10.5} fill={ui.blue} style={{ fontFamily: 'var(--mono)' }}>ex_rs2 = x{s.ex.rs2}</text>
              <text x={398} y={114} fontSize={10.5} fill={ui.blue} style={{ fontFamily: 'var(--mono)' }}>
                mem_rd = x{r.mem.rd}, mem_reg_write = {r.mem.regWrite ? 1 : 0}
              </text>
              <text x={618} y={84} fontSize={10.5} fill={ui.blue} style={{ fontFamily: 'var(--mono)' }}>wb_rd = x{r.wb.rd}</text>
              <text x={618} y={98} fontSize={10.5} fill={ui.blue} style={{ fontFamily: 'var(--mono)' }}>wb_reg_write = {r.wb.regWrite ? 1 : 0}</text>
            </>
          )}

          {/* select lines */}
          <path d={`M161,100 V${muxA.y + 12}`} stroke={ui.blue} strokeWidth="2" fill="none" markerEnd="url(#fwd-arrow)" />
          <path d={`M192,100 V230 H161 V${muxB.y + 12}`} stroke={ui.blue} strokeWidth="2" fill="none" markerEnd="url(#fwd-arrow)" />
          {!narrow && (
            <>
              <text x={156} y={124} fontSize={fsS - 1} fill={ui.blue} fontWeight="700" textAnchor="end">fwd_a</text>
              <text x={197} y={124} fontSize={fsS - 1} fill={ui.blue} fontWeight="700">fwd_b</text>
            </>
          )}

          {/* loop-back buses (drawn first so the active one sits on top of crossings) */}
          <path d={`M420,230 V370 H120 V${inY(muxA, 1)}`} {...wire(useMem)} />
          <path d={`M120,${inY(muxA, 1)} H150`} {...wire(r.a.sel === 1)} />
          <path d={`M120,${inY(muxB, 1)} H150`} {...wire(r.b.sel === 1)} />
          <path d={`M680,230 V392 H105 V${inY(muxA, 2)}`} {...wire(useWb)} />
          <path d={`M105,${inY(muxA, 2)} H150`} {...wire(r.a.sel === 2)} />
          <path d={`M105,${inY(muxB, 2)} H150`} {...wire(r.b.sel === 2)} />
          <circle cx={120} cy={inY(muxB, 1)} r="3.5" fill={useMem ? on : off} />
          <circle cx={105} cy={inY(muxB, 2)} r="3.5" fill={useWb ? on : off} />
          <circle cx={420} cy={230} r="3.5" fill={useMem ? on : off} />
          <circle cx={680} cy={230} r="3.5" fill={useWb ? on : off} />
          <text x={narrow ? 40 : 430} y={narrow ? 422 : 386} fontSize={fsS} fill={useMem ? ui.link : ui.ink2} fontWeight={useMem ? 800 : 500}>
            EX/MEM result = {fmt(r.memBus)}
            {s.mem.op === 'lw' && !narrow ? ' (an address)' : ''}
          </text>
          <text x={narrow ? 40 : 430} y={narrow ? 448 : 410} fontSize={fsS} fill={useWb ? ui.link : ui.ink2} fontWeight={useWb ? 800 : 500}>
            MEM/WB value = {fmt(r.wbBus)}
          </text>

          {/* register values from ID/EX into input 0 */}
          <path d={`M64,${inY(muxA, 0)} H150`} {...wire(r.a.sel === 0)} />
          <path d={`M64,${inY(muxB, 0)} H150`} {...wire(r.b.sel === 0)} />
          {!narrow && (
            <>
              <text x={68} y={inY(muxA, 0) - 5} fontSize={11} fill={r.a.sel === 0 ? ui.link : ui.ink2}>x{s.ex.rs1} = {r.a.stale}</text>
              <text x={68} y={inY(muxB, 0) - 5} fontSize={11} fill={r.b.sel === 0 ? ui.link : ui.ink2}>x{s.ex.rs2} = {r.b.stale}</text>
            </>
          )}

          {/* muxes */}
          <Mux x={muxA.x} y={muxA.y} h={80} active inputs={['0', '1', '2']} sel={r.a.sel} />
          <Mux x={muxB.x} y={muxB.y} h={80} active inputs={['0', '1', '2']} sel={r.b.sel} />

          {/* mux outputs to ALU */}
          <path d={`M172,180 H250`} {...wire(true)} />
          <path d={`M172,280 H250`} {...wire(true)} />
          {!narrow && (
            <>
              <text x={223} y={174} fontSize={fsS} fontWeight="800" fill={ui.ink} textAnchor="middle">A = {r.a.value}</text>
              <text x={223} y={298} fontSize={fsS} fontWeight="800" fill={ui.ink} textAnchor="middle">B = {r.b.value}</text>
            </>
          )}

          {/* ALU */}
          <path d="M250,150 L300,190 L300,270 L250,310 L250,245 L262,230 L250,215 Z" fill="#fff3df" stroke={ui.ink} strokeWidth="2" />
          <text x={282} y={235} textAnchor="middle" fontSize={fsS} fontWeight="800" fill={ui.ink}>ALU</text>
          <path d="M300,230 H380" {...wire(true)} />
          <text x={340} y={222} textAnchor="middle" fontSize={fsS} fontWeight="800" fill={r.ok ? ui.ok : ui.bad}>{r.alu}</text>

          {/* pipeline registers */}
          {[
            { x: 40, n: 'ID/EX' },
            { x: 380, n: 'EX/MEM' },
            { x: 600, n: 'MEM/WB' },
          ].map((p) => (
            <g key={p.n}>
              <rect x={p.x} y={120} width={24} height={220} rx={3} fill="#e9d8bc" stroke={ui.ink} strokeWidth="1.6" />
              <path d={`M${p.x + 6},340 L${p.x + 12},332 L${p.x + 18},340`} fill="none" stroke={ui.ink} strokeWidth="1.2" />
              <text x={p.x + 12} y={356} textAnchor="middle" fontSize={fsS - 1} fontWeight="700" fill={ui.ink}>{p.n}</text>
            </g>
          ))}

          {/* MEM and WB stages */}
          <path d="M404,230 H450" {...wire(true)} />
          <rect x={450} y={195} width={90} height={70} rx={4} fill={ui.paper} stroke={ui.ink2} strokeWidth="1.5" />
          <text x={495} y={226} textAnchor="middle" fontSize={fsS - 1} fill={ui.ink}>data</text>
          <text x={495} y={242} textAnchor="middle" fontSize={fsS - 1} fill={ui.ink}>memory</text>
          <path d="M540,230 H600" stroke={ui.ink2} strokeWidth="2.2" fill="none" />
          <path d="M680,230 H740" stroke={ui.ink2} strokeWidth="2.2" fill="none" />
          <path d="M624,230 H680" {...wire(useWb)} />
          {!narrow && (
            <text x={740} y={222} textAnchor="end" fontSize={11} fill={ui.ink2}>to register file</text>
          )}
          {!narrow && (
            <text x={215} y={334} fontSize={12} fill={ui.ink2} textAnchor="middle" fontStyle="italic">EX stage</text>
          )}

          {cardsInside &&
            cardSpecs.map((c, i) => <Card key={i} x={[8, 262, 512][i]} y={418} w={240} fs={13} {...c} />)}
        </svg>
        {r.loadUse && (
          <p role="alert" style={{ margin: '0 16px 10px', color: ui.bad, fontWeight: 700, fontSize: '0.9rem' }}>
            The instruction in MEM is a load, and EX needs its result. EX/MEM holds only the address ({r.memBus}): the data comes out of memory at the end of this cycle. A real pipeline never gets here: the hazard unit stalls one cycle, and the value then arrives through MEM/WB.
          </p>
        )}
      </div>
    </FigureFrame>
  );
}
