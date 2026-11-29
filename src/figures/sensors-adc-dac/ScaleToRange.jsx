import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { SchematicSvg, SplitStage, Label, Wire, Dot, ValueKnob, Arrowhead } from '../electronics/schematic.jsx';
import { LSB, TC_SPAN, GAIN_OPTIONS, scaleFit } from './sensorsModel.js';

// Aha: a thermocouple's whole range is a few tens of millivolts, a sliver of the ADC's 0 to 5 V
// window. Unamplified it uses 12 codes. The right gain stretches it over all 1024 codes; too much
// gain pushes the top of the range past 5 V, where every reading is stuck at 1023.

const SW = 340;
const SH = 210;
const AY = 92; // signal row

const PW = 380;
const PH = 340;
const P = { x: 58, y: 34, w: 276, h: 176 };
const STRIP = { y: P.y + P.h + 50, h: 26 }; // code boundaries along the same axis
const px = linear([0, TC_SPAN * 1e3], [P.x, P.x + P.w]);
const py = linear([0, 1023], [P.y + P.h, P.y]);

/** x positions of every code boundary inside the sensor's span (one path, so 1023 lines stay cheap). */
function edgesFor(gain, last) {
  let d = '';
  for (let k = 1; k <= last; k++) {
    const x = px(((k - 0.5) * LSB * 1e3) / gain).toFixed(2);
    d += `M${x},${STRIP.y}L${x},${STRIP.y + STRIP.h}`;
  }
  return d;
}

/** The code staircase for one gain, split into the part that rises and the part stuck at 1023. */
function staircase(gain) {
  const mv = (v) => v * 1e3;
  let rise = `M${px(0)},${py(0)}`;
  let k = 1;
  for (; k <= 1023; k++) {
    const vk = ((k - 0.5) * LSB) / gain; // input where the code steps from k-1 to k
    if (vk > TC_SPAN) break;
    rise += `L${px(mv(vk)).toFixed(2)},${py(k - 1).toFixed(2)}L${px(mv(vk)).toFixed(2)},${py(k).toFixed(2)}`;
  }
  const last = k - 1;
  const vTop = (1023.5 * LSB) / gain; // past the top edge of the last step: every reading is wrong
  if (vTop >= TC_SPAN) return { rise: `${rise}L${px(mv(TC_SPAN))},${py(last)}`, stuck: null, edges: edgesFor(gain, last) };
  return {
    rise: `${rise}L${px(mv(vTop)).toFixed(2)},${py(1023)}`,
    stuck: `M${px(mv(vTop))},${py(1023)}L${px(mv(TC_SPAN))},${py(1023)}`,
    stuckFrom: mv(vTop),
    edges: edgesFor(gain, last),
  };
}

