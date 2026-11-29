import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { TOLERANCE_BANDS, currentRange, percentOff, toleranceRange } from './numbersModel.js';

// A 10 kΩ resistor (brown, black, orange). Click its fourth band to change the tolerance; the number
// line shades the allowed range. Drag the measured value; the second line shows the current from 9 V.

const NOMINAL = 10_000;
const V = 9;
const W = 460;
const H = 318;
const XL = 44;
const XR = 420;
const rs = linear([7500, 12500], [XL, XR]);
const is = linear([0.0007, 0.0012], [XL, XR]);
const Y_R = 150;
const Y_I = 250;

const kohm = (v) => `${Number((v / 1000).toPrecision(4))} kΩ`;
const mA = (a) => `${(a * 1000).toFixed(3)} mA`;
const signed = (p) => `${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(1)} %`;

export default function ToleranceBand() {
  const svgRef = useRef(null);
  const [bandIdx, setBandIdx] = useState(0);
  const [measured, setMeasured] = useState(9830);
  const band = TOLERANCE_BANDS[bandIdx];
  const range = toleranceRange(NOMINAL, band.pct);
  const iRange = currentRange(V, NOMINAL, band.pct);
  const off = percentOff(measured, NOMINAL);
  const inside = Math.abs(off) <= band.pct + 1e-9;
  const iMeasured = V / measured;
  const cycle = () => setBandIdx((i) => (i + 1) % TOLERANCE_BANDS.length);
  const setR = (v) => setMeasured(Math.round(Math.min(12500, Math.max(7500, v)) / 10) * 10);

  return (
    <FigureFrame
      title="Tolerance: a percentage of the printed value"
      kind="interactive"
      hint="Click the resistor's fourth band to change the tolerance, then drag the orange marker to a measured value."
      caption="The band gives a percentage of the printed 10 kΩ. Because current is 9 V × 1 ÷ R, the highest resistance gives the lowest current, and the current range is a little lopsided."
      description={`Tolerance ${band.label}, ±${band.pct} %: ${kohm(range.low)} to ${kohm(range.high)}. Current from 9 V: ${mA(iRange.low)} to ${mA(iRange.high)}. Measured ${kohm(measured)} is ${signed(off)} off, ${inside ? 'inside' : 'outside'} the tolerance.`}
      controls={
        <>
          <Readout label="Fourth band" value={`${band.label}, ±${band.pct} %`} />
          <Readout label="Measured" value={kohm(measured)} />
          <Readout label="Percent off" value={signed(off)} tone={inside ? 'good' : 'bad'} />
          <Readout label="In tolerance?" value={inside ? 'yes' : 'no'} tone={inside ? 'good' : 'bad'} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A 10 kΩ resistor and its tolerance range">
        {/* the resistor body with its colour bands */}
        <line x1={110} x2={350} y1={52} y2={52} stroke={ui.ink2} strokeWidth="3" />
        <rect x={150} y={30} width={160} height={44} rx="18" fill="#e7c89a" stroke={ui.ink2} strokeWidth="1.5" />
        {[
          [172, '#7a4a24'],
          [194, '#1f1a17'],
          [216, '#e0782a'],
        ].map(([x, c]) => (
          <rect key={x} x={x} y={31} width={12} height={42} fill={c} />
        ))}
        <g
          role="button"
          tabIndex={0}
          aria-label={`Tolerance band: ${band.label}, plus or minus ${band.pct} percent. Press to change.`}
          onClick={cycle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              cycle();
            }
          }}
          style={{ cursor: 'pointer' }}
        >
          <rect x={262} y={24} width={28} height={56} rx="6" fill={ui.accent} opacity="0.16" stroke={ui.accent} strokeWidth="2" strokeDasharray="4 3" />
          {band.colour ? (
            <rect x={270} y={31} width={12} height={42} fill={band.colour} />
          ) : (
            <text x={276} y={57} textAnchor="middle" fontSize="11" fill={ui.ink2}>
              —
            </text>
          )}
        </g>
        <Label x={196} y={96} anchor="middle" size={12}>
          1, 0, × 1,000 = 10 kΩ
        </Label>
        <Label x={276} y={18} anchor="middle" size={12} color={ui.accent} weight={700}>
          click me
        </Label>
        <Label x={330} y={96} size={12} color={ui.ink} weight={700}>
          ±{band.pct} %
        </Label>

        {/* resistance number line */}
        <Label x={XL} y={Y_R - 26} size={12.5} color={ui.ink} weight={700}>
          resistance
        </Label>
        <rect x={rs(range.low)} y={Y_R - 10} width={rs(range.high) - rs(range.low)} height={20} rx="4" fill={ui.ok} opacity="0.22" />
        <line x1={XL} x2={XR} y1={Y_R} y2={Y_R} stroke={ui.ink2} strokeWidth="2" />
        {[8000, 9000, 10000, 11000, 12000].map((v) => (
          <g key={v}>
            <line x1={rs(v)} x2={rs(v)} y1={Y_R - 5} y2={Y_R + 5} stroke={ui.ink2} strokeWidth="1.5" />
            <Label x={rs(v)} y={Y_R + 24} anchor="middle" size={11.5}>
              {v / 1000} kΩ
            </Label>
          </g>
        ))}
        <line x1={rs(NOMINAL)} x2={rs(NOMINAL)} y1={Y_R - 14} y2={Y_R + 14} stroke={ui.ink} strokeWidth="2.5" />
        <Label x={rs(range.low) - 2} y={Y_R - 14} anchor="end" size={11} color={ui.ok} weight={700}>
          {kohm(range.low)}
        </Label>
        <Label x={rs(range.high) + 2} y={Y_R - 14} anchor="start" size={11} color={ui.ok} weight={700}>
          {kohm(range.high)}
        </Label>
        <DragHandle
          svgRef={svgRef}
          x={rs(measured)}
          y={Y_R}
          axis="x"
          label="Measured resistance"
          valueText={`${kohm(measured)}, ${signed(off)}`}
          onDrag={({ x }) => setR(rs.invert(x))}
          onStep={(dir, big) => setR(measured + dir * (big ? 500 : 50))}
        >
          <circle r="11" fill={inside ? ui.accent : ui.bad} opacity="0.22" className="fk-drag__halo" />
          <circle r="7" fill={inside ? ui.accent : ui.bad} stroke="#fff" strokeWidth="2" />
        </DragHandle>

        {/* current number line */}
        <Label x={XL} y={Y_I - 26} size={12.5} color={ui.ink} weight={700}>
          current from 9 V (= 9 V × 1 ÷ R)
        </Label>
        <rect x={is(iRange.low)} y={Y_I - 10} width={is(iRange.high) - is(iRange.low)} height={20} rx="4" fill={ui.blue} opacity="0.18" />
        <line x1={XL} x2={XR} y1={Y_I} y2={Y_I} stroke={ui.ink2} strokeWidth="2" />
        {[0.0007, 0.0008, 0.0009, 0.001, 0.0011, 0.0012].map((v) => (
          <g key={v}>
            <line x1={is(v)} x2={is(v)} y1={Y_I - 5} y2={Y_I + 5} stroke={ui.ink2} strokeWidth="1.5" />
            <Label x={is(v)} y={Y_I + 24} anchor="middle" size={11.5}>
              {(v * 1000).toFixed(1)} mA
            </Label>
          </g>
        ))}
        <line x1={is(V / NOMINAL)} x2={is(V / NOMINAL)} y1={Y_I - 14} y2={Y_I + 14} stroke={ui.ink} strokeWidth="2.5" />
        <Label x={(XL + XR) / 2} y={Y_I + 48} anchor="middle" size={12} color={ui.blue} weight={700}>
          {`range ${mA(iRange.low)} to ${mA(iRange.high)}: ${signed(iRange.lowPct)} to ${signed(iRange.highPct)}`}
        </Label>
        <circle cx={is(iMeasured)} cy={Y_I} r="6" fill={inside ? ui.accent : ui.bad} stroke="#fff" strokeWidth="2" />
        <Label x={is(iMeasured)} y={Y_I - 14} anchor="middle" size={11} color={ui.ink} weight={700}>
          {mA(iMeasured)}
        </Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
