import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label } from '../electronics/schematic.jsx';
import { Panel, TimeAxis } from './pidParts.jsx';
import { COLORS, pathOf, fmt1 } from './pidFormat.js';
import { simulate, PRESETS, SETPOINT } from './pidModel.js';

// Aha: while the heater cannot respond (its supply is still off), the error stays at 25 °C and the
// I term keeps adding it up. When power arrives, that huge sum holds the drive at 100 % long after
// the setpoint is passed. The clamp (stop adding while the output is pinned) removes the overshoot.

const W = 640;
const H = 440;
const xs = linear([0, 300], [56, 620]);
const yT = linear([20, 110], [214, 30]);
const yU = linear([0, 400], [380, 250]);

const MODES = [
  { value: 'none', label: 'No protection' },
  { value: 'limit', label: 'Limit I to 0–100 %' },
  { value: 'stop', label: 'Clamp: stop adding' },
];

export default function Windup() {
  const svgRef = useRef(null);
  const [on, setOn] = useState(60);
  const [mode, setMode] = useState('none');
  const sim = useMemo(() => simulate({ ...PRESETS.good, windup: mode, supplyOn: on }), [mode, on]);
  const peak = Math.max(...sim.meas);
  const iMax = Math.max(...sim.i);
  const kPeak = sim.i.indexOf(iMax);
  const setOnClamped = (v) => setOn(Math.round(Math.min(120, Math.max(0, v)) / 5) * 5);

  return (
    <FigureFrame
      title="Integral windup, and the clamp"
      hint="Drag the 12 V marker to switch the heater's power on later, then try each protection below."
      caption="The Arduino starts before the heater's 12 V supply. The error sits at 25 °C, so with no protection the I term keeps growing, and when power arrives it holds the heater at full power far past 50 °C. Clamping (not adding to I while the drive is pinned at a limit) stops this."
      illustrative="the same heater block, Kp 6, Ki 0.2, Kd 10. With no protection the block here passes 80 °C: in a real build, also add a hard over-temperature cut-off."
      description={`Heater supply on at ${on} s, ${MODES.find((x) => x.value === mode).label}. Peak temperature ${fmt1(peak)} °C; the I term reaches ${fmt1(iMax)} %.`}
      controls={
        <>
          <Segmented label="Windup protection" value={mode} options={MODES} onChange={setMode} />
          <Readout label="12 V on at" value={`${on} s`} />
          <Readout label="Peak temperature" value={`${fmt1(peak)} °C`} tone={peak > 52 ? 'bad' : 'good'} />
          <Readout label="Largest I term" value={`${fmt1(iMax)} %`} tone={iMax > 100 ? 'bad' : undefined} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Temperature and controller signals when the heater supply comes on late">
        <Panel id="wu-top" xs={xs} ys={yT} ticks={[20, 50, 80, 110]} title="measured temperature (°C)" />
        <Panel id="wu-bot" xs={xs} ys={yU} ticks={[0, 100, 200, 300, 400]} unit="%" />
        <TimeAxis xs={xs} y={380} ticks={[0, 60, 120, 180, 240, 300]} />

        {/* supply off region */}
        <rect x={xs(0)} y={yT(110)} width={xs(on) - xs(0)} height={yU(0) - yT(110)} fill={ui.ink2} opacity="0.08" />
        {on > 20 && (
          <Label x={(xs(0) + xs(on)) / 2} y={yT(45)} anchor="middle" size={11.5} color={ui.ink2}>no power</Label>
        )}

        <line x1={xs(0)} x2={xs(300)} y1={yT(SETPOINT)} y2={yT(SETPOINT)} stroke={COLORS.sp} strokeWidth="2" strokeDasharray="7 5" />
        <Label x={xs(300) - 4} y={yT(SETPOINT) - 7} anchor="end" size={12} color={COLORS.sp} weight={700}>setpoint 50 °C</Label>
        <g clipPath="url(#wu-top)">
          <path d={pathOf(sim.t, sim.meas, xs, yT, 2)} fill="none" stroke={COLORS.temp} strokeWidth="2.6" />
        </g>
        {peak > 51 && (
          <Label x={xs(sim.t[sim.meas.indexOf(peak)]) + 8} y={yT(peak) + 4} size={12} color={ui.bad} weight={700}>{`peak ${fmt1(peak)} °C`}</Label>
        )}

        <g clipPath="url(#wu-bot)">
          <path d={pathOf(sim.t, sim.want, xs, yU, 2)} fill="none" stroke={COLORS.want} strokeWidth="1.6" strokeDasharray="5 4" />
          <path d={pathOf(sim.t, sim.i, xs, yU, 2)} fill="none" stroke={COLORS.i} strokeWidth="2.4" />
          <path d={pathOf(sim.t, sim.u, xs, yU, 2)} fill="none" stroke={COLORS.p} strokeWidth="2.4" />
        </g>
        <Label x={xs(300) - 6} y={yU(400) + 15} anchor="end" size={12} color={COLORS.i} weight={700}>I term</Label>
        <Label x={xs(300) - 6} y={yU(400) + 31} anchor="end" size={12} color={COLORS.p} weight={700}>drive (0–100 %)</Label>
        <Label x={xs(300) - 6} y={yU(400) + 47} anchor="end" size={12} color={COLORS.want} weight={700}>asked for (dashed)</Label>
        {iMax > 110 && (
          <Label x={Math.min(xs(sim.t[kPeak]) + 6, xs(230))} y={Math.max(yU(Math.min(iMax, 400)) + 16, yU(400) + 32)} size={12} color={COLORS.i} weight={700}>
            {`I = ${Math.round(iMax)} %`}
          </Label>
        )}

        {/* the moment the heater supply is switched on: drag along the time axis */}
        <line x1={xs(on)} x2={xs(on)} y1={yT(110)} y2={yU(0)} stroke={ui.accent} strokeWidth="2" />
        <Label x={xs(on) + (on > 95 ? -8 : 8)} y={yT(70)} anchor={on > 95 ? 'end' : 'start'} size={12.5} color={ui.accent} weight={700}>12 V on</Label>
        <DragHandle
          svgRef={svgRef}
          x={xs(on)}
          y={(yT(20) + yU(400)) / 2}
          axis="x"
          label="Time the heater supply is switched on"
          valueText={`${on} seconds`}
          onDrag={({ x }) => setOnClamped(xs.invert(x))}
          onStep={(dir, big) => setOnClamped(on + dir * (big ? 30 : 5))}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
