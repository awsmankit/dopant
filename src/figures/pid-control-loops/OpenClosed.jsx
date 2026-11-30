import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label, Wire, Arrowhead } from '../electronics/schematic.jsx';
import { Panel, TimeAxis } from './pidParts.jsx';
import { COLORS, pathOf, fmt1 } from './pidFormat.js';
import { simulate, PRESETS } from './pidModel.js';

// Aha: a fixed drive (open loop) only holds 50 °C while nothing changes; the moment a fan blows on
// the block, the temperature sags and stays down. With the feedback wire connected, the controller
// sees the error and raises the drive until the temperature is back.

const W = 640;
const H = 470;
const FAN_AT = 150;
const xs = linear([0, 300], [56, 620]);
const yT = linear([20, 60], [334, 176]);
const yU = linear([0, 100], [430, 360]);
const OPEN_DRIVE = 25;

function Block({ x, y, w, h, title, sub, tone }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="8" fill={tone ?? ui.paper} stroke={ui.ink} strokeWidth="1.6" />
      <Label x={x + w / 2} y={y + (sub ? 19 : 25)} anchor="middle" size={13} color={ui.ink} weight={700}>{title}</Label>
      {sub && <Label x={x + w / 2} y={y + 34} anchor="middle" size={11}>{sub}</Label>}
    </g>
  );
}

