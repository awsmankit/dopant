import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { PROGRAM, MTVEC, trapRun, hex } from './trapModel.js';

// A trap, drawn as the order in which code runs. The learner clicks an instruction: in "timer
// interrupt" mode the timer fires while that instruction runs; in "page fault" mode that load or store
// touches an unmapped page. Numbered badges show the order; arrows show the jump in and the return.

const FAULT_COLOR = ui.bad;

export default function TrapTimeline() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const [kind, setKind] = useState('interrupt');
  const [at, setAt] = useState({ interrupt: 2, exception: 1 });
  const r = trapRun(kind, at[kind]);

  const W = narrow ? 350 : 720;
  const fs = narrow ? 11.5 : 13;
  const rowH = narrow ? 28 : 30;
  const gap = 4;
  const top = 34;
  const pX = narrow ? 34 : 40;
  const pW = narrow ? W - pX - 34 : 300;
  const hX = narrow ? pX : 396;
  const hW = narrow ? pW : W - hX - 12;
  const hTop = narrow ? top + PROGRAM.length * (rowH + gap) + 44 : top;
  const pY = (i) => top + i * (rowH + gap);
  const hY = (i) => hTop + i * (rowH + gap); // row 0 is the hardware's trap entry
  const H = Math.max(hY(5), pY(PROGRAM.length)) + 8;

  // execution order -> badge numbers per row
  const badges = { program: PROGRAM.map(() => []), handler: Array(5).fill(null).map(() => []) };
  let n = 1;
  let entered = false;
  for (const o of r.order) {
    if (o.lane === 'handler' && !entered) {
      badges.handler[0].push({ n: n++ });
      entered = true;
    }
    if (o.lane === 'handler') badges.handler[o.row + 1].push({ n: n++ });
    else badges.program[o.row].push({ n: n++, status: o.status });
  }

  const clickable = (i) => (kind === 'interrupt' ? i <= PROGRAM.length - 2 : !!PROGRAM[i].access);
  const pick = (i) => clickable(i) && setAt({ ...at, [kind]: i });

  const trapFromY = kind === 'interrupt' ? pY(at[kind]) + rowH + gap / 2 : pY(at[kind]) + rowH / 2;
  const returnToY = pY(r.resume) + rowH / 2;
  const mretY = hY(4) + rowH / 2;
  const entryY = hY(0) + rowH / 2;

  const arrowPath = (from, to, side) => {
    if (!narrow) {
      const x1 = side === 'in' ? pX + pW + 2 : hX - 2;
      const x2 = side === 'in' ? hX - 4 : pX + pW + 4;
      const mx = (x1 + x2) / 2;
      return `M${x1},${from} C${mx},${from} ${mx},${to} ${x2},${to}`;
    }
    // stacked layout: in-arrow runs down the right edge, the return arrow up the left edge
    if (side === 'in') {
      const x = pX + pW + 18;
      return `M${pX + pW + 2},${from} L${x},${from} L${x},${to} L${hX + hW + 4},${to}`;
    }
    const x = pX - 26;
    return `M${hX - 2},${from} L${x},${from} L${x},${to} L${pX - 4},${to}`;
  };

  const badge = (x, y, b, key) => (
    <g key={key}>
      <circle cx={x} cy={y} r={narrow ? 8 : 9} fill={b.status === 'faulted' ? FAULT_COLOR : b.status === 'rerun' ? ui.ok : ui.ink} />
      <text x={x} y={y + 3.8} textAnchor="middle" fontSize={narrow ? 9.5 : 10.5} fontWeight="800" fill="#fff">
        {b.n}
      </text>
    </g>
  );

  const handlerRows = [
    { text: narrow ? 'Hardware: set mepc, mcause; jump' : 'Hardware: set mepc and mcause, jump here', hw: true },
    ...r.handler.map((t) => ({ text: t })),
  ];

  const causeText = `${r.cause.interrupt ? 'interrupt' : 'exception'}, code ${r.cause.code}: ${r.cause.name}`;

  return (
    <FigureFrame
      title="A trap runs a handler, then returns"
      kind="interactive"
      hint={kind === 'interrupt' ? 'Click an instruction to make the timer fire while it runs.' : 'Click the load or the store to make it touch an unmapped page.'}
      caption="An interrupt lets the current instruction finish and resumes at the next one. A page fault stops the instruction that caused it, and after the handler maps the page, that same instruction runs again. The badges give the order in which everything runs."
      illustrative="the program, its addresses and the handler steps are invented, and the trap is shown going to machine mode. An operating system normally has these traps sent to supervisor mode, which uses sepc, scause, stval and sret in the same way."
      description={`${kind === 'interrupt' ? `A timer interrupt arrives while ${hex(PROGRAM[at[kind]].addr)} runs.` : `The ${PROGRAM[at[kind]].access} at ${hex(PROGRAM[at[kind]].addr)} touches an unmapped page.`} The hardware sets mepc = ${hex(r.mepc)}, mcause = ${hex(r.mcause)} (${causeText})${r.mtval ? `, mtval = ${hex(r.mtval)}` : ''}, turns interrupts off and jumps to the handler at ${hex(MTVEC)}. mret returns to ${hex(r.mepc)}.`}
      controls={
        <>
          <Segmented
            label="Trap"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'interrupt', label: 'Timer interrupt' },
              { value: 'exception', label: 'Page fault' },
            ]}
          />
          <div className="fk-panel" style={{ margin: 0, flex: '1 1 100%' }}>
            <p className="fk-num">
              <b>mepc</b> = {hex(r.mepc)} <span style={{ color: ui.ink2 }}>({kind === 'interrupt' ? 'the next instruction, not yet run' : 'the instruction that faulted'})</span>
            </p>
            <p className="fk-num" style={{ overflowWrap: 'anywhere' }}>
              <b>mcause</b> = {hex(r.mcause)} <span style={{ color: ui.ink2 }}>({causeText})</span>
            </p>
            <p className="fk-num">
              <b>mtval</b> = {r.mtval ? `${hex(r.mtval)}` : '0'} <span style={{ color: ui.ink2 }}>({r.mtval ? 'the address the access tried' : 'nothing extra for a timer'})</span>
            </p>
            <p>
              <b>Interrupts</b> are off (mstatus.MIE = 0) from the jump until mret, so the handler is not interrupted while it saves registers.
            </p>
          </div>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Order of execution around a trap" style={{ userSelect: 'none' }}>
          <defs>
            {[
              ['in', kind === 'interrupt' ? ui.accent : FAULT_COLOR],
              ['out', ui.ok],
            ].map(([id, c]) => (
              <marker key={id} id={`tt-ar-${id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill={c} />
              </marker>
            ))}
          </defs>
          <text x={pX} y={top - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Program (user mode)
          </text>
          {PROGRAM.map((ins, i) => {
            const can = clickable(i);
            const faulted = kind === 'exception' && i === at[kind];
            const fires = kind === 'interrupt' && i === at[kind];
            return (
              <g
                key={ins.addr}
                role={can ? 'button' : undefined}
                tabIndex={can ? 0 : undefined}
                aria-label={can ? `${hex(ins.addr)} ${ins.text}: ${kind === 'interrupt' ? 'make the timer fire during this instruction' : 'make this access fault'}` : undefined}
                aria-pressed={can ? fires || faulted : undefined}
                style={{ cursor: can ? 'pointer' : 'default' }}
                onClick={() => pick(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pick(i);
                  }
                }}
              >
                <rect
                  x={pX}
                  y={pY(i)}
                  width={pW}
                  height={rowH}
                  rx="5"
                  fill={faulted ? '#fbe7e2' : fires ? '#fff3df' : '#fffaf0'}
                  stroke={faulted ? FAULT_COLOR : fires ? ui.accent : can ? ui.ink2 : ui.grid}
                  strokeWidth={faulted || fires ? 2 : 1}
                  strokeDasharray={can && !(faulted || fires) && kind === 'exception' ? '4 3' : undefined}
                />
                <text x={pX + 24} y={pY(i) + rowH / 2 + 4.5} fontSize={fs} fill={ui.ink} className="fk-num">
                  <tspan fill={ui.ink2}>{hex(ins.addr)}</tspan>
                  {'  '}
                  {ins.text}
                </text>
                {fires && (
                  <text x={pX + pW - 8} y={pY(i) + rowH / 2 + 4.5} textAnchor="end" fontSize={fs - 1} fontWeight="800" fill={ui.accent}>
                    {narrow ? 'timer!' : 'timer fires'}
                  </text>
                )}
                {faulted && (
                  <text x={pX + pW - 8} y={pY(i) + rowH / 2 + 4.5} textAnchor="end" fontSize={fs - 1} fontWeight="800" fill={FAULT_COLOR}>
                    {narrow ? 'fault' : 'page fault'}
                  </text>
                )}
                {badges.program[i][0] && badge(pX + 10, pY(i) + rowH / 2, badges.program[i][0], `${i}-first`)}
                {badges.program[i][1] && badge(pX + pW + (narrow ? -64 : -100), pY(i) + rowH / 2, badges.program[i][1], `${i}-again`)}
              </g>
            );
          })}

          <text x={hX} y={hTop - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Handler at mtvec = {hex(MTVEC)}
          </text>
          <rect x={hX - 6} y={hY(1) - 3} width={hW + 12} height={hY(4) + rowH + 3 - hY(1) + 3} rx="7" fill="none" stroke={ui.ink2} strokeDasharray="2 3" />
          {handlerRows.map((row, i) => (
            <g key={i}>
              <rect x={hX} y={hY(i)} width={hW} height={rowH} rx="5" fill={row.hw ? ui.grid : '#fffaf0'} stroke={ui.ink2} strokeWidth="1" />
              <text x={hX + 24} y={hY(i) + rowH / 2 + 4.5} fontSize={fs - 0.5} fill={ui.ink} fontStyle={row.hw ? 'italic' : 'normal'}>
                {row.text}
              </text>
              {badges.handler[i].map((b, k) => badge(hX + 10, hY(i) + rowH / 2, b, `h${i}-${k}`))}
            </g>
          ))}

          <path d={arrowPath(trapFromY, entryY, 'in')} fill="none" stroke={kind === 'interrupt' ? ui.accent : FAULT_COLOR} strokeWidth="2.5" markerEnd="url(#tt-ar-in)" />
          <path d={arrowPath(mretY, returnToY, 'out')} fill="none" stroke={ui.ok} strokeWidth="2.5" markerEnd="url(#tt-ar-out)" />
        </svg>
      </div>
    </FigureFrame>
  );
}
