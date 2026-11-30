import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { AVT, sigmaDvt, normalSamples, histogram } from './amsModel.js';
import { useParentWidth } from './amsUtil.js';

// Aha: two transistors drawn identically still differ, and the spread only shrinks with the square
// root of their area. Four times the area for half the mismatch, whatever the process node.

const W_MAX = 20;
const L_MAX = 10;
const SPAN = 10; // ± mV shown
const BINS = 40;
const N = 1000;
const UNIT = normalSamples(N, 1, 11); // σ = 1, scaled per size so the histogram only narrows

export default function MismatchMc() {
  const svgRef = useRef(null);
  const narrow = useParentWidth(svgRef) < 560;
  const [w, setW] = useState(10);
  const [l, setL] = useState(2);
  const area = w * l;
  const sigma = sigmaDvt(area);
  const counts = useMemo(() => histogram(UNIT.map((u) => u * sigma), -SPAN, SPAN, BINS), [sigma]);
  const maxC = Math.max(...counts, 1);

  const SW = narrow ? 420 : 760;
  const fs = narrow ? 14.5 : 12.5;
  const g = narrow ? { x: 40, y: 40, s: 17 } : { x: 40, y: 50, s: 14 }; // gate drawing: origin and px per µm
  const hist = narrow ? { l: 30, r: 405, t: 300, b: 470 } : { l: 380, r: 740, t: 50, b: 250 };
  const H = narrow ? 510 : 300;
  const hx = linear([-SPAN, SPAN], [hist.l, hist.r]);
  const hy = linear([0, maxC], [hist.b, hist.t + 16]);
  const bw = (hist.r - hist.l) / BINS;
  const gx = g.x + w * g.s;
  const gy = g.y + l * g.s;
  const snap = (v, lo, hi) => Math.round(Math.min(hi, Math.max(lo, v)) * 2) / 2;

  return (
    <FigureFrame
      title="Matching costs area: a Monte Carlo of a transistor pair"
      kind="interactive"
      hint="Drag the orange corner of the gate to make the pair of transistors bigger or smaller, and watch the spread of their mismatch."
      caption="Each bar counts how many of 1,000 simulated pairs have that much threshold-voltage difference. The spread σ = A_VT ÷ √(W × L): four times the gate area halves it. That is why precise analog circuits stay large on any process, while logic gates shrink."
      illustrative={`A_VT = ${AVT} mV·µm, a typical 180 nm value; newer processes have their own A_VT. Only threshold-voltage mismatch is modelled, and the 1,000 samples are a fixed random set.`}
      description={`Each transistor of the pair is ${w} µm wide and ${l} µm long, ${area.toFixed(1)} µm² of gate. The threshold mismatch has σ = ${sigma.toFixed(2)} mV, so 3σ = ${(3 * sigma).toFixed(1)} mV of offset. The histogram of 1,000 Monte Carlo pairs ${sigma > 3 ? 'spreads across most of the ±10 mV axis' : 'is a narrow peak around zero'}.`}
      controls={
        <>
          <Readout label="Gate area W × L" value={`${area.toFixed(1)} µm²`} />
          <Readout label="Spread σ" value={`${sigma.toFixed(2)} mV`} />
          <Readout label="3σ offset" value={`${(3 * sigma).toFixed(1)} mV`} />
          <Button onClick={() => { setW(10); setL(2); }}>Reset to 10 × 2 µm</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${SW} ${H}`} role="group" aria-label="Transistor gate size and the histogram of mismatch" style={{ userSelect: 'none' }}>
        {/* gate size grid */}
        <text x={g.x} y={g.y - 16} fontSize={fs} fontWeight="700" fill={ui.ink}>Each transistor of the pair (top view)</text>
        <rect x={g.x} y={g.y} width={W_MAX * g.s} height={L_MAX * g.s} fill="none" stroke={ui.grid} strokeDasharray="4 4" />
        {[5, 10, 15, 20].map((v) => (
          <text key={v} x={g.x + v * g.s} y={g.y + L_MAX * g.s + 16} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{v} µm</text>
        ))}
        <text x={g.x + W_MAX * g.s / 2} y={g.y + L_MAX * g.s + 32} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>width W</text>
        {[5, 10].map((v) => (
          <text key={v} x={g.x - 6} y={g.y + v * g.s + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{v}</text>
        ))}
        <text transform={`translate(${g.x - 24} ${g.y + (L_MAX * g.s) / 2}) rotate(-90)`} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>length L</text>
        <rect x={g.x} y={g.y} width={w * g.s} height={l * g.s} fill="#7d6a8f" opacity="0.55" stroke="#4b3d5c" strokeWidth="1.5" />
        <text x={g.x + 6} y={g.y + l * g.s / 2 + 5} fontSize={fs} fontWeight="700" fill={l * g.s > 18 ? '#fff' : ui.ink} dy={l * g.s > 18 ? 0 : l * g.s / 2 + 14}>
          {`${w} × ${l} = ${area.toFixed(1)} µm²`}
        </text>
        <DragHandle
          svgRef={svgRef}
          x={gx}
          y={gy}
          axis="xy"
          label="Gate size"
          valueText={`${w} by ${l} micrometres, sigma ${sigma.toFixed(2)} millivolts`}
          onDrag={({ x, y }) => {
            setW(Math.max(1, snap((x - g.x) / g.s, 1, W_MAX)));
            setL(Math.max(0.5, snap((y - g.y) / g.s, 0.5, L_MAX)));
          }}
          onStep={(dir, big) => {
            if (big) setL(snap(l + dir * 0.5, 0.5, L_MAX));
            else setW(snap(w + dir, 1, W_MAX));
          }}
        />

        {/* Monte Carlo histogram */}
        <text x={hist.l} y={hist.t - 16} fontSize={fs} fontWeight="700" fill={ui.ink}>Threshold mismatch of 1,000 pairs</text>
        <line x1={hist.l} x2={hist.r} y1={hist.b} y2={hist.b} stroke={ui.ink2} />
        {counts.map((c, i) => (
          <rect key={i} x={hist.l + i * bw + 0.5} y={hy(c)} width={bw - 1} height={hist.b - hy(c)} fill={ui.blue} opacity="0.75" />
        ))}
        {[-1, 1].map((s) => (
          <g key={s}>
            <line x1={hx(Math.max(-SPAN, Math.min(SPAN, 3 * s * sigma)))} x2={hx(Math.max(-SPAN, Math.min(SPAN, 3 * s * sigma)))} y1={hist.t + 8} y2={hist.b} stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
          </g>
        ))}
        <text x={hx(Math.min(SPAN, 3 * sigma)) + 4} y={hist.t + 16} fontSize={fs - 1} fontWeight="700" fill={ui.accent} textAnchor={3 * sigma > SPAN * 0.6 ? 'end' : 'start'} dx={3 * sigma > SPAN * 0.6 ? -8 : 0}>
          {`±3σ = ${(3 * sigma).toFixed(1)} mV`}
        </text>
        {[-10, -5, 0, 5, 10].map((v) => (
          <text key={v} x={hx(v)} y={hist.b + 16} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{v}</text>
        ))}
        <text x={(hist.l + hist.r) / 2} y={hist.b + 32} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>difference in threshold voltage, mV</text>
      </svg>
    </FigureFrame>
  );
}
