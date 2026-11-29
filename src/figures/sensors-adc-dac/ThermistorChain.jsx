import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { SchematicSvg, SplitStage, Label, Wire, Dot, Resistor, Ground } from '../electronics/schematic.jsx';
import { ohms } from '../electronics/format.js';
import { NTC_TABLE, LSB, thermistorChain, ntcR, dividerV } from './sensorsModel.js';

// Aha: one number travels a chain. Heat changes the thermistor's resistance, the divider turns that
// into a voltage, the ADC turns the voltage into a code, and software turns the code back into a
// temperature. The code moves in steps of under 0.1 K near room temperature, but the software's
// beta equation alone can be 0.8 K wrong: resolution is not accuracy.

const T_MIN = 0;
const T_MAX = 100;
const clampT = (t) => Math.round(Math.min(T_MAX, Math.max(T_MIN, t)) * 10) / 10;
// a read-out with an arrow in front, kept together so a wrapped row never ends in a lone arrow
function Next({ children }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span aria-hidden="true" style={{ fontWeight: 800, color: ui.ink2, fontSize: '1.2rem' }}>→</span>
      {children}
    </span>
  );
}

// schematic panel
const SW = 300;
const SH = 330;
const X = 96; // the divider's vertical wire
const NODE = 160;
// thermometer beside the thermistor
const TX = 172;
const TY0 = 296; // 0 °C
const TY1 = 216; // 100 °C
const ty = linear([T_MIN, T_MAX], [TY0, TY1]);

// plot panel
const PW = 380;
const PH = 320;
const P = { x: 52, y: 26, w: 276, h: 232 };
const px = linear([T_MIN, T_MAX], [P.x, P.x + P.w]);
const py = linear([0, 5], [P.y + P.h, P.y]);
const CURVE = Array.from({ length: 201 }, (_, i) => {
  const t = (i / 200) * T_MAX;
  return `${i ? 'L' : 'M'}${px(t).toFixed(1)},${py(dividerV(ntcR(t))).toFixed(1)}`;
}).join('');

