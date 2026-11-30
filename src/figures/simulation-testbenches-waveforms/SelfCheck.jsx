import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { X, PATTERN, ZEROS, BUGS, runTestbench } from './simModel.js';
import { useWidth, MONO } from './viewLayout.js';

// The self-checking loop: stimulus drives the design and the reference model; the checker compares
// them at every rising edge. The learner clicks the design to plant a bug, the stimulus to swap in a
// useless test, and the checker's operator to swap !== for !=, and watches the verdict.

const BUG_KEYS = Object.keys(BUGS);
const STIMULI = { pattern: { bits: PATTERN, label: 'Pattern 010110111011' }, zeros: { bits: ZEROS, label: 'All zeros' } };
const OPS = ['!==', '!='];
const show = (v) => (v === X ? 'X' : String(v));

function verdict(r, bug) {
  const first = r.checks.find((c) => c.mismatch);
  if (r.reason === 'ok') return { tone: 'ok', title: `PASS: ${r.checks.length} checks, ${r.matches} matches, 0 errors`, body: 'The design agreed with the reference model at every rising edge, and the stimulus did produce matches, so the test could have failed.' };
  if (r.reason === 'missed-x') return { tone: 'bad', title: 'PASS, but it is wrong', body: 'z was X at every check. With != the comparison gives X when either side is X, and an if treats X as false, so no error was counted. Use !==, which compares X as a value.' };
  if (r.reason === 'no-matches') return { tone: 'bad', title: `FAIL: ${r.checks.length} checks, but 0 matches`, body: `The stimulus never contained 1011, so the expected output was always 0.${bug !== 'none' ? ' The planted bug went unseen.' : ''} A test that cannot fail proves nothing, so the testbench fails it on purpose.` };
  const why = bug === 'overlap'
    ? 'After a match the design restarts from scratch, so it misses the overlapping 1011 that ends at bit 8.'
    : 'z is X at every check, and !== counts X as different from 0 and 1.';
  return { tone: 'bad', title: `FAIL: ${r.errors} error${r.errors === 1 ? '' : 's'} in ${r.checks.length} checks`, body: `MISMATCH at ${first.t} ns: x = ${show(first.x)}, z = ${show(first.z)}, expected ${show(first.zExp)}. ${why}` };
}

function Clicky({ x, y, w, h, onClick, label, children, on = true, fill = '#fffaf0', stroke = ui.accent }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      style={{ cursor: 'pointer' }}
    >
      <rect x={x} y={y} width={w} height={h} rx="10" fill={fill} stroke={on ? stroke : ui.ink2} strokeWidth="2" />
      <text x={x + w - 8} y={y + 16} fontSize="12" textAnchor="end" fill={ui.accent}>↻</text>
      {children}
    </g>
  );
}

