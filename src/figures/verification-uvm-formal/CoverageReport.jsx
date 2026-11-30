import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { REPORT_LINES, ANNOTATE_MIN, lineMarker, lineCount, codeCoverage, functionalCoverage, FILL_BINS, OPS, CROSS_HITS } from './verifyModel.js';
import { MONO } from './layout.js';

// Aha: code coverage points at lines that never ran (the overflow branch); functional coverage points at
// scenarios from the plan that never happened, even where every line ran (a write and a read together
// while the FIFO is empty).

const MARKER_TEXT = {
  ' ': 'A space: every coverage point on this line was hit at least the minimum number of times (10 by default).',
  '~': 'A tilde: some points on this line reached the minimum and some did not. Usually an if whose one side almost never happened. Open the points to see which.',
  '%': 'A percent sign: every point on this line is below the minimum. In effect, no test ran this code. Decide: dead code, impossible by design, or a missing test?',
};

const CELL_TEXT = (op, bin, n) =>
  n > 0
    ? `${OPS[op]} while the FIFO is ${FILL_BINS[bin]}: seen ${n.toLocaleString('en-US')} times.`
    : `${OPS[op]} while the FIFO is ${FILL_BINS[bin]}: never seen. This is a scenario from the plan that no test produced.${op === 2 && bin === 0 ? ' Code coverage cannot show it: the underflow line did run, 3 times, but only for a read on its own.' : ''}`;

export default function CoverageReport() {
  const [sel, setSel] = useState({ kind: 'line', i: 10 });
  const [open, setOpen] = useState(() => new Set([7]));
  const cc = codeCoverage();
  const fc = functionalCoverage();

  let panel;
  if (sel.kind === 'line') {
    const l = REPORT_LINES[sel.i];
    const m = lineMarker(l.points);
    panel = (
      <>
        <p className="fk-panel__title" style={{ fontFamily: MONO }}>{l.code.trim()}</p>
        <p>{m === null ? 'No coverage point starts on this line.' : MARKER_TEXT[m]}</p>
      </>
    );
  } else {
    panel = (
      <>
        <p className="fk-panel__title">Functional coverage bin</p>
        <p>{CELL_TEXT(sel.op, sel.bin, CROSS_HITS[sel.op][sel.bin])}</p>
      </>
    );
  }

  const markerColor = (m) => (m === '%' ? ui.bad : m === '~' ? '#b38600' : ui.ok);

  return (
    <FigureFrame
      title="Read a coverage report"
      kind="interactive"
      hint="Click a line marked % or ~ in the report, then click an empty square in the table below it."
      caption="Code coverage, counted automatically from the RTL, shows code that never ran: the overflow line. Functional coverage, written from the plan, shows situations that never happened, even where every line ran. Neither says the results were right."
      illustrative="the counts are made up for a small first-in, first-out (FIFO) buffer; the markers and layout follow the verilator_coverage manual."
      description={`Annotated code coverage: ${cc.hit} of ${cc.total} coverage points reached the minimum of ${ANNOTATE_MIN} hits (${cc.pct} %). The overflow line was never run and the underflow line ran only 3 times. Functional coverage: ${fc.hit} of ${fc.total} cross bins hit (${fc.pct} %); never seen: a write while full, a write and a read together while empty, and a write and a read together while full.`}
      controls={
        <>
          <Readout label="Code points covered" value={`${cc.hit} / ${cc.total} (${cc.pct} %)`} />
          <Readout label="Functional bins hit" value={`${fc.hit} / ${fc.total} (${fc.pct} %)`} />
        </>
      }
    >
      <div style={{ padding: '10px 12px 0', overflowX: 'auto' }}>
        <p className="fk-panel__meta" style={{ margin: '0 0 4px' }}>verilator_coverage --annotate fifo.sv (minimum {ANNOTATE_MIN} hits)</p>
        <div role="list" style={{ fontFamily: MONO, fontSize: '0.82rem', lineHeight: 1.5, background: '#fffaf0', border: `1px solid ${ui.grid}`, borderRadius: 8, padding: '6px 0' }}>
          {REPORT_LINES.map((l, i) => {
            const m = lineMarker(l.points);
            const isSel = sel.kind === 'line' && sel.i === i;
            const isOpen = open.has(i);
            return (
              <div role="listitem" key={i}>
                <button
                  type="button"
                  aria-pressed={isSel}
                  aria-expanded={l.points ? isOpen : undefined}
                  onClick={() => {
                    setSel({ kind: 'line', i });
                    if (l.points) setOpen((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; });
                  }}
                  style={{ display: 'block', width: '100%', textAlign: 'left', font: 'inherit', border: 0, padding: '0 10px', whiteSpace: 'pre', cursor: 'pointer', color: ui.ink, background: isSel ? '#f6dcb6' : m === '%' ? '#fbe7e2' : m === '~' ? '#fbf1d0' : 'transparent' }}
                >
                  <span style={{ color: m ? markerColor(m) : ui.ink2, fontWeight: 800 }}>{m === null ? ' ' : m}</span>
                  <span style={{ color: ui.ink2 }}>{m === null ? '      ' : lineCount(l.points)}</span>
                  {'  '}
                  {l.code}
                </button>
                {l.points && isOpen && l.points.map((p, k) => (
                  <div key={k} style={{ padding: '0 10px', whiteSpace: 'pre', color: p.count >= ANNOTATE_MIN ? ui.ok : ui.bad }}>
                    {`${p.count >= ANNOTATE_MIN ? '+' : '-'}${String(p.count).padStart(6, '0')}  point: type=${p.type} comment=${p.comment}`}
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        <p className="fk-panel__meta" style={{ margin: '10px 0 4px' }}>Functional coverage: cross of operation × FIFO fill level</p>
        <table style={{ borderCollapse: 'separate', borderSpacing: 3, fontSize: '0.82rem', width: '100%', maxWidth: 520 }}>
          <thead>
            <tr>
              <th />
              {FILL_BINS.map((b) => (
                <th key={b} style={{ fontWeight: 700, color: ui.ink2 }}>{b}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {OPS.map((op, oi) => (
              <tr key={op}>
                <th style={{ textAlign: 'right', paddingRight: 6, fontWeight: 700, whiteSpace: 'nowrap' }}>{op}</th>
                {FILL_BINS.map((b, bi) => {
                  const n = CROSS_HITS[oi][bi];
                  const isSel = sel.kind === 'cell' && sel.op === oi && sel.bin === bi;
                  return (
                    <td key={b} style={{ padding: 0 }}>
                      <button
                        type="button"
                        aria-pressed={isSel}
                        aria-label={CELL_TEXT(oi, bi, n)}
                        onClick={() => setSel({ kind: 'cell', op: oi, bin: bi })}
                        style={{ width: '100%', minHeight: 32, font: 'inherit', fontFamily: MONO, cursor: 'pointer', borderRadius: 6, border: `${isSel ? 3 : 1}px solid ${isSel ? ui.accent : n ? ui.grid : ui.bad}`, background: n ? '#dfe7f5' : '#fbe7e2', color: n ? ui.ink : ui.bad, fontWeight: n ? 400 : 800 }}
                      >
                        {n ? n.toLocaleString('en-US') : '0'}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="fk-panel" aria-live="polite">{panel}</div>
    </FigureFrame>
  );
}