export default function ThermistorChain() {
  const schRef = useRef(null);
  const plotRef = useRef(null);
  const [t, setT] = useState(25);
  const c = thermistorChain(t);
  const err = c.tBack - t;
  const step = (dir, big) => setT((v) => clampT(v + dir * (big ? 5 : 0.5)));
  const srcOk = c.rSource <= 10_000;

  return (
    <FigureFrame
      title="From temperature to a number, and back"
      kind="interactive"
      hint="Drag the thermometer, or the dot on the curve, and follow the number down the chain."
      caption="The thermistor's resistance falls as it warms, so the divider voltage falls and the code falls. Near 25 °C one code is under 0.1 K, yet the software's beta equation is up to 0.8 K off at 0 °C: the reading resolves far less than it can promise."
      illustrative="Vishay NTCLE100E3 10 kΩ table values, with resistance interpolated between the table points. An ideal ADC with a 5 V reference that rounds to the nearest code."
      description={`At ${t.toFixed(1)} °C the thermistor is ${ohms(c.r)}, so the divider gives ${c.v.toFixed(3)} V at A0 and the ADC reads code ${c.code}. Software turns the code back into ${ohms(c.rBack)} and, with the beta equation, ${c.tBack.toFixed(1)} °C. Here one code is ${c.kPerCount.toFixed(2)} K. The ADC sees a source resistance of ${ohms(c.rSource)}.`}
      controls={
        <>
          <Readout label="Temperature" value={`${t.toFixed(1)} °C`} />
          <Next><Readout label="Thermistor" value={ohms(c.r)} /></Next>
          <Next><Readout label="Voltage at A0" value={`${c.v.toFixed(3)} V`} /></Next>
          <Next><Readout label="ADC code" value={c.code} /></Next>
          <Next><Readout label="Software reads" value={`${c.tBack.toFixed(1)} °C`} tone={Math.abs(err) > 0.5 ? 'bad' : undefined} /></Next>
          <Readout label="One code here is" value={`${c.kPerCount.toFixed(2)} K`} />
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={schRef} width={SW} height={SH} label="Thermistor divider wired to the ADC pin A0" inSplit>
          {/* supply rail */}
          <line x1={X - 22} x2={X + 22} y1={36} y2={36} stroke={ui.ink} strokeWidth="2.6" strokeLinecap="round" />
          <Label x={X} y={26} anchor="middle" size={13} color={ui.ink} weight={700}>+5 V</Label>
          <Wire pts={[[X, 36], [X, 62]]} />
          <Resistor x1={X} y1={62} x2={X} y2={138} />
          <Label x={X - 16} y={104} anchor="end" size={12.5} color={ui.ink} weight={700}>10 kΩ</Label>
          <Label x={X - 16} y={120} anchor="end" size={11.5}>fixed</Label>
          <Wire pts={[[X, 138], [X, 182]]} />
          <Dot x={X} y={NODE} />
          {/* to the ADC */}
          <Wire pts={[[X, NODE], [202, NODE]]} />
          <Label x={X + 10} y={NODE - 10} size={12.5} color={ui.blue} weight={700}>{c.v.toFixed(3)} V</Label>
          <rect x={202} y={NODE - 34} width={88} height={68} rx="8" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.5" />
          <Label x={246} y={NODE - 42} anchor="middle" size={12.5} color={ui.ink} weight={700}>ADC pin A0</Label>
          <Label x={246} y={NODE - 10} anchor="middle" size={11.5}>code</Label>
          <Label x={246} y={NODE + 18} anchor="middle" size={20} color={ui.accent} weight={800} className="fk-num">{c.code}</Label>
          <Label x={246} y={NODE - 84} anchor="middle" size={11.5} color={srcOk ? ui.ok : ui.bad} weight={700}>ADC sees {ohms(c.rSource)}</Label>
          <Label x={246} y={NODE - 68} anchor="middle" size={10.5}>(the two in parallel)</Label>
          {/* thermistor: resistor with the diagonal "varies with temperature" stroke */}
          <Resistor x1={X} y1={182} x2={X} y2={262} highlight />
          <path d={`M${X - 26},${242} L${X - 18},${242} L${X + 18},${202}`} fill="none" stroke={ui.ink} strokeWidth="1.8" />
          <Label x={X + 20} y={198} size={11.5} color={ui.ink}>−t°</Label>
          <Label x={X - 20} y={222} anchor="end" size={12.5} color={ui.accent} weight={700}>{ohms(c.r)}</Label>
          <Label x={X - 20} y={238} anchor="end" size={11.5}>NTC</Label>
          <Wire pts={[[X, 262], [X, 282]]} />
          <Ground x={X} y={282} />
          {/* thermometer you can drag */}
          <rect x={TX - 6} y={TY1 - 8} width={12} height={TY0 - TY1 + 16} rx="6" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.5" />
          <rect x={TX - 3} y={ty(t)} width={6} height={TY0 + 8 - ty(t)} fill={ui.bad} opacity="0.85" />
          <circle cx={TX} cy={TY0 + 16} r="10" fill={ui.bad} opacity="0.85" stroke={ui.ink2} strokeWidth="1.5" />
          <Label x={TX - 11} y={TY1 + 4} anchor="end" size={10.5}>100 °C</Label>
          <Label x={TX - 11} y={TY0 + 4} anchor="end" size={10.5}>0 °C</Label>
          <DragHandle
            svgRef={schRef}
            x={TX}
            y={ty(t)}
            axis="y"
            label="Temperature of the thermistor"
            valueText={`${t.toFixed(1)} degrees C`}
            onDrag={(p) => setT(clampT(ty.invert(p.y)))}
            onStep={step}
          />
          <Label x={TX + 18} y={ty(t) + 5} size={13} color={ui.accent} weight={800}>{t.toFixed(1)} °C</Label>
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={PW} height={PH} label="Divider output voltage and ADC code against temperature" inSplit>
          {[0, 1, 2, 3, 4, 5].map((v) => (
            <g key={v}>
              <line x1={P.x} x2={P.x + P.w} y1={py(v)} y2={py(v)} stroke={ui.grid} />
              <Label x={P.x - 8} y={py(v) + 4} anchor="end" size={11}>{v}</Label>
            </g>
          ))}
          {[256, 512, 768, 1023].map((code) => (
            <Label key={code} x={P.x + P.w + 6} y={py(code * LSB) + 4} size={11} color={ui.accent}>{code}</Label>
          ))}
          {[0, 25, 50, 75, 100].map((x) => (
            <g key={x}>
              <line x1={px(x)} x2={px(x)} y1={P.y} y2={P.y + P.h} stroke={ui.grid} strokeDasharray="2 3" />
              <Label x={px(x)} y={P.y + P.h + 16} anchor="middle" size={11}>{x}</Label>
            </g>
          ))}
          <line x1={P.x} x2={P.x + P.w} y1={P.y + P.h} y2={P.y + P.h} stroke={ui.ink} />
          <line x1={P.x} x2={P.x} y1={P.y} y2={P.y + P.h} stroke={ui.ink} />
          <Label x={P.x + P.w / 2} y={P.y + P.h + 34} anchor="middle" size={12}>temperature (°C)</Label>
          <Label x={P.x - 4} y={P.y - 10} size={12} color={ui.blue} weight={700}>volts at A0</Label>
          <Label x={P.x + P.w + 4} y={P.y - 10} anchor="end" size={12} color={ui.accent} weight={700}>code</Label>
          <path d={CURVE} fill="none" stroke={ui.blue} strokeWidth="2.5" />
          {NTC_TABLE.map(([tt, rr]) => (
            <circle key={tt} cx={px(tt)} cy={py(dividerV(rr))} r="4" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
          ))}
          <line x1={P.x} x2={px(t)} y1={py(c.v)} y2={py(c.v)} stroke={ui.accent} strokeDasharray="3 3" />
          <line x1={px(t)} x2={px(t)} y1={py(c.v)} y2={P.y + P.h} stroke={ui.accent} strokeDasharray="3 3" />
          <Label x={px(t) + (t > 60 ? -12 : 12)} y={py(c.v) - 12} anchor={t > 60 ? 'end' : 'start'} size={12} color={ui.ink} weight={700}>
            {c.v.toFixed(3)} V → code {c.code}
          </Label>
          <DragHandle
            svgRef={plotRef}
            x={px(t)}
            y={py(c.v)}
            axis="x"
            label="Temperature on the curve"
            valueText={`${t.toFixed(1)} degrees C, ${c.v.toFixed(3)} volts, code ${c.code}`}
            onDrag={(p) => setT(clampT(px.invert(p.x)))}
            onStep={step}
          />
          <circle cx={P.x + 8} cy={PH - 12} r="4" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
          <Label x={P.x + 18} y={PH - 8} size={11}>datasheet table points</Label>
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
