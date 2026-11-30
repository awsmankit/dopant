import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { CORNERS, DERATE, cornerCheck, timingReport } from './signoffModel.js';
import { signedPs } from './format.js';

// Aha: a timing report is the setup (or hold) equation written out one term per line. The launch half
// sums to the arrival time, the capture half to the required time, and the last line subtracts them.

const fmt = (v) => (v === null ? '' : v.toFixed(1));

function explain(term, corner) {
  const c = CORNERS[corner];
  const k = cornerCheck(corner);
  const setup = c.check === 'setup';
  const [dl, dc] = setup ? [DERATE.late, DERATE.early] : [DERATE.early, DERATE.late];
  const E = {
    launchEdge: 'The clock edge that launches the data leaves the clock source. Time starts here, at 0.',
    launchLatency: `Launch clock latency: the edge's trip through the clock tree to FF1. ${k.launchTotal} ps, times the ${setup ? 'late' : 'early'} variation margin ×${dl}, is ${k.launch} ps.`,
    launchPin: 'The edge arrives at FF1’s clock pin. The ^ means a rising edge.',
    clkToQ: `Clock-to-Q: FF1 takes ${k.clkToQ} ps (${c.clkToQ} × ${dl}) to show the new value on its output Q.`,
    logic: `One cell, and the wire into it. Its delay already includes the ×${dl} margin. ^ marks a rising output, v a falling one. Look first for the biggest number in this column.`,
    endPin: 'The data reaches FF2’s D input. Nothing is added here.',
    arrival: 'Data arrival time: the running total of every line above it.',
    captureEdge: setup
      ? `The next clock edge, one period later: ${c.period} ps. Setup checks against the next edge.`
      : 'The same clock edge, at 0. Hold checks against the edge that launched the data, so no period appears.',
    captureLatency: `Capture clock latency to FF2: ${k.captureTotal} ps × ${dc} (${setup ? 'early' : 'late'}, the pessimistic direction for ${c.check}) = ${k.capture} ps.`,
    uncertainty: setup
      ? `Clock uncertainty: ${c.uncertainty} ps of margin for jitter, taken away from the time available.`
      : `Hold uncertainty: ${c.uncertainty} ps of margin, added to the time the old data must stay.`,
    crpr: `Clock reconvergence pessimism: the shared trunk (${c.trunk} ps) was counted late on one side and early on the other. Credit = ${c.trunk} × (1.05 − 0.95) = ${k.crpr} ps.`,
    capturePin: 'The capture edge arrives at FF2’s clock pin.',
    setupTime: `Library setup time: FF2 needs the data ${c.setup} ps before its edge, from the cell library (Liberty file).`,
    holdTime: `Library hold time: FF2 needs the old data held ${c.hold} ps after its edge.`,
    required: setup ? 'Data required time: the latest moment the data may arrive.' : 'Data required time: the earliest moment new data may arrive.',
    slack: setup ? 'Slack = required − arrival. Negative means the data is late: VIOLATED.' : 'Hold slack = arrival − required. Negative means the new data comes too early: VIOLATED.',
  };
  return E[term];
}

const EQ = {
  setup: [
    ['slack = (', null],
    ['T', ['captureEdge']],
    [' + ', null],
    ['capture latency', ['captureLatency', 'capturePin']],
    [' − ', null],
    ['uncertainty', ['uncertainty']],
    [' + ', null],
    ['credit', ['crpr']],
    [' − ', null],
    ['setup', ['setupTime']],
    [') − (', null],
    ['launch latency', ['launchEdge', 'launchLatency', 'launchPin']],
    [' + ', null],
    ['clock-to-Q', ['clkToQ']],
    [' + ', null],
    ['logic and wires', ['logic', 'endPin']],
    [')', null],
  ],
  hold: [
    ['slack = (', null],
    ['launch latency', ['launchEdge', 'launchLatency', 'launchPin']],
    [' + ', null],
    ['clock-to-Q', ['clkToQ']],
    [' + ', null],
    ['logic and wires', ['logic', 'endPin']],
    [') − (', null],
    ['capture latency', ['captureEdge', 'captureLatency', 'capturePin']],
    [' + ', null],
    ['hold', ['holdTime']],
    [' + ', null],
    ['uncertainty', ['uncertainty']],
    [' − ', null],
    ['credit', ['crpr']],
    [')', null],
  ],
};

const HALF = { launch: '#2457b5', capture: '#d9621f', slack: '#2e1f14' };