export default function OpenClosed() {
  const svgRef = useRef(null);
  const [closed, setClosed] = useState(false);
  const [fan, setFan] = useState(10); // °C the fan would remove from the open-loop block
  const open = useMemo(() => simulate({ open: true, openDrive: OPEN_DRIVE, cooling: (t) => (t >= FAN_AT ? fan : 0) }), [fan]);
  const loop = useMemo(() => simulate({ ...PRESETS.good, cooling: (t) => (t >= FAN_AT ? fan : 0) }), [fan]);
  const sim = closed ? loop : open;
  const other = closed ? open : loop;
  const endT = sim.meas.at(-1);
  const endU = sim.u.at(-1);
  const toggle = () => setClosed((c) => !c);
  const setFanClamped = (v) => setFan(Math.round(Math.min(15, Math.max(0, v))));

  // loop diagram geometry
  const cy = 62; // forward path
  const fy = 132; // feedback path
  const swX = 250;

  return (
    <FigureFrame
      title="Open loop against closed loop"
      hint="Click the switch in the feedback wire to close the loop, then drag the fan arrow to make the draught stronger."
      caption="Open loop: a fixed 25 % drive gives 50 °C only until a fan blows, then the block sags and stays down. Closed loop: the controller measures, compares with the setpoint and raises the drive until the error is gone."
      illustrative="the same heater block as the other drawings; the fan removes heat as if it lowered the block's temperature by the amount shown, from 150 s."
      description={`${closed ? 'Closed loop' : 'Open loop'}, fan strength ${fan} °C from 150 s. Temperature at 300 s: ${fmt1(endT)} °C, drive ${fmt1(endU)} %.`}
      controls={
        <>
          <Button onClick={toggle} primary>{closed ? 'Open the loop' : 'Close the loop'}</Button>
          <Readout label="Mode" value={closed ? 'Closed loop' : 'Open loop, fixed 25 %'} />
          <Readout label="Temperature at 300 s" value={`${fmt1(endT)} °C`} tone={Math.abs(endT - 50) < 0.5 ? 'good' : 'bad'} />
          <Readout label="Drive at 300 s" value={`${fmt1(endU)} %`} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A heater control loop and its temperature over time">
        {/* forward path */}
        <Label x={10} y={cy - 12} size={12} color={COLORS.sp} weight={700}>setpoint</Label>
        <Label x={10} y={cy + 20} size={12} color={COLORS.sp} weight={700}>50 °C</Label>
        <Wire pts={[[12, cy], [96, cy]]} />
        <Arrowhead x={89} y={cy} angle={0} color={ui.ink} size={8} />
        <circle cx={112} cy={cy} r={15} fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
        <Label x={84} y={cy - 8} anchor="middle" size={14} color={ui.ink} weight={700}>+</Label>
        <Label x={126} y={cy + 32} anchor="middle" size={16} color={ui.ink} weight={700}>−</Label>
        <Label x={112} y={cy - 22} anchor="middle" size={11}>compare</Label>
        <Wire pts={[[127, cy], [160, cy]]} />
        <Label x={143} y={cy + 18} anchor="middle" size={11}>error</Label>
        <Block x={160} y={cy - 24} w={118} h={48} title="controller" sub={closed ? 'PID' : 'fixed 25 %'} />
        <Wire pts={[[278, cy], [322, cy]]} />
        <Label x={300} y={cy - 8} anchor="middle" size={11}>drive</Label>
        <Block x={322} y={cy - 24} w={118} h={48} title="heater block" sub="the plant" tone="#f6d7b5" />
        <Wire pts={[[440, cy], [520, cy]]} />
        <Label x={528} y={cy + 4} size={12.5} color={ui.ink} weight={700}>temperature</Label>
        {/* fan blowing on the block */}
        <g transform={`translate(381 ${cy + 44})`}>
          <circle r="11" fill="none" stroke={ui.blue} strokeWidth="1.6" />
          {[0, 120, 240].map((a) => (
            <ellipse key={a} cx="0" cy="-5" rx="3" ry="6" fill={ui.blue} opacity={fan ? 0.8 : 0.3} transform={`rotate(${a})`} />
          ))}
          <Label x={16} y={5} size={11} color={ui.blue}>{fan ? `fan from ${FAN_AT} s` : 'fan off'}</Label>
        </g>

        {/* feedback path with its switch */}
        <Wire pts={[[480, cy], [480, fy], [440, fy]]} />
        <Block x={322} y={fy - 20} w={118} h={40} title="sensor" />
        <Wire pts={[[322, fy], [swX + 22, fy]]} />
        <Wire pts={[[swX - 22, fy], [112, fy], [112, cy + 15]]} color={closed ? ui.ink : ui.grid} />
        {closed && <Arrowhead x={112} y={cy + 23} angle={-90} color={ui.ink} size={8} />}
        <g
          role="button"
          tabIndex={0}
          aria-pressed={closed}
          aria-label={closed ? 'Feedback switch, closed. Press to open the loop' : 'Feedback switch, open. Press to close the loop'}
          onClick={toggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          }}
          style={{ cursor: 'pointer' }}
        >
          <rect x={swX - 34} y={fy - 30} width={68} height={48} fill="transparent" />
          <circle cx={swX - 22} cy={fy} r="3.5" fill={ui.ink} />
          <circle cx={swX + 22} cy={fy} r="3.5" fill={ui.ink} />
          <line
            x1={swX - 22}
            y1={fy}
            x2={closed ? swX + 22 : swX + 16}
            y2={closed ? fy : fy - 20}
            stroke={ui.accent}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <Label x={swX} y={fy + 26} anchor="middle" size={11.5} color={ui.accent} weight={700}>
            {closed ? 'feedback on' : 'feedback off'}
          </Label>
        </g>

        {/* plots */}
        <Panel id="oc-top" xs={xs} ys={yT} ticks={[20, 30, 40, 50, 60]} title="measured temperature (°C)" />
        <Panel id="oc-bot" xs={xs} ys={yU} ticks={[0, 50, 100]} unit="%" title="drive" />
        <TimeAxis xs={xs} y={430} ticks={[0, 60, 120, 180, 240, 300]} />
        <line x1={xs(0)} x2={xs(300)} y1={yT(50)} y2={yT(50)} stroke={COLORS.sp} strokeWidth="2" strokeDasharray="7 5" />
        <line x1={xs(FAN_AT)} x2={xs(FAN_AT)} y1={yT(60)} y2={yU(0)} stroke={ui.blue} strokeDasharray="3 4" />
        <g clipPath="url(#oc-top)">
          <path d={pathOf(other.t, other.meas, xs, yT, 2)} fill="none" stroke={ui.ink2} strokeOpacity="0.35" strokeWidth="2" strokeDasharray="5 4" />
          <path d={pathOf(sim.t, sim.meas, xs, yT, 2)} fill="none" stroke={COLORS.temp} strokeWidth="2.6" />
        </g>
        <g clipPath="url(#oc-bot)">
          <path d={pathOf(sim.t, sim.u, xs, yU, 2)} fill="none" stroke={COLORS.p} strokeWidth="2.2" />
        </g>
        <Label x={xs(300) - 4} y={yT(50) - 7} anchor="end" size={12} color={COLORS.sp} weight={700}>setpoint</Label>
        <Label x={xs(296)} y={yT(other.meas.at(-1)) + 16} anchor="end" size={11} color={ui.ink2}>
          {closed ? 'open loop' : 'closed loop'}
        </Label>

        {/* the fan's strength: drag the arrow tip */}
        <line x1={xs(FAN_AT) + 14} x2={xs(FAN_AT) + 14} y1={yT(50)} y2={yT(50 - fan)} stroke={ui.blue} strokeWidth="3" />
        {fan > 1 && <Arrowhead x={xs(FAN_AT) + 14} y={yT(50 - fan)} angle={90} color={ui.blue} size={9} />}
        <Label x={xs(FAN_AT) + 26} y={yT(50 - fan / 2) + 4} size={12} color={ui.blue} weight={700}>{`fan −${fan} °C`}</Label>
        <DragHandle
          svgRef={svgRef}
          x={xs(FAN_AT) + 14}
          y={yT(50 - fan)}
          axis="y"
          label="Fan strength"
          valueText={`the fan removes ${fan} °C`}
          onDrag={({ y }) => setFanClamped(50 - yT.invert(y))}
          onStep={(dir, big) => setFanClamped(fan + dir * (big ? 5 : 1))}
        >
          <circle r="11" fill={ui.blue} opacity="0.2" className="fk-drag__halo" />
          <circle r="7" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </SchematicSvg>
    </FigureFrame>
  );
}
