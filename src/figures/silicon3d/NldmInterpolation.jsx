import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { SLEW, LOAD, WORKED, lookup, riseTransition } from './nldmModel.js';

// Left: the table as a heat map on log axes (x input slew, y output load), with the operating point the
// learner drags. Right: the cell that contains the point, showing the two interpolation steps.
const PW = 410;
const IW = 290;
const PH = 430;
const xS = log10([SLEW[0], SLEW[3]], [70, 390]);
const yL = log10([LOAD[0], LOAD[3]], [370, 40]);
const N = 40;

// Delay colour ramp (log scale): paper → orange → dark brown.
function delayColour(d) {
  const t = Math.min(1, Math.max(0, Math.log(d / 0.02) / Math.log(1.7 / 0.02)));
  const stops = [
    [251, 238, 214],
    [240, 138, 60],
    [168, 65, 15],
    [46, 31, 20],
  ];
  const s = t * (stops.length - 1);
  const k = Math.min(stops.length - 2, Math.floor(s));
  const f = s - k;
  const c = stops[k].map((v, n) => Math.round(v + f * (stops[k + 1][n] - v)));
  return `rgb(${c.join(',')})`;
}

const fmt = (v, d = 4) => Number(v.toFixed(d)).toString();
const fmtLoad = (v) => (v < 0.01 ? v.toFixed(6) : v.toFixed(4));

function HeatMap() {
  const cells = [];
  const lx0 = Math.log10(SLEW[0]);
  const lx1 = Math.log10(SLEW[3]);
  const ly0 = Math.log10(LOAD[0]);
  const ly1 = Math.log10(LOAD[3]);
  for (let a = 0; a < N; a++) {
    for (let b = 0; b < N; b++) {
      const s0 = 10 ** (lx0 + ((lx1 - lx0) * a) / N);
      const s1 = 10 ** (lx0 + ((lx1 - lx0) * (a + 1)) / N);
      const l0 = 10 ** (ly0 + ((ly1 - ly0) * b) / N);
      const l1 = 10 ** (ly0 + ((ly1 - ly0) * (b + 1)) / N);
      const d = lookup(Math.sqrt(s0 * s1), Math.sqrt(l0 * l1)).value;
      cells.push(<rect key={`${a}-${b}`} x={xS(s0)} y={yL(l1)} width={xS(s1) - xS(s0) + 0.6} height={yL(l0) - yL(l1) + 0.6} fill={delayColour(d)} />);
    }
  }
  return <g>{cells}</g>;
}

