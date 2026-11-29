import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { delivery } from './powerModel.js';

// Aha: the same 700 W at a lower voltage means a larger current, and the copper wastes I² R. At a
// sub-1 V core rail the current is hundreds of amperes and even 100 µΩ burns tens of watts; carrying the
// power at 12 V or 48 V and converting it right beside the chip cuts the loss by the square of the ratio.
const POWER = 700;
const W = 640;
const H = 360;
const M = { l: 64, r: 112, t: 30, b: 52 };
const V_MIN = 0.8;
const V_MAX = 60;
const R_MIN = 5e-6;
const R_MAX = 400e-6;
const TRACK_X = W - 66;
const xs = log10([V_MIN, V_MAX], [M.l, W - M.r]);
const ys = log10([1e-3, 1e3], [H - M.b, M.t]);
const rs = log10([R_MIN, R_MAX], [H - M.b - 10, M.t + 30]);
const MARKS = [
  { v: 0.8, label: '0.8 V core' },
  { v: 12, label: '12 V' },
  { v: 48, label: '48 V' },
];

const fmtW = (w) => (w >= 10 ? `${Math.round(w)} W` : w >= 1 ? `${w.toFixed(1)} W` : w >= 0.01 ? `${w.toFixed(2)} W` : `${(w * 1000).toFixed(1)} mW`);
const fmtA = (a) => (a >= 100 ? `${Math.round(a)} A` : `${a.toFixed(1)} A`);
const fmtV = (v) => (v < 2 ? `${v.toFixed(2)} V` : `${Math.round(v)} V`);
const fmtR = (r) => `${Math.round(r * 1e6)} µΩ`;
const fmtDrop = (v) => (v >= 0.01 ? `${Math.round(v * 1000)} mV` : `${(v * 1000).toFixed(2)} mV`);

