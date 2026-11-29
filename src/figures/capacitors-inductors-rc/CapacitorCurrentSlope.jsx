import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { volts, amps } from '../electronics/format.js';
import { capEnergy, charge, segmentCurrents, voltageAt } from './capModel.js';

// Aha: a capacitor's current is set by how fast its voltage changes, not by the voltage itself.
// Drag the voltage; the current below is C times the slope. Flat voltage, no current, even at 5 V.

const C = 10e-6; // the chapter's 10 µF
const T_END = 100e-3;
const TIMES = [0, 25e-3, 50e-3, 75e-3, 100e-3];
const START = [0, 2.5, 5, 5, 0]; // 1 mA for 50 ms reaches 5 V (the chapter's example), hold, fast drop
const W = 560;
const H = 420;
const PL = 170;
const PR = 528;
const xs = linear([0, T_END], [PL, PR]);
const yv = linear([0, 5], [176, 40]);
const yi = linear([-2.2e-3, 2.2e-3], [366, 246]);
const CAP_X = 72;

const uC = (q) => `${Number((q * 1e6).toPrecision(3))} µC`;
const uJ = (e) => (e >= 1e-3 ? `${Number((e * 1e3).toPrecision(3))} mJ` : `${Number((e * 1e6).toPrecision(3))} µJ`);

