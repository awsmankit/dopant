import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Battery, Dot, Label, Resistor, SchematicSvg, ValueKnob, Wire } from '../electronics/schematic.jsx';
import { Axes, Clickable } from './parts.jsx';
import { BROWNOUT, brownoutRun } from './powerProjectsModel.js';

// Aha: a motor draws a big current for a moment as it starts. On a shared battery that current also
// flows through the battery's internal resistance, the rail dips, and the board resets (a brown-out).
// Give the motor its own supply, keep the grounds joined, and the board's rail does not move.
const W = 640;
const H = 440;
const YT = 66;
const YB = 214;
const AX = 70; // pack A (the board's, and the motor's when shared)
const BX = 600; // pack B (the motor's own, when separate)
const BOARD = { x: 170, y: 96, w: 150, h: 70 };
const MX = 450; // motor branch
const LINK = [372, 412];
const x = linear([0, 0.4], [70, 600]);
const y = linear([1.5, 3.6], [404, 262]);

export default function MotorBrownout() {
  const svgRef = useRef(null);
  const [shared, setShared] = useState(true);
  const [on, setOn] = useState(true);
  const [iStall, setIStall] = useState(3);
  const run = brownoutRun({ iStall, shared, on });
  const path = run.trace.map(([t, v], k) => `${k ? 'L' : 'M'}${x(t).toFixed(1)},${y(Math.max(1.5, v)).toFixed(1)}`).join('');
  const firstLow = run.trace.find(([, v]) => v < BROWNOUT.vReset);
  const iShow = on ? iStall : 0;

  return (
    <FigureFrame
      title="Why a motor resets your board"
      hint="Click the motor's switch, drag its start current, and click the link to give the motor its own battery."
      caption="A starting motor briefly draws far more than its running current. On a shared battery that current also flows through the battery's own resistance, so the rail dips and the board resets. Give the motor its own supply, join the grounds, and the board's rail stays put."
      illustrative="three AA alkaline cells (4.5 V) with 0.3 Ω each, the top of Energizer's 150 to 300 mΩ for a fresh cell; the board draws 100 mA through an AP2112 LDO; the start current decays to an assumed 0.2 A in about 40 ms; reset at 2.43 V, the ESP32's default brown-out level."
      description={`Motor ${on ? `switched on at 50 ms with a ${iStall.toFixed(1)} A start current` : 'off'}, ${shared ? 'sharing the board battery' : 'on its own battery, grounds joined'}. The board's 3.3 V rail falls to ${run.vMin.toFixed(2)} V, so the ESP32 ${run.reset ? 'resets (brown-out)' : 'keeps running'}.`}
      controls={
        <>
          <Readout label="Lowest board voltage" value={`${run.vMin.toFixed(2)} V`} tone={run.reset ? 'bad' : 'good'} />
          <Readout label="ESP32" value={run.reset ? 'resets (brown-out)' : 'keeps running'} tone={run.reset ? 'bad' : 'good'} />
          <Readout label="Supply" value={shared ? 'shared battery' : 'separate, grounds joined'} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A battery feeding a board and a motor, and the board's supply voltage against time">
        {/* pack A */}
        <Wire pts={[[AX, YT], [AX, 92]]} amps={0.1 + (shared ? iShow : 0)} />
        <Resistor x1={AX} y1={92} x2={AX} y2={140} body={30} color={ui.bad} />
        <Wire pts={[[AX, 140], [AX, 160]]} />
        <Battery x={AX} y={170} />
        <Wire pts={[[AX, 180], [AX, YB]]} />
        <Label x={AX - 22} y={112} anchor="end" size={11} color={ui.bad} weight={700}>0.9 Ω</Label>
        <Label x={AX - 22} y={126} anchor="end" size={11} color={ui.bad}>inside</Label>
        <Label x={AX - 22} y={176} anchor="end" size={12} color={ui.ink} weight={700}>4.5 V</Label>
        <Label x={AX - 22} y={192} anchor="end" size={11}>3 × AA</Label>

        {/* board */}
        <Wire pts={[[AX, YT], [LINK[0], YT]]} amps={0.1 + (shared ? iShow : 0)} />
        <Wire pts={[[BOARD.x + 40, YT], [BOARD.x + 40, BOARD.y]]} amps={0.1} />
        <rect x={BOARD.x} y={BOARD.y} width={BOARD.w} height={BOARD.h} rx="6" fill={run.reset ? '#f3c7c0' : ui.paper} stroke={run.reset ? ui.bad : ui.ink} strokeWidth="2" />
        <Label x={BOARD.x + BOARD.w / 2} y={BOARD.y + 22} anchor="middle" size={12} color={ui.ink} weight={700}>LDO + ESP32</Label>
        <Label x={BOARD.x + BOARD.w / 2} y={BOARD.y + 40} anchor="middle" size={11}>100 mA</Label>
        <Label x={BOARD.x + BOARD.w / 2} y={BOARD.y + 58} anchor="middle" size={12} color={run.reset ? ui.bad : ui.ok} weight={700}>
          {run.reset ? 'RESET' : 'running'}
        </Label>
        <Wire pts={[[BOARD.x + 40, BOARD.y + BOARD.h], [BOARD.x + 40, YB]]} />

        {/* the link between the board's battery and the motor */}
        <Clickable onClick={() => setShared(!shared)} label={shared ? 'Motor shares the board battery. Click to give it its own.' : 'Motor has its own battery. Click to share the board battery.'} pressed={shared}>
          <rect x={LINK[0] - 10} y={YT - 16} width={LINK[1] - LINK[0] + 20} height={32} rx="8" fill={ui.paper} stroke={ui.accent} strokeWidth="1.6" strokeDasharray="4 3" />
          {shared ? (
            <Wire pts={[[LINK[0], YT], [LINK[1], YT]]} amps={iShow} color={ui.accent} width={3} />
          ) : (
            <path d={`M${LINK[0]},${YT} l8,0 M${LINK[1]},${YT} l-8,0`} stroke={ui.ink} strokeWidth="2.2" />
          )}
          <circle cx={LINK[0]} cy={YT} r="4" fill={ui.accent} />
          <circle cx={LINK[1]} cy={YT} r="4" fill={ui.accent} />
          <Label x={(LINK[0] + LINK[1]) / 2} y={YT - 22} anchor="middle" size={11} color={ui.accent} weight={700}>
            {shared ? 'link: click to cut' : 'cut: click to link'}
          </Label>
        </Clickable>

        {/* motor branch: motor, then a switch below it */}
        <Wire pts={[[LINK[1], YT], [MX, YT]]} amps={shared ? iShow : 0} />
        <Wire pts={[[MX, YT], [MX, 96]]} amps={iShow} />
        <circle cx={MX} cy={116} r="20" fill={ui.paper} stroke={ui.ink} strokeWidth="2" />
        <Label x={MX} y={121} anchor="middle" size={14} color={ui.ink} weight={800} stroke="none">M</Label>
        <Label x={MX - 26} y={110} anchor="end" size={12} color={ui.ink} weight={700}>motor</Label>
        <Wire pts={[[MX, 136], [MX, 160]]} amps={iShow} />
        <Clickable onClick={() => setOn(!on)} label={on ? 'Motor switch closed. Click to open.' : 'Motor switch open. Click to close.'} pressed={on}>
          <rect x={MX - 30} y={154} width={60} height={50} fill="transparent" />
          <g stroke={ui.ink} strokeWidth="2.2" strokeLinecap="round" fill={ui.paper}>
            <path d={on ? `M${MX},${164} L${MX},${194}` : `M${MX},${164} L${MX + 16},${190}`} />
            <circle cx={MX} cy={164} r="3.5" />
            <circle cx={MX} cy={194} r="3.5" />
          </g>
          <Label x={MX - 12} y={184} anchor="end" size={11} color={ui.accent} weight={700}>{on ? 'on' : 'off'}</Label>
        </Clickable>
        <Wire pts={[[MX, 198], [MX, YB]]} amps={iShow} />
        <ValueKnob svgRef={svgRef} x={MX + 44} y={130} length={84} value={iStall} min={0.5} max={3} scale="linear" step={0.1} onChange={setIStall} label="Motor start current" valueText={`${iStall.toFixed(1)} A`} />
        <Label x={MX + 62} y={124} size={12} color={ui.accent} weight={700}>start</Label>
        <Label x={MX + 62} y={140} size={12} color={ui.accent} weight={700}>{iStall.toFixed(1)} A</Label>

        {/* pack B, only when separate */}
        {!shared && (
          <g>
            <Wire pts={[[BX, YT], [BX, 160]]} amps={iShow} />
            <Battery x={BX} y={170} />
            <Wire pts={[[BX, 180], [BX, YB]]} />
            <Wire pts={[[MX, YT], [BX, YT]]} amps={-iShow} />
            <Dot x={MX} y={YT} />
            <Label x={BX - 22} y={200} anchor="end" size={11}>motor battery</Label>
          </g>
        )}

        {/* shared ground */}
        <Wire pts={[[AX, YB], [shared ? MX : BX, YB]]} />
        <Dot x={BOARD.x + 40} y={YB} />
        {!shared && <Dot x={MX} y={YB} />}
        <Label x={(AX + MX) / 2} y={YB + 18} anchor="middle" size={12} color={ui.ink} weight={700}>ground: always joined</Label>

        {/* the board's rail over time */}
        <Axes
          x={x}
          y={y}
          xTicks={[0, 0.1, 0.2, 0.3, 0.4]}
          yTicks={[2, 2.5, 3, 3.5]}
          fmtX={(v) => `${Math.round(v * 1000)} ms`}
          fmtY={(v) => `${v.toFixed(1)} V`}
          grid={false}
        />
        <Label x={x(0) + 6} y={256} size={12} color={ui.ink} weight={700}>board supply (after its 3.3 V regulator)</Label>
        <rect x={x(0)} y={y(BROWNOUT.vReset)} width={x(0.4) - x(0)} height={y(1.5) - y(BROWNOUT.vReset)} fill={ui.bad} opacity="0.08" />
        <line x1={x(0)} x2={x(0.4)} y1={y(BROWNOUT.vReset)} y2={y(BROWNOUT.vReset)} stroke={ui.bad} strokeDasharray="5 4" />
        <Label x={x(0.4)} y={y(BROWNOUT.vReset) + 15} anchor="end" size={11} color={ui.bad} weight={700}>2.43 V: brown-out reset</Label>
        <path d={path} fill="none" stroke={run.reset ? ui.bad : ui.ok} strokeWidth="2.6" />
        {on && (
          <Label x={x(BROWNOUT.tStart) + 4} y={y(3.3) - 8} size={11} color={ui.ink2}>motor starts</Label>
        )}
        {firstLow && (
          <g>
            <circle cx={x(firstLow[0])} cy={y(Math.max(1.5, firstLow[1]))} r="6" fill={ui.bad} />
            <Label x={x(firstLow[0]) + 12} y={y(Math.max(1.5, run.vMin)) + 4} size={12} color={ui.bad} weight={800}>ESP32 resets</Label>
          </g>
        )}
      </SchematicSvg>
    </FigureFrame>
  );
}
