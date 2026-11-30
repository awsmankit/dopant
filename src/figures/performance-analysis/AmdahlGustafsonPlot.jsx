import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { amdahl, amdahlLimit, gustafson, fixedJobTime } from './perfModel.js';

// Amdahl versus Gustafson. The learner drags the core count along the axis, and drags the boundary
// between the serial and parallel parts of a run in the time bars under the plot.
// Adapted from the unreviewed architecture figure; numbers checked in perfModel.test.js.
const N_MAX = 64;
const S_MIN = 0.02; // keeps the ceiling, 1 ÷ s, on the 0 to 70 axis
const S_MAX = 0.5;
const SERIAL = ui.ink;
const PAR = '#f0a25c';
const AMD = ui.blue;
const GUS = ui.ok;

const fmt = (v) => (v >= 10 ? v.toFixed(1) : v.toFixed(2));
const pct = (s) => `${Math.round(s * 100)} %`;

function RowLabel({ r, title, sub, narrow, fs, labelW }) {
  return narrow ? (
    <text x={14} y={r - 10} fontSize={fs} fill={ui.ink}>
      <tspan fontWeight="800">{title}</tspan> <tspan fill={ui.ink2}>{sub}</tspan>
    </text>
  ) : (
    <text x={labelW} y={r + 11} textAnchor="end" fontSize={fs} fill={ui.ink}>
      <tspan x={labelW} fontWeight="800">
        {title}
      </tspan>
      <tspan x={labelW} dy="15" fill={ui.ink2}>
        {sub}
      </tspan>
    </text>
  );
}

