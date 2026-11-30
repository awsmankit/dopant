import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle, svgPoint } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { useWidth } from './cpuStyle.js';
import { run, firstDifference, hex, valueOf, testbench, BUGS } from './cpuModel.js';

// Waveform of the sum-to-10 program on the single-cycle CPU, computed by a line-by-line model of the
// chapter's Verilog. The learner drags the cursor through time; every signal's value at the cursor is
// read out and the instruction decoded. Picking a planted bug runs the same program on a CPU with one
// decode mistake, marks every value that differs, and shows what the chapter's testbench would print.

const CYCLES = 38;
const T0 = 2.5; // cycle k spans [T0 + k - 1, T0 + k] in clock periods (rising edges at 0.5, 1.5, 2.5, ...)
const T_END = T0 + CYCLES;
const ITERS = [
  { from: 4, to: 6, label: 'loop 1' },
  { from: 7, to: 9, label: 'loop 2' },
  { from: 10, to: 12, label: 'loop 3' },
  { from: 31, to: 33, label: 'loop 10' },
];

const ROWS = [
  { key: 'clk', label: 'clk', type: 'clk' },
  { key: 'rst', label: 'rst', type: 'bit' },
  { key: 'pc', label: 'pc', type: 'bus' },
  { key: 'inst', label: 'inst', type: 'bus' },
  { key: 'taken', label: 'branch & take', type: 'bit' },
  { key: 'dmemWe', label: 'dmem_we', type: 'bit' },
  { key: 'x1', label: 'x1', type: 'bus' },
  { key: 'x2', label: 'x2', type: 'bus' },
  { key: 'leds', label: 'leds', type: 'bus' },
];

/** Segments [{ t0, t1, v }] for a row, including the reset period before cycle 1. */
function segments(trace, key, wrongAt = () => false) {
  const segs = [];
  const push = (t0, t1, v, wrong = false) => {
    const last = segs[segs.length - 1];
    if (last && last.v === v && last.wrong === wrong && Math.abs(last.t1 - t0) < 1e-9) last.t1 = t1;
    else segs.push({ t0, t1, v, wrong });
  };
  if (key === 'rst') {
    push(0, T0 + 0.1, 1);
    push(T0 + 0.1, T_END, 0);
    return segs;
  }
  // before the first clock edge the PC register is unknown; the register file, RAM and LEDs start at 0
  const unknownAtStart = key === 'pc' || key === 'inst';
  if (unknownAtStart) push(0, 0.5, 'x');
  const resetVal = { pc: 0, inst: trace[0].inst, taken: 0, dmemWe: 0, x1: 0, x2: 0, leds: 0 }[key];
  push(unknownAtStart ? 0.5 : 0, T0, resetVal);
  trace.forEach((r, i) => push(T0 + i, T0 + i + 1, valueOf(r, key), wrongAt(i)));
  return segs;
}

const fmtBus = (key, v, rec) => {
  if (v === 'x') return 'x';
  if (key === 'inst') return rec ? rec.asm.split(' ')[0] : '';
  if (key === 'pc' || key === 'x1' || key === 'x2' || key === 'leds') return hex(v);
  return String(v);
};

