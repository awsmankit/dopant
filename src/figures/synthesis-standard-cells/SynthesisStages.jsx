import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { Gate } from '../logic/circuitKit.jsx';
import { gatePins } from '../logic/circuitGeom.js';
import { useWidth } from '../logic/circuitHooks.js';
import { CELLS, LIB_ENTRY, SITE } from './synthModel.js';
import { ClickStyle, Pill } from './parts.jsx';
import { act, mono, route } from './helpers.js';

// Aha: synthesis keeps the function and changes the parts. Elaborate (word-level operators), optimise
// (generic gates: NOT + OR became one NOR), map (two real cells with a size). Click a mapped cell to
// read its library entry. Every log line is real Yosys 0.71 output for this RTL.

const RTL = ['always @(posedge clk)', '  q <= ~((a & b) | c);'];
const STAGES = [
  {
    tab: '1 Elaborate',
    cmd: 'read_verilog aoi_reg.v; proc; opt_clean; stat',
    log: ['   4 cells', '   1   $and', '   1   $dff', '   1   $not', '   1   $or'],
    say: 'Elaboration turns each operator into a word-level cell (&, |, ~) and the always block into a register. Nothing has a size yet.',
  },
  {
    tab: '2 Optimise',
    cmd: 'synth -top aoi_reg; stat',
    log: ['   3 cells', '   1   $_AND_', '   1   $_DFF_P_', '   1   $_NOR_'],
    say: 'Generic optimisation works on simple gates of no particular library. Here it merged the OR and the NOT into one NOR: 4 cells became 3.',
  },
  {
    tab: '3 Map to cells',
    cmd: 'dfflibmap -liberty $LIB\nabc -liberty $LIB\nstat -liberty $LIB',
    note: '# LIB = sky130_fd_sc_hd__tt_025C_1v80.lib',
    log: ['   2   25.024 cells', '   1    5.005   sky130_fd_sc_hd__a21oi_1', '   1   20.019   sky130_fd_sc_hd__dfxtp_1', "Chip area for module '\\aoi_reg': 25.024000"],
    say: 'Mapping covers the gates with real SKY130 cells. One AND-OR-invert cell (a21oi_1) does the whole expression, and the flip-flop becomes dfxtp_1. Now there is an area.',
  },
];

const W = 440;
const H = 250;
const PORT_X = 26;
const Y = { a: 96, b: 114, c: 160, clk: 214, q: 128 };
const FF = { x: 300, y: 104, w: 70, h: 84 }; // D at y 128, CLK at y 170

function Ports() {
  return (
    <g fontSize="13" fontWeight="700" fill={ui.ink}>
      {['a', 'b', 'c', 'clk'].map((p) => (
        <g key={p}>
          <text x={PORT_X - 8} y={Y[p] + 4.5} textAnchor="end" fontFamily={mono}>{p}</text>
          <circle cx={PORT_X} cy={Y[p]} r="3.5" fill={ui.ink} />
        </g>
      ))}
      <text x={W - 14} y={Y.q + 4.5} textAnchor="end" fontFamily={mono}>q</text>
      <circle cx={W - 26} cy={Y.q} r="3.5" fill={ui.ink} />
    </g>
  );
}

function Flop({ label, sub, mapped, selected, onSelect }) {
  const body = (
    <>
      <rect x={FF.x} y={FF.y} width={FF.w} height={FF.h} rx="5" fill={mapped ? '#f6e2c0' : '#fffaf0'} stroke={selected ? ui.accent : ui.ink} strokeWidth={selected ? 2.6 : 1.8} />
      <path d={`M${FF.x},${FF.y + 58} l9,8 l-9,8`} fill="none" stroke={ui.ink} strokeWidth="1.5" />
      <text x={FF.x + 6} y={FF.y + 28} fontSize="11" fontWeight="700" fill={ui.ink2} fontFamily={mono}>D</text>
      <text x={FF.x + FF.w - 6} y={FF.y + 28} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink2} fontFamily={mono}>Q</text>
      {mapped && <text x={FF.x + 13} y={FF.y + 70} fontSize="9.5" fill={ui.ink2} fontFamily={mono}>CLK</text>}
      <text x={FF.x + FF.w / 2} y={FF.y + FF.h + 16} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.ink} fontFamily={mono}>{label}</text>
      {sub && <text x={FF.x + FF.w / 2} y={FF.y + FF.h + 30} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>{sub}</text>}
    </>
  );
  if (!onSelect) return <g>{body}</g>;
  return (
    <g className="ssc-click" role="button" tabIndex={0} aria-pressed={selected} aria-label={`Cell dfxtp_1, D flip-flop. Show its library entry.`} {...act(onSelect)}>
      {body}
      <rect className="ssc-hover" x={FF.x} y={FF.y} width={FF.w} height={FF.h} rx="5" fill={ui.accent} opacity="0" />
      <rect className="ssc-focus" x={FF.x - 4} y={FF.y - 4} width={FF.w + 8} height={FF.h + 8} rx="8" fill="none" stroke={ui.ink} strokeWidth="2" />
    </g>
  );
}