export default function TimingReport() {
  const [corner, setCorner] = useState('slow');
  const [sel, setSel] = useState(1);
  const rep = timingReport(corner);
  const row = rep.rows[Math.min(sel, rep.rows.length - 1)];
  const eq = EQ[rep.check];
  const groupTerms = row.term === 'arrival' ? ['launchEdge', 'launchLatency', 'launchPin', 'clkToQ', 'logic', 'endPin'] : row.term === 'required' ? ['captureEdge', 'captureLatency', 'uncertainty', 'crpr', 'capturePin', 'setupTime', 'holdTime'] : row.term === 'slack' ? 'all' : [row.term];
  const lit = (terms) => terms && (groupTerms === 'all' || terms.some((t) => groupTerms.includes(t)));

  const pick = (i) => setSel(i);
  const onKey = (e, i) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel(Math.min(rep.rows.length - 1, i + 1)); document.getElementById(`tr-row-${i + 1}`)?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSel(Math.max(0, i - 1)); document.getElementById(`tr-row-${i - 1}`)?.focus(); }
  };

  return (
    <FigureFrame
      title="Read a timing report line by line"
      kind="interactive"
      hint="Click any line of the report (or use the arrow keys) to see what it means and which term of the equation it is."
      caption="The launch half adds up to the data arrival time, the capture half to the data required time, and the last line is their difference. The setup report (path type max) uses the next clock edge; the hold report (min) uses the same edge, so the period is missing."
      illustrative="the chapter's constructed example in the layout of OpenSTA's report_checks, in picoseconds; cell names are invented."
      description={`${rep.check === 'setup' ? 'Setup' : 'Hold'} report, path type ${rep.pathType}. ${rep.rows.map((r) => `${r.desc}${r.delay !== null ? ` ${fmt(r.delay)}` : ''} at ${fmt(r.time)}`).join('; ')}.`}
      controls={
        <Segmented
          label="Report"
          value={corner}
          onChange={(v) => { setCorner(v); setSel(1); }}
          options={[{ value: 'slow', label: 'Setup (max), slow corner' }, { value: 'fast', label: 'Hold (min), fast corner' }]}
        />
      }
    >
      <div style={{ padding: '10px 12px 4px', fontSize: '0.9rem' }}>
        <div style={{ fontFamily: 'var(--mono, ui-monospace, Menlo, monospace)', fontSize: '0.8rem', lineHeight: 1.45, color: ui.ink2, marginBottom: 6 }}>
          <div>Startpoint: FF1 (rising edge-triggered flip-flop clocked by clk)</div>
          <div>Endpoint: FF2 (rising edge-triggered flip-flop clocked by clk)</div>
          <div>Path Group: clk · Path Type: <b style={{ color: ui.ink }}>{rep.pathType}</b> ({rep.check})</div>
        </div>
        <div role="listbox" aria-label="Timing report lines" style={{ fontFamily: 'var(--mono, ui-monospace, Menlo, monospace)', fontSize: '0.82rem', border: `1px solid ${ui.grid}`, borderRadius: 8, background: '#fffaf0', overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '4.2em 4.4em 1em 1fr', gap: '0 6px', padding: '4px 8px', color: ui.ink2, borderBottom: `1px solid ${ui.grid}` }}>
            <span style={{ textAlign: 'right' }}>Delay</span>
            <span style={{ textAlign: 'right' }}>Time</span>
            <span />
            <span>Description</span>
          </div>
          {rep.rows.map((r, i) => {
            const on = i === sel;
            const isTotal = r.delay === null;
            const bad = r.term === 'slack' && r.time < 0;
            return (
              <div
                key={`${corner}-${i}`}
                id={`tr-row-${i}`}
                role="option"
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                onClick={() => pick(i)}
                onKeyDown={(e) => onKey(e, i)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '4.2em 4.4em 1em 1fr',
                  gap: '0 6px',
                  padding: '3px 8px 3px 5px',
                  cursor: 'pointer',
                  borderLeft: `3px solid ${HALF[r.half]}`,
                  background: on ? '#fde3cc' : 'transparent',
                  outline: on ? `2px solid ${ui.accent}` : 'none',
                  outlineOffset: -2,
                  fontWeight: isTotal ? 800 : 400,
                  color: bad ? ui.bad : r.term === 'slack' ? ui.ok : ui.ink,
                  borderTop: r.term === 'slack' ? `1px solid ${ui.grid}` : 'none',
                }}
              >
                <span style={{ textAlign: 'right' }}>{fmt(r.delay)}</span>
                <span style={{ textAlign: 'right' }}>{fmt(r.time)}</span>
                <span>{r.edge}</span>
                <span>{r.desc}</span>
              </div>
            );
          })}
        </div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: '0.8rem', color: ui.ink2, margin: '6px 2px' }}>
          <span><span style={{ color: HALF.launch, fontWeight: 800 }}>▌</span> launch half: when the data arrives</span>
          <span><span style={{ color: HALF.capture, fontWeight: 800 }}>▌</span> capture half: when it is required</span>
        </div>
      </div>
      <div className={`fk-panel${row.term === 'slack' ? (rep.slack >= 0 ? ' fk-panel--ok' : ' fk-panel--bad') : ''}`} aria-live="polite">
        <p className="fk-panel__title">{row.desc}{row.term === 'slack' ? ` = ${signedPs(rep.slack)}` : ''}</p>
        <p>{explain(row.term, corner)}</p>
        <p className="fk-panel__meta" style={{ marginTop: 6, lineHeight: 1.7 }}>
          {eq.map(([txt, terms], i) => (
            <span
              key={i}
              style={terms ? { padding: '1px 4px', borderRadius: 4, background: lit(terms) ? ui.accent : 'transparent', color: lit(terms) ? '#fff' : ui.ink, fontWeight: lit(terms) ? 800 : 600 } : undefined}
            >
              {txt}
            </span>
          ))}
        </p>
      </div>
    </FigureFrame>
  );
}
