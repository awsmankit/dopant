import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { FORMAL_DESIGNS, modelCheck, boundedVerdict, sequencesCovered } from './verifyModel.js';
import { useWidth, MONO } from './layout.js';
import { Pill } from './parts.jsx';

// Aha: a bounded check covers every input sequence up to its depth, not a sample. Below the bug's depth
// it says "no failure" and proves nothing beyond; at the bug's depth it returns the shortest
// counterexample as a waveform. For the correct design, once no new state can be reached, it is a proof.

const MAX_K = 10;
const RESULTS = { ok: modelCheck('ok'), bug: modelCheck('bug') };
const ROWS = [
  { key: 'rst', name: 'rst_n', bit: true, map: (c) => (c.rst ? 0 : 1) },
  { key: 'iv', name: 'in_valid', bit: true },
  { key: 'id', name: 'in_data' },
  { key: 'or', name: 'out_ready', bit: true },
  { key: 'ov', name: 'out_valid', bit: true },
  { key: 'od', name: 'out_data' },
];

export default function FormalBmc() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [design, setDesign] = useState('bug');
  const [k, setK] = useState(3);
  const result = RESULTS[design];
  const v = boundedVerdict(result, k);
  const trace = v.kind === 'fail' ? result.counterexample : null;

  const W = narrow ? 360 : 760;
  const nameW = narrow ? 76 : 120;
  const colW = (W - nameW - 10) / MAX_K;
  const top = 78;
  const rowH = narrow ? 30 : 32;
  const H = top + 28 + ROWS.length * rowH + 34;
  const fs = narrow ? 11 : 12.5;
  const cx = (c) => nameW + (c - 1) * colW; // left edge of cycle c
  const axisY = top + 10;
  const ry = (i) => axisY + 18 + i * rowH;
  const setDepth = (x) => setK(Math.max(1, Math.min(MAX_K, Math.round((x - nameW) / colW))));
  const seqs = sequencesCovered(k);

  const verdictText = v.kind === 'fail'
    ? `Counterexample found at cycle ${v.cycle}: reset, load a value, stall the receiver while a new value arrives, and the held value is overwritten. a_hold fails at cycle ${v.cycle}.`
    : v.kind === 'proved'
      ? `Proved for every depth. After ${result.fixpoint} cycles no new state can be reached (${v.states} states in all), and every move from every one of them keeps the rule.`
      : `No failure in the first ${k} ${k === 1 ? 'cycle' : 'cycles'}, for every possible input. That says nothing about cycle ${k + 1}: drag the depth further.`;

  return (
    <FigureFrame
      title="A bounded check tries every input, up to a depth"
      kind="interactive"
      hint="Drag the orange depth handle to the right, one cycle at a time. Then click the design line to fix the bug and drag again."
      caption="A formal tool does not pick inputs: it considers all of them, cycle by cycle, up to the depth you give it. If the rule can break, it returns the shortest waveform that breaks it, a counterexample. If no new state can be reached, the check becomes a proof."
      illustrative="in_data takes two values so the search stays small; a real tool reasons about all 256 values with a solver instead of listing them."
      description={`Design: ${FORMAL_DESIGNS[design].label}. Depth ${k} cycles covers ${seqs.toLocaleString('en-US')} input sequences. ${verdictText}`}
      controls={
        <>
          <Readout label="Depth" value={`${k} ${k === 1 ? 'cycle' : 'cycles'}`} />
          <Readout label="Input sequences covered" value={seqs.toLocaleString('en-US')} />
          <Readout label="Result" value={v.kind === 'fail' ? 'counterexample' : v.kind === 'proved' ? 'proved' : 'no failure yet'} tone={v.kind === 'fail' ? 'bad' : v.kind === 'proved' ? 'good' : undefined} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bounded model check of a pipeline stage">
        <text x={8} y={18} fontSize={fs} fontWeight="800" fill={ui.ink}>Design under check (click to switch):</text>
        <Pill
          x={8} y={26} w={narrow ? 344 : 380} fs={fs - 0.5}
          on={design === 'bug'}
          onToggle={() => setDesign((d) => (d === 'bug' ? 'ok' : 'bug'))}
          text={design === 'bug' ? 'bug: in_ready = 1 (always accepts)' : 'fixed: in_ready = !out_valid || out_ready'}
          label="Switch between the buggy and the fixed design"
        />
        {!narrow && (
          <text x={400} y={42} fontSize={fs - 1} fontFamily={MONO} fill={ui.ink2}>rule: a_hold (hold the offer while not ready)</text>
        )}

        {/* checked region */}
        <rect x={nameW} y={axisY + 6} width={k * colW} height={ROWS.length * rowH + 16} fill={v.kind === 'fail' ? ui.bad : v.kind === 'proved' ? ui.ok : ui.blue} opacity="0.08" />
        <line x1={nameW} x2={nameW + MAX_K * colW} y1={axisY} y2={axisY} stroke={ui.grid} strokeWidth="6" strokeLinecap="round" />
        <line x1={nameW} x2={nameW + k * colW} y1={axisY} y2={axisY} stroke={ui.accent} strokeWidth="6" strokeLinecap="round" />
        <text x={nameW - 8} y={axisY + 4} fontSize={fs - 1} textAnchor="end" fontWeight="700" fill={ui.ink}>depth</text>
        {Array.from({ length: MAX_K }, (_, j) => (
          <text key={j} x={cx(j + 1) + colW / 2} y={H - 12} fontSize={fs - 2} textAnchor="middle" fill={j < k ? ui.ink : ui.ink2}>{narrow ? j + 1 : `cycle ${j + 1}`}</text>
        ))}

        {ROWS.map((row, i) => (
          <text key={row.key} x={nameW - 8} y={ry(i) + rowH / 2 + 4} fontSize={fs - 0.5} fontFamily={MONO} textAnchor="end" fill={ui.ink}>{row.name}</text>
        ))}

        {trace
          ? ROWS.map((row, i) => {
              const val = (c) => (row.map ? row.map(c) : c[row.key]);
              const y0 = ry(i) + 6;
              const y1 = ry(i) + rowH - 6;
              return (
                <g key={row.key}>
                  {trace.map((c, j) => {
                    const x0 = cx(c.cycle);
                    const x1 = x0 + colW;
                    const x = val(c);
                    if (x === null || x === undefined) {
                      return <text key={j} x={x0 + colW / 2} y={(y0 + y1) / 2 + 4} fontSize={fs - 2} textAnchor="middle" fill={ui.ink2}>·</text>;
                    }
                    if (row.bit) {
                      const y = x ? y0 : y1;
                      const prev = j > 0 ? val(trace[j - 1]) : null;
                      const py = prev === null || prev === undefined ? y : prev ? y0 : y1;
                      return (
                        <g key={j}>
                          <rect x={x0} y={y0} width={colW} height={y1 - y0} fill={signal.high} opacity={x ? 0.13 : 0} />
                          <path d={`M${x0},${py} L${x0},${y} L${x1},${y}`} fill="none" stroke={ui.ink} strokeWidth="2" />
                        </g>
                      );
                    }
                    return (
                      <g key={j}>
                        <path d={`M${x0 + 3},${y0} L${x1 - 3},${y0} L${x1},${(y0 + y1) / 2} L${x1 - 3},${y1} L${x0 + 3},${y1} L${x0},${(y0 + y1) / 2} Z`} fill={row.key === 'od' && c.fail ? '#f6c9c0' : '#fff3df'} stroke={ui.ink2} />
                        <text x={x0 + colW / 2} y={(y0 + y1) / 2 + 4} fontSize={fs - 1.5} fontFamily={MONO} textAnchor="middle" fill={ui.ink}>{x}</text>
                      </g>
                    );
                  })}
                </g>
              );
            })
          : (
            <text x={nameW + 8} y={ry(2) + rowH / 2 + 4} fontSize={fs} textAnchor="start" fill={v.kind === 'proved' ? ui.ok : ui.blue} fontWeight="700">
              {v.kind === 'proved' ? 'proved: every input, every depth' : `all ${seqs.toLocaleString('en-US')} input ${seqs === 1 ? 'sequence' : 'sequences'}: no failure`}
            </text>
          )}

        {trace && (
          <g pointerEvents="none">
            <line x1={cx(v.cycle)} x2={cx(v.cycle)} y1={ry(0)} y2={ry(ROWS.length)} stroke={ui.bad} strokeWidth="2" strokeDasharray="4 3" />
            <rect x={cx(v.cycle)} y={ry(ROWS.length - 1) + 3} width={colW} height={rowH - 6} fill="none" stroke={ui.bad} strokeWidth="2.5" rx="4" />
            <text x={cx(v.cycle) + colW + 6} y={ry(ROWS.length - 1) + rowH / 2 + 4} fontSize={fs - 1} fontWeight="800" fill={ui.bad}>{narrow ? '✗ a_hold' : '✗ a_hold fails: data changed while stalled'}</text>
          </g>
        )}

        <DragHandle
          svgRef={svgRef}
          x={nameW + k * colW}
          y={axisY}
          axis="x"
          label="Depth of the bounded check, in cycles"
          valueText={`${k} cycles`}
          onDrag={({ x }) => setDepth(x)}
          onStep={(dir, big) => setK((d) => Math.max(1, Math.min(MAX_K, d + dir * (big ? 3 : 1))))}
        />
      </svg>
      <div className={`fk-panel ${v.kind === 'fail' ? 'fk-panel--bad' : v.kind === 'proved' ? 'fk-panel--ok' : ''}`} aria-live="polite">
        <p className="fk-panel__title">{v.kind === 'fail' ? 'Counterexample' : v.kind === 'proved' ? 'Proof' : 'Bounded pass'}</p>
        <p>{verdictText}</p>
      </div>
    </FigureFrame>
  );
}
