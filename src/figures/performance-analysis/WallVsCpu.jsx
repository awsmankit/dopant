import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { series, ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { wallAndCpu } from './perfModel.js';

// Aha: wall-clock time is a stopwatch from start to finish; CPU time adds up the time each thread spent
// running your code. Waiting adds wall-clock time and no CPU time; more threads cut wall-clock time and
// leave CPU time the same, so CPU time can be larger than wall-clock time.

const SERIAL = 1; // s of work on one thread
const PARALLEL = 2; // s of work that can be shared between threads
const MAX_THREADS = 4;
const WAIT_MAX = 2;
const T_MAX = SERIAL + WAIT_MAX + PARALLEL; // 5 s, the longest wall-clock time
const COLORS = [series[1], series[2], series[3], series[4]];

export default function WallVsCpu() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [wait10, setWait10] = useState(10); // tenths of a second
  const [threads, setThreads] = useState(1);
  const wait = wait10 / 10;
  const r = wallAndCpu({ serial: SERIAL, wait, parallel: PARALLEL, threads });

  const W = narrow ? 380 : 680;
  const fs = narrow ? 14 : 13;
  const L = narrow ? 76 : 96;
  const xs = linear([0, T_MAX], [L, W - 18]);
  const top = 58;
  const laneH = 30;
  const GAP = 14;
  const lane = (i) => top + i * (laneH + GAP);
  const lanesEnd = lane(MAX_THREADS);
  const cpuY = lanesEnd + 46;
  const H = cpuY + 64;
  const p0 = SERIAL + wait; // the parallel part starts here
  const p1 = p0 + r.parallelWall;

  const setW = (v) => setWait10(Math.max(0, Math.min(WAIT_MAX * 10, Math.round(v * 10))));
  const setT = (v) => setThreads(Math.max(1, Math.min(MAX_THREADS, Math.round(v))));
  const fmt = (v) => `${Number(v.toFixed(2))} s`;

  // CPU time bar: every busy stretch, end to end.
  const busy = [{ len: SERIAL, c: COLORS[0] }, ...Array.from({ length: threads }, (_, i) => ({ len: r.parallelWall, c: COLORS[i] }))];
  let acc = 0;

  return (
    <FigureFrame
      title="Wall-clock time and CPU time"
      kind="interactive"
      hint="Drag the right edge of the grey waiting block to make the program wait longer, and drag the orange tab down to share the work between more threads."
      caption="Waiting stretches the stopwatch but adds no CPU time. Sharing work between threads shortens the stopwatch but not the CPU time, so with four threads busy the CPU time is larger than the wall-clock time."
      illustrative="a made-up program: 1 s of work on one thread, a wait, then 2 s of work that splits perfectly between threads, each on its own core."
      description={`Thread 1 works for ${SERIAL} s, waits ${fmt(wait)}, then ${threads} thread${threads > 1 ? 's' : ''} share ${PARALLEL} s of work, taking ${fmt(r.parallelWall)}. Wall-clock time ${fmt(r.wall)}, CPU time ${fmt(r.cpu)}.`}
      controls={
        <>
          <Readout label="Wall-clock time" value={fmt(r.wall)} />
          <Readout label="CPU time" value={fmt(r.cpu)} />
          <Readout label="CPU ÷ wall-clock" value={(r.cpu / r.wall).toFixed(2)} tone={r.cpu > r.wall ? 'good' : undefined} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Threads over time, with wall-clock and CPU time">
          <defs>
            <pattern id="wallcpu-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#eadbc0" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="#b9a07c" strokeWidth="3" />
            </pattern>
          </defs>
          {/* stopwatch bracket */}
          <text x={L} y={16} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Wall-clock time (a stopwatch): {fmt(r.wall)}
          </text>
          <line x1={xs(0)} x2={xs(r.wall)} y1={34} y2={34} stroke={ui.ink} strokeWidth="2.5" />
          <line x1={xs(0)} x2={xs(0)} y1={27} y2={41} stroke={ui.ink} strokeWidth="2.5" />
          <line x1={xs(r.wall)} x2={xs(r.wall)} y1={27} y2={41} stroke={ui.ink} strokeWidth="2.5" />
          <line x1={xs(r.wall)} x2={xs(r.wall)} y1={41} y2={lanesEnd} stroke={ui.ink} strokeDasharray="3 3" />

          {Array.from({ length: MAX_THREADS }, (_, i) => {
            const y = lane(i);
            const on = i < threads;
            return (
              <g key={i} opacity={on ? 1 : 0.35}>
                <text x={L - 10} y={y + laneH / 2 + 5} textAnchor="end" fontSize={fs} fontWeight={on ? 700 : 500} fill={ui.ink}>
                  thread {i + 1}
                </text>
                <line x1={xs(0)} x2={xs(T_MAX)} y1={y + laneH / 2} y2={y + laneH / 2} stroke={ui.grid} strokeWidth="2" />
                {i === 0 && <rect x={xs(0)} y={y} width={xs(SERIAL) - xs(0)} height={laneH} fill={COLORS[0]} />}
                {i === 0 && (
                  <text x={(xs(0) + xs(SERIAL)) / 2} y={y + laneH / 2 + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill="#fff">
                    work
                  </text>
                )}
                {i === 0 && wait > 0 && <rect x={xs(SERIAL)} y={y} width={xs(p0) - xs(SERIAL)} height={laneH} fill="url(#wallcpu-hatch)" stroke="#b9a07c" />}
                {i === 0 && xs(p0) - xs(SERIAL) > 50 && (
                  <text x={(xs(SERIAL) + xs(p0)) / 2} y={y + laneH / 2 + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>
                    waiting
                  </text>
                )}
                {on && <rect x={xs(p0)} y={y} width={xs(p1) - xs(p0)} height={laneH} fill={COLORS[i]} />}
              </g>
            );
          })}
          <DragHandle
            svgRef={svgRef}
            x={xs(p0)}
            y={lane(0) + laneH / 2}
            axis="x"
            label="Waiting time"
            valueText={`waiting ${fmt(wait)}`}
            onDrag={({ x }) => setW(xs.invert(x) - SERIAL)}
            onStep={(d) => setW(wait + d * 0.1)}
          >
            <rect x={-5} y={-laneH / 2 - 5} width={10} height={laneH + 10} rx="4" fill={ui.ink2} stroke="#fff" strokeWidth="2" />
          </DragHandle>
          <DragHandle
            svgRef={svgRef}
            x={L - 2}
            y={lane(threads - 1) + laneH + 5}
            axis="y"
            label="Number of threads"
            valueText={`${threads} thread${threads > 1 ? 's' : ''}`}
            onDrag={({ y }) => setT((y - top) / (laneH + GAP))}
            onStep={(d) => setT(threads - d)}
          >
            <rect x={-74} y={-10} width={70} height={20} rx="6" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
            <text x={-39} y={5} textAnchor="middle" fontSize={fs - 2} fontWeight="800" fill="#fff">threads ▾</text>
          </DragHandle>

          {/* CPU time */}
          <text x={L} y={cpuY - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>
            CPU time (all busy stretches added): {fmt(r.cpu)}
          </text>
          {busy.map((b, i) => {
            const x0 = xs(acc);
            acc += b.len;
            return <rect key={i} x={x0} y={cpuY} width={xs(acc) - x0} height={22} fill={b.c} stroke={ui.paper} strokeWidth="1.5" />;
          })}
          {[0, 1, 2, 3, 4, 5].map((v) => (
            <text key={v} x={xs(v)} y={cpuY + 42} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
              {v} s
            </text>
          ))}
        </svg>
      </div>
    </FigureFrame>
  );
}