function Inset({ r, off }) {
  const X0 = off[0] + 50;
  const Y0 = off[1] + 70;
  const S = 190;
  const px = (ws) => X0 + ws * S;
  const py = (wl) => Y0 + S - wl * S;
  const c = r.corners;
  const ylo = py(r.wl);
  return (
    <g>
      <text x={off[0] + 14} y={off[1] + 24} fontSize="14" fontWeight="700" fill={ui.ink}>Inside the highlighted cell</text>
      <text x={off[0] + 14} y={off[1] + 44} fontSize="11.5" fill={ui.ink2}>four nearest table values, weighted</text>
      <rect x={X0} y={Y0} width={S} height={S} fill={ui.paper} stroke={ui.ink} strokeWidth="1.5" />
      {/* step 1: along the load axis at each slew (left and right edges) */}
      <line x1={X0} x2={X0} y1={Y0 + S} y2={ylo} stroke={ui.blue} strokeWidth="4" />
      <line x1={X0 + S} x2={X0 + S} y1={Y0 + S} y2={ylo} stroke={ui.blue} strokeWidth="4" />
      {/* step 2: along the slew axis between the two results */}
      <line x1={X0} x2={px(r.ws)} y1={ylo} y2={ylo} stroke={ui.accent} strokeWidth="4" />
      <line x1={X0} x2={X0 + S} y1={ylo} y2={ylo} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="4 3" />
      {[
        [0, 0, c[0][0]],
        [0, 1, c[0][1]],
        [1, 0, c[1][0]],
        [1, 1, c[1][1]],
      ].map(([a, b, v]) => (
        <g key={`${a}${b}`}>
          <circle cx={X0 + a * S} cy={Y0 + S - b * S} r="6" fill={ui.ink} />
          <text x={X0 + a * S + (a ? 8 : -8)} y={Y0 + S - b * S + (b ? -10 : 20)} fontSize="12" textAnchor={a ? 'start' : 'end'} fill={ui.ink}>{fmt(v)}</text>
        </g>
      ))}
      <circle cx={X0} cy={ylo} r="5" fill={ui.blue} />
      <circle cx={X0 + S} cy={ylo} r="5" fill={ui.blue} />
      <text x={X0 - 8} y={ylo + 4} fontSize="12" textAnchor="end" fill={ui.blue}>{fmt(r.rowLo, 5)}</text>
      <text x={X0 + S + 8} y={ylo + 4} fontSize="12" fill={ui.blue}>{fmt(r.rowHi, 5)}</text>
      <circle cx={px(r.ws)} cy={ylo} r="8" fill={ui.accent} stroke="#fff" strokeWidth="2" />
      <text x={X0 + S / 2} y={Y0 + S + 40} fontSize="12" textAnchor="middle" fill={ui.ink2}>slew weight {r.ws.toFixed(5)} →</text>
      <text x={X0 - 34} y={Y0 + S / 2} fontSize="12" textAnchor="middle" fill={ui.ink2} transform={`rotate(-90 ${X0 - 34} ${Y0 + S / 2})`}>load weight {r.wl.toFixed(5)} →</text>
      <text x={off[0] + 14} y={Y0 + S + 74} fontSize="12" fill={ui.blue}>1. along load in each slew row (blue)</text>
      <text x={off[0] + 14} y={Y0 + S + 92} fontSize="12" fill={ui.accent}>2. along slew between them (orange)</text>
      <text x={off[0] + 14} y={Y0 + S + 118} fontSize="15" fontWeight="700" fill={ui.ink}>delay = {r.value.toFixed(6)} ns</text>
    </g>
  );
}

