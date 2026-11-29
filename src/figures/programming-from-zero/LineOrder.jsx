import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui, signal } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { CODE_BG, CODE_INK, MONO, Lamp } from './codeParts.jsx';
import { BLINK_ORDER, ORDER_LINES, looksLike, moveLine, runOrder } from './programModel.js';

// Four lines of Blink's loop(). Drag a line to a new place; the timeline shows what the LED does over
// two passes of loop(), and a lamp plays it back in real time.

const PASSES = 2;

export default function LineOrder() {
  const [order, setOrder] = useState(BLINK_ORDER);
  const [dragId, setDragId] = useState(null);
  const [t, setT] = useState(0);
  const listRef = useRef(null);
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 520;
  const reduced = useReducedMotion();
  const run = runOrder(order, PASSES);
  const verdict = looksLike(order);

  // Play the LED back in real time, looping over the two passes.
  useEffect(() => {
    if (reduced) return undefined;
    const start = performance.now();
    const id = setInterval(() => setT((performance.now() - start) % run.totalMs), 50);
    return () => clearInterval(id);
  }, [reduced, run.totalMs]);

  const levelAt = (ms) => {
    const s = run.segments.find((seg) => ms >= seg.t0 && ms < seg.t1);
    return s ? s.level : 0;
  };
  const lampOn = reduced ? verdict.kind === 'on' : levelAt(t) === 1;

  const onPointerDown = (id) => (e) => {
    e.preventDefault();
    setDragId(id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (dragId === null || !listRef.current) return;
    const box = listRef.current.getBoundingClientRect();
    const rowH = box.height / order.length;
    const target = Math.max(0, Math.min(order.length - 1, Math.floor((e.clientY - box.top) / rowH)));
    const from = order.indexOf(dragId);
    if (target !== from) setOrder(moveLine(order, from, target));
  };
  const onPointerUp = (e) => {
    setDragId(null);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };
  const onKeyDown = (i) => (e) => {
    const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    const to = i + d;
    if (to < 0 || to >= order.length) return;
    setOrder(moveLine(order, i, to));
    // keep focus on the moved line
    requestAnimationFrame(() => listRef.current?.querySelectorAll('[data-line]')[to]?.focus());
  };

  // timeline geometry
  const W = narrow ? 360 : 600;
  const H = 118;
  const X0 = narrow ? 34 : 46;
  const X1 = W - 14;
  const yHi = 26;
  const yLo = 74;
  const x = (ms) => X0 + (ms / run.totalMs) * (X1 - X0);
  const pts = [];
  run.segments.forEach((s) => {
    const y = s.level ? yHi : yLo;
    pts.push([x(s.t0), y], [x(s.t1), y]);
  });

  return (
    <FigureFrame
      title="The same four lines, in a different order"
      kind="interactive"
      hint="Drag a line by its handle to a new place (or focus it and press the up and down arrow keys), then watch the LED."
      caption="The chip runs the lines one after another, top to bottom, and then loop() starts again at the top. The same four lines in another order make a different program."
      illustrative="each digitalWrite is drawn as taking no time; on a real Uno it takes a few microseconds."
      description={`loop() runs these lines in order: ${order.map((id) => ORDER_LINES[id].plain).join(', ')}. ${verdict.text}`}
      controls={<Button onClick={() => setOrder(BLINK_ORDER)}>Back to Blink's order</Button>}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', padding: '10px 12px 0' }}>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div style={{ fontFamily: MONO, fontSize: 13, color: ui.ink2, marginBottom: 2 }}>void loop() {'{'}</div>
          <ol
            ref={listRef}
            aria-label="The four lines inside loop(), in the order they run"
            style={{ listStyle: 'none', margin: 0, padding: 6, background: CODE_BG, borderRadius: 8, touchAction: 'none' }}
          >
            {order.map((id, i) => {
              const line = ORDER_LINES[id];
              const held = id === dragId;
              return (
                <li
                  key={id}
                  data-line
                  tabIndex={0}
                  aria-label={`Line ${i + 1}: ${line.plain}. Use the up and down arrow keys to move it.`}
                  onPointerDown={onPointerDown(id)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  onKeyDown={onKeyDown(i)}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: 8,
                    margin: '3px 0',
                    padding: '6px 8px',
                    borderRadius: 6,
                    background: held ? ui.accent : '#4a3526',
                    color: CODE_INK,
                    cursor: held ? 'grabbing' : 'grab',
                    userSelect: 'none',
                    boxShadow: held ? '0 4px 12px rgba(0,0,0,0.35)' : 'none',
                  }}
                >
                  <span aria-hidden="true" style={{ fontSize: 16, lineHeight: 1, color: ui.accentSoft, letterSpacing: -2 }}>⋮⋮</span>
                  <span style={{ fontFamily: MONO, fontSize: 'clamp(11px, 3.1vw, 13.5px)', whiteSpace: 'pre' }}>{line.code}</span>
                  <span style={{ fontSize: 12, color: held ? '#fff' : '#e8c9a0', whiteSpace: 'nowrap', marginLeft: 'auto' }}>{line.plain}</span>
                </li>
              );
            })}
          </ol>
          <div style={{ fontFamily: MONO, fontSize: 13, color: ui.ink2, marginTop: 2 }}>{'}'} <span style={{ fontFamily: 'var(--sans)' }}>then back to the top</span></div>
        </div>
        <div style={{ flex: '0 0 auto', textAlign: 'center' }}>
          <Lamp on={lampOn} label="LED" size={56} />
        </div>
      </div>

      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`LED level over two passes of loop(). ${verdict.text}`} style={{ marginTop: 6 }}>
        <rect x={X0} y={14} width={X1 - X0} height={72} fill="#fffaf0" stroke={ui.grid} />
        <line x1={x(run.totalMs / 2)} x2={x(run.totalMs / 2)} y1={14} y2={86} stroke={ui.ink2} strokeDasharray="4 4" />
        <text x={x(run.totalMs / 4)} y={11} fontSize="12" textAnchor="middle" fill={ui.ink2}>pass 1 of loop()</text>
        <text x={x((3 * run.totalMs) / 4)} y={11} fontSize="12" textAnchor="middle" fill={ui.ink2}>pass 2</text>
        <text x={X0 - 6} y={yHi + 4} fontSize="12" textAnchor="end" fill={signal.high}>on</text>
        <text x={X0 - 6} y={yLo + 4} fontSize="12" textAnchor="end" fill={signal.low}>off</text>
        {[0, 1000, 2000, 3000, 4000].map((ms) => (
          <text key={ms} x={x(ms)} y={102} fontSize="12" textAnchor="middle" fill={ui.ink2}>{ms / 1000} s</text>
        ))}
        <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={ui.ink} strokeWidth="3" strokeLinejoin="round" />
        {run.blips.map((b, i) => (
          <g key={i}>
            <line x1={x(b.t)} x2={x(b.t)} y1={yHi - 4} y2={yLo + 4} stroke={ui.accent} strokeWidth="1.5" />
            <text x={x(b.t) + (b.t >= run.totalMs - 1 ? -4 : 4)} y={50} fontSize="11" fill={ui.accent} textAnchor={b.t >= run.totalMs - 1 ? 'end' : 'start'}>µs flash</text>
          </g>
        ))}
        {!reduced && <line x1={x(t)} x2={x(t)} y1={14} y2={86} stroke={ui.accent} strokeWidth="2" opacity="0.8" />}
      </svg>
      <div className={`fk-panel ${verdict.kind === 'blink' ? 'fk-panel--ok' : 'fk-panel--bad'}`} aria-live="polite">
        <p className="fk-panel__title">What you would see</p>
        <p>{verdict.text}</p>
      </div>
    </FigureFrame>
  );
}
