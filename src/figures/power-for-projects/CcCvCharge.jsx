import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { Axes } from './parts.jsx';
import { CHARGE, chargeAt } from './powerProjectsModel.js';

// Aha: a lithium charger first pushes a fixed current, then holds the voltage at exactly 4.2 V while
// the current tapers off, then stops. It never pushes past 4.2 V and never keeps trickling. Drag the
// time marker through the charge.
const W = 640;
const H = 350;
const T1 = 1.4;
const x = linear([0, T1], [62, 572]);
const yv = linear([3.0, 4.4], [290, 40]);
const yi = linear([0, 3.5], [290, 40]);
const PHASE = {
  cc: { name: 'Constant current', text: 'The charger holds the current at 2.8 A and lets the voltage rise.' },
  cv: { name: 'Constant voltage', text: 'The charger holds the cell at 4.20 V; the current falls by itself.' },
  done: { name: 'Charged: stop', text: 'The current fell below 50 mA, so the charger switches off. No trickle.' },
};

export default function CcCvCharge() {
  const svgRef = useRef(null);
  const [t, setT] = useState(0.5);
  const s = chargeAt(t);
  const tCv = CHARGE.pts.find((p) => p[2] < CHARGE.iSet)[0] - 0.01;
  const tEnd = CHARGE.pts.at(-1)[0];
  const vPath = [...CHARGE.pts.map(([tt, v]) => [tt, v]), [T1, 4.2]].map(([tt, v], i) => `${i ? 'L' : 'M'}${x(tt).toFixed(1)},${yv(v).toFixed(1)}`).join('');
  const iPath = [...CHARGE.pts.map(([tt, , i]) => [tt, i]), [tEnd + 0.001, 0], [T1, 0]].map(([tt, i], k) => `${k ? 'L' : 'M'}${x(tt).toFixed(1)},${yi(i).toFixed(1)}`).join('');
  const setTime = (v) => setT(Math.round(Math.min(T1, Math.max(0, v)) * 100) / 100);
  const bands = [
    ['cc', 0, tCv, ui.blue],
    ['cv', tCv, tEnd, ui.accent],
    ['done', tEnd, T1, ui.ok],
  ];

  return (
    <FigureFrame
      title="How a lithium charger fills a cell"
      hint="Drag the marker along the time axis and watch which job the charger is doing."
      caption="A lithium charger works in two steps, called CC/CV: a constant current until the cell reaches 4.2 V, then a constant 4.2 V while the current fades, then it stops. A charger for other batteries does not do this; never use one on a lithium cell."
      illustrative="curves traced from the 2.8 A charge plot in Molicel's P28A data sheet (charge CC-CV, 2.8 A, 4.2 V, stop at 50 mA, 23 °C), starting from an empty cell."
      description={`At ${(t * 60).toFixed(0)} minutes the charger is in its ${PHASE[s.phase].name.toLowerCase()} phase: the cell is at ${s.v.toFixed(2)} V, taking ${s.i.toFixed(2)} A, ${Math.round(s.pct)} % full.`}
      controls={
        <>
          <Readout label="Time" value={`${Math.round(t * 60)} min`} />
          <Readout label="Cell voltage" value={`${s.v.toFixed(2)} V`} />
          <Readout label="Charge current" value={`${s.i.toFixed(2)} A`} />
          <Readout label="Full" value={`${Math.round(s.pct)} %`} tone={s.phase === 'done' ? 'good' : undefined} />
          <div className={`fk-panel${s.phase === 'done' ? ' fk-panel--ok' : ''}`} aria-live="polite">
            <p className="fk-panel__title">{PHASE[s.phase].name}</p>
            <p>{PHASE[s.phase].text}</p>
          </div>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Charge voltage and current against time with a draggable time marker">
        {bands.map(([id, a, b, col]) => (
          <g key={id}>
            <rect x={x(a)} y={yv(4.4)} width={x(b) - x(a)} height={yv(3.0) - yv(4.4)} fill={col} opacity={s.phase === id ? 0.14 : 0.05} />
          </g>
        ))}
        <Axes
          x={x}
          y={yv}
          xTicks={[0, 0.25, 0.5, 0.75, 1, 1.25]}
          yTicks={[3.0, 3.4, 3.8, 4.2]}
          fmtX={(v) => `${Math.round(v * 60)}`}
          fmtY={(v) => `${v.toFixed(1)} V`}
          xLabel="time (minutes)"
          grid={false}
        />
        {/* right axis for current */}
        <line x1={x(T1)} x2={x(T1)} y1={yi(0)} y2={yi(3.5)} stroke={ui.blue} strokeWidth="1.4" />
        {[0, 1, 2, 3].map((a) => (
          <Label key={a} x={x(T1) + 6} y={yi(a) + 4} size={11} color={ui.blue}>{a} A</Label>
        ))}
        <Label x={x(0)} y={yv(4.4) - 10} size={12} color={ui.ink} weight={700}>cell voltage</Label>
        <Label x={x(T1)} y={yv(4.4) - 10} anchor="end" size={12} color={ui.blue} weight={700}>charge current</Label>
        <Label x={(x(0) + x(tCv)) / 2} y={yv(3.0) - 8} anchor="middle" size={12} color={ui.blue} weight={700}>constant current</Label>
        <Label x={(x(tCv) + x(tEnd)) / 2} y={yv(3.0) - 8} anchor="middle" size={11} color={ui.accent} weight={700}>constant voltage</Label>

        <line x1={x(0)} x2={x(T1)} y1={yv(4.2)} y2={yv(4.2)} stroke={ui.bad} strokeDasharray="5 4" />
        <Label x={x(0.03)} y={yv(4.2) - 6} size={11} color={ui.bad} weight={700}>4.20 V: never above this</Label>

        <path d={iPath} fill="none" stroke={ui.blue} strokeWidth="2.6" />
        <path d={vPath} fill="none" stroke={ui.ink} strokeWidth="2.6" />
        <Label x={x(tEnd) + 4} y={yi(0.05) - 8} size={11} color={ui.ok} weight={700}>stops at 50 mA</Label>

        <line x1={x(t)} x2={x(t)} y1={yv(4.4)} y2={yv(3.0)} stroke={ui.accent} strokeWidth="1.6" />
        <circle cx={x(t)} cy={yv(s.v)} r="5" fill={ui.ink} />
        <circle cx={x(t)} cy={yi(s.i)} r="5" fill={ui.blue} />
        <DragHandle
          svgRef={svgRef}
          x={x(t)}
          y={yv(3.0)}
          axis="x"
          label="Time since the charge started"
          valueText={`${Math.round(t * 60)} minutes, ${PHASE[s.phase].name}`}
          onDrag={(p) => setTime(x.invert(p.x))}
          onStep={(d, big) => setTime(t + d * (big ? 0.1 : 0.02))}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