export default function PowerDelivery() {
  const svgRef = useRef(null);
  const [v, setV] = useState(0.8);
  const [r, setR] = useState(100e-6);
  const d = delivery({ power: POWER, volts: v, r });
  const bad = d.lossShare > 0.02;

  const curve = [];
  for (let e = Math.log10(V_MIN); e <= Math.log10(V_MAX) + 1e-9; e += 0.02) {
    const vv = 10 ** e;
    curve.push(`${xs(vv).toFixed(1)},${ys(Math.max(1e-3, delivery({ power: POWER, volts: vv, r }).loss)).toFixed(1)}`);
  }
  const clampV = (x) => Math.min(V_MAX, Math.max(V_MIN, Number(x.toPrecision(x < 10 ? 2 : 2))));
  const clampR = (x) => Math.min(R_MAX, Math.max(R_MIN, Math.round(x * 1e6) * 1e-6));

  return (
    <FigureFrame
      title="Feeding an accelerator: current is the problem"
      kind="interactive"
      hint="Drag the orange dot along the curve to carry the same 700 W at a higher voltage. Drag the blue dot on the right to change the copper's resistance."
      caption="Power is voltage times current, so 700 W at under 1 V is hundreds of amperes, and the copper between regulator and chip wastes I² R. Four times the voltage is a quarter of the current and one sixteenth of the loss, which is why power travels at 12 V or 48 V and is converted right beside the chip."
      illustrative="the 0.8 V rail and 100 µΩ path are assumed values; a real accelerator has several rails and its power is not all on one. The resistance range, 5 µΩ to 400 µΩ, is from vendor statements (eeNews Europe, 2020)."
      description={`${POWER} W carried at ${fmtV(v)} through ${fmtR(r)}: ${fmtA(d.current)} flows, ${fmtW(d.loss)} is lost in the copper (${(d.lossShare * 100).toFixed(1)} % of the chip's power), and the voltage drops by ${fmtDrop(d.drop)}.`}
      controls={
        <>
          <Readout label="Current" value={fmtA(d.current)} />
          <Readout label="Lost in the copper" value={`${fmtW(d.loss)} (${(d.lossShare * 100).toFixed(d.lossShare < 0.001 ? 3 : 1)} %)`} tone={bad ? 'bad' : 'good'} />
          <Readout label="Voltage drop" value={`${fmtDrop(d.drop)} (${(d.dropShare * 100).toFixed(d.dropShare < 0.001 ? 3 : 1)} % of ${fmtV(v)})`} tone={d.dropShare > 0.02 ? 'bad' : undefined} />
          <Button onClick={() => { setV(0.8); setR(100e-6); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Power lost in the copper against the voltage the power is carried at">
        {[1e-3, 1e-2, 1e-1, 1, 10, 100, 1000].map((w) => (
          <g key={w}>
            <line x1={M.l} x2={W - M.r} y1={ys(w)} y2={ys(w)} stroke={ui.grid} />
            <text x={M.l - 8} y={ys(w) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{w >= 1 ? `${w} W` : `${w * 1000} mW`}</text>
          </g>
        ))}
        {MARKS.map((m) => (
          <g key={m.v}>
            <line x1={xs(m.v)} x2={xs(m.v)} y1={M.t} y2={H - M.b} stroke={ui.ink2} strokeDasharray="3 4" opacity="0.6" />
            <text x={xs(m.v) + (m.v < 1 ? 4 : 0)} y={H - M.b + 18} textAnchor={m.v < 1 ? 'start' : 'middle'} fontSize="12" fill={ui.ink2}>{m.label}</text>
          </g>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 10} textAnchor="middle" fontSize="12.5" fill={ui.ink}>voltage the 700 W travels at (log scale)</text>
        <text x={M.l - 8} y={M.t - 12} fontSize="12.5" fill={ui.ink}>lost in the copper</text>
        <polyline points={curve.join(' ')} fill="none" stroke={ui.accent} strokeWidth="3" />

        <DragHandle
          svgRef={svgRef}
          x={xs(v)}
          y={ys(Math.max(1e-3, d.loss))}
          axis="x"
          label="Delivery voltage"
          valueText={`${fmtV(v)}, ${fmtA(d.current)}, ${fmtW(d.loss)} lost`}
          onDrag={({ x }) => setV(clampV(xs.invert(Math.min(W - M.r, Math.max(M.l, x)))))}
          onStep={(dir, big) => setV((x) => clampV(x * (dir > 0 ? (big ? 2 : 1.12) : big ? 0.5 : 1 / 1.12)))}
        />
        <text x={Math.min(W - M.r - 4, xs(v) + 14)} y={ys(Math.max(1e-3, d.loss)) - 14} textAnchor={xs(v) > W - M.r - 120 ? 'end' : 'start'} fontSize="13" fontWeight="800" fill={bad ? ui.bad : ui.ok} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
          {fmtA(d.current)} → {fmtW(d.loss)}
        </text>

        {/* resistance scale */}
        <line x1={TRACK_X} x2={TRACK_X} y1={rs(R_MAX)} y2={rs(R_MIN)} stroke={ui.blue} strokeWidth="3" strokeLinecap="round" opacity="0.35" />
        <text x={TRACK_X} y={M.t - 12} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.blue}>copper path</text>
        <text x={TRACK_X} y={M.t + 2} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.blue}>resistance</text>
        {[5e-6, 25e-6, 100e-6, 400e-6].map((x) => (
          <text key={x} x={TRACK_X + 14} y={rs(x) + 4} fontSize="11" fill={ui.ink2}>{fmtR(x)}</text>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={TRACK_X}
          y={rs(r)}
          axis="y"
          label="Path resistance"
          valueText={fmtR(r)}
          onDrag={({ y }) => setR(clampR(rs.invert(Math.min(rs(R_MIN), Math.max(rs(R_MAX), y)))))}
          onStep={(dir, big) => setR((x) => clampR(x * (dir > 0 ? (big ? 2 : 1.25) : big ? 0.5 : 0.8)))}
        >
          <circle r="11" fill={ui.blue} opacity="0.22" className="fk-drag__halo" />
          <circle r="7" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
