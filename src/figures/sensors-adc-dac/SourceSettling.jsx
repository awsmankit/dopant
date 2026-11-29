import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { SchematicSvg, SplitStage, Label, Wire, Dot, Resistor, Capacitor, Ground, Switch, ValueKnob } from '../electronics/schematic.jsx';
import { ohms } from '../electronics/format.js';
import { E12 } from '../electronics/eseries.js';
import { T_SAMPLE, tau, settleErrorLsb, chargeShareLsb, capV, VREF } from './sensorsModel.js';

// Aha: at the start of each conversion the ADC connects a 14 pF capacitor to the pin, and the source
// has about 12 µs to charge it through its own resistance. 10 kΩ settles with room to spare; 1 MΩ
// is still 42 % short when the sample is taken. A 100 nF capacitor at the pin hands over the charge.

const R_MIN = 1e3;
const R_MAX = 1e6;
const T_END = 15e-6;

const SW = 340;
const SH = 262;
const Y = 70; // signal row

const PW = 380;
const PH = 340;
const A = { x: 56, y: 30, w: 290, h: 110 }; // voltage plot
const B = { x: 56, y: 190, w: 290, h: 110 }; // error plot
const tx = linear([0, T_END * 1e6], [A.x, A.x + A.w]);
const vy = linear([0, VREF], [A.y + A.h, A.y]);
const LOG_MIN = -2; // 0.01 LSB
const LOG_MAX = Math.log10(1024);
const ey = linear([LOG_MIN, LOG_MAX], [B.y + B.h, B.y]);
const eyClamp = (lsb) => ey(Math.min(LOG_MAX, Math.max(LOG_MIN, Math.log10(Math.max(lsb, 1e-12)))));

const fmtLsb = (x) => (x < 0.01 ? 'under 0.01' : x < 10 ? x.toFixed(2) : x.toFixed(0));
const fmtTau = (s) => (s < 1e-6 ? `${(s * 1e9).toFixed(0)} ns` : `${(s * 1e6).toFixed(1)} µs`);

function curves(r, cap) {
  const n = 240;
  let v = '';
  let e = '';
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * T_END;
    const volts = cap ? VREF : capV(r, t);
    const err = cap ? chargeShareLsb() : settleErrorLsb(r, t);
    v += `${i ? 'L' : 'M'}${tx(t * 1e6).toFixed(1)},${vy(volts).toFixed(1)}`;
    e += `${i ? 'L' : 'M'}${tx(t * 1e6).toFixed(1)},${eyClamp(err).toFixed(1)}`;
  }
  return { v, e };
}

