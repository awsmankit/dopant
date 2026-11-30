import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { Axes, Chip, Clickable } from './parts.jsx';
import { fmt } from './format.js';
import { DISCHARGE, P28A, usable, voltageAt } from './powerProjectsModel.js';

// Aha: the mAh on the label is what you get down to the cell's own cut-off at a gentle current. Your
// circuit stops earlier (when the voltage falls below what it needs) and a heavier current lowers the
// whole curve, so the usable part is smaller. Drag the "stops at" line and pick the current.
const W = 640;
const H = 360;
const x = linear([0, 3000], [62, 600]);
const y = linear([2.4, 4.3], [300, 34]);
const LDO_NEED = 3.55; // 3.3 V + 0.25 V typical dropout of an AP2112 at 600 mA

export default function CellDischarge() {
  const svgRef = useRef(null);
  const [sel, setSel] = useState('low');
  const [vMin, setVMin] = useState(LDO_NEED);
  const curve = DISCHARGE.find((c) => c.id === sel);
  const u = usable(curve, vMin);
  const end = curve.pts.at(-1)[0];

  const path = (c) => c.pts.map(([q, v], i) => `${i ? 'L' : 'M'}${x(q).toFixed(1)},${y(v).toFixed(1)}`).join('');
  // shaded area: under the chosen curve from 0 to the point where it meets the line
  const used = curve.pts.filter(([q]) => q < u.mAh);
  const area = `M${x(0)},${y(2.4)} ${used.map(([q, v]) => `L${x(q).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} L${x(u.mAh).toFixed(1)},${y(voltageAt(curve, u.mAh)).toFixed(1)} L${x(u.mAh).toFixed(1)},${y(2.4)} Z`;
  const lost = end - u.mAh;
  const setV = (v) => setVMin(Math.round(Math.min(4.0, Math.max(2.5, v)) * 100) / 100);

  return (
    <FigureFrame
      title="How much of the battery do you really get?"
      hint="Drag the orange line to the lowest voltage your circuit works at, then click a current."
      caption="The label's 2,800 mAh is measured down to the cell's own cut-off (2.5 V) at a gentle 0.56 A. Your circuit stops at its own minimum voltage, and a heavier current lowers the whole curve, so you get less."
      illustrative="the curves were traced by hand from the plots in Molicel's P28A data sheet (23 °C), to about ±0.02 V and ±30 mAh."
      description={`Discharge curves of a Molicel P28A 18650 cell at 0.56, 2.8 and 10 A, volts against milliamp-hours drawn. At ${curve.label}, a circuit that stops at ${vMin.toFixed(2)} V gets ${Math.round(u.mAh)} mAh (${Math.round(Math.min(1, u.share) * 100)} % of the 2,800 mAh rating), ${u.wh.toFixed(1)} Wh, for ${fmt.hours(u.hours)}.`}
      controls={
        <>
          <Readout label="You get" value={fmt.mAh(u.mAh)} tone={u.share < 0.8 ? 'bad' : 'good'} />
          <Readout label="Of the 2,800 mAh label" value={`${Math.round(Math.min(1, u.share) * 100)} %`} />
          <Readout label="Energy, ∫ V dQ" value={fmt.wh(u.wh)} />
          <Readout label={`Runtime at ${curve.label}`} value={fmt.hours(u.hours)} />
          <Button onClick={() => setVMin(LDO_NEED)}>3.3 V regulator: 3.55 V</Button>
          <Button onClick={() => setVMin(P28A.cutoff)}>Cell cut-off: 2.5 V</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Discharge curves of an 18650 lithium-ion cell with a draggable minimum-voltage line">
        <Axes
          x={x}
          y={y}
          xTicks={[0, 500, 1000, 1500, 2000, 2500, 3000]}
          yTicks={[2.5, 3, 3.5, 4]}
          fmtY={(v) => `${v.toFixed(1)} V`}
          xLabel="charge drawn from the cell (mAh)"
        />
        <Label x={x(0) + 6} y={22} size={12} color={ui.ink} weight={700}>cell voltage</Label>

        <path d={area} fill={ui.accent} opacity="0.16" />
        {lost > 1 && (
          <rect x={x(u.mAh)} y={y(4.3)} width={x(end) - x(u.mAh)} height={y(2.4) - y(4.3)} fill={ui.ink2} opacity="0.08" />
        )}
        {lost > 120 && (
          <Label x={(x(u.mAh) + x(end)) / 2} y={y(4.1)} anchor="middle" size={12} color={ui.bad} weight={700}>
            left unused
          </Label>
        )}

        {/* the label values */}
        <line x1={x(0)} x2={x(3000)} y1={y(P28A.nominal)} y2={y(P28A.nominal)} stroke={ui.ink2} strokeDasharray="2 4" />
        <Label x={x(3000)} y={y(P28A.nominal) - 5} anchor="end" size={11}>nominal 3.6 V</Label>

        {DISCHARGE.map((c) => (
          <Clickable key={c.id} onClick={() => setSel(c.id)} label={`Show the ${c.label} curve`} pressed={c.id === sel} role="radio">
            <path d={path(c)} fill="none" stroke="transparent" strokeWidth="16" />
            <path d={path(c)} fill="none" stroke={c.id === sel ? ui.accent : ui.ink2} strokeOpacity={c.id === sel ? 1 : 0.45} strokeWidth={c.id === sel ? 3.2 : 1.8} />
          </Clickable>
        ))}
        {DISCHARGE.map((c, k) => (
          <Chip key={c.id} x={x(60) + k * 84} y={y(2.95)} w={76} h={26} text={c.label} active={c.id === sel} onClick={() => setSel(c.id)} label={`Discharge at ${c.label}`} />
        ))}
        <Label x={x(60)} y={y(2.95) + 44} size={11}>discharge current (click)</Label>

        {/* where the circuit stops */}
        <line x1={x(u.mAh)} x2={x(u.mAh)} y1={y(vMin)} y2={y(2.4)} stroke={ui.accent} strokeWidth="1.6" strokeDasharray="4 3" />
        <Label x={Math.min(x(u.mAh) + 6, 520)} y={y(2.4) - 8} size={12} color={ui.accent} weight={700}>{fmt.mAh(u.mAh)}</Label>
        <line x1={x(0)} x2={x(3000)} y1={y(vMin)} y2={y(vMin)} stroke={ui.accent} strokeWidth="2.2" />
        <Label x={x(1500)} y={y(vMin) - 8} anchor="middle" size={12} color={ui.accent} weight={700}>
          your circuit stops at {vMin.toFixed(2)} V
        </Label>
        <DragHandle
          svgRef={svgRef}
          x={x(3000)}
          y={y(vMin)}
          axis="y"
          label="Lowest voltage your circuit works at"
          valueText={`${vMin.toFixed(2)} V, ${Math.round(u.mAh)} mAh usable`}
          onDrag={(p) => setV(y.invert(p.y))}
          onStep={(d, big) => setV(vMin + d * (big ? 0.1 : 0.01))}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
