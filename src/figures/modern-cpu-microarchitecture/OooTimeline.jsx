import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, series } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { PROGRAM, timeline, status } from './oooModel.js';

// Six instructions on a 2-wide core, drawn as a timeline (bars = executing, C = commits) beside the
// reorder buffer at the chosen cycle. The learner clicks a load to make it slow (a cache miss), drags
// the cycle cursor along the timeline, and switches between in-order and out-of-order issue.

const COLOR = { load: series[2], add: series[3], mul: series[4] };
const ST = {
  waiting: { label: 'waiting', fill: '#fffaf0', ink: ui.ink2 },
  executing: { label: 'running', fill: '#fde3cc', ink: ui.accent },
  done: { label: 'done, waits', fill: '#e3f0e7', ink: ui.ok },
  retired: { label: 'committed', fill: ui.grid, ink: ui.ink2 },
};
const short = (i) => PROGRAM[i].text.split(',')[0];

export default function OooTimeline() {
  const svgRef = useRef(null);
  const [wrapRef, px] = useWidth();
  const narrow = px < 600;
  const W = narrow ? 360 : 780;
  const fs = narrow ? 11.5 : 12.5;
  const [misses, setMisses] = useState([0]);
  const [ooo, setOoo] = useState(true);
  const [cursor, setCursor] = useState(6);
  const t = timeline({ width: 2, outOfOrder: ooo, misses });
  const ncol = t.lastRetire;
  const c = Math.max(1, Math.min(ncol, cursor));

  const toggleMiss = (i) => setMisses((m) => (m.includes(i) ? m.filter((x) => x !== i) : [...m, i]));
  const loadProps = (i) =>
    PROGRAM[i].op === 'load'
      ? {
          role: 'switch',
          tabIndex: 0,
          'aria-checked': misses.includes(i),
          'aria-label': `${PROGRAM[i].text}: ${misses.includes(i) ? 'slow, misses the cache' : 'fast, hits the cache'}. Press to toggle.`,
          style: { cursor: 'pointer' },
          onClick: () => toggleMiss(i),
          onKeyDown: (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleMiss(i);
            }
          },
        }
      : {};

  // timeline geometry
  const top = 46;
  const lab = narrow ? 70 : 150;
  const gridR = narrow ? W - 8 : 556;
  const cw = (gridR - lab) / ncol;
  const gx = (cyc) => lab + (cyc - 1) * cw;
  const rowH = narrow ? 26 : 30;
  const gBottom = top + PROGRAM.length * rowH;

  // reorder buffer geometry
  const rob = narrow ? { x: 8, y: gBottom + 44, w: W - 16 } : { x: 576, y: top - 22, w: W - 580 };
  const robRow = narrow ? 24 : 28;
  const robH = 26 + PROGRAM.length * robRow + 24;
  const H = Math.max(gBottom + 30, rob.y + robH + 6);
  const st = (i) => status(t, i, c);
  const head = PROGRAM.findIndex((_, i) => st(i) !== 'retired');

  const setC = (v) => setCursor(Math.max(1, Math.min(ncol, Math.round(v))));
  const words = (pred) => PROGRAM.map((_, i) => i).filter(pred).map(short).join(' and ');
  const issuing = words((i) => t.issue[i] === c);
  const finishing = words((i) => t.complete[i] === c);
  const committing = words((i) => t.retire[i] === c);
  const waitingDone = PROGRAM.some((_, i) => st(i) === 'done') && head >= 0 && st(head) !== 'done';
  const caption = [
    `Cycle ${c}:`,
    issuing ? `${issuing} start${issuing.includes(' and ') ? '' : 's'}.` : 'nothing new starts.',
    finishing ? `${finishing} finish${finishing.includes(' and ') ? '' : 'es'}.` : '',
    committing ? `${committing} commit${committing.includes(' and ') ? '' : 's'} from the head of the buffer.` : '',
    waitingDone ? `Finished instructions wait behind ${short(head)}, which is not done.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <FigureFrame
      title="Run out of order, commit in order"
      kind="interactive"
      hint="Drag the orange cycle marker along the timeline. Click a load (underlined) to make it fast or slow."
      caption="Here the first load misses the cache and takes 12 cycles. An out-of-order core runs the second load, its add and the last add meanwhile, but they still commit (C) in program order, after the slow load. Switch to in order to see everything queue behind the load."
      illustrative="latencies are teaching values (load 4 cycles, 12 on a cache miss, add 1, multiply 3). The core starts and commits up to two instructions per cycle, and has enough units for any two."
      description={`Program: ${PROGRAM.map((p) => p.text).join('; ')}. ${ooo ? 'Out-of-order' : 'In-order'} issue, 2 wide${misses.length ? `, with ${misses.map(short).join(' and ')} missing the cache` : ''}. Start cycles ${t.issue.join(', ')}; finish cycles ${t.complete.join(', ')}; commit cycles ${t.retire.join(', ')}. The last result is ready in cycle ${t.lastResult} and the last commit is in cycle ${t.lastRetire}. ${caption}`}
      controls={
        <>
          <Readout label="Last result ready" value={`cycle ${t.lastResult}`} />
          <Readout label="All committed" value={`cycle ${t.lastRetire}`} />
          <Segmented
            label="Issue order"
            value={ooo}
            onChange={setOoo}
            options={[
              { value: true, label: 'Out of order' },
              { value: false, label: 'In order' },
            ]}
          />
          <p className="fk-steps__caption" aria-live="polite" style={{ flexBasis: '100%' }}>{caption}</p>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Timeline and reorder buffer" style={{ userSelect: 'none' }}>
          <text x={4} y={14} fontSize={fs} fontWeight="800" fill={ui.ink}>Timeline</text>
          <text x={lab} y={14} fontSize={fs - 1.5} fill={ui.ink2}>{narrow ? 'bar = running, C = commit' : 'bar = running, C = commits (becomes official)'}</text>
          {Array.from({ length: ncol }, (_, k) => (
            <text key={k} x={gx(k + 1) + cw / 2} y={top - 6} textAnchor="middle" fontSize={fs - 2.5} fill={ui.ink2} className="fk-num">
              {narrow && ncol > 12 && (k + 1) % 2 === 0 ? '' : k + 1}
            </text>
          ))}
          <rect x={gx(c)} y={top - 2} width={cw} height={gBottom - top + 4} fill={ui.accent} opacity="0.15" />
          {PROGRAM.map((ins, i) => {
            const y = top + i * rowH;
            const miss = misses.includes(i);
            const isLoad = ins.op === 'load';
            return (
              <g key={i}>
                <g {...loadProps(i)}>
                  <rect x={0} y={y} width={lab - 4} height={rowH} fill="transparent" />
                  <text x={4} y={y + rowH / 2 + 4} fontSize={fs - 0.5} className="fk-num" fill={isLoad ? (miss ? ui.bad : ui.accent) : ui.ink} fontWeight={isLoad ? 700 : 400} textDecoration={isLoad ? 'underline' : undefined}>
                    {narrow ? short(i) : ins.text}
                  </text>
                  {isLoad && (
                    <text x={lab - 8} y={y + rowH / 2 + 4} textAnchor="end" fontSize={fs - 2.5} fontWeight="700" fill={miss ? ui.bad : ui.ok}>{miss ? 'slow' : 'fast'}</text>
                  )}
                </g>
                <line x1={lab} x2={gridR} y1={y + rowH} y2={y + rowH} stroke={ui.grid} />
                <rect x={gx(t.issue[i]) + 1} y={y + 5} width={t.lat[i] * cw - 2} height={rowH - 10} rx="3" fill={COLOR[ins.op]} opacity={c >= t.issue[i] ? 0.9 : 0.3} />
                <circle cx={gx(t.retire[i]) + cw / 2} cy={y + rowH / 2} r={Math.min(cw / 2 - 0.5, 8)} fill={c >= t.retire[i] ? ui.ok : '#fffaf0'} stroke={ui.ok} />
                <text x={gx(t.retire[i]) + cw / 2} y={y + rowH / 2 + 3.5} textAnchor="middle" fontSize={fs - 3} fontWeight="800" fill={c >= t.retire[i] ? '#fff' : ui.ok}>C</text>
              </g>
            );
          })}
          <line x1={gx(c) + cw / 2} x2={gx(c) + cw / 2} y1={top - 2} y2={gBottom + 10} stroke={ui.accent} strokeWidth="1.5" />
          <DragHandle
            svgRef={svgRef}
            x={gx(c) + cw / 2}
            y={gBottom + 14}
            axis="x"
            label="Cycle"
            valueText={`cycle ${c}`}
            onDrag={({ x }) => setC((x - lab) / cw + 0.5)}
            onStep={(dir, big) => setC(c + dir * (big ? 4 : 1))}
          />

          {/* reorder buffer */}
          <rect x={rob.x} y={rob.y} width={rob.w} height={robH} rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
          <text x={rob.x + 8} y={rob.y + 17} fontSize={fs + 0.5} fontWeight="800" fill={ui.ink}>Reorder buffer</text>
          <text x={rob.x + rob.w - 8} y={rob.y + 17} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>cycle {c}</text>
          {PROGRAM.map((ins, i) => {
            const s = st(i);
            const y = rob.y + 26 + i * robRow;
            return (
              <g key={i}>
                <rect x={rob.x + 22} y={y} width={rob.w - 30} height={robRow - 4} rx="4" fill={ST[s].fill} stroke={i === head ? ui.accent : ui.grid} strokeWidth={i === head ? 2 : 1} />
                <text x={rob.x + 30} y={y + robRow / 2 + 2} fontSize={fs - 1} className="fk-num" fill={s === 'retired' ? ui.ink2 : ui.ink} textDecoration={s === 'retired' ? 'line-through' : undefined}>
                  {narrow ? ins.text : short(i)}
                </text>
                <text x={rob.x + rob.w - 14} y={y + robRow / 2 + 2} textAnchor="end" fontSize={fs - 2} fontWeight="700" fill={ST[s].ink}>{ST[s].label}</text>
                {i === head && <text x={rob.x + 7} y={y + robRow / 2 + 3} fontSize={fs} fontWeight="800" fill={ui.accent}>▶</text>}
              </g>
            );
          })}
          <text x={rob.x + 8} y={rob.y + robH - 8} fontSize={fs - 2} fontWeight="700" fill={head < 0 ? ui.ok : ui.accent}>
            {head < 0 ? 'all six committed, in order' : '▶ head: the next to commit'}
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
