import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { scoreboard, DUT_VARIANTS, MODEL_VARIANTS } from './verifyModel.js';
import { useWidth, MONO } from './layout.js';
import { ArrowDef, Box, Pill } from './parts.jsx';

// Aha: the reference model sees exactly what the input monitor saw, and the scoreboard compares its
// prediction with what the output monitor saw. A bug in the DUT shows up as mismatches; so does a
// model that is only "close" (Python's round() on ties).

const PARTS = {
  stim: { name: 'Stimulus', sub: 'transactions', what: 'Makes transactions: whole operations such as "narrow acc = 14", not single wire values. Here it sends eight accumulator values, some of them ties (exactly halfway).' },
  driver: { name: 'Driver', sub: 'transaction → pins', what: 'Turns each transaction into activity on the DUT\'s pins, following the interface\'s rules (valid, ready, data).' },
  dut: { name: 'DUT', sub: 'acc ÷ 4, rounded', what: 'The design under test: an accelerator unit that narrows a 32-bit accumulator by dividing by 4 and rounding, written in RTL as (acc + 2) >>> 2. Click its switch to plant a bug.' },
  inmon: { name: 'Input monitor', sub: 'pins → transaction', what: 'Watches the DUT\'s input pins without driving them, and rebuilds each transaction. It feeds the model, so the model sees exactly what the DUT received.' },
  outmon: { name: 'Output monitor', sub: 'pins → result', what: 'Watches the output pins and rebuilds each result the DUT produced.' },
  model: { name: 'Reference model', sub: 'the right answer', what: 'An independent program, often Python, written from the specification, that predicts each output. It must use the hardware\'s exact integer maths. Click its switch to use Python\'s round() instead.' },
  score: { name: 'Scoreboard', sub: 'expected = actual ?', what: 'Compares each prediction with the DUT\'s actual output, in order, and logs every mismatch with the input that caused it.' },
  cov: { name: 'Coverage', sub: 'what happened', what: 'Counts which situations occurred (ties, negative values, back-to-back transfers). It records what was tested, not whether it was right.' },
};

const LAYOUT = {
  wide: {
    W: 760, H: 290,
    box: { stim: [16, 24, 130, 56], driver: [186, 24, 140, 56], dut: [380, 14, 170, 82], outmon: [604, 24, 140, 56], inmon: [186, 122, 140, 52], cov: [380, 122, 170, 52], model: [186, 220, 140, 56], score: [604, 220, 140, 56] },
    wires: [
      { d: 'M146,52 L184,52' },
      { d: 'M326,52 L378,52', label: 'pins', lx: 352, ly: 46 },
      { d: 'M550,52 L602,52', label: 'pins', lx: 576, ly: 46 },
      { d: 'M354,52 L354,100 L256,100 L256,120', tap: true },
      { d: 'M256,174 L256,218' },
      { d: 'M326,248 L602,248', label: 'expected', lx: 464, ly: 242 },
      { d: 'M674,80 L674,218', label: 'actual', lx: 680, ly: 152, anchor: 'start' },
      { d: 'M326,148 L378,148' },
      { d: 'M674,148 L552,148' },
    ],
  },
  narrow: {
    W: 360, H: 400,
    box: { stim: [8, 22, 120, 50], driver: [8, 104, 120, 50], dut: [190, 96, 162, 66], outmon: [190, 200, 162, 50], inmon: [8, 200, 120, 50], cov: [100, 278, 160, 40], model: [8, 338, 120, 50], score: [190, 338, 162, 50] },
    wires: [
      { d: 'M68,72 L68,102' },
      { d: 'M128,129 L188,129', label: 'pins', lx: 158, ly: 123 },
      { d: 'M158,129 L158,180 L68,180 L68,198', tap: true },
      { d: 'M271,162 L271,198', label: 'pins', lx: 276, ly: 184, anchor: 'start' },
      { d: 'M68,250 L68,336' },
      { d: 'M128,363 L188,363', label: 'exp.', lx: 158, ly: 357 },
      { d: 'M330,250 L330,336', label: 'actual', lx: 326, ly: 300, anchor: 'end' },
      { d: 'M110,250 L130,276' },
      { d: 'M250,250 L230,276' },
    ],
  },
};