export default function ScaleToRange() {
  const schRef = useRef(null);
  const plotRef = useRef(null);
  const [gain, setGain] = useState(1);
  const f = scaleFit(gain);
  const s = staircase(gain);
  const topText = f.clipped ? `${f.top.toFixed(1)} V wanted` : `${f.top.toFixed(f.top < 1 ? 3 : 2)} V`;

  return (
    <FigureFrame
      title="Stretch the sensor's range over the ADC's range"
      kind="interactive"
      hint="Drag the gain knob under the amplifier and watch the staircase of codes."
      caption="A type K thermocouple gives 0 to 54.9 mV from 0 °C to 1370 °C, which on its own uses only 12 of the 1024 codes, about 124 K per code. A gain of 91 stretches it over the whole 0 to 5 V input. More gain than that clips: every temperature above the clip point reads 1023."
      illustrative="Cold junction held at 0 °C and an ideal amplifier. A thermocouple is not a straight line, so the kelvin per code uses its 39.48 µV/°C slope at 0 °C."
      description={`Gain ${gain}. The thermocouple's 0 to 54.9 mV becomes 0 to ${f.top.toFixed(3)} V at the ADC, which ${f.clipped ? `is more than 5 V, so the code sticks at 1023 for any sensor voltage above ${(f.clipAt * 1e3).toFixed(1)} mV` : `uses ${f.codesUsed} of the 1024 codes`}. One code is about ${f.kPerCount.toFixed(2)} K near 0 °C.`}
      controls={
        <>
          <Readout label="Gain" value={`× ${gain}`} />
          <Readout label="Top of range at the ADC" value={topText} tone={f.clipped ? 'bad' : f.fill > 0.5 ? 'good' : undefined} />
          <Readout label="Codes used" value={f.clipped ? `all, then stuck` : `${f.codesUsed} of 1024`} tone={f.clipped ? 'bad' : undefined} />
          <Readout label="One code is about" value={`${f.kPerCount < 10 ? f.kPerCount.toFixed(2) : f.kPerCount.toFixed(0)} K`} />
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={schRef} width={SW} height={SH} label="Thermocouple, amplifier with adjustable gain, and ADC" inSplit>
          {/* thermocouple: two different wires joined at the hot end */}
          <path d={`M26,${AY} L96,${AY - 20}`} stroke={ui.ink} strokeWidth="2.6" fill="none" />
          <path d={`M26,${AY} L96,${AY + 20}`} stroke={ui.blue} strokeWidth="2.6" fill="none" />
          <Dot x={26} y={AY} r={5} color={ui.bad} />
          <Label x={22} y={AY + 26} size={11.5} color={ui.bad} weight={700}>hot end</Label>
          <Label x={14} y={AY - 40} size={12.5} color={ui.ink} weight={700}>type K</Label>
          <Label x={14} y={AY - 25} size={11}>0 to 54.9 mV</Label>
          <Label x={122} y={AY + 46} anchor="end" size={11}>cold end 0 °C</Label>
          <Wire pts={[[96, AY - 20], [134, AY - 20]]} />
          <Wire pts={[[96, AY + 20], [134, AY + 20]]} color={ui.blue} />
          {/* amplifier */}
          <path d={`M134,${AY - 38} L134,${AY + 38} L204,${AY} Z`} fill="#fffaf0" stroke={ui.ink} strokeWidth="2.2" strokeLinejoin="round" />
          <Label x={160} y={AY + 5} anchor="middle" size={14} color={ui.accent} weight={800}>×{gain}</Label>
          <Wire pts={[[204, AY], [236, AY]]} />
          <Arrowhead x={240} y={AY} color={ui.ink} size={7} />
          {/* ADC with its input window */}
          <rect x={248} y={AY - 52} width={84} height={104} rx="8" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.5" />
          <Label x={290} y={AY - 60} anchor="middle" size={12.5} color={ui.ink} weight={700}>ADC 0 to 5 V</Label>
          <rect x={262} y={AY - 40} width={20} height={80} rx="3" fill={ui.paper} stroke={ui.ink2} />
          <rect x={262} y={AY + 40 - 80 * f.fill} width={20} height={Math.max(1, 80 * f.fill)} rx="3" fill={f.clipped ? ui.bad : ui.ok} opacity="0.85" />
          <Label x={288} y={AY - 30} size={10.5}>5 V</Label>
          <Label x={288} y={AY + 40} size={10.5}>0 V</Label>
          <Label x={290} y={AY + 70} anchor="middle" size={11.5} color={f.clipped ? ui.bad : ui.ink} weight={700}>{f.clipped ? 'clips!' : `${Math.round(f.fill * 100)} % used`}</Label>
          {/* gain knob */}
          <ValueKnob
            svgRef={schRef}
            x={150}
            y={AY + 82}
            axis="x"
            length={150}
            value={gain}
            options={GAIN_OPTIONS}
            onChange={setGain}
            label="Amplifier gain"
            valueText={`gain ${gain}${f.clipped ? ', clipping' : ''}`}
          />
          <Label x={150} y={AY + 108} anchor="middle" size={11.5} color={ui.accent} weight={700}>gain 1 … 1000</Label>
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={PW} height={PH} label="ADC code against thermocouple voltage for the chosen gain" inSplit>
          {[0, 256, 512, 768, 1023].map((code) => (
            <g key={code}>
              <line x1={P.x} x2={P.x + P.w} y1={py(code)} y2={py(code)} stroke={ui.grid} />
              <Label x={P.x - 8} y={py(code) + 4} anchor="end" size={11}>{code}</Label>
            </g>
          ))}
          {[0, 10, 20, 30, 40, 50].map((mv) => (
            <g key={mv}>
              <line x1={px(mv)} x2={px(mv)} y1={P.y} y2={P.y + P.h} stroke={ui.grid} strokeDasharray="2 3" />
              <Label x={px(mv)} y={P.y + P.h + 16} anchor="middle" size={11}>{mv}</Label>
            </g>
          ))}
          <line x1={P.x} x2={P.x + P.w} y1={P.y + P.h} y2={P.y + P.h} stroke={ui.ink} />
          <line x1={P.x} x2={P.x} y1={P.y} y2={P.y + P.h} stroke={ui.ink} />
          <Label x={P.x + P.w / 2} y={P.y + P.h + 30} anchor="middle" size={12}>thermocouple output (mV)</Label>
          {/* where the code changes: each gap between ticks is one code */}
          <rect x={P.x} y={STRIP.y} width={P.w} height={STRIP.h} fill="#fffaf0" stroke={ui.ink2} strokeWidth="1" />
          <path d={s.edges} stroke={ui.ink2} strokeWidth="1" />
          {s.stuck && (
            <rect x={px(s.stuckFrom)} y={STRIP.y} width={P.x + P.w - px(s.stuckFrom)} height={STRIP.h} fill={ui.bad} opacity="0.75" />
          )}
          <Label x={P.x} y={STRIP.y + STRIP.h + 18} size={11.5}>each gap is one code</Label>
          <Label x={P.x + P.w} y={STRIP.y + STRIP.h + 18} anchor="end" size={11.5} color={ui.ink} weight={700}>
            1 code ≈ {f.kPerCount < 10 ? f.kPerCount.toFixed(2) : f.kPerCount.toFixed(0)} K
          </Label>
          <Label x={P.x - 4} y={P.y - 20} size={12} color={ui.accent} weight={700}>ADC code</Label>
          <Label x={px(0)} y={P.y - 6} size={10.5}>0 °C</Label>
          <Label x={px(TC_SPAN * 1e3)} y={P.y - 6} anchor="end" size={10.5}>1370 °C</Label>
          <path d={s.rise} fill="none" stroke={ui.ink} strokeWidth="2.2" strokeLinejoin="round" />
          {s.stuck && (
            <>
              <path d={s.stuck} fill="none" stroke={ui.bad} strokeWidth="4" strokeLinecap="round" />
              <Label x={P.x + P.w - 4} y={py(1023) + 18} anchor="end" size={12} color={ui.bad} weight={700}>
                stuck at 1023 above {s.stuckFrom.toFixed(1)} mV
              </Label>
            </>
          )}
          {!s.stuck && f.codesUsed < 30 && (
            <Label x={P.x + P.w - 4} y={py(f.codesUsed - 1) - 10} anchor="end" size={12} color={ui.bad} weight={700}>
              only {f.codesUsed} codes for 1370 K
            </Label>
          )}
          {!s.stuck && f.fill > 0.9 && (
            <Label x={P.x + 10} y={P.y + 16} size={12} color={ui.ok} weight={700}>fills all 1024 codes</Label>
          )}
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