export default function SelfCheck() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [bug, setBug] = useState('overlap');
  const [stim, setStim] = useState('pattern');
  const [op, setOp] = useState('!==');
  const r = runTestbench({ bits: STIMULI[stim].bits, bug, op });
  const v = verdict(r, bug);

  const W = narrow ? 360 : 760;
  const fs = narrow ? 11 : 12.5;
  const B = narrow
    ? { stim: [8, 26, 150, 62], dut: [194, 26, 158, 62], model: [8, 112, 150, 52], checker: [194, 112, 158, 52] }
    : { stim: [10, 30, 210, 80], dut: [280, 8, 200, 58], model: [280, 82, 200, 48], checker: [540, 30, 210, 80] };
  const tY = narrow ? 192 : 172;
  const labW = narrow ? 64 : 120;
  const colW = (W - labW - 8) / r.checks.length;
  const rowH = narrow ? 22 : 24;
  const tRows = [
    { k: 'x', label: 'x', get: (c) => show(c.x) },
    { k: 'zExp', label: narrow ? 'z_exp' : 'z_exp (model)', get: (c) => show(c.zExp) },
    { k: 'z', label: narrow ? 'z (DUT)' : 'z (design)', get: (c) => show(c.z) },
    { k: 'ok', label: 'check', get: (c) => (c.mismatch ? '✗' : c.cmp === X ? '?' : '✓') },
  ];
  const H = tY + 20 + tRows.length * rowH + 8;
  const mid = (b) => [b[0] + b[2] / 2, b[1] + b[3] / 2];
  const arrow = (a, b, label, key) => {
    const [ax, ay] = mid(a);
    const [bx2, by] = mid(b);
    let x1, y1, x2, y2;
    if (Math.abs(ay - by) < a[3] / 2 + b[3] / 2 && b[0] > a[0] + a[2] - 1) {
      x1 = a[0] + a[2]; x2 = b[0]; y1 = y2 = (Math.max(a[1], b[1]) + Math.min(a[1] + a[3], b[1] + b[3])) / 2;
    } else {
      x1 = x2 = (Math.max(a[0], b[0]) + Math.min(a[0] + a[2], b[0] + b[2])) / 2;
      y1 = a[1] + a[3]; y2 = b[1];
      if (x2 < Math.max(a[0], b[0])) { x1 = ax; x2 = bx2; }
    }
    return (
      <g key={key}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#sc-arrow)" />
        {label && <text x={(x1 + x2) / 2 + (x1 === x2 ? 5 : 0)} y={(y1 + y2) / 2 - 4} fontSize={fs - 1} fontFamily={MONO} fill={ui.link} fontWeight="700" textAnchor={x1 === x2 ? 'start' : 'middle'}>{label}</text>}
      </g>
    );
  };
  const stimToModel = narrow
    ? arrow(B.stim, B.model, 'x', 'sm')
    : (
      <g>
        <path d={`M${B.stim[0] + B.stim[2]},${B.model[1] + 24} L${B.model[0]},${B.model[1] + 24}`} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#sc-arrow)" fill="none" />
        <text x={(B.stim[0] + B.stim[2] + B.model[0]) / 2} y={B.model[1] + 20} fontSize={fs - 1} fontFamily={MONO} fill={ui.link} fontWeight="700" textAnchor="middle">x</text>
      </g>
    );
  const dutToChecker = narrow ? arrow(B.dut, B.checker, 'z', 'dc') : (
    <g>
      <path d={`M${B.dut[0] + B.dut[2]},${B.dut[1] + 34} L${B.checker[0]},${B.dut[1] + 34}`} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#sc-arrow)" fill="none" />
      <text x={(B.dut[0] + B.dut[2] + B.checker[0]) / 2} y={B.dut[1] + 30} fontSize={fs - 1} fontFamily={MONO} fill={ui.link} fontWeight="700" textAnchor="middle">z</text>
    </g>
  );
  const modelToChecker = narrow ? arrow(B.model, B.checker, 'z_exp', 'mc') : (
    <g>
      <path d={`M${B.model[0] + B.model[2]},${B.model[1] + 24} L${B.checker[0]},${B.model[1] + 24}`} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#sc-arrow)" fill="none" />
      <text x={(B.model[0] + B.model[2] + B.checker[0]) / 2} y={B.model[1] + 20} fontSize={fs - 1} fontFamily={MONO} fill={ui.link} fontWeight="700" textAnchor="middle">z_exp</text>
    </g>
  );
  const stimToDut = narrow ? arrow(B.stim, B.dut, 'x', 'sd') : (
    <g>
      <path d={`M${B.stim[0] + B.stim[2]},${B.dut[1] + 34} L${B.dut[0]},${B.dut[1] + 34}`} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#sc-arrow)" fill="none" />
      <text x={(B.stim[0] + B.stim[2] + B.dut[0]) / 2} y={B.dut[1] + 30} fontSize={fs - 1} fontFamily={MONO} fill={ui.link} fontWeight="700" textAnchor="middle">x</text>
    </g>
  );

  return (
    <FigureFrame
      title="Plant a bug and watch the checker"
      kind="interactive"
      hint="Click the design to plant a different bug, the stimulus to swap in a weaker test, and the checker to swap !== for !=. Read the verdict."
      caption="The checker compares the design with an independent reference model at every rising edge, so nobody has to read the waveform to know whether it passed. It only works if the stimulus can expose the bug and the comparison treats X as a value."
      description={`Stimulus: ${STIMULI[stim].label}. Design: ${BUGS[bug]}. Checker uses ${op}. Result: ${v.title}. Per check, expected z: ${r.checks.map((c) => show(c.zExp)).join(' ')}; design z: ${r.checks.map((c) => show(c.z)).join(' ')}.`}
      controls={
        <>
          <Readout label="Checks" value={r.checks.length} />
          <Readout label="Matches seen" value={r.matches} tone={r.matches === 0 ? 'bad' : undefined} />
          <Readout label="Errors" value={r.errors} tone={r.errors > 0 ? 'bad' : undefined} />
          <Button onClick={() => { setBug('overlap'); setStim('pattern'); setOp('!=='); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Self-checking testbench with a planted bug">
        <defs>
          <marker id="sc-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.ink2} />
          </marker>
        </defs>
        {stimToDut}
        {stimToModel}
        {dutToChecker}
        {modelToChecker}

        <Clicky x={B.stim[0]} y={B.stim[1]} w={B.stim[2]} h={B.stim[3]} label={`Stimulus: ${STIMULI[stim].label}. Press to change.`} onClick={() => setStim(stim === 'pattern' ? 'zeros' : 'pattern')} stroke={stim === 'zeros' ? ui.bad : ui.accent}>
          <text x={B.stim[0] + 10} y={B.stim[1] + 20} fontSize={fs} fontWeight="800" fill={ui.ink}>Stimulus</text>
          <text x={B.stim[0] + 10} y={B.stim[1] + 40} fontSize={fs - 1} fontFamily={MONO} fill={stim === 'zeros' ? ui.bad : ui.link} fontWeight="700">{STIMULI[stim].bits.join('')}</text>
          {!narrow && <text x={B.stim[0] + 10} y={B.stim[1] + 58} fontSize={fs - 1.5} fill={ui.ink2}>{stim === 'zeros' ? 'never contains 1011' : 'three 1011s, two overlapping'}</text>}
        </Clicky>
        <Clicky x={B.dut[0]} y={B.dut[1]} w={B.dut[2]} h={B.dut[3]} label={`Design under test: ${BUGS[bug]}. Press to plant a different bug.`} onClick={() => setBug(BUG_KEYS[(BUG_KEYS.indexOf(bug) + 1) % BUG_KEYS.length])} fill="#fff3df" stroke={bug === 'none' ? ui.ok : ui.bad}>
          <text x={B.dut[0] + 10} y={B.dut[1] + 20} fontSize={fs} fontWeight="800" fill={ui.ink}>{narrow ? 'Design (DUT)' : 'Design: detect1011'}</text>
          <text x={B.dut[0] + 10} y={B.dut[1] + 40} fontSize={fs - 1} fontWeight="700" fill={bug === 'none' ? ui.ok : ui.bad}>{bug === 'none' ? 'No bug' : `Bug: ${BUGS[bug].toLowerCase()}`}</text>
        </Clicky>
        <g>
          <rect x={B.model[0]} y={B.model[1]} width={B.model[2]} height={B.model[3]} rx="10" fill="#eef6ef" stroke={ui.ok} strokeWidth="1.3" />
          <text x={B.model[0] + 10} y={B.model[1] + 20} fontSize={fs} fontWeight="800" fill={ui.ink}>{narrow ? 'Model' : 'Reference model'}</text>
          <text x={B.model[0] + 10} y={B.model[1] + 38} fontSize={fs - 1.5} fill={ui.ink2}>{narrow ? 'last 4 bits = 1011?' : 'z_exp = 1 if the last 4 bits are 1011'}</text>
        </g>
        <Clicky x={B.checker[0]} y={B.checker[1]} w={B.checker[2]} h={B.checker[3]} label={`Checker compares with ${op}. Press to swap the operator.`} onClick={() => setOp(OPS[(OPS.indexOf(op) + 1) % OPS.length])} stroke={op === '!=' ? ui.bad : ui.accent}>
          <text x={B.checker[0] + 10} y={B.checker[1] + 20} fontSize={fs} fontWeight="800" fill={ui.ink}>Checker</text>
          <text x={B.checker[0] + 10} y={B.checker[1] + 40} fontSize={fs} fontFamily={MONO} fontWeight="700" fill={op === '!=' ? ui.bad : ui.link}>{`if (z ${op} z_exp) error`}</text>
          {!narrow && <text x={B.checker[0] + 10} y={B.checker[1] + 58} fontSize={fs - 1.5} fill={ui.ink2}>at every rising edge after reset</text>}
        </Clicky>

        <text x={4} y={tY + 12} fontSize={fs - 1} fill={ui.ink2} fontWeight="700">{narrow ? 'edge (ns)' : 'rising edge (ns)'}</text>
        {r.checks.map((c, i) => (
          <text key={c.t} x={labW + (i + 0.5) * colW} y={tY + 12} fontSize={fs - 2.5} textAnchor="middle" fontFamily={MONO} fill={ui.ink2}>{c.t}</text>
        ))}
        {tRows.map((row, j) => {
          const y = tY + 20 + j * rowH;
          return (
            <g key={row.k}>
              <text x={4} y={y + rowH / 2 + 4} fontSize={fs - 0.5} fontFamily={MONO} fill={ui.ink} fontWeight="600">{row.label}</text>
              {r.checks.map((c, i) => {
                const txt = row.get(c);
                const bad = c.mismatch;
                const color = txt === 'X' ? signal.unknown : row.k === 'ok' ? (bad ? ui.bad : txt === '?' ? signal.unknown : ui.ok) : ui.ink;
                return (
                  <g key={c.t}>
                    <rect x={labW + i * colW + 1} y={y + 1} width={colW - 2} height={rowH - 2} rx="3" fill={bad ? '#fbe7e2' : txt === 'X' ? '#fbe7e2' : '#fffaf0'} stroke={bad && row.k === 'ok' ? ui.bad : ui.grid} />
                    <text x={labW + (i + 0.5) * colW} y={y + rowH / 2 + 4} fontSize={fs} textAnchor="middle" fontFamily={MONO} fontWeight={row.k === 'ok' || bad ? 800 : 500} fill={color}>{txt}</text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      <div className={`fk-panel fk-panel--${v.tone}`} aria-live="polite">
        <p className="fk-panel__title">{v.title}</p>
        <p>{v.body}</p>
      </div>
    </FigureFrame>
  );
}