export default function TestbenchScoreboard() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [sel, setSel] = useState('score');
  const [bug, setBug] = useState(false);
  const [python, setPython] = useState(false);
  const Ly = narrow ? LAYOUT.narrow : LAYOUT.wide;
  const fs = narrow ? 11.5 : 12.5;
  const sb = scoreboard(bug ? 'bug' : 'ok', python ? 'python' : 'exact');
  const dut = DUT_VARIANTS[bug ? 'bug' : 'ok'];
  const model = MODEL_VARIANTS[python ? 'python' : 'exact'];
  const verdict = sb.mismatches === 0
    ? 'PASS: all 8 results match the model.'
    : `FAIL: ${sb.mismatches} of 8 results differ.${!bug && python ? ' The DUT is right: the model rounds ties to even, the hardware rounds them up.' : ''}${bug && !python ? ' The DUT forgot the + 2, so it rounds down.' : ''}`;
  const [dx, dy, dw, dh] = Ly.box.dut;
  const [mx, my, mw, mh] = Ly.box.model;

  return (
    <FigureFrame
      title="Drive, watch, predict, compare"
      kind="interactive"
      hint="Click the switch in the DUT to plant a bug, or the one in the reference model to make it round like Python. Click any box to see its job."
      caption="The driver and monitors deal with wires; everything else deals with whole transactions. The scoreboard catches a real bug, but a model that is only close also fails, on the ties. A bit-exact model is what makes a mismatch mean a bug."
      description={`Testbench: stimulus to driver to DUT; an input monitor feeds a reference model; an output monitor and the model feed a scoreboard; both monitors feed coverage. DUT computes ${dut.code}; model computes ${model.code}. ${verdict}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${Ly.W} ${Ly.H}`} role="group" aria-label="Testbench block diagram">
        <ArrowDef id="vuf-tb-arrow" />
        {Ly.wires.map((w) => (
          <g key={w.d}>
            <path d={w.d} fill="none" stroke={w.tap ? ui.blue : ui.ink2} strokeWidth="1.6" strokeDasharray={w.tap ? '4 3' : undefined} markerEnd="url(#vuf-tb-arrow)" />
            {w.label && (
              <text x={w.lx} y={w.ly} fontSize={fs - 2} fontWeight="700" fill={ui.link} textAnchor={w.anchor ?? 'middle'}>{w.label}</text>
            )}
          </g>
        ))}
        {Object.entries(PARTS).map(([id, p]) => {
          const r = Ly.box[id];
          const withPill = id === 'dut' || id === 'model';
          return (
            <Box
              key={id}
              r={withPill ? [r[0], r[1], r[2], r[3] - 22] : r}
              title={p.name}
              sub={narrow && withPill ? undefined : p.sub}
              selected={sel === id}
              onSelect={() => setSel(id)}
              fs={fs}
              strong={id === 'dut'}
              fill={id === 'dut' ? '#fff3df' : '#fffaf0'}
              label={`${p.name}: ${p.sub}`}
            />
          );
        })}
        <Pill x={dx + 8} y={dy + dh - 20} w={dw - 16} fs={fs - 1.5} on={bug} onToggle={() => setBug((b) => !b)} text={bug ? `bug: ${dut.code}` : `ok: ${dut.code}`} label="Plant a bug in the DUT" />
        <Pill x={mx + 6} y={my + mh - 20} w={mw - 12} fs={fs - 1.5} on={python} onToggle={() => setPython((b) => !b)} text={python ? model.code : 'exact integer maths'} label="Make the model use Python round()" />
      </svg>
      <div className={`fk-panel ${sb.mismatches ? 'fk-panel--bad' : 'fk-panel--ok'}`} aria-live="polite">
        <p className="fk-panel__title">{verdict}</p>
        <table style={{ borderCollapse: 'collapse', fontFamily: MONO, fontSize: '0.85rem', margin: '6px 0', width: 'auto', minWidth: 260 }}>
          <thead>
            <tr>
              {['acc in', 'model', 'DUT', ''].map((h) => (
                <th key={h} style={{ textAlign: 'right', padding: '1px 8px', borderBottom: `1px solid ${ui.ink2}` }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sb.rows.map((r) => (
              <tr key={r.acc} style={{ background: r.ok ? undefined : '#f6c9c0' }}>
                <td style={{ textAlign: 'right', padding: '1px 8px' }}>{r.acc}{r.tie ? ' (tie)' : ''}</td>
                <td style={{ textAlign: 'right', padding: '1px 8px' }}>{r.expected}</td>
                <td style={{ textAlign: 'right', padding: '1px 8px' }}>{r.actual}</td>
                <td style={{ textAlign: 'right', padding: '1px 8px', color: r.ok ? ui.ok : ui.bad, fontWeight: 800 }}>{r.ok ? '✓' : '✗'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p><strong>{PARTS[sel].name}.</strong> {PARTS[sel].what}</p>
      </div>
    </FigureFrame>
  );
}