export default function AmdahlGustafsonPlot() {
  const [wrapRef, width] = useWidth(900);
  const narrow = width < 600;
  const [n, setN] = useState(8);
  const [s, setS] = useState(0.1);
  const svgRef = useRef(null);

  const W = narrow ? 400 : 760;
  const fs = narrow ? 16 : 13;
  const P = { l: narrow ? 40 : 50, r: 14, t: 16, b: 300 };
  const x = useMemo(() => linear([1, N_MAX], [P.l, W - P.r]), [P.l, W, P.r]);
  const y = useMemo(() => linear([0, 70], [P.b, P.t]), [P.b, P.t]);
  const p = 1 - s;
  const sa = amdahl(p, n);
  const sg = gustafson(s, n);
  const lim = amdahlLimit(p);
  const t = fixedJobTime(p, n);
  const nearAxis = x(n) - P.l < 70; // keep the Gustafson label off the y-axis numbers

  const amdPath = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 126; i++) {
      const nn = 1 + (i * (N_MAX - 1)) / 126;
      pts.push(`${i ? 'L' : 'M'}${x(nn).toFixed(1)},${y(amdahl(p, nn)).toFixed(1)}`);
    }
    return pts.join('');
  }, [x, y, p]);

  const clampN = (v) => Math.max(1, Math.min(N_MAX, Math.round(v)));
  const clampS = (v) => Math.max(S_MIN, Math.min(S_MAX, Math.round(v * 100) / 100));
  const onDragN = (pt) => setN(clampN(x.invert(pt.x)));
  const onStepN = (dir, big) => setN(clampN(n + dir * (big ? 8 : 1)));

  // Time bars under the plot.
  const labelW = narrow ? 0 : 196;
  const bx0 = narrow ? 14 : labelW + 14;
  const bw = W - bx0 - (narrow ? 14 : 70);
  const bx = linear([0, 1], [bx0, bx0 + bw]);
  const rowH = 26;
  const rows = narrow ? [400, 480, 560] : [384, 442, 500];
  const H = narrow ? 628 : 552;
  const lanes = Math.min(n, 6);

  return (
    <FigureFrame
      title="Amdahl versus Gustafson: the same serial part, two answers"
      kind="interactive"
      hint="Drag the orange n marker along the axis to add cores, then drag the orange edge in the top time bar to change how much of the run is serial."
      illustrative="for Amdahl the serial share is measured on the 1-core run, for Gustafson on the n-core run; the figure uses the same value for both, as the chapter's example does, and assumes the parallel part splits perfectly."
      caption={`With ${pct(s)} of the work serial, a fixed job can never run more than ${fmt(lim)}× faster however many cores you add (Amdahl), but a job that grows with the machine keeps gaining almost linearly (Gustafson). They answer different questions.`}
      description={`Plot of speedup against core count from 1 to 64. The ideal speedup is the diagonal. Amdahl's law with serial fraction ${pct(s)} flattens towards ${fmt(lim)}; Gustafson's scaled speedup with the same serial fraction is a nearly straight line reaching ${fmt(gustafson(s, 64))} at 64 cores. At the selected ${n} cores, Amdahl gives ${fmt(sa)}× and Gustafson gives ${fmt(sg)}×. The time bars show that the serial part does not shrink when cores are added. With 10 % serial, the chapter's values are 4.71 at 8 cores, 8.77 at 64 and 57.7 for Gustafson at 64.`}
      controls={
        <>
          <Readout label="Cores n" value={n} />
          <Readout label="Serial fraction" value={pct(s)} />
          <Readout label="Amdahl (fixed job)" value={`${fmt(sa)}×`} />
          <Readout label="Amdahl ceiling" value={`${fmt(lim)}×`} tone={sa > 0.85 * lim ? 'bad' : undefined} />
          <Readout label="Gustafson (scaled job)" value={`${fmt(sg)}×`} tone="good" />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Speedup against core count, with time bars">
          {[0, 10, 20, 30, 40, 50, 60, 70].map((v) => (
            <g key={v}>
              <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
              <text x={P.l - 6} y={y(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>
                {v}
              </text>
            </g>
          ))}
          {[1, 8, 16, 32, 48, 64].map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={P.t} y2={P.b} stroke={ui.grid} />
              <text x={x(v)} y={P.b + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
                {v}
              </text>
            </g>
          ))}
          <text x={W - P.r} y={P.b + 34} textAnchor="end" fontSize={fs} fill={ui.ink2}>
            cores n
          </text>
          <text x={P.l + 6} y={P.t + 12} fontSize={fs} fill={ui.ink2}>
            speedup ×
          </text>
          {/* ideal */}
          <line x1={x(1)} y1={y(1)} x2={x(N_MAX)} y2={y(N_MAX)} stroke={ui.ink2} strokeDasharray="6 5" strokeWidth="1.5" />
          <text x={x(30)} y={y(38)} fontSize={fs} fill={ui.ink2} textAnchor="end">
            ideal: n×
          </text>
          {/* Amdahl ceiling */}
          <line x1={P.l} x2={W - P.r} y1={y(lim)} y2={y(lim)} stroke={AMD} strokeDasharray="3 4" strokeWidth="1.5" />
          <text x={x(narrow ? 40 : 24)} y={y(lim) - 6} textAnchor="middle" fontSize={fs} fill={AMD} stroke={ui.paper} strokeWidth="3" paintOrder="stroke">
            ceiling 1 ÷ {s.toFixed(2)} = {fmt(lim)}×
          </text>
          {/* Gustafson */}
          <line x1={x(1)} y1={y(1)} x2={x(N_MAX)} y2={y(gustafson(s, N_MAX))} stroke={GUS} strokeWidth="3" />
          <text x={x(N_MAX) - 6} y={y(gustafson(s, N_MAX)) - 10} textAnchor="end" fontSize={fs} fontWeight="800" fill={GUS} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
            {narrow ? 'Gustafson' : 'Gustafson, job grows with n'}: {fmt(gustafson(s, N_MAX))}× at 64
          </text>
          {/* Amdahl */}
          <path d={amdPath} fill="none" stroke={AMD} strokeWidth="3" />
          <text x={x(N_MAX) - 6} y={Math.min(y(amdahl(p, N_MAX)) + 18, P.b - 5)} textAnchor="end" fontSize={fs} fontWeight="800" fill={AMD} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
            {narrow ? 'Amdahl' : 'Amdahl, fixed job'}: {fmt(amdahl(p, N_MAX))}× at 64
          </text>
          {/* selection */}
          <line x1={x(n)} x2={x(n)} y1={y(sg)} y2={P.b} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="4 3" />
          <text x={nearAxis ? x(n) + 9 : x(n) - 9} y={y(sg) - (nearAxis ? 26 : 9)} textAnchor={nearAxis ? 'start' : 'end'} fontSize={fs + 1} fontWeight="800" fill={GUS} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
            {fmt(sg)}×
          </text>
          <text x={x(n) + 9} y={y(sa) - 9} textAnchor="start" fontSize={fs + 1} fontWeight="800" fill={AMD} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
            {fmt(sa)}×
          </text>
          <circle cx={x(n)} cy={y(sg)} r="5.5" fill={GUS} stroke="#fff" strokeWidth="1.5" />
          <circle cx={x(n)} cy={y(sa)} r="5.5" fill={AMD} stroke="#fff" strokeWidth="1.5" />
          <DragHandle svgRef={svgRef} x={x(n)} y={P.b} axis="x" label="Number of cores" valueText={`${n} cores: Amdahl ${fmt(sa)}, Gustafson ${fmt(sg)}`} onDrag={onDragN} onStep={onStepN}>
            <path d="M0,1 L-9,13 L9,13 Z" fill={ui.accent} />
            <rect x={-25} y={12} width={50} height={22} rx="6" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
            <text y={28} textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">
              n={n}
            </text>
          </DragHandle>
          {/* time bars */}
          <text x={14} y={rows[0] - (narrow ? 34 : 22)} fontSize={fs} fontWeight="800" fill={ui.ink}>
            {narrow ? 'Where the time goes' : "Where the time goes (one core's run = full width)"}
          </text>
          <RowLabel narrow={narrow} fs={fs} labelW={labelW} r={rows[0]} title="1 core" sub="the original run" />
          <rect x={bx(0)} y={rows[0]} width={bx(s) - bx(0)} height={rowH} fill={SERIAL} />
          <rect x={bx(s)} y={rows[0]} width={bx(1) - bx(s)} height={rowH} fill={PAR} />
          <text x={bx(0) + 6} y={rows[0] + 17} fontSize={fs - 1} fill="#fff" fontWeight="800">
            {bx(s) - bx(0) > (narrow ? 60 : 44) ? 'serial' : ''}
          </text>
          <text x={bx(1) - 6} y={rows[0] + 17} textAnchor="end" fontSize={fs - 1} fill={ui.ink} fontWeight="800">
            parallel part {pct(p)}
          </text>
          <DragHandle
            svgRef={svgRef}
            x={bx(s)}
            y={rows[0] + rowH / 2}
            axis="x"
            label="Serial fraction"
            valueText={`${pct(s)} serial`}
            onDrag={(pt) => setS(clampS(bx.invert(pt.x)))}
            onStep={(dir, big) => setS(clampS(s + dir * (big ? 0.05 : 0.01)))}
          >
            <rect x={-6} y={-rowH / 2 - 7} width={12} height={rowH + 14} rx="4" fill={ui.accent} stroke="#fff" strokeWidth="2" />
            <line x1={-2} x2={-2} y1={-6} y2={6} stroke="#fff" strokeWidth="1.2" />
            <line x1={2} x2={2} y1={-6} y2={6} stroke="#fff" strokeWidth="1.2" />
          </DragHandle>

          <RowLabel narrow={narrow} fs={fs} labelW={labelW} r={rows[1]} title={`${n} cores, same job`} sub="Amdahl" />
          <rect x={bx(0)} y={rows[1]} width={bx(1) - bx(0)} height={rowH} fill="none" stroke={ui.ink2} strokeDasharray="4 4" />
          <rect x={bx(0)} y={rows[1]} width={bx(t.serial) - bx(0)} height={rowH} fill={SERIAL} />
          <rect x={bx(t.serial)} y={rows[1]} width={Math.max(1, bx(t.total) - bx(t.serial))} height={rowH} fill={PAR} />
          <text x={bx(t.total) + 8} y={rows[1] + 17} fontSize={fs} fontWeight="800" fill={AMD}>
            {narrow ? `${fmt(sa)}× faster` : `${t.total.toFixed(3)} of the time → ${fmt(sa)}× faster`}
          </text>

          <RowLabel narrow={narrow} fs={fs} labelW={labelW} r={rows[2]} title={`${n} cores, ${n}× the work`} sub="Gustafson" />
          <rect x={bx(0)} y={rows[2]} width={bx(s) - bx(0)} height={rowH} fill={SERIAL} />
          {Array.from({ length: lanes }, (_, k) => (
            <rect key={k} x={bx(s)} y={rows[2] + (k * rowH) / lanes} width={bx(1) - bx(s)} height={rowH / lanes - 0.8} fill={PAR} stroke={ui.paper} strokeWidth="0.6" />
          ))}
          <text x={bx(1) - 6} y={rows[2] + 17} textAnchor="end" fontSize={fs - 1} fontWeight="800" fill={ui.ink} stroke={PAR} strokeWidth="3" paintOrder="stroke">
            {narrow ? `${n} busy` : `${n} cores busy ${n > lanes ? `(${lanes} lanes drawn)` : ''}`}
          </text>
          <text x={narrow ? 14 : bx0} y={rows[2] + rowH + 18} fontSize={fs} fontWeight="800" fill={GUS}>
            {narrow ? `same time, ${fmt(sg)}× the work` : `same time, work done = ${s.toFixed(2)} + ${n} × ${p.toFixed(2)} = ${fmt(sg)}× one core`}
          </text>
          {!narrow && (
            <text x={bx(1) + 6} y={rows[0] + 17} fontSize={fs - 1} fill={ui.ink2}>
              time 1
            </text>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}