export default function SourceSettling() {
  const schRef = useRef(null);
  const plotRef = useRef(null);
  const [r, setR] = useState(10e3);
  const [cap, setCap] = useState(false);
  const err = cap ? chargeShareLsb() : settleErrorLsb(r);
  const bad = err > 0.5;
  const c = curves(r, cap);
  const toggle = () => setCap((v) => !v);

  return (
    <FigureFrame
      title="The source has 12 µs to fill the ADC's capacitor"
      kind="interactive"
      hint="Drag the source resistor's knob, then click the dashed capacitor to add 100 nF at the pin."
      caption="Each conversion connects a 14 pF sampling capacitor to the pin, left at the previous channel's voltage. Through 10 kΩ it settles long before the sample is taken; through 1 MΩ it is still 42 % short. A 100 nF capacitor at the pin supplies the charge instead, so a slowly changing signal is read to within 0.14 LSB."
      illustrative="A full-scale step from 0 V to 5 V, the datasheet's 14 pF capacitor, and 12 µs (1.5 ADC clocks at 125 kHz) to settle. The chip's own series resistance is left out, so real settling is slower."
      description={`Source resistance ${ohms(r)}, so the time constant with 14 pF is ${fmtTau(tau(r))} and 12 µs is ${(T_SAMPLE / tau(r)).toFixed(1)} time constants. ${cap ? 'With 100 nF at the pin the sampling capacitor takes its charge from it, and the worst-case error is 0.14 LSB.' : `When the sample is taken the error left is ${fmtLsb(err)} LSB of a full-scale step.`}`}
      controls={
        <>
          <Readout label="Source resistance" value={ohms(r)} tone={r > 10e3 ? 'bad' : undefined} />
          <Readout label="τ = R × 14 pF" value={fmtTau(tau(r))} />
          <Readout label="12 µs is" value={`${(T_SAMPLE / tau(r)).toFixed(T_SAMPLE / tau(r) < 10 ? 2 : 0)} τ`} />
          <Readout label="Error at the sample" value={`${fmtLsb(err)} LSB`} tone={bad ? 'bad' : 'good'} />
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={schRef} width={SW} height={SH} label="Sensor with source resistance driving the ADC pin and its sampling capacitor" inSplit>
          {/* the source: a 5 V signal behind its own resistance */}
          <circle cx={30} cy={Y + 50} r="16" fill="#fffaf0" stroke={ui.ink} strokeWidth="2.2" />
          <Label x={30} y={Y + 55} anchor="middle" size={12} color={ui.ink} weight={700}>5 V</Label>
          <Wire pts={[[30, Y + 34], [30, Y], [46, Y]]} />
          <Wire pts={[[30, Y + 66], [30, Y + 100]]} />
          <Ground x={30} y={Y + 100} />
          <Resistor x1={46} y1={Y} x2={112} y2={Y} highlight />
          <Label x={79} y={Y - 18} anchor="middle" size={12.5} color={ui.accent} weight={700}>{ohms(r)}</Label>
          <Label x={30} y={Y - 30} size={11.5}>sensor</Label>
          <ValueKnob
            svgRef={schRef}
            x={79}
            y={Y + 142}
            axis="x"
            length={120}
            value={r}
            min={R_MIN}
            max={R_MAX}
            series={E12}
            onChange={setR}
            label="Source resistance"
            valueText={`${ohms(r)}, error ${fmtLsb(err)} LSB`}
          />
          <Label x={79} y={Y + 168} anchor="middle" size={11}>source resistance 1 kΩ … 1 MΩ</Label>
          <Wire pts={[[112, Y], [190, Y]]} />
          <Dot x={150} y={Y} />
          <Label x={150} y={Y - 12} anchor="middle" size={12.5} color={ui.ink} weight={700}>A0</Label>
          {/* optional capacitor at the pin: click to add */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={cap}
            aria-label={cap ? 'Remove the 100 nF capacitor at the pin' : 'Add a 100 nF capacitor at the pin'}
            onClick={toggle}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
              }
            }}
            style={{ cursor: 'pointer' }}
            opacity={cap ? 1 : 0.55}
          >
            <rect x={120} y={Y + 6} width={60} height={88} rx="8" fill={cap ? '#fffaf0' : 'transparent'} stroke={ui.accent} strokeWidth="1.5" strokeDasharray={cap ? undefined : '5 4'} />
            <Capacitor x1={150} y1={Y} x2={150} y2={Y + 62} plate={26} color={cap ? ui.ink : ui.ink2} />
            <Ground x={150} y={Y + 62} color={cap ? ui.ink : ui.ink2} />
            <Label x={150} y={Y + 110} anchor="middle" size={11.5} color={ui.accent} weight={700}>{cap ? '100 nF (click)' : 'add 100 nF?'}</Label>
          </g>
          {/* inside the chip */}
          <rect x={196} y={Y - 44} width={136} height={150} rx="10" fill="none" stroke={ui.ink2} strokeWidth="1.5" strokeDasharray="6 4" />
          <Label x={264} y={Y - 52} anchor="middle" size={11.5}>inside the chip</Label>
          <Switch x1={206} x2={246} y={Y} closed />
          <Wire pts={[[246, Y], [290, Y]]} />
          <Capacitor x1={290} y1={Y} x2={290} y2={Y + 62} plate={26} />
          <Ground x={290} y={Y + 62} />
          <Label x={290} y={Y - 12} anchor="middle" size={12} color={ui.ink} weight={700}>14 pF</Label>
          <Label x={264} y={Y + 98} anchor="middle" size={11}>sample-and-hold</Label>
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={PW} height={PH} label="Sampling capacitor voltage and the error left, over the first 15 microseconds" inSplit>
          {/* voltage plot */}
          <Label x={A.x} y={A.y - 12} size={12.5} color={ui.ink} weight={700}>Voltage on the 14 pF capacitor</Label>
          {[0, 2.5, 5].map((v) => (
            <g key={v}>
              <line x1={A.x} x2={A.x + A.w} y1={vy(v)} y2={vy(v)} stroke={ui.grid} />
              <Label x={A.x - 8} y={vy(v) + 4} anchor="end" size={11}>{v} V</Label>
            </g>
          ))}
          <line x1={A.x} x2={A.x} y1={A.y} y2={A.y + A.h} stroke={ui.ink} />
          <path d={c.v} fill="none" stroke={ui.blue} strokeWidth="2.5" />
          {/* error plot */}
          <Label x={B.x} y={B.y - 12} size={12.5} color={ui.ink} weight={700}>Error left, in LSB <tspan fontWeight="400">(log scale)</tspan></Label>
          {[[0.01, '0.01'], [0.5, '½'], [10, '10'], [1024, '1024']].map(([v, t]) => (
            <g key={t}>
              <line x1={B.x} x2={B.x + B.w} y1={eyClamp(v)} y2={eyClamp(v)} stroke={v === 0.5 ? ui.ok : ui.grid} strokeDasharray={v === 0.5 ? '6 4' : undefined} strokeWidth={v === 0.5 ? 1.6 : 1} />
              <Label x={B.x - 8} y={eyClamp(v) + 4} anchor="end" size={11} color={v === 0.5 ? ui.ok : ui.ink2}>{t}</Label>
            </g>
          ))}
          <Label x={B.x + 6} y={eyClamp(0.5) - 6} size={11} color={ui.ok} weight={700}>half an LSB</Label>
          <line x1={B.x} x2={B.x} y1={B.y} y2={B.y + B.h} stroke={ui.ink} />
          <line x1={B.x} x2={B.x + B.w} y1={B.y + B.h} y2={B.y + B.h} stroke={ui.ink} />
          <path d={c.e} fill="none" stroke={bad ? ui.bad : ui.blue} strokeWidth="2.5" />
          {[0, 5, 10, 15].map((us) => (
            <Label key={us} x={tx(us)} y={B.y + B.h + 16} anchor="middle" size={11}>{us}</Label>
          ))}
          <Label x={B.x + B.w / 2} y={B.y + B.h + 34} anchor="middle" size={12}>time after the pin connects (µs)</Label>
          {/* the sampling moment */}
          <line x1={tx(12)} x2={tx(12)} y1={A.y} y2={B.y + B.h} stroke={ui.accent} strokeWidth="1.6" strokeDasharray="4 3" />
          <Label x={tx(12) - 4} y={A.y + A.h + 24} anchor="end" size={11.5} color={ui.accent} weight={700}>sample taken, 12 µs</Label>
          <circle cx={tx(12)} cy={eyClamp(err)} r="5.5" fill={bad ? ui.bad : ui.ok} stroke="#fff" strokeWidth="1.5" />
          <Label x={tx(12) - 9} y={eyClamp(err) + (err > 100 || (err < 1 && err >= 0.01) ? 18 : -9)} anchor="end" size={12} color={bad ? ui.bad : ui.ok} weight={800}>{fmtLsb(err)} LSB</Label>
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