export default function CpuSumWaveform() {
  const [wrapRef, width] = useWidth(800);
  const svgRef = useRef(null);
  const [cursor, setCursor] = useState(6);
  const [bug, setBug] = useState('none');
  const compare = bug !== 'none';
  const good = useMemo(() => run({ cycles: CYCLES }), []);
  const bad = useMemo(() => run({ cycles: CYCLES, bug }), [bug]);
  const shown = compare ? bad : good;
  const diff = useMemo(() => (compare ? firstDifference(good, bad) : null), [compare, good, bad]);
  const tb = useMemo(() => testbench(bug), [bug]);

  const narrow = width < 640;
  const W = Math.max(340, Math.min(1100, width));
  const labelW = narrow ? 70 : 104;
  const padR = 10;
  const plotW = W - labelW - padR;
  // On a narrow screen show a window of cycles around the cursor; otherwise all of them.
  const minCycleW = 30;
  const span = narrow ? Math.min(T_END, plotW / minCycleW) : T_END;
  const tStart = narrow ? Math.max(0, Math.min(T_END - span, T0 + cursor - 0.5 - span / 2)) : 0;
  const x = (t) => labelW + ((t - tStart) / span) * plotW;
  const cycW = plotW / span;

  const rulerY = 22;
  const top = narrow ? 70 : 64;
  const rowH = (row) => (row.type === 'bus' ? 30 : 24);
  const rowsY = ROWS.map((_, i) => top + ROWS.slice(0, i).reduce((acc, row) => acc + rowH(row) + 6, 0));
  const H = rowsY[ROWS.length - 1] + rowH(ROWS[ROWS.length - 1]) + 14;
  const fs = narrow ? 11 : 11.5;

  // ruler (always the whole run) used to drag the cursor
  const rx = (t) => labelW + (t / T_END) * plotW;
  const setFromRulerX = (px) => setCursor(Math.max(1, Math.min(CYCLES, Math.floor((px - labelW) / (plotW / T_END) - T0) + 1)));
  const setFromPlotX = (px) => setCursor(Math.max(1, Math.min(CYCLES, Math.floor(tStart + ((px - labelW) / plotW) * span - T0) + 1)));

  const dragging = useRef(false);
  const plotHandlers = {
    onPointerDown: (e) => {
      dragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setFromPlotX(svgPoint(svgRef.current, e.clientX, e.clientY).x);
    },
    onPointerMove: (e) => {
      if (dragging.current) setFromPlotX(svgPoint(svgRef.current, e.clientX, e.clientY).x);
    },
    onPointerUp: () => {
      dragging.current = false;
    },
  };

  const rec = shown[cursor - 1];
  const exp = good[cursor - 1];
  const cx = x(T0 + cursor - 0.5);

  const differs = (key, i) => compare && i >= 0 && valueOf(good[i], key) !== valueOf(bad[i], key);

  const renderRow = (row, ri) => {
    const y = rowsY[ri];
    const h = rowH(row);
    const hiY = y + 3;
    const loY = y + h - 3;
    if (row.type === 'clk') {
      let d = `M${x(0)},${loY}`;
      for (let t = 0; t < T_END; t += 0.5) {
        const level = Math.round(t * 2) % 2 === 1 ? hiY : loY; // high on [0.5, 1), low on [1, 1.5) ...
        d += ` L${x(t)},${level} L${x(t + 0.5)},${level}`;
      }
      return <path d={d} fill="none" stroke={ui.ink} strokeWidth="1.4" />;
    }
    const segs = segments(shown, row.key, (i) => differs(row.key, i));
    if (row.type === 'bit') {
      let d = '';
      segs.forEach((s, i) => {
        const yy = s.v ? hiY : loY;
        d += `${i ? 'L' : 'M'}${x(s.t0)},${yy} L${x(s.t1)},${yy} `;
      });
      return (
        <g>
          {segs.map((s, i) => {
            const bad1 = s.wrong;
            return s.v || bad1 ? (
              <rect key={i} x={x(s.t0)} y={hiY} width={x(s.t1) - x(s.t0)} height={loY - hiY} fill={bad1 ? ui.bad : signal.high} opacity={bad1 ? 0.25 : 0.16} />
            ) : null;
          })}
          <path d={d} fill="none" stroke={signal.high} strokeWidth="1.8" />
        </g>
      );
    }
    return (
      <g>
        {segs.map((s, i) => {
          const x0 = x(s.t0);
          const x1 = x(s.t1);
          const k = Math.min(3, (x1 - x0) / 2);
          const ci = Math.round(s.t0 - T0);
          const wrong = s.wrong;
          const isX = s.v === 'x';
          const txt = fmtBus(row.key, s.v, s.t0 >= T0 ? shown[ci] : shown[0]);
          const f = row.key === 'inst' ? fs - 2.5 : fs;
          const tw = txt.length * f * 0.6 + 3;
          return (
            <g key={i}>
              <path
                d={`M${x0},${(hiY + loY) / 2} L${x0 + k},${hiY} L${x1 - k},${hiY} L${x1},${(hiY + loY) / 2} L${x1 - k},${loY} L${x0 + k},${loY} Z`}
                fill={isX ? '#f4c9c9' : wrong ? '#f6d2d2' : '#fffaf0'}
                stroke={isX ? signal.unknown : wrong ? ui.bad : ui.ink2}
                strokeWidth={wrong ? 1.6 : 1.1}
              />
              {x1 - x0 > tw && (
                <text x={(x0 + x1) / 2} y={(hiY + loY) / 2 + 4} textAnchor="middle" fontSize={f} fontFamily="var(--mono)" fill={isX ? signal.unknown : wrong ? ui.bad : ui.ink}>
                  {txt}
                </text>
              )}
            </g>
          );
        })}
      </g>
    );
  };

  const asmLine = `${rec.asm}  (word 0x${hex(rec.inst, 8)})`;
  const caption = (() => {
    const parts = [`Cycle ${cursor}: pc = 0x${hex(rec.pc)}, executing ${rec.asm}.`];
    if (rec.branch) parts.push(rec.taken ? ` x2 = ${rec.during.x2} is not 11, so the branch is taken and pc goes back to 0x0c.` : ` The branch is not taken, so pc moves on to 0x${hex(rec.pcNext)}.`);
    if (rec.dmemWe) parts.push(` dmem_we is high: the store writes ${rec.during.x1} at the clock edge${rec.asm.includes('x4') ? ', to the LED register' : ' to RAM word 0'}.`);
    if (!rec.branch && !rec.dmemWe && rec.after.x1 !== rec.during.x1) parts.push(` At the edge x1 becomes ${rec.after.x1}.`);
    if (!rec.branch && !rec.dmemWe && rec.after.x2 !== rec.during.x2) parts.push(` At the edge x2 becomes ${rec.after.x2}.`);
    if (compare && JSON.stringify(rec) !== JSON.stringify(exp)) parts.push(` Correct CPU: pc 0x${hex(exp.pc)}, ${exp.asm}${exp.branch ? `, branch ${exp.taken ? 'taken' : 'not taken'}` : ''}.`);
    return parts.join('');
  })();

  return (
    <FigureFrame
      title="What a correct run of the sum program looks like"
      kind="interactive"
      hint="Drag along the waveform to move the cursor. Then plant a bug, read the testbench verdict, and find the first cycle where the run goes wrong."
      caption="The signature of a correct run: pc cycles 0c, 10, 14 ten times while x1 climbs 1, 3, 6 … 37 (55), the branch stops being taken at cycle 33, and the two stores pulse dmem_we at cycles 34 and 36. Debug a wrong run by finding the first value that differs, and remember that a pass only covers what the program exercised."
      description={`Waveform of the single-cycle CPU running the sum-to-10 program for ${CYCLES} cycles after reset. rst is high for the first three rising edges. pc steps 00, 04, 08, then loops 0c, 10, 14 ten times, then 18, 1c, 20, 24, 24. branch & take is high in cycles 6, 9 … 30 and low in 33. dmem_we pulses in cycles 34 and 36. x1 takes the values 0, 1, 3, 6, 0a, 0f, 15, 1c, 24, 2d, 37 and x2 counts 1 to 0b. leds is 00 until the store in cycle 36, then 37. ${bug === 'bneAsBeq' ? `Showing the planted bug (bne acts as beq): it first differs at cycle ${diff.cycle}, where the branch is not taken, so it falls through, stores 1 and lights the LEDs with 01.` : ''}${bug === 'itypeBit30' ? 'Showing the planted bit-30 bug: no signal differs, because no addi in this program has bit 30 set.' : ''} The testbench would print: ${tb.line}. Cursor at cycle ${cursor}: ${caption}`}
      controls={
        <>
          <Readout label="Cycle" value={String(cursor)} />
          <Readout label="pc" value={`0x${hex(rec.pc)}`} tone={compare && rec.pc !== exp.pc ? 'bad' : undefined} />
          <Readout label="x1 / x2" value={`${hex(rec.during.x1)} / ${hex(rec.during.x2)}`} tone={compare && (rec.during.x1 !== exp.during.x1 || rec.during.x2 !== exp.during.x2) ? 'bad' : undefined} />
          <Readout label="leds" value={hex(rec.during.leds)} tone={compare && rec.during.leds !== exp.during.leds ? 'bad' : undefined} />
          {compare && <Readout label="First difference" value={diff ? `cycle ${diff.cycle}` : 'none in 38 cycles'} tone={diff ? 'bad' : undefined} />}
          <Segmented
            label="CPU"
            value={bug}
            options={[
              { value: 'none', label: 'Correct' },
              { value: 'bneAsBeq', label: 'Bug: bne acts as beq' },
              { value: 'itypeBit30', label: 'Bug: bit 30 in every I-type' },
            ]}
            onChange={setBug}
          />
          <p className={`fk-panel ${tb.pass ? 'fk-panel--ok' : 'fk-panel--bad'}`} style={{ flexBasis: '100%', margin: '2px 0' }}>
            <span className="fk-panel__title" style={{ fontFamily: 'var(--mono)' }}>{tb.line}</span>
            <br />
            {bug === 'none' && 'The testbench checks RAM word 0 and the LEDs after 50 cycles.'}
            {bug === 'bneAsBeq' && 'The branch logic ignores funct3 bit 0. Caught: the loop exits after one pass.'}
            {bug === 'itypeBit30' && `${BUGS.itypeBit30}. Not caught: every addi here has bit 30 = 0, so this program never triggers it. Only addi with a negative immediate would.`}
          </p>
          <p className="fk-steps__caption" aria-live="polite" style={{ flexBasis: '100%' }}>
            <strong className="fk-num">{asmLine}</strong>
            <br />
            {caption}
          </p>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Waveform of the sum program">
          <defs>
            <clipPath id="csw-clip">
              <rect x={labelW} y={0} width={plotW} height={H} />
            </clipPath>
          </defs>

          {/* overview ruler: the whole run, with the cursor handle */}
          <text x={labelW - 8} y={rulerY + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>
            cycle
          </text>
          <line x1={rx(0)} x2={rx(T_END)} y1={rulerY} y2={rulerY} stroke={ui.ink2} strokeWidth="1.2" />
          <rect x={rx(0)} y={rulerY - 5} width={rx(T0) - rx(0)} height={10} fill={ui.ink2} opacity="0.15" />
          {ITERS.map((it) => (
            <rect key={it.label} x={rx(T0 + it.from - 1)} y={rulerY - 4} width={rx(T0 + it.to) - rx(T0 + it.from - 1)} height={8} fill={ui.blue} opacity="0.18" />
          ))}
          {narrow && <rect x={rx(tStart)} y={rulerY - 8} width={rx(tStart + span) - rx(tStart)} height={16} fill="none" stroke={ui.accent} strokeWidth="1.5" rx={3} />}
          {[1, 5, 10, 15, 20, 25, 30, 35].map((c) => (
            <g key={c}>
              <line x1={rx(T0 + c - 0.5)} x2={rx(T0 + c - 0.5)} y1={rulerY - 3} y2={rulerY + 3} stroke={ui.ink2} />
              <text x={rx(T0 + c - 0.5)} y={rulerY - 8} textAnchor="middle" fontSize={fs - 1.5} fill={ui.ink2} className="fk-num">
                {c}
              </text>
            </g>
          ))}
          {compare && diff && (
            <path d={`M${rx(T0 + diff.cycle - 0.5)},${rulerY + 4} l-5,8 h10 z`} fill={ui.bad} />
          )}
          <DragHandle
            svgRef={svgRef}
            x={rx(T0 + cursor - 0.5)}
            y={rulerY}
            axis="x"
            hitRadius={18}
            label="Waveform cursor"
            valueText={`cycle ${cursor}, pc 0x${hex(rec.pc)}, ${rec.asm}`}
            onDrag={(p) => setFromRulerX(p.x)}
            onStep={(d, big) => setCursor(Math.max(1, Math.min(CYCLES, cursor + d * (big ? 5 : 1))))}
          />

          {/* row labels */}
          {ROWS.map((row, ri) => (
            <text key={row.key} x={labelW - 8} y={rowsY[ri] + rowH(row) / 2 + 4} textAnchor="end" fontSize={row.label.length > 8 && narrow ? fs - 2.5 : fs} fontFamily="var(--mono)" fontWeight="700" fill={ui.ink}>
              {row.label}
            </text>
          ))}

          <g clipPath="url(#csw-clip)">
            {/* cycle grid and numbers */}
            {Array.from({ length: CYCLES }, (_, i) => i + 1).map((c) => {
              const xx = x(T0 + c - 1);
              return (
                <g key={c}>
                  <line x1={xx} x2={xx} y1={top - 4} y2={H - 6} stroke={ui.grid} />
                  {(cycW > 18 || c % 5 === 0) && (
                    <text x={x(T0 + c - 0.5)} y={top - 10} textAnchor="middle" fontSize={fs - 2} fill={c === cursor ? ui.accent : ui.ink2} fontWeight={c === cursor ? 800 : 400} className="fk-num">
                      {c}
                    </text>
                  )}
                </g>
              );
            })}
            <rect x={x(0)} y={top - 4} width={x(T0) - x(0)} height={H - top} fill={ui.ink2} opacity="0.07" />
            <text x={x(T0 / 2)} y={top - 10} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2} fontStyle="italic">
              reset
            </text>
            {ITERS.map((it) => (
              <g key={it.label}>
                <rect x={x(T0 + it.from - 1) + 1} y={top - 30} width={x(T0 + it.to) - x(T0 + it.from - 1) - 2} height={12} rx={3} fill={ui.blue} opacity="0.14" />
                <text x={(x(T0 + it.from - 1) + x(T0 + it.to)) / 2} y={top - 21} textAnchor="middle" fontSize={fs - 2.5} fill={ui.blue} fontWeight="700">
                  {it.label}
                </text>
              </g>
            ))}
            {/* cursor column */}
            <rect x={x(T0 + cursor - 1)} y={top - 4} width={cycW} height={H - top} fill={ui.accent} opacity="0.12" />
            {compare && diff && <rect x={x(T0 + diff.cycle - 1)} y={top - 4} width={cycW} height={H - top} fill="none" stroke={ui.bad} strokeWidth="1.6" strokeDasharray="4 3" />}
            <line x1={cx} x2={cx} y1={top - 4} y2={H - 6} stroke={ui.accent} strokeWidth="1.6" />
            {ROWS.map((row, ri) => (
              <g key={row.key}>{renderRow(row, ri)}</g>
            ))}
            {/* drag anywhere on the plot */}
            <rect x={labelW} y={top - 4} width={plotW} height={H - top} fill="transparent" style={{ cursor: 'ew-resize', touchAction: 'none' }} {...plotHandlers} />
          </g>
        </svg>
      </div>
    </FigureFrame>
  );
}
