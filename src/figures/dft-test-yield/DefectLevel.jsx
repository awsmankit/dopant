import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { defectLevel, ppm } from './dftModel.js';
import { useNarrow } from './useNarrow.js';

// Williams and Brown (1981): the share of shipped chips that are bad, DL = 1 − Y^(1 − T), for a die
// yield Y and a fault coverage T. The x axis is spaced by the share of faults missed (1 − T), on a log
// scale, so 90 %, 99 % and 99.9 % are equally far apart. Drag the coverage line.

const MISS = [0.2, 0.0005]; // 80 % to 99.95 % coverage
// Two drawings: a wide one, and a compact one for phones so the text stays readable.
function geometry(narrow) {
  const W = narrow ? 360 : 560;
  const H = narrow ? 300 : 330;
  const M = narrow ? { l: 46, r: 14, t: 26, b: 50 } : { l: 66, r: 20, t: 26, b: 56 };
  return { W, H, M, xs: log10(MISS, [M.l, W - M.r]), ys: log10([10, 300_000], [H - M.b, M.t]) };
}
const YIELDS = [
  { y: 0.44, label: 'die yield 44 % (big die)', short: 'yield 44 %', color: ui.bad },
  { y: 0.9, label: 'die yield 90 %', short: 'yield 90 %', color: ui.blue },
];
const X_TICKS = [0.2, 0.1, 0.05, 0.01, 0.001];
const pctShort = (t) => `${Number((t * 100).toPrecision(4))}`;
const Y_TICKS = [10, 100, 1000, 10_000, 100_000];

const pct = (t) => `${Number((t * 100).toPrecision(4))} %`;
const fmtPpm = (v) => Math.round(v).toLocaleString('en-US');
const oneIn = (dl) => (dl > 0 ? `1 in ${Math.round(1 / dl).toLocaleString('en-US')}` : 'none');

export default function DefectLevel() {
  const svgRef = useRef(null);
  const [wrapRef, narrow] = useNarrow();
  const { W, H, M, xs, ys } = geometry(narrow);
  const fs = narrow ? 12.5 : 13.5;
  const [miss, setMiss] = useState(0.01); // 99 % coverage
  const t = 1 - miss;
  const clamp = (m) => Math.min(MISS[0], Math.max(MISS[1], m));
  const snap = (m) => Number(clamp(m).toPrecision(2));

  const curve = (y) => {
    const pts = [];
    for (let e = Math.log10(MISS[0]); e >= Math.log10(MISS[1]) - 1e-9; e -= 0.02) {
      const m = 10 ** e;
      pts.push(`${xs(m).toFixed(1)},${ys(Math.max(10, ppm(defectLevel(y, 1 - m)))).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <FigureFrame
      title="High coverage still lets bad chips through"
      kind="interactive"
      hint="Drag the orange line to change the fault coverage, and read how many bad chips per million reach customers."
      caption="99 % coverage does not mean 1 % bad chips. With a 44 % die yield it still ships about 8,200 bad chips per million; it takes 99.9 % to get near 800. The lower the yield, the higher the coverage you need."
      illustrative="the Williams and Brown model assumes defects land at random (the Poisson picture) and that every modelled fault stands for a real defect."
      description={`Fault coverage ${pct(t)}. Bad chips shipped per million: ${YIELDS.map((c) => `${fmtPpm(ppm(defectLevel(c.y, t)))} at ${c.y * 100} % yield`).join(', ')}.`}
      controls={
        <>
          <Readout label="Fault coverage" value={pct(t)} />
          {YIELDS.map((c) => (
            <Readout key={c.y} label={`Bad per million, yield ${c.y * 100} %`} value={`${fmtPpm(ppm(defectLevel(c.y, t)))} (${oneIn(defectLevel(c.y, t))})`} />
          ))}
        </>
      }
    >
      <div ref={wrapRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bad chips shipped per million against fault coverage">
        {Y_TICKS.map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 6} y={ys(v) + 4} textAnchor="end" fontSize={fs - 0.5} fill={ui.ink2}>{v >= 1000 ? `${v / 1000}k` : v}</text>
          </g>
        ))}
        {X_TICKS.map((m) => (
          <g key={m}>
            <line x1={xs(m)} x2={xs(m)} y1={M.t} y2={H - M.b} stroke={ui.grid} />
            <text x={xs(m)} y={H - M.b + 18} textAnchor="middle" fontSize={fs - 0.5} fill={ui.ink2}>{narrow ? pctShort(1 - m) : pct(1 - m)}</text>
          </g>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 12} textAnchor="middle" fontSize={fs} fill={ui.ink}>{narrow ? 'fault coverage (%)' : 'fault coverage (share of modelled faults the tests catch)'}</text>
        <text x={M.l - 6} y={M.t - 10} fontSize={fs} fill={ui.ink}>bad chips shipped per million</text>

        {YIELDS.map((c, i) => (
          <g key={c.y}>
            <polyline points={curve(c.y)} fill="none" stroke={c.color} strokeWidth="3" />
            <text x={xs(0.18)} y={i ? ys(ppm(defectLevel(c.y, 1 - (narrow ? 0.08 : 0.04)))) + 22 : ys(ppm(defectLevel(c.y, 1 - 0.17))) - 10} fontSize={fs} fontWeight="700" fill={c.color}>{narrow ? c.short : c.label}</text>
          </g>
        ))}

        <line x1={xs(miss)} x2={xs(miss)} y1={M.t} y2={H - M.b} stroke={ui.accent} strokeWidth="2.5" />
        {YIELDS.map((c) => {
          const v = ppm(defectLevel(c.y, t));
          return (
            <g key={`p${c.y}`}>
              <circle cx={xs(miss)} cy={ys(Math.max(10, v))} r="5.5" fill={c.color} stroke="#fff" strokeWidth="1.5" />
              <text x={xs(miss) + (miss < 0.002 ? -9 : 9)} y={ys(Math.max(10, v)) - 8} textAnchor={miss < 0.002 ? 'end' : 'start'} fontSize={fs} fontWeight="800" fill={c.color} className="fk-num">
                {fmtPpm(v)}
              </text>
            </g>
          );
        })}
        <DragHandle
          svgRef={svgRef}
          x={xs(miss)}
          y={H - M.b}
          axis="x"
          label="Fault coverage"
          valueText={pct(t)}
          onDrag={({ x }) => setMiss(snap(xs.invert(Math.min(W - M.r, Math.max(M.l, x)))))}
          onStep={(dir, big) => setMiss((m) => snap(m * (dir > 0 ? (big ? 0.5 : 0.8) : big ? 2 : 1.25)))}
        />
      </svg>
      </div>
    </FigureFrame>
  );
}