const wire = { fill: 'none', stroke: ui.ink, strokeWidth: 2, strokeLinejoin: 'round' };
const tag = (x, y, t) => (
  <text x={x} y={y} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.link} fontFamily={mono}>{t}</text>
);

function Elaborated() {
  const and = gatePins('AND', 82, 87, 40, 36);
  const or = gatePins('OR', 160, 110, 40, 36);
  const not = gatePins('NOT', 228, 116, 26, 24);
  return (
    <g>
      <path d={route(PORT_X, Y.a, ...and.ins[0], 60)} {...wire} />
      <path d={route(PORT_X, Y.b, ...and.ins[1], 50)} {...wire} />
      <path d={route(...and.out, ...or.ins[0], 140)} {...wire} />
      <path d={route(PORT_X, Y.c, ...or.ins[1], 148)} {...wire} />
      <path d={route(...or.out, ...not.ins[0], 214)} {...wire} />
      <path d={route(...not.out, FF.x, Y.q, 280)} {...wire} />
      <Gate type="AND" x={82} y={87} w={40} h={36} />
      <Gate type="OR" x={160} y={110} w={40} h={36} />
      <Gate type="NOT" x={228} y={116} w={26} h={24} />
      {tag(102, 80, '$and')}
      {tag(180, 160, '$or')}
      {tag(241, 110, '$not')}
      <Flop label="$dff" sub="a register" />
    </g>
  );
}

function Generic() {
  const and = gatePins('AND', 92, 87, 40, 36);
  const nor = gatePins('NOR', 190, 110, 42, 36);
  return (
    <g>
      <path d={route(PORT_X, Y.a, ...and.ins[0], 60)} {...wire} />
      <path d={route(PORT_X, Y.b, ...and.ins[1], 50)} {...wire} />
      <path d={route(...and.out, ...nor.ins[0], 160)} {...wire} />
      <path d={route(PORT_X, Y.c, ...nor.ins[1], 172)} {...wire} />
      <path d={route(...nor.out, FF.x, Y.q, 270)} {...wire} />
      <Gate type="AND" x={92} y={87} w={40} h={36} />
      <Gate type="NOR" x={190} y={110} w={42} h={36} />
      {tag(112, 80, '$_AND_')}
      {tag(211, 162, '$_NOR_')}
      <Flop label="$_DFF_P_" sub="generic flip-flop" />
    </g>
  );
}

const AOI = { x: 92, y: 78, w: 120, h: 102 };
function Mapped({ sel, setSel }) {
  const pinY = { A1: Y.a, A2: Y.b, B1: Y.c };
  const on = sel === 'a21oi_1';
  return (
    <g>
      {Object.entries(pinY).map(([p, y]) => (
        <g key={p}>
          <path d={`M${PORT_X},${Y[p === 'A1' ? 'a' : p === 'A2' ? 'b' : 'c']} H${AOI.x}`} {...wire} />
          <text x={AOI.x + 6} y={y + 4} fontSize="10.5" fontWeight="700" fill={ui.ink2} fontFamily={mono}>{p}</text>
        </g>
      ))}
      <path d={route(AOI.x + AOI.w, Y.q, FF.x, Y.q)} {...wire} />
      <text x={(AOI.x + AOI.w + FF.x) / 2} y={Y.q - 7} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.link} fontFamily={mono}>_0_</text>
      <g className="ssc-click" role="button" tabIndex={0} aria-pressed={on} aria-label="Cell a21oi_1, AND-OR-invert. Show its library entry." {...act(() => setSel('a21oi_1'))}>
        <rect x={AOI.x} y={AOI.y} width={AOI.w} height={AOI.h} rx="5" fill="#f6e2c0" stroke={on ? ui.accent : ui.ink} strokeWidth={on ? 2.6 : 1.8} />
        <rect className="ssc-hover" x={AOI.x} y={AOI.y} width={AOI.w} height={AOI.h} rx="5" fill={ui.accent} opacity="0" />
        <rect className="ssc-focus" x={AOI.x - 4} y={AOI.y - 4} width={AOI.w + 8} height={AOI.h + 8} rx="8" fill="none" stroke={ui.ink} strokeWidth="2" />
        {/* what the cell computes, drawn faintly inside it */}
        <g opacity="0.4">
          <Gate type="AND" x={AOI.x + 28} y={Y.a - 4} w={24} h={22} />
          <Gate type="NOR" x={AOI.x + 66} y={Y.q - 12} w={26} h={24} />
        </g>
        <text x={AOI.x + AOI.w - 6} y={Y.q + 4} textAnchor="end" fontSize="10.5" fontWeight="700" fill={ui.ink2} fontFamily={mono}>Y</text>
        <text x={AOI.x + AOI.w / 2} y={AOI.y + AOI.h + 16} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.ink} fontFamily={mono}>a21oi_1</text>
        <text x={AOI.x + AOI.w / 2} y={AOI.y + AOI.h + 30} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>{CELLS.a21oi_1.area} µm²</text>
      </g>
      <Flop label="dfxtp_1" sub={`${CELLS.dfxtp_1.area} µm²`} mapped selected={sel === 'dfxtp_1'} onSelect={() => setSel('dfxtp_1')} />
    </g>
  );
}

