import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { V_MAX, V_MIN, V_NOM, clockOnPowerContour, energyPerOpPct, maxClockPct, operatingStatus, powerPct } from './powerModel.js';
import { useWidth } from './figureHelpers.js';

// The voltage-clock plane. Above the slanted line the gates are too slow for the clock; above the
// curved line the chip uses more than its power limit. The learner drags the operating point and reads
// the power and the energy per operation.

const C_MAX = 140;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const STATUS = {
  ok: { tone: 'ok', title: 'Works, inside the power limit', text: 'The gates are fast enough for this clock, and the chip stays under its power limit.' },
  timing: { tone: 'bad', title: 'Too fast for this voltage', text: 'At this voltage the gates cannot switch within one clock period: raise the voltage or lower the clock.' },
  power: { tone: 'bad', title: 'Over the power limit', text: 'The chip works but draws more than its cooling can remove, so it would throttle: lower the clock and voltage.' },
};

export default function VoltageFrequency() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [V, setV] = useState(0.9);
  const [clk, setClk] = useState(100);

  const W = narrow ? 380 : 640;
  const H = narrow ? 400 : 400;
  const M = narrow ? { l: 48, r: 14, t: 34, b: 48 } : { l: 64, r: 24, t: 34, b: 52 };
  const xs = linear([V_MIN, V_MAX], [M.l, W - M.r]);
  const ys = linear([0, C_MAX], [H - M.b, M.t]);
  const fs = narrow ? 12.5 : 12.5;

  const p = powerPct(V, clk);
  const e = energyPerOpPct(V);
  const status = operatingStatus(V, clk);
  const s = STATUS[status];

  const vs = [];
  for (let v = V_MIN; v <= V_MAX + 1e-9; v += 0.005) vs.push(v);
  // only the part of each contour that lies inside the plot, starting exactly at the top edge
  const contour = (pp) => {
    const v0 = Math.max(V_MIN, V_NOM * Math.sqrt(pp / C_MAX));
    return [v0, ...vs.filter((v) => v > v0)].map((v) => [xs(v), ys(clockOnPowerContour(v, pp))]);
  };
  const edge = vs.map((v) => [xs(v), ys(Math.min(C_MAX, maxClockPct(v)))]);
  const pts = (arr) => arr.map(([x, y]) => `${x},${y}`).join(' ');
  const top = ys(C_MAX);
  const timingRegion = `${pts(edge)} ${xs(V_MAX)},${top} ${xs(V_MIN)},${top}`;
  const powerRegion = `${pts(contour(100))} ${xs(V_MAX)},${top}`;

  const setFromV = (v) => {
    const nv = clamp(Math.round(v * 100) / 100, V_MIN, V_MAX);
    setV(nv);
    setClk(Math.min(C_MAX, Math.round(maxClockPct(nv))));
  };

  return (
    <FigureFrame
      title="Voltage, clock and power"
      kind="interactive"
      hint="Drag the orange dot. Try sliding it down the slanted edge from 0.9 V to 0.75 V, then push it up past 0.9 V."
      caption="The highest clock rises with voltage, but power rises with voltage squared times clock. Dropping from 0.9 V to 0.75 V costs 17 % of the speed and saves 42 % of the power. Pushing 10 % faster needs about 10 % more voltage and 33 % more power."
      illustrative="the highest clock is taken as proportional to the voltage, a common first-order simplification near the operating point; real curves bend near the lowest usable voltage. Leakage is ignored, and 0.9 V at 100 % clock is set to use exactly the power limit."
      description={`Supply ${V.toFixed(2)} V, clock ${Math.round(clk)} % of nominal. Power ${Math.round(p)} % of the limit, energy per operation ${Math.round(e)} % of nominal. ${s.title}.`}
      controls={
        <>
          <Readout label="Voltage" value={`${V.toFixed(2)} V`} />
          <Readout label="Clock" value={`${Math.round(clk)} %`} />
          <Readout label="Power (V²·f)" value={`${Math.round(p)} % of limit`} tone={status === 'power' ? 'bad' : undefined} />
          <Readout label="Energy per operation (V²)" value={`${Math.round(e)} %`} />
          <Button onClick={() => setFromV(0.9)}>0.9 V, full speed</Button>
          <Button onClick={() => setFromV(0.75)}>0.75 V</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Clock speed against supply voltage, with the timing edge and the power limit">
        <polygon points={powerRegion} fill={ui.bad} opacity="0.1" />
        <polygon points={timingRegion} fill="#8a7a68" opacity="0.28" />
        {[0, 20, 40, 60, 80, 100, 120, 140].map((c) => (
          <g key={c}>
            <line x1={M.l} x2={W - M.r} y1={ys(c)} y2={ys(c)} stroke={ui.grid} />
            <text x={M.l - 8} y={ys(c) + 4} textAnchor="end" fontSize={fs} fill={ui.ink2}>{c} %</text>
          </g>
        ))}
        {[0.6, 0.7, 0.8, 0.9, 1.0].map((v) => (
          <text key={v} x={xs(v)} y={H - M.b + 18} textAnchor="middle" fontSize={fs} fill={ui.ink2}>{v.toFixed(1)} V</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 10} textAnchor="middle" fontSize="13" fill={ui.ink}>supply voltage</text>
        <text x={M.l - 40} y={M.t - 16} fontSize="13" fill={ui.ink}>clock, % of nominal</text>

        <polyline points={pts(contour(50))} fill="none" stroke={ui.bad} strokeWidth="1.2" strokeDasharray="4 4" opacity="0.6" />
        <text x={W - M.r - 2} y={ys(clockOnPowerContour(V_MAX, 50)) - 8} textAnchor="end" fontSize={fs - 0.5} fill={ui.bad} opacity="0.85">50 % power</text>
        <polyline points={pts(contour(100))} fill="none" stroke={ui.bad} strokeWidth="2.5" />
        <polyline points={pts(edge)} fill="none" stroke={ui.ink} strokeWidth="2.5" />

        <text x={xs(0.62)} y={ys(118)} fontSize={fs} fontWeight="700" fill={ui.ink2}>gates too slow</text>
        <text x={xs(0.62)} y={ys(118) + 16} fontSize={fs} fill={ui.ink2}>for this clock</text>
        <text x={xs(narrow ? 0.94 : 0.96)} y={ys(133)} fontSize={fs} fontWeight="700" fill={ui.bad}>over the</text>
        <text x={xs(narrow ? 0.94 : 0.96)} y={ys(133) + 16} fontSize={fs} fontWeight="700" fill={ui.bad}>power limit</text>
        {(() => {
          const ax = xs(0.62), ay = ys(maxClockPct(0.62)), bx = xs(1.0), by = ys(maxClockPct(1.0));
          const ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
          const lv = narrow ? 0.64 : 0.8;
          const lx = xs(lv), ly = ys(maxClockPct(lv)) + 16;
          return <text x={lx} y={ly} fontSize={fs} fontWeight="700" fill={ui.ink} transform={`rotate(${ang} ${lx} ${ly})`}>fastest working clock</text>;
        })()}
        <text x={W - M.r - 2} y={ys(clockOnPowerContour(V_MAX, 100)) + 18} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.bad}>power limit</text>

        <circle cx={xs(V_NOM)} cy={ys(100)} r="4" fill={ui.ink} />
        <line x1={xs(V)} x2={xs(V)} y1={ys(clk)} y2={H - M.b} stroke={ui.accent} strokeDasharray="3 3" />
        <line x1={M.l} x2={xs(V)} y1={ys(clk)} y2={ys(clk)} stroke={ui.accent} strokeDasharray="3 3" />

        <DragHandle
          svgRef={svgRef}
          x={xs(V)}
          y={ys(clk)}
          axis="xy"
          label="Operating point: voltage and clock. Arrow keys move it along the fastest-clock edge."
          valueText={`${V.toFixed(2)} V, clock ${Math.round(clk)} %, power ${Math.round(p)} % of the limit`}
          onDrag={({ x, y }) => {
            setV(clamp(Math.round(xs.invert(x) * 100) / 100, V_MIN, V_MAX));
            setClk(clamp(Math.round(ys.invert(y)), 0, C_MAX));
          }}
          onStep={(dir, big) => setFromV(V + dir * (big ? 0.05 : 0.01))}
        />
        <DragHandle
          svgRef={svgRef}
          x={M.l}
          y={ys(clk)}
          axis="y"
          label="Clock, percent of nominal"
          valueText={`${Math.round(clk)} %`}
          onDrag={({ y }) => setClk(clamp(Math.round(ys.invert(y)), 0, C_MAX))}
          onStep={(dir, big) => setClk((c) => clamp(c + dir * (big ? 10 : 2), 0, C_MAX))}
        >
          <rect x="-6" y="-6" width="12" height="12" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>

      </svg>
      <div className={`fk-panel fk-panel--${s.tone}`}>
        <p className="fk-panel__title">{s.title}</p>
        <p>{s.text}</p>
      </div>
    </FigureFrame>
  );
}
