import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, niceTicks } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { watts, amps, volts } from '../electronics/format.js';
import { CHOICE, linearLoss, regulatorChoice, switcherLoss } from './powerModel.js';

// Aha: a linear regulator's heat grows with every volt of input above the output; a switching
// regulator's loss hardly depends on the input. So the bigger the drop, the stronger the case for
// switching, and below the output voltage only a boost or buck-boost can work at all.
const W = 640;
const H = 380;
const M = { l: 58, r: 24, t: 50, b: 92 };
const xs = linear([CHOICE.vinMin, CHOICE.vinMax], [M.l, W - M.r]);
const LIN_MIN = CHOICE.vout + CHOICE.dropout; // 4.6 V
const CELL = [3.0, 4.2];
const LOADS = [0.125, 0.5, 0.8];

export default function RegulatorChoice() {
  const svgRef = useRef(null);
  const [vin, setVin] = useState(12);
  const [iload, setIload] = useState(0.125);
  const c = regulatorChoice(vin, iload);
  const lMax = linearLoss(CHOICE.vinMax, iload);
  const t0 = niceTicks(0, lMax, 4);
  const yMax = Math.ceil(lMax / (t0[1] - t0[0])) * (t0[1] - t0[0]);
  const ys = linear([0, yMax], [H - M.b, M.t]);
  const yTicks = niceTicks(0, yMax, 4);
  const sw = switcherLoss(iload);
  const yAxis = H - M.b;

  const linPts = [];
  for (let v = LIN_MIN; v <= CHOICE.vinMax + 1e-9; v += 0.1) linPts.push(`${xs(v).toFixed(1)},${ys(linearLoss(v, iload)).toFixed(1)}`);
  const clampV = (v) => Math.min(CHOICE.vinMax, Math.max(CHOICE.vinMin, Math.round(v * 10) / 10));

  let verdict;
  if (c.needsBoost) verdict = `At ${volts(vin, 1)} the input is below 3.3 V. Neither regulator can make 3.3 V; you need a boost or buck-boost converter.`;
  else if (c.linear === null) verdict = `At ${volts(vin, 1)} the LM1117 is in dropout (it needs ${LIN_MIN.toFixed(1)} V). A buck works, or an LDO with a smaller dropout.`;
  else if (c.linearTj > 125) verdict = `The linear regulator would burn ${watts(c.linear)}: a ${Math.round(c.linearTj - 25)} °C rise in a SOT-223 package, past its 125 °C limit on a 25 °C bench, so it would shut down. Use a switching regulator.`;
  else if (c.linear > 5 * sw) verdict = `Both work. The linear one is simpler and quieter but wastes ${(c.linear / sw).toFixed(0)} times as much (${watts(c.linear)} against ${watts(sw)}).`;
  else verdict = `The drop is small, so the linear regulator wastes little (${watts(c.linear)}). Its simplicity and low noise win here.`;

  return (
    <FigureFrame
      title="Linear or switching? Look at the heat"
      kind="interactive"
      hint="Drag the input voltage along the bottom axis. Try a 12 V adapter, a 5 V USB port and a lithium-ion cell."
      caption="The linear regulator's waste rises with every volt of input above 3.3 V. The switching regulator's barely depends on the input. Below 3.3 V neither works: only a boost or buck-boost can step the voltage up."
      illustrative="the linear regulator is the LM1117-3.3, with its 1.3 V maximum dropout (specified at 800 mA) used at every current and its 5 mA typical ground current; the switching regulator is assumed to be 90 % efficient at every input, a planning estimate, not a measured curve."
      description={`3.3 V output at ${amps(iload)} from ${volts(vin, 1)}. Linear regulator: ${c.linear === null ? 'cannot regulate' : `${watts(c.linear)} of heat, ${Math.round(c.linearTj)} °C in SOT-223`}. Switching regulator: ${c.buck === null ? 'a buck cannot step up' : `${watts(c.buck)} lost`}. ${verdict}`}
      controls={
        <>
          <Segmented label="Load current" value={iload} onChange={setIload} options={LOADS.map((v) => ({ value: v, label: amps(v) }))} />
          <Readout label="Linear: heat" value={c.linear === null ? 'cannot regulate' : watts(c.linear)} tone={c.linear !== null && c.linearTj > 125 ? 'bad' : undefined} />
          <Readout label="Switching: loss" value={c.buck === null ? 'needs a boost' : watts(c.buck)} tone={c.buck === null ? undefined : 'good'} />
          <Button onClick={() => { setVin(12); setIload(0.125); }}>Worked example: 12 V, 125 mA</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Heat wasted against input voltage for a 3.3 V output">
        {/* regions */}
        <rect x={xs(CHOICE.vinMin)} y={M.t} width={xs(CHOICE.vout) - xs(CHOICE.vinMin)} height={yAxis - M.t} fill={ui.blue} opacity="0.1" />
        <rect x={xs(CHOICE.vout)} y={M.t} width={xs(LIN_MIN) - xs(CHOICE.vout)} height={yAxis - M.t} fill={ui.ink2} opacity="0.08" />
        <text x={(xs(CHOICE.vinMin) + xs(CHOICE.vout)) / 2} y={M.t + 16} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.blue}>
          <tspan x={(xs(CHOICE.vinMin) + xs(CHOICE.vout)) / 2}>needs</tspan>
          <tspan x={(xs(CHOICE.vinMin) + xs(CHOICE.vout)) / 2} dy="14">step-up</tspan>
        </text>
        <text x={(xs(CHOICE.vout) + xs(LIN_MIN)) / 2} y={M.t + 16} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.ink2}>
          <tspan x={(xs(CHOICE.vout) + xs(LIN_MIN)) / 2}>LDO in</tspan>
          <tspan x={(xs(CHOICE.vout) + xs(LIN_MIN)) / 2} dy="14">dropout</tspan>
        </text>

        {yTicks.map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 8} y={ys(v) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{v} W</text>
          </g>
        ))}
        {[3.3, 5, 8, 12, 15].map((v) => (
          <text key={v} x={xs(v)} y={yAxis + 18} textAnchor="middle" fontSize="12" fill={ui.ink2}>{v} V</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={yAxis + 36} textAnchor="middle" fontSize="12.5" fill={ui.ink}>input voltage (output fixed at 3.3 V)</text>
        <text x={M.l - 8} y={M.t - 30} fontSize="12.5" fill={ui.ink}>heat wasted</text>

        {/* a lithium-ion cell's range, and a USB port */}
        <path d={`M${xs(CELL[0])},${yAxis + 50} v6 H${xs(CELL[1])} v-6`} fill="none" stroke={ui.accent} strokeWidth="2" />
        <text x={(xs(CELL[0]) + xs(CELL[1])) / 2} y={yAxis + 72} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.accent}>one Li-ion cell</text>
        <line x1={xs(5)} x2={xs(5)} y1={yAxis + 48} y2={yAxis + 58} stroke={ui.ink2} strokeWidth="2" />
        <text x={xs(5) + 6} y={yAxis + 72} fontSize="11.5" fill={ui.ink2}>USB</text>
        <line x1={xs(12)} x2={xs(12)} y1={yAxis + 48} y2={yAxis + 58} stroke={ui.ink2} strokeWidth="2" />
        <text x={xs(12)} y={yAxis + 72} textAnchor="middle" fontSize="11.5" fill={ui.ink2}>12 V adapter</text>

        <line x1={M.l} x2={W - M.r} y1={yAxis} y2={yAxis} stroke={ui.ink} strokeWidth="1.4" />
        <polyline points={linPts.join(' ')} fill="none" stroke={ui.bad} strokeWidth="3" />
        <line x1={xs(CHOICE.vout)} x2={xs(CHOICE.vinMax)} y1={ys(sw)} y2={ys(sw)} stroke={ui.ok} strokeWidth="3" />
        <text x={xs(9.4)} y={ys(linearLoss(9.4, iload)) - 12} textAnchor="end" fontSize="13" fontWeight="800" fill={ui.bad}>linear (LM1117)</text>
        <text x={W - M.r - 4} y={ys(sw) - 8} textAnchor="end" fontSize="13" fontWeight="800" fill={ui.ok}>switching (buck, 90 %)</text>

        {/* the cursor */}
        <line x1={xs(vin)} x2={xs(vin)} y1={M.t} y2={yAxis} stroke={ui.accent} strokeWidth="1.6" strokeDasharray="5 4" />
        {c.linear !== null && <circle cx={xs(vin)} cy={ys(c.linear)} r="6" fill={c.linearTj > 125 ? ui.bad : ui.paper} stroke={ui.bad} strokeWidth="2.5" />}
        {c.buck !== null && <circle cx={xs(vin)} cy={ys(c.buck)} r="6" fill={ui.paper} stroke={ui.ok} strokeWidth="2.5" />}
        <DragHandle
          svgRef={svgRef}
          x={xs(vin)}
          y={yAxis}
          axis="x"
          label="Input voltage"
          valueText={`${volts(vin, 1)} in`}
          onDrag={({ x }) => setVin(clampV(xs.invert(x)))}
          onStep={(dir, big) => setVin((v) => clampV(v + dir * (big ? 1 : 0.1)))}
        />
        <text x={Math.min(W - M.r - 30, Math.max(M.l + 30, xs(vin)))} y={M.t - 8} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.accent} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">{volts(vin, 1)}</text>
      </svg>
      <div className={`fk-panel${c.needsBoost || (c.linear !== null && c.linearTj > 125) ? ' fk-panel--bad' : ''}`} aria-live="polite">
        <p>{verdict}</p>
      </div>
    </FigureFrame>
  );
}