function CellPanel({ name }) {
  const c = CELLS[name];
  const e = LIB_ENTRY[name];
  return (
    <div className="fk-panel" style={{ '--c': ui.accent }}>
      <p className="fk-panel__title">sky130_fd_sc_hd__{name}: {c.what}</p>
      <p>
        Function: <code>{e.fn}</code> ({e.plain}).
      </p>
      <p>
        Input pins: {e.pins.map(([p, cap]) => `${p} ${cap} pF`).join(', ')}. Size: {c.sites} sites ({(c.sites * SITE.w).toFixed(2)} µm) × {SITE.h} µm = {c.area} µm².
      </p>
    </div>
  );
}

export default function SynthesisStages() {
  const [stage, setStage] = useState(2);
  const [sel, setSel] = useState('a21oi_1');
  const [wrapRef, width] = useWidth();
  const narrow = width < 640;
  const s = STAGES[stage];
  const tabW = 132;
  const gap = (W - 3 * tabW) / 4;

  return (
    <FigureFrame
      title="From code to cells: three stages of synthesis"
      kind="interactive"
      hint="Click the numbered tabs to step through synthesis. At stage 3, click a cell to read its library entry."
      caption="Synthesis keeps the function and changes the parts: word-level operators, then generic gates, then real cells from the SKY130 library, each with a size. The netlist is just those cells and the wires between them."
      description={`The design q <= ~((a & b) | c), registered on clk. Stage 1 (elaborate): 4 cells, $and, $or, $not and $dff. Stage 2 (optimise, Yosys synth): 3 cells, $_AND_, $_NOR_ and $_DFF_P_. Stage 3 (map to SKY130): 2 cells, sky130_fd_sc_hd__a21oi_1 (5.0048 µm²) and sky130_fd_sc_hd__dfxtp_1 (20.0192 µm²), joined by net _0_, total 25.024 µm². Showing stage ${stage + 1}.`}
    >
      <div ref={wrapRef} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ flex: narrow ? '1 1 100%' : '1 1 400px', maxWidth: narrow ? '100%' : 470 }}>
          <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Synthesis stage ${stage + 1}: ${s.tab}`}>
            <ClickStyle />
            {STAGES.map((st, i) => (
              <Pill key={st.tab} x={gap + i * (tabW + gap)} y={10} w={tabW} label={st.tab} on={stage === i} onClick={() => setStage(i)} ariaLabel={`Stage ${st.tab}`} />
            ))}
            <Ports />
            <path d={`M${PORT_X},${Y.clk} H${FF.x - 16} V${FF.y + 66} H${FF.x}`} {...wire} />
            <path d={`M${FF.x + FF.w},${Y.q} H${W - 26}`} {...wire} />
            {stage === 0 && <Elaborated />}
            {stage === 1 && <Generic />}
            {stage === 2 && <Mapped sel={sel} setSel={setSel} />}
          </svg>
        </div>
        <div style={{ flex: '1 1 300px', minWidth: 0, padding: narrow ? '0 12px' : '14px 12px 0 0' }}>
          <pre style={{ margin: 0, padding: '8px 10px', background: '#fffaf0', color: ui.ink, border: `1px solid ${ui.grid}`, borderRadius: 6, fontSize: 12, lineHeight: 1.45, whiteSpace: 'pre', overflowX: 'auto', fontFamily: mono }}>
            <span style={{ color: ui.ink2 }}>{'// the RTL\n'}</span>
            {RTL.join('\n')}
          </pre>
          <pre aria-live="polite" style={{ margin: '8px 0 0', padding: '8px 10px', background: ui.ink, color: '#fbeed6', borderRadius: 6, fontSize: 11, lineHeight: 1.45, whiteSpace: 'pre', overflowX: 'auto', fontFamily: mono }}>
            {s.note ? `${s.note}\n` : ''}
            {s.cmd.split('\n').map((c) => `yosys> ${c}`).join('\n')}
            {'\n'}
            {s.log.join('\n')}
          </pre>
          <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.45, color: ui.ink }}>{s.say}</p>
        </div>
      </div>
      {stage === 2 && <CellPanel name={sel} />}
    </FigureFrame>
  );
}
