import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle, svgPoint } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { SvgSwitch, StageCell, BubbleCell, ChartDefs } from './parts.jsx';
import { useWidth } from './chartUtils.js';
import { simulate, brokenDependences, countLine, describeCycle } from './pipelineModel.js';

// Aha: with forwarding, only a load followed at once by its use still stalls (one cycle), and moving one
// independent instruction between them removes the stall. Without forwarding every close dependence
// costs up to two cycles. The learner drags instructions to reorder them and flips the forwarding
// switch drawn on the chart; every cell comes from the tested pipeline model.

const PROGRAM = ['lw x1, 0(x2)', 'add x3, x1, x4', 'sub x5, x3, x1', 'or x6, x7, x8'];
const COLS = 12; // the slowest legal order without forwarding takes 12 cycles
const op = (t) => t.split(' ')[0];

export default function PipelineDiagramAnnotated() {
  const [wrapRef, width] = useWidth(800);
  const svgRef = useRef(null);
  const [order, setOrder] = useState([0, 1, 2, 3]);
  const [forwarding, setForwarding] = useState(true);
  const [cursor, setCursor] = useState(4);
  const [dragging, setDragging] = useState(null);

  const program = order.map((i) => PROGRAM[i]);
  const r = useMemo(
    () =>
      simulate(
        order.map((i) => PROGRAM[i]),
        { forwarding },
      ),
    [order, forwarding],
  );
  const broken = brokenDependences(PROGRAM, order);
  const ok = broken.length === 0;

  const narrow = width < 560;
  const W = Math.max(320, Math.min(980, width));
  const labelW = narrow ? 0 : 172;
  const padR = 8;
  const top = narrow ? 86 : 74;
  const rowH = narrow ? 46 : 44;
  const cellTop = narrow ? 20 : 8; // narrow: the instruction's name sits on a strip above its cells
  const cellH = narrow ? 22 : 28;
  const bubbleH = narrow ? 22 : 26;
  const colW = (W - labelW - padR) / COLS;
  const fs = narrow ? 10.5 : 12.5;

  // Rows: every instruction, then one bubble row per stall cycle right under the instruction that waited.
  const layout = [];
  let y = top;
  r.rows.forEach((row, k) => {
    layout.push({ type: 'inst', k, y });
    y += rowH;
    r.stalls
      .filter((s) => s.consumer === k)
      .forEach((s) => {
        const b = r.bubbles.find((bb) => Number(Object.keys(bb.cells)[0]) === s.cycle);
        layout.push({ type: 'bubble', y, bubble: b });
        y += bubbleH + 4;
      });
  });
  const gridBottom = y;
  const legendY = gridBottom + 22;
  const H = legendY + (narrow ? 70 : 46);
  const instRows = layout.filter((l) => l.type === 'inst');
  const rowOf = (k) => instRows.find((l) => l.k === k);
  const cx = (c) => labelW + (c - 1) * colW;
  const setCol = (c) => setCursor(Math.max(1, Math.min(COLS, c)));

  const move = (from, to) => {
    if (to < 0 || to >= order.length || to === from) return;
    const next = order.slice();
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setOrder(next);
  };
  const onLabelDown = (k) => (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging({ k });
  };
  const onLabelMove = (e) => {
    if (!dragging || !svgRef.current) return;
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    let best = dragging.k;
    let bestD = Infinity;
    instRows.forEach((l) => {
      const d = Math.abs(p.y - (l.y + rowH / 2));
      if (d < bestD) {
        bestD = d;
        best = l.k;
      }
    });
    if (best !== dragging.k) {
      move(dragging.k, best);
      setDragging({ k: best });
    }
  };
  const onLabelUp = () => setDragging(null);

  // Arrows run down one cycle column, from the producer's row to the consumer's: data moves within a cycle.
  const arrows = [];
  const perCol = {};
  const slotOf = (c) => {
    perCol[c] = (perCol[c] ?? 0) + 1;
    return perCol[c] - 1;
  };
  r.stalls.forEach((s) => {
    // In the last waiting cycle without forwarding the producer is in WB and the value is being read.
    if (r.rows[s.producer].cells[s.cycle]?.stage === 'WB') return;
    arrows.push({
      kind: 'blocked',
      cycle: s.cycle,
      from: s.producer,
      to: s.consumer,
      slot: slotOf(s.cycle),
    });
  });
  r.forwards.forEach((f) =>
    arrows.push({
      kind: f.kind,
      cycle: f.cycle,
      from: f.producer,
      to: f.consumer,
      slot: slotOf(f.cycle),
    }),
  );

  const cursorText = describeCycle(r, cursor);
  const line = countLine(r);
  const brokenText = broken.map((d) => `${op(PROGRAM[d.to])} needs x${d.reg} from ${op(PROGRAM[d.from])}, which now comes after it`).join('; ');

  return (
    <FigureFrame
      title="Find the stall, then remove it"
      kind="interactive"
      hint="Drag an instruction by its name to reorder the program, and click the forwarding switch. Can you reach 8 cycles?"
      caption="With forwarding, only a load followed at once by its use still waits: one cycle in ID, while a bubble goes down the pipeline. One independent instruction between them hides it. Without forwarding, every close dependence costs up to two cycles."
      illustrative="the five-stage pipeline of this chapter: forwarding from EX/MEM and MEM/WB, a register file that can be written and read in the same cycle, branches not shown."
      description={`Pipeline chart, rows are instructions, columns are clock cycles 1 to ${COLS}. Forwarding ${forwarding ? 'on' : 'off'}. Order: ${program.join('; ')}. ${line}. ${ok ? 'The order keeps every dependence, so the result is correct.' : `This order gives a wrong result: ${brokenText}.`} ${cursorText}`}
      controls={
        <>
          <Readout label="Total" value={`${r.cycles} cycles`} tone={ok && r.stalls.length === 0 ? 'good' : undefined} />
          <Readout label="Stall cycles" value={String(r.stalls.length)} tone={r.stalls.length ? 'bad' : 'good'} />
          <Readout label="Result" value={ok ? 'correct' : 'wrong'} tone={ok ? 'good' : 'bad'} />
          <Button
            onClick={() => {
              setOrder([0, 1, 2, 3]);
              setForwarding(true);
            }}
            disabled={order.join() === '0,1,2,3' && forwarding}
          >
            Reset
          </Button>
          <p className="fk-steps__caption" aria-live="polite" style={{ flexBasis: '100%' }}>
            {cursorText}
          </p>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Pipeline chart of four instructions">
          <ChartDefs />
          <SvgSwitch x={narrow ? 8 : 10} y={8} on={forwarding} label="Forwarding" onToggle={() => setForwarding(!forwarding)} fs={narrow ? 12 : 13} />
          {!narrow && (
            <text x={W - padR} y={26} textAnchor="end" fontSize={12} fill={ui.ink2}>
              Click a cycle number to read that column.
            </text>
          )}

          {/* cycle cursor and header */}
          <rect x={cx(cursor)} y={top - 22} width={colW} height={gridBottom - top + 22} fill={ui.accent} opacity="0.1" />
          {!narrow && (
            <text x={labelW - 8} y={top - 8} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>
              cycle
            </text>
          )}
          {Array.from({ length: COLS }, (_, i) => i + 1).map((c) => (
            <g key={c} onClick={() => setCursor(c)} style={{ cursor: 'pointer' }}>
              <rect x={cx(c)} y={top - 26} width={colW} height={26} fill="transparent" />
              <text
                x={cx(c) + colW / 2}
                y={top - 8}
                textAnchor="middle"
                fontSize={fs}
                fontWeight={c === cursor ? 800 : 500}
                fill={c === cursor ? ui.accent : ui.ink2}
                className="fk-num"
              >
                {c}
              </text>
            </g>
          ))}
          <DragHandle
            svgRef={svgRef}
            x={cx(cursor) + colW / 2}
            y={top - 32}
            axis="x"
            hitRadius={14}
            label="Cycle to read"
            valueText={`cycle ${cursor}`}
            onDrag={(p) => setCol(Math.floor((p.x - labelW) / colW) + 1)}
            onStep={(d) => setCol(cursor + d)}
          >
            <path d="M-6,-4 L6,-4 L0,5 Z" fill={ui.accent} stroke="#fff" strokeWidth="1.2" />
          </DragHandle>

          {Array.from({ length: COLS + 1 }, (_, i) => (
            <line key={i} x1={labelW + i * colW} x2={labelW + i * colW} y1={top} y2={gridBottom} stroke={ui.grid} />
          ))}

          {layout.map((l, n) => {
            if (l.type === 'bubble') {
              return (
                <g key={`b${n}`}>
                  {!narrow && (
                    <text x={labelW - 10} y={l.y + bubbleH / 2 + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2} fontStyle="italic">
                      bubble
                    </text>
                  )}
                  {Object.entries(l.bubble.cells).map(([c, s]) => (
                    <BubbleCell key={c} x={cx(Number(c))} y={l.y} w={colW} h={bubbleH} stage={s} fs={fs} />
                  ))}
                </g>
              );
            }
            const row = r.rows[l.k];
            return (
              <g key={`i${order[l.k]}`}>
                <line x1={0} x2={W - padR} y1={l.y} y2={l.y} stroke={ui.grid} />
                {Object.entries(row.cells).map(([c, cell]) => (
                  <StageCell key={c} x={cx(Number(c))} y={l.y + cellTop} w={colW} h={cellH} stage={cell.stage} held={cell.held} fs={fs - 1} />
                ))}
              </g>
            );
          })}
          <line x1={0} x2={W - padR} y1={gridBottom} y2={gridBottom} stroke={ui.grid} />

          {arrows.map((a, n) => {
            const from = rowOf(a.from);
            const to = rowOf(a.to);
            const x = cx(a.cycle) + colW - 3 - a.slot * (narrow ? 4 : 5);
            const y1 = from.y + cellTop + cellH / 2;
            const y2 = to.y + cellTop - 1;
            const col = a.kind === 'blocked' ? ui.bad : a.kind === 'RF write-through' ? ui.blue : ui.accent;
            const marker = a.kind === 'blocked' ? 'ph-arrow-bad' : a.kind === 'RF write-through' ? 'ph-arrow-blue' : 'ph-arrow';
            const dash = a.kind === 'RF write-through' ? '4 3' : a.kind === 'blocked' ? '3 3' : undefined;
            const midY = (y1 + y2) / 2;
            return (
              <g key={n} pointerEvents="none">
                <line x1={x} x2={x} y1={y1} y2={y2} stroke={ui.paper} strokeWidth="5" strokeLinecap="round" />
                <line x1={x} x2={x} y1={y1} y2={y2} stroke={col} strokeWidth="2.2" strokeDasharray={dash} markerEnd={`url(#${marker})`} />
                <circle cx={x} cy={y1} r="3" fill={col} stroke={ui.paper} strokeWidth="1.2" />
                {a.kind === 'blocked' && (
                  <g>
                    <line x1={x - 4} x2={x + 4} y1={midY - 4} y2={midY + 4} stroke={ui.bad} strokeWidth="2.4" />
                    <line x1={x - 4} x2={x + 4} y1={midY + 4} y2={midY - 4} stroke={ui.bad} strokeWidth="2.4" />
                  </g>
                )}
              </g>
            );
          })}

          {/* instruction labels last, so they sit above the arrows on narrow screens */}
          {instRows.map((l) => {
            const row = r.rows[l.k];
            const isDrag = dragging?.k === l.k;
            const badRow = broken.some((d) => order.indexOf(d.to) === l.k || order.indexOf(d.from) === l.k);
            const lx = narrow ? 2 : 3;
            const ly = narrow ? l.y + 1 : l.y + 6;
            const lw = narrow ? row.inst.text.length * 12 * 0.632 + 26 : labelW - 10;
            const lh = narrow ? 17 : rowH - 12;
            return (
              <g
                key={`l${order[l.k]}`}
                tabIndex={0}
                role="button"
                aria-roledescription="draggable instruction"
                aria-label={`${row.inst.text}, position ${l.k + 1} of 4. Press arrow up or down to move it.`}
                style={{
                  cursor: isDrag ? 'grabbing' : 'grab',
                  touchAction: 'none',
                }}
                className="fk-drag"
                onPointerDown={onLabelDown(l.k)}
                onPointerMove={onLabelMove}
                onPointerUp={onLabelUp}
                onPointerCancel={onLabelUp}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    move(l.k, l.k + (e.key === 'ArrowUp' ? -1 : 1));
                  }
                }}
              >
                <rect
                  x={lx}
                  y={ly}
                  width={lw}
                  height={lh}
                  rx={6}
                  fill={isDrag ? '#fff3df' : '#fffaf0'}
                  stroke={isDrag ? ui.accent : badRow ? ui.bad : '#dfc59a'}
                  strokeWidth={isDrag || badRow ? 2 : 1.4}
                />
                {[0, 1, 2].map((d) => (
                  <g key={d}>
                    <circle cx={lx + 7} cy={ly + lh / 2 - 4 + d * 4} r={1.3} fill={ui.accent} />
                    <circle cx={lx + 11} cy={ly + lh / 2 - 4 + d * 4} r={1.3} fill={ui.accent} />
                  </g>
                ))}
                <text x={lx + 18} y={ly + lh / 2 + 4.3} fontSize={narrow ? 12 : 13} style={{ fontFamily: 'var(--mono)' }} fill={ui.ink} fontWeight="600">
                  {row.inst.text}
                </text>
                <rect x={lx - 2} y={ly - 2} width={lw + 4} height={lh + 4} rx={8} fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
              </g>
            );
          })}

          <g transform={`translate(${narrow ? 6 : 10} ${legendY})`} fontSize={fs - 1} fill={ui.ink2}>
            {[
              {
                col: ui.accent,
                dash: undefined,
                t: 'forwarded from EX/MEM or MEM/WB',
              },
              {
                col: ui.blue,
                dash: '4 3',
                t: 'register file: written and read in one cycle',
              },
              { col: ui.bad, dash: '3 3', t: 'value not ready: wait' },
            ].map((g, i) => {
              const gx = narrow ? 0 : [0, 240, 530][i];
              const gy = narrow ? i * 15 : 0;
              return (
                <g key={i} transform={`translate(${gx} ${gy})`}>
                  <line x1={0} x2={18} y1={-4} y2={-4} stroke={g.col} strokeWidth="2.4" strokeDasharray={g.dash} />
                  <text x={24} y={0}>
                    {g.t}
                  </text>
                </g>
              );
            })}
          </g>
          <text x={narrow ? 6 : labelW} y={H - 10} fontSize={narrow ? 13.5 : 16} fontWeight="800" fill={ok ? ui.ink : ui.bad} className="fk-num">
            {line}
            {ok ? '' : ' (wrong result)'}
          </text>
        </svg>
        {!ok && (
          <p className="fk-panel fk-panel--bad" role="alert">
            This order changes what the program computes: {brokenText}.
          </p>
        )}
      </div>
    </FigureFrame>
  );
}