export default function CapacitorCurrentSlope() {
  const svgRef = useRef(null);
  const [vs, setVs] = useState(START);
  const [tc, setTc] = useState(40e-3);
  const knots = TIMES.map((t, k) => [t, vs[k]]);
  const segs = segmentCurrents(C, knots);
  const v = voltageAt(knots, tc);
  const seg = segs.find((s) => tc <= s.t1) ?? segs[segs.length - 1];
  const i = seg.i;
  const q = charge(C, v);
  const plus = Math.round((v / 5) * 7);

  const setKnot = (k, val) => setVs((old) => old.map((x, j) => (j === k ? Math.min(5, Math.max(0, Math.round(val * 4) / 4)) : x)));
  const iColor = (cur) => (Math.abs(cur) < 1e-9 ? ui.ink2 : cur > 0 ? ui.accent : ui.blue);

  return (
    <FigureFrame
      title="A capacitor's current follows the slope of its voltage"
      kind="interactive"
      hint="Drag the orange dots to reshape the voltage across the 10 µF capacitor, and watch the current below."
      caption="Current flows only while the voltage changes: I = C × (how fast V changes). A steep change needs a big current; a flat line needs none, however high it is. The charge on the plates is Q = C × V."
      description={`Voltage across a 10 µF capacitor over 100 ms, set at 0, 25, 50, 75 and 100 ms to ${vs.map((x) => `${x} V`).join(', ')}. Currents in the four stretches: ${segs.map((s) => amps(s.i)).join(', ')}. At ${(tc * 1e3).toFixed(0)} ms the capacitor is at ${volts(v)}, holds ${uC(q)} and ${uJ(capEnergy(C, v))}, and the current is ${amps(i)}.`}
      controls={
        <>
          <Readout label={`At ${(tc * 1e3).toFixed(0)} ms: voltage`} value={volts(v)} />
          <Readout label="Current I = C dV/dt" value={amps(i)} />
          <Readout label="Charge Q = C V" value={uC(q)} />
          <Readout label="Energy ½ C V²" value={uJ(capEnergy(C, v))} />
          <Button onClick={() => setVs(START)}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Voltage across a capacitor and the current into it">
        {/* the capacitor, with charge on its plates at the cursor time */}
        <line x1={CAP_X} y1={70} x2={CAP_X} y2={160} stroke={ui.ink} strokeWidth="2.2" />
        <line x1={CAP_X} y1={180} x2={CAP_X} y2={270} stroke={ui.ink} strokeWidth="2.2" />
        <rect x={CAP_X - 46} y={152} width={92} height={7} rx="2" fill={ui.ink} />
        <rect x={CAP_X - 46} y={181} width={92} height={7} rx="2" fill={ui.ink} />
        {Array.from({ length: plus }, (_, k) => (
          <g key={k}>
            <text x={CAP_X - 39 + k * 13} y={147} fontSize="14" fontWeight="800" fill={ui.accent} textAnchor="middle">+</text>
            <text x={CAP_X - 39 + k * 13} y={203} fontSize="15" fontWeight="800" fill={ui.blue} textAnchor="middle">−</text>
          </g>
        ))}
        <Label x={CAP_X} y={56} anchor="middle" size={14} color={ui.ink} weight={700}>10 µF</Label>
        <Label x={CAP_X} y={292} anchor="middle" size={13} color={ui.ink}>{volts(v)}</Label>
        <Label x={CAP_X} y={310} anchor="middle" size={13} color={ui.ink}>Q = {uC(q)}</Label>
        <Label x={CAP_X} y={334} anchor="middle" size={12} color={iColor(i)} weight={700}>
          {Math.abs(i) < 1e-9 ? 'no current' : i > 0 ? 'charging' : 'discharging'}
        </Label>

        {/* voltage plot */}
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <g key={`v${k}`}>
            <line x1={PL} x2={PR} y1={yv(k)} y2={yv(k)} stroke={ui.grid} />
            <Label x={PL - 8} y={yv(k) + 4} anchor="end" size={11}>{k} V</Label>
          </g>
        ))}
        <Label x={PL} y={24} size={12} color={ui.ink} weight={700}>voltage across C (you set it)</Label>
        <polyline points={knots.map(([t, x]) => `${xs(t)},${yv(x)}`).join(' ')} fill="none" stroke={ui.ink} strokeWidth="2.6" strokeLinejoin="round" />

        {/* current plot */}
        {[-2, -1, 0, 1, 2].map((k) => (
          <g key={`i${k}`}>
            <line x1={PL} x2={PR} y1={yi(k * 1e-3)} y2={yi(k * 1e-3)} stroke={k === 0 ? ui.ink2 : ui.grid} />
            <Label x={PL - 8} y={yi(k * 1e-3) + 4} anchor="end" size={11}>{k} mA</Label>
          </g>
        ))}
        <Label x={PL} y={232} size={12} color={ui.ink} weight={700}>current into C = 10 µF × slope</Label>
        {segs.map((s) => (
          <g key={s.t0}>
            <rect
              x={xs(s.t0) + 1}
              width={xs(s.t1) - xs(s.t0) - 2}
              y={Math.min(yi(0), yi(s.i))}
              height={Math.max(2, Math.abs(yi(s.i) - yi(0)))}
              fill={iColor(s.i)}
              opacity="0.75"
            />
            <Label x={(xs(s.t0) + xs(s.t1)) / 2} y={s.i >= 0 ? yi(Math.max(s.i, 0)) - 6 : yi(s.i) + 15} anchor="middle" size={11.5} color={iColor(s.i)} weight={700}>
              {Math.abs(s.i) < 1e-9 ? '0' : amps(s.i)}
            </Label>
          </g>
        ))}

        {/* time axis */}
        {TIMES.map((t) => (
          <Label key={t} x={xs(t)} y={388} anchor="middle" size={11}>{t * 1e3} ms</Label>
        ))}
        <Label x={(PL + PR) / 2} y={410} anchor="middle" size={12}>time</Label>

        {/* cursor */}
        <line x1={xs(tc)} x2={xs(tc)} y1={34} y2={372} stroke={ui.ink2} strokeDasharray="4 4" />
        <circle cx={xs(tc)} cy={yv(v)} r="4" fill={ui.ink} />
        <DragHandle
          svgRef={svgRef}
          x={xs(tc)}
          y={212}
          axis="x"
          label="Time cursor"
          valueText={`${(tc * 1e3).toFixed(0)} ms, ${volts(v)}, ${amps(i)}`}
          onDrag={({ x }) => setTc(Math.min(T_END, Math.max(0, Math.round(xs.invert(x) * 1e3) / 1e3)))}
          onStep={(dir, big) => setTc((t) => Math.min(T_END, Math.max(0, t + dir * (big ? 10e-3 : 1e-3))))}
        >
          <rect x="-15" y="-9" width="30" height="18" rx="6" fill={ui.ink2} />
          <path d="M-5,-4 L-9,0 L-5,4 M5,-4 L9,0 L5,4" stroke="#fff" strokeWidth="1.8" fill="none" />
        </DragHandle>

        {/* draggable knots */}
        {TIMES.map((t, k) => (
          <DragHandle
            key={t}
            svgRef={svgRef}
            x={xs(t)}
            y={yv(vs[k])}
            axis="y"
            label={`Voltage at ${t * 1e3} ms`}
            valueText={`${vs[k]} V`}
            onDrag={({ y }) => setKnot(k, yv.invert(y))}
            onStep={(dir, big) => setKnot(k, vs[k] + dir * (big ? 1 : 0.25))}
          />
        ))}
      </SchematicSvg>
    </FigureFrame>
  );
}
