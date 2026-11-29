import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, SplitStage, Label, Wire, Diode, Resistor } from '../electronics/schematic.jsx';
import { BRIDGE_DIODES, BRIDGE_RMS, bridgeAt, bridgePeakOut, peakFromRms } from './diodesModel.js';

// A four-diode bridge. The learner drags a moment along one cycle of the 12 V RMS input; the bridge
// lights the two diodes that conduct and the current always crosses the load top to bottom. Aha: both
// halves of the wave come out the same way up, two diode drops lower.

const TAU = 2 * Math.PI;
const PW = 340;
const PH = 260;
const M = { l: 44, r: 14, t: 26, b: 40 };
const xs = linear([0, TAU], [M.l, PW - M.r]);
const ys = linear([-19, 19], [PH - M.b, M.t]);

// bridge geometry (the H layout: two columns of two diodes, both pointing up)
const BW = 330;
const BH = 290;
const XL = 96;
const XR = 216;
const XLOAD = 292;
const YP = 46;
const YM = 146;
const YN = 246;

const v2 = (v) => `${v.toFixed(2)} V`.replace('-', '−');

export default function BridgeRectifier() {
  const plotRef = useRef(null);
  const bridgeRef = useRef(null);
  const [theta, setTheta] = useState(Math.PI / 2);
  const [part, setPart] = useState('1N4007');
  const vf = BRIDGE_DIODES[part].vf;
  const { vin, out, pair } = bridgeAt(theta, { vf });
  const vpk = peakFromRms(BRIDGE_RMS);
  const outPk = bridgePeakOut(BRIDGE_RMS, vf);
  const pos = pair === 'pos';
  const neg = pair === 'neg';
  const flow = out > 0 ? 0.02 + 0.5 * (out / outPk) : 0; // a speed cue only
  const on = { D1: pos, D4: pos, D2: neg, D3: neg };
  const names = pos ? 'D1 and D4' : neg ? 'D2 and D3' : 'none (input below two diode drops)';

  const curve = (fn) => {
    const pts = [];
    for (let k = 0; k <= 120; k++) {
      const t = (TAU * k) / 120;
      pts.push(`${xs(t).toFixed(1)},${ys(fn(t)).toFixed(1)}`);
    }
    return pts.join(' ');
  };
  const wrap = (t) => ((t % TAU) + TAU) % TAU;

  const diode = (id, x, y1, y2) => (
    <g key={id}>
      <Diode x1={x} y1={y1} x2={x} y2={y2} size={24} color={on[id] ? ui.accent : ui.ink} glow={on[id] ? 0.7 : 0} glowColor={ui.accent} />
      <Label x={x === XL ? x - 20 : x + 20} y={(y1 + y2) / 2 + 5} anchor={x === XL ? 'end' : 'start'} size={13} weight={on[id] ? 800 : 500} color={on[id] ? ui.accent : ui.ink2}>
        {id}
      </Label>
    </g>
  );

  return (
    <FigureFrame
      title="A bridge turns both halves of the wave the same way up"
      kind="interactive"
      hint="Drag the orange dot along the input wave and watch which two diodes light up."
      caption={`Whichever end of the input is positive, two diodes steer the current down through the load in the same direction. The output peaks two diode drops below the input: ${v2(vpk)} − 2 × ${vf.toFixed(1)} V = ${v2(outPk)}.`}
      illustrative="each diode is a fixed voltage drop, and the load is a plain resistor with no smoothing capacitor."
      description={`Input ${BRIDGE_RMS} V RMS, peak ${v2(vpk)}. At this moment the input is ${v2(vin)}, ${names} conduct, and the load sees ${v2(out)}. With ${part} diodes the output peak is ${v2(outPk)}.`}
      controls={
        <>
          <Segmented
            label="Diodes"
            value={part}
            options={Object.keys(BRIDGE_DIODES).map((k) => ({ value: k, label: k }))}
            onChange={setPart}
          />
          <Readout label="Input now" value={v2(vin)} />
          <Readout label="Conducting" value={pos ? 'D1, D4' : neg ? 'D2, D3' : 'none'} />
          <Readout label="Load sees" value={v2(out)} tone={out > 0 ? 'good' : undefined} />
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={plotRef} width={PW} height={PH} label="Input and output voltage over one cycle" inSplit>
          {[-15, 0, 15].map((v) => (
            <g key={v}>
              <line x1={M.l} x2={PW - M.r} y1={ys(v)} y2={ys(v)} stroke={v === 0 ? ui.ink2 : ui.grid} strokeWidth={v === 0 ? 1.2 : 1} />
              <Label x={M.l - 6} y={ys(v) + 4} anchor="end" size={12}>{`${v}`}</Label>
            </g>
          ))}
          <Label x={M.l - 6} y={M.t - 10} anchor="end" size={12}>V</Label>
          <line x1={M.l} x2={PW - M.r} y1={ys(outPk)} y2={ys(outPk)} stroke={ui.accent} strokeDasharray="4 3" opacity="0.7" />
          <polyline points={curve((t) => peakFromRms(BRIDGE_RMS) * Math.sin(t))} fill="none" stroke={ui.ink2} strokeWidth="2" strokeDasharray="6 4" />
          <polyline points={curve((t) => bridgeAt(t, { vf }).out)} fill="none" stroke={ui.accent} strokeWidth="3" />
          <Label x={xs(TAU * 0.75)} y={ys(-vpk) + 18} anchor="middle" size={12.5} weight={700} color={ui.ink2}>input</Label>
          <Label x={xs(TAU * 0.75)} y={ys(outPk) - 8} anchor="middle" size={12.5} weight={700} color={ui.accent}>{`load: peak ${v2(outPk)}`}</Label>
          <Label x={(M.l + PW - M.r) / 2} y={PH - 12} anchor="middle" size={12.5} color={ui.ink}>time: one cycle of the input</Label>
          <line x1={xs(theta)} x2={xs(theta)} y1={M.t} y2={PH - M.b} stroke={ui.accent} strokeWidth="1.2" opacity="0.6" />
          {out > 0 && <circle cx={xs(theta)} cy={ys(out)} r={5} fill={ui.accent} />}
          <DragHandle
            svgRef={plotRef}
            x={xs(theta)}
            y={ys(vin)}
            axis="x"
            label="Moment in the cycle"
            valueText={`input ${v2(vin)}, load ${v2(out)}`}
            onDrag={({ x }) => setTheta(Math.min(TAU, Math.max(0, xs.invert(x))))}
            onStep={(dir, big) => setTheta((t) => wrap(t + dir * (big ? Math.PI / 4 : Math.PI / 24)))}
          />
        </SchematicSvg>

        <SchematicSvg svgRef={bridgeRef} width={BW} height={BH} label="Bridge rectifier schematic" inSplit>
          {/* AC input between the two middle nodes */}
          <Wire pts={[[XL + 48 - 16, YM], [XL, YM]]} amps={pos ? flow : neg ? -flow : 0} />
          <Wire pts={[[XR, YM], [XR - 48 + 16, YM]]} amps={pos ? flow : neg ? -flow : 0} />
          <circle cx={(XL + XR) / 2} cy={YM} r={16} fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
          <path d={`M${(XL + XR) / 2 - 9},${YM} q4.5,-9 9,0 t9,0`} fill="none" stroke={ui.ink} strokeWidth="1.8" />
          <Label x={(XL + XR) / 2} y={YM + 36} anchor="middle" size={12.5}>{`${BRIDGE_RMS} V AC`}</Label>
          {out > 0 && (
            <>
              <Label x={XL + 12} y={YM - 10} size={15} weight={800} color={ui.accent}>{pos ? '+' : '−'}</Label>
              <Label x={XR - 12} y={YM - 10} anchor="end" size={15} weight={800} color={ui.accent}>{pos ? '−' : '+'}</Label>
            </>
          )}

          {/* rails and load */}
          <Wire pts={[[XL, YP], [XR, YP]]} amps={pos ? flow : 0} />
          <Wire pts={[[XR, YP], [XLOAD, YP], [XLOAD, YM - 40]]} amps={flow} />
          <Resistor x1={XLOAD} y1={YM - 40} x2={XLOAD} y2={YM + 40} color={out > 0 ? ui.accent : ui.ink} />
          <Wire pts={[[XLOAD, YM + 40], [XLOAD, YN], [XR, YN]]} amps={flow} />
          <Wire pts={[[XR, YN], [XL, YN]]} amps={neg ? flow : 0} />
          <Label x={XLOAD - 12} y={YM + 5} anchor="end" size={13} weight={700} color={ui.ink}>load</Label>
          <Label x={XLOAD + 6} y={YP - 10} size={15} weight={800} color={ui.ink}>+</Label>
          <Label x={XLOAD + 6} y={YN + 22} size={15} weight={800} color={ui.ink}>−</Label>

          {diode('D1', XL, YM, YP)}
          {diode('D3', XL, YN, YM)}
          {diode('D2', XR, YM, YP)}
          {diode('D4', XR, YN, YM)}
          {[[XL, YP], [XR, YP], [XL, YM], [XR, YM], [XL, YN], [XR, YN]].map(([x, y]) => (
            <circle key={`${x},${y}`} cx={x} cy={y} r={3.6} fill={ui.ink} />
          ))}
          <Label x={BW / 2} y={BH - 12} anchor="middle" size={12.5} color={out > 0 ? ui.ok : ui.ink2} weight={700}>
            {out > 0 ? 'current goes down through the load' : 'no current: input too small'}
          </Label>
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
