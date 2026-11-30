import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui, signal } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label, Mosfet, Ground, Dot } from '../electronics/schematic.jsx';
import { SHARE, readSteps, shareSignal } from './memoryModel.js';
import { Clickable, MemStyle } from './memParts.jsx';
import { fmtMid } from './memFormat.js';

// One DRAM column. Voltages are measured from the midpoint the bit line is precharged to; a full 1 is
// +0.5 V and a full 0 is −0.5 V (the chapter's assumed numbers). Click the word line to open the cell,
// then the sense amplifier, then the word line again; the strip below plots both voltages per step.

const W = 500;
const H = 430;
const WL_Y = 40;
const TX = 220; // access transistor centre x
const TY = 96; // its rotated centre y (channel terminals at TY + 20)
const NODE_Y = TY + 20;
const CAP_X = 130;
const BL_X = 320;
const SA = { x: 270, y: 226, w: 100, h: 40 };
const meterY = linear([-0.5, 0.5], [214, 94]);
const PLOT = { l: 70, r: 480, t: 304, b: 404 };
const py = linear([-0.5, 0.5], [PLOT.b, PLOT.t]);
const colX = (i) => PLOT.l + ((i + 0.5) * (PLOT.r - PLOT.l)) / 4;
const STEP_NAMES = ['precharged', 'share', 'sense', 'closed'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function Meter({ x, v, label }) {
  const y0 = meterY(0);
  const y1 = meterY(v);
  const c = v > 0 ? signal.high : v < 0 ? signal.low : signal.highZ;
  return (
    <g>
      <rect x={x - 9} y={meterY(0.5)} width={18} height={meterY(-0.5) - meterY(0.5)} rx={4} fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.2" />
      <rect x={x - 7} y={Math.min(y0, y1)} width={14} height={Math.max(2, Math.abs(y1 - y0))} fill={c} />
      <line x1={x - 13} x2={x + 13} y1={y0} y2={y0} stroke={ui.ink} strokeWidth="1.5" strokeDasharray="3 2" />
      <Label x={x} y={meterY(0.5) - 8} anchor="middle" size={11.5} color={ui.ink} weight={700}>{label}</Label>
      <Label x={x} y={meterY(-0.5) + 17} anchor="middle" size={12.5} color={c} weight={800}>{fmtMid(v)}</Label>
    </g>
  );
}

export default function DramRead() {
  const svgRef = useRef(null);
  const [bit, setBit] = useState(1);
  const [cs, setCs] = useState(SHARE.csFf);
  const stepper = useStepper(4, { intervalMs: 1600 });
  const { step } = stepper;
  const steps = readSteps(bit, cs);
  const s = steps[step];
  const signalV = shareSignal(bit ? SHARE.swingV : -SHARE.swingV, cs, SHARE.cbitFf);
  const word = bit ? '1' : '0';

  const captions = [
    `Precharged: the bit line waits at the midpoint between 0 and 1. The word line is off and the cell holds a full ${word} (${fmtMid(steps[0].cell)}).`,
    `Word line on: the cell's charge spreads onto the far bigger bit line (${SHARE.cbitFf} fF). Both end at ${fmtMid(signalV)}. The cell has lost its ${word}.`,
    `Sense amplifier: it sees the bit line ${bit ? 'just above' : 'just below'} the midpoint and drives it to a full ${word}. The word line is still on, so the cell is recharged too.`,
    `Word line off: the cell holds a full ${word} again, and the bit line is precharged back to the midpoint for the next read.`,
  ];

  const clickWl = () => stepper.setStep(step === 0 || step === 3 ? 1 : step === 2 ? 3 : step);
  const clickSense = () => step === 1 && stepper.setStep(2);
  const clickCell = () => {
    setBit(1 - bit);
    stepper.reset();
  };
  const plate = cs + 12;
  const wlC = s.wl ? ui.accent : ui.ink;

  const line = (key) => {
    const pts = [];
    for (let i = 0; i <= step; i++) pts.push(`${colX(i) - 40},${py(steps[i][key])} ${colX(i) + 40},${py(steps[i][key])}`);
    return pts.join(' ');
  };

  return (
    <FigureFrame
      title="Reading a DRAM cell drains it"
      kind="interactive"
      hint="Click the word line to open the cell, then the sense amplifier, then the word line again. Drag the orange dot on the capacitor to change its size."
      caption="The cell's tiny capacitor shares its charge with a bit line ten times bigger, so the bit line moves only tens of millivolts and the cell is left almost at the midpoint: its bit is nearly gone. The sense amplifier turns that small change into a full 0 or 1 and, through the still-open word line, writes it back."
      illustrative={`assumed round numbers from the chapter: Cbit = ${SHARE.cbitFf} fF, and a full 1 or 0 is 0.5 V above or below the midpoint. Real cells and bit lines differ by process.`}
      description={`DRAM read of a stored ${word} with Cs = ${cs} fF and Cbit = ${SHARE.cbitFf} fF. Step ${step + 1} of 4 (${STEP_NAMES[step]}): word line ${s.wl ? 'on' : 'off'}, cell ${fmtMid(s.cell)}, bit line ${fmtMid(s.bitline)} from the midpoint. Charge sharing moves the bit line by 0.5 V × ${cs} / (${cs} + ${SHARE.cbitFf}) = ${fmtMid(Math.abs(signalV)).replace('+', '')}.`}
      controls={<StepControls stepper={stepper} count={4} caption={captions[step]} />}
    >
      <div style={{ maxWidth: 580, margin: '0 auto' }}>
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="One DRAM cell, its bit line and sense amplifier, with a plot of their voltages">
        <MemStyle />
        {/* word line */}
        <Clickable label={s.wl ? 'Word line is on. Click to turn it off' : 'Word line is off. Click to turn it on'} onClick={clickWl} pressed={s.wl} ring={{ x: 60, y: WL_Y - 28, w: TX - 44, h: 38 }}>
          <rect x={60} y={WL_Y - 28} width={TX - 44} height={38} fill="transparent" />
          <line x1={70} x2={TX} y1={WL_Y} y2={WL_Y} stroke={wlC} strokeWidth={s.wl ? 5 : 2.4} strokeLinecap="round" />
          <Label x={74} y={WL_Y - 10} size={12.5} color={s.wl ? ui.accent : ui.ink} weight={800}>word line: {s.wl ? 'ON' : 'off'}</Label>
        </Clickable>
        <line x1={TX} x2={TX} y1={WL_Y} y2={TY - 30} stroke={wlC} strokeWidth="2.2" />
        <g transform={`rotate(90 ${TX} ${TY})`}>
          <Mosfet x={TX} y={TY} type="n" lead={30} on={s.wl ? 1 : 0} />
        </g>

        {/* storage capacitor */}
        <line x1={TX - 34} x2={CAP_X} y1={NODE_Y} y2={NODE_Y} stroke={ui.ink} strokeWidth="2.2" />
        <Dot x={CAP_X} y={NODE_Y} />
        <Clickable label={`Storage capacitor holds ${word}. Click to store ${bit ? 0 : 1} instead`} onClick={clickCell} ring={{ x: CAP_X - 40, y: 142, w: 80, h: 40 }}>
          <rect x={CAP_X - 40} y={142} width={80} height={40} fill="transparent" />
          <line x1={CAP_X} x2={CAP_X} y1={NODE_Y} y2={157} stroke={ui.ink} strokeWidth="2.2" />
          <line x1={CAP_X - plate / 2} x2={CAP_X + plate / 2} y1={157} y2={157} stroke={s.cell > 0 ? signal.high : s.cell < 0 ? signal.low : ui.ink} strokeWidth="4" />
          <line x1={CAP_X - plate / 2} x2={CAP_X + plate / 2} y1={167} y2={167} stroke={ui.ink} strokeWidth="4" />
          <line x1={CAP_X} x2={CAP_X} y1={167} y2={196} stroke={ui.ink} strokeWidth="2.2" />
        </Clickable>
        <Ground x={CAP_X} y={196} />
        <Label x={CAP_X - 4} y={232} anchor="middle" size={12.5} color={ui.ink} weight={700}>Cs = {cs} fF</Label>
        <Label x={CAP_X - 4} y={248} anchor="middle" size={11} color={ui.ink2}>click: store {bit ? 0 : 1}</Label>
        <DragHandle
          svgRef={svgRef}
          x={CAP_X + plate / 2 + 6}
          y={167}
          axis="x"
          label="Storage capacitance Cs"
          valueText={`${cs} femtofarads`}
          hitRadius={16}
          onDrag={({ x }) => setCs(clamp(Math.round((2 * (x - 6 - CAP_X) - 12) / 5) * 5, 10, 60))}
          onStep={(dir, big) => setCs((v) => clamp(v + dir * (big ? 10 : 5), 10, 60))}
        >
          <circle r="9" fill={ui.accent} opacity="0.22" />
          <circle r="5.5" fill={ui.accent} stroke="#fff" strokeWidth="2" />
        </DragHandle>

        {/* bit line */}
        <line x1={TX + 34} x2={BL_X} y1={NODE_Y} y2={NODE_Y} stroke={ui.ink} strokeWidth="2.2" />
        <line x1={BL_X} x2={BL_X} y1={WL_Y} y2={SA.y} stroke={s.bitline > 0.2 ? signal.high : s.bitline < -0.2 ? signal.low : ui.ink} strokeWidth="4" />
        <Dot x={BL_X} y={NODE_Y} />
        <Label x={BL_X + 8} y={WL_Y + 4} size={12.5} color={ui.ink} weight={800}>bit line</Label>
        <Label x={BL_X + 8} y={WL_Y + 19} size={11} color={ui.ink2}>Cbit = {SHARE.cbitFf} fF</Label>

        {/* sense amplifier */}
        <Clickable label={step === 1 ? 'Sense amplifier. Click to sense and restore' : 'Sense amplifier (open the word line first)'} onClick={clickSense} ring={{ x: SA.x - 4, y: SA.y - 4, w: SA.w + 8, h: SA.h + 8 }}>
          <rect x={SA.x} y={SA.y} width={SA.w} height={SA.h} rx={8} fill={step === 2 ? '#fde3cf' : step === 1 ? '#fff' : '#fffaf0'} stroke={step === 1 ? ui.accent : ui.ink2} strokeWidth={step === 1 ? 3 : 1.6} />
          <Label x={SA.x + SA.w / 2} y={SA.y + 17} anchor="middle" size={12.5} color={ui.ink} weight={800}>sense amp</Label>
          <Label x={SA.x + SA.w / 2} y={SA.y + 32} anchor="middle" size={10.5} color={ui.ink2}>{step === 1 ? 'click to sense' : step >= 2 ? `read: ${s.sensed}` : 'idle'}</Label>
        </Clickable>

        {/* meters */}
        <Meter x={46} v={s.cell} label="cell" />
        <Meter x={440} v={s.bitline} label="bit line" />
        <Label x={46 + 14} y={meterY(0) + 4} size={10} color={ui.ink2}>mid</Label>

        {/* plot of both voltages per step */}
        <line x1={PLOT.l} x2={PLOT.r} y1={py(0)} y2={py(0)} stroke={ui.ink2} strokeDasharray="4 3" />
        {[0.5, -0.5].map((v) => (
          <line key={v} x1={PLOT.l} x2={PLOT.r} y1={py(v)} y2={py(v)} stroke={ui.grid} />
        ))}
        <Label x={PLOT.l - 6} y={py(0.5) + 4} anchor="end" size={11.5} color={ui.ink2}>full 1</Label>
        <Label x={PLOT.l - 6} y={py(0) + 4} anchor="end" size={11.5} color={ui.ink2}>mid</Label>
        <Label x={PLOT.l - 6} y={py(-0.5) + 4} anchor="end" size={11.5} color={ui.ink2}>full 0</Label>
        {STEP_NAMES.map((n, i) => (
          <g key={n}>
            <rect x={colX(i) - 48} y={PLOT.t - 6} width={96} height={PLOT.b - PLOT.t + 12} rx={6} fill={i === step ? ui.accent : 'transparent'} opacity="0.08" />
            <Label x={colX(i)} y={PLOT.b + 20} anchor="middle" size={12} weight={i === step ? 800 : 400} color={i === step ? ui.accent : ui.ink2}>{n}</Label>
          </g>
        ))}
        <polyline points={line('cell')} fill="none" stroke={signal.high} strokeWidth="3.5" />
        <polyline points={line('bitline')} fill="none" stroke={ui.ink} strokeWidth="2.2" strokeDasharray="6 3" />
        <Label x={PLOT.l} y={PLOT.t - 12} size={11.5} color={signal.high} weight={800}>— cell</Label>
        <Label x={PLOT.l + 56} y={PLOT.t - 12} size={11.5} color={ui.ink} weight={800}>- - bit line</Label>
      </SchematicSvg>
      </div>
    </FigureFrame>
  );
}