export default function NldmInterpolation() {
  const [pt, setPt] = useState({ slew: WORKED.slew, load: WORKED.load });
  const svgRef = useRef(null);
  const [boxRef, width] = useWidth();
  const stacked = width < 640;
  const W = stacked ? PW : PW + IW;
  const H = stacked ? PH + 360 : PH;
  const insetOff = stacked ? [40, PH - 20] : [PW, 0];

  const r = lookup(pt.slew, pt.load);
  const tr = riseTransition(pt.slew, pt.load);
  const clampS = (v) => Math.min(SLEW[3], Math.max(SLEW[0], v));
  const clampL = (v) => Math.min(LOAD[3], Math.max(LOAD[0], v));
  const isWorked = Math.abs(pt.slew - WORKED.slew) < 1e-9 && Math.abs(pt.load - WORKED.load) < 1e-9;

  return (
    <FigureFrame
      title="Reading between the points of a delay table"
      kind="interactive"
      hint="Drag the orange dot across the table: the four nearest grid values light up and the panel beside it weights them into a delay."
      caption="A Liberty delay table is a surface sampled on a grid of input slew × output load. Between grid points the timing tool weights the four nearest values (bilinear interpolation). Delay rises steeply with load and more gently with input slew."
      illustrative="only the 4 × 4 values the chapter prints are used; the real inv_1 table is 7 × 7, so away from the worked example's cell a tool reading the full table would give somewhat different numbers."
      description={`Heat map of the SKY130 inv_1 cell_rise table from A to Y: input slew from 0.01 to 1.5 ns (log scale, horizontal), load from 0.0005 to 0.181 pF (log scale, vertical), delay from 0.020 ns to 1.70 ns. The point is at slew ${fmt(pt.slew)} ns and load ${fmtLoad(pt.load)} pF, between slews ${SLEW[r.i]} and ${SLEW[r.i + 1]} and loads ${LOAD[r.j]} and ${LOAD[r.j + 1]}. Slew weight ${r.ws.toFixed(5)}, load weight ${r.wl.toFixed(5)}, interpolated delay ${r.value.toFixed(6)} ns. The chapter's worked example (0.08 ns, 0.008906 pF) gives 0.098667 ns.`}
      controls={
        <>
          <Readout label="Input slew" value={`${fmt(pt.slew)} ns`} />
          <Readout label="Load" value={`${fmtLoad(pt.load)} pF`} />
          <Readout label="Rise delay" value={`${(r.value * 1000).toFixed(1)} ps`} />
          <Readout label="Output slew" value={tr === null ? 'not printed here' : `${tr.toFixed(6)} ns`} />
          <Button primary={!isWorked} onClick={() => setPt({ slew: WORKED.slew, load: WORKED.load })}>Chapter's worked example</Button>
        </>
      }
    >
      <div ref={boxRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="inv_1 cell_rise delay table" style={{ userSelect: 'none' }}>
          <HeatMap />
          {/* table grid */}
          {SLEW.map((s) => (
            <g key={s}>
              <line x1={xS(s)} x2={xS(s)} y1={yL(LOAD[3])} y2={yL(LOAD[0])} stroke={ui.ink} strokeOpacity="0.35" />
              <text x={xS(s)} y={392} fontSize="11" textAnchor="middle" fill={ui.ink2}>{s}</text>
            </g>
          ))}
          {LOAD.map((l) => (
            <g key={l}>
              <line x1={xS(SLEW[0])} x2={xS(SLEW[3])} y1={yL(l)} y2={yL(l)} stroke={ui.ink} strokeOpacity="0.35" />
              <text x={64} y={yL(l) + 4} fontSize="11" textAnchor="end" fill={ui.ink2}>{l < 0.001 ? l : l.toFixed(4)}</text>
            </g>
          ))}
          <text x={230} y={416} fontSize="12" textAnchor="middle" fill={ui.ink}>input slew, ns (log scale)</text>
          <text x={14} y={205} fontSize="12" textAnchor="middle" fill={ui.ink} transform="rotate(-90 14 205)">output load, pF (log scale)</text>
          <text x={70} y={26} fontSize="13" fontWeight="700" fill={ui.ink}>inv_1 cell_rise, A → Y (darker = slower)</text>
          {/* the cell containing the point, and its four corners */}
          <rect x={xS(SLEW[r.i])} y={yL(LOAD[r.j + 1])} width={xS(SLEW[r.i + 1]) - xS(SLEW[r.i])} height={yL(LOAD[r.j]) - yL(LOAD[r.j + 1])} fill="none" stroke={ui.blue} strokeWidth="3" />
          {SLEW.map((s, i) =>
            LOAD.map((l, j) => {
              const corner = (i === r.i || i === r.i + 1) && (j === r.j || j === r.j + 1);
              return <circle key={`${i}-${j}`} cx={xS(s)} cy={yL(l)} r={corner ? 6 : 3.5} fill={corner ? ui.blue : ui.ink} stroke="#fff" strokeWidth={corner ? 2 : 1} />;
            }),
          )}
          <DragHandle
            svgRef={svgRef}
            x={xS(pt.slew)}
            y={yL(pt.load)}
            axis="xy"
            label="Operating point: input slew and load"
            valueText={`slew ${fmt(pt.slew)} nanoseconds, load ${fmtLoad(pt.load)} picofarads, delay ${(r.value * 1000).toFixed(1)} picoseconds`}
            onDrag={(p) => setPt({ slew: clampS(xS.invert(p.x)), load: clampL(yL.invert(p.y)) })}
            onStep={(dir, big) => setPt((q) => (big ? { ...q, load: clampL(q.load * 10 ** (dir * 0.1)) } : { ...q, slew: clampS(q.slew * 10 ** (dir * 0.05)) }))}
          />
          {!stacked && <line x1={PW + 4} x2={PW + 4} y1={20} y2={PH - 20} stroke={ui.grid} strokeWidth="2" />}
          <Inset r={r} off={insetOff} />
        </svg>
      </div>
    </FigureFrame>
  );
}

