import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui, signal } from '../kit/theme.js';
import { Bracket, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { clamp } from './scopeModel.js';
import { lsb, adcCode, stepRange, errorLsb, codeVoltage } from './adcModel.js';

const VREF = 5;

export default function AdcTransferStaircase() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [vin, setVin] = useState(2.0);
  const [bits, setBits] = useState(3);
  const [mode, setMode] = useState('middle');

  const n = 2 ** bits;
  const q = lsb(VREF, bits);
  const code = adcCode(vin, VREF, bits);
  const [s0, s1] = stepRange(code, VREF, bits);
  const err = errorLsb(vin, VREF, bits, mode);
  const off = mode === 'middle' ? 0.5 : 0;

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const P = { x: narrow ? 46 : 60, y: 22, w: narrow ? 360 : 500, h: narrow ? 220 : 250 };
  const E = { x: P.x, y: P.y + P.h + 56, w: P.w, h: narrow ? 90 : 100 };
  const sideX = narrow ? P.x : P.x + P.w + 40;
  const sideY = narrow ? E.y + E.h + 52 : P.y + 10;
  const H = narrow ? sideY + 120 : E.y + E.h + 44;

  const vx = linear([0, VREF], [P.x, P.x + P.w]);
  const cy = linear([0, n], [P.y + P.h, P.y]);
  const ey = linear([-1, 1], [E.y + E.h, E.y]);

  let stairs = `M${vx(0)},${cy(0)}`;
  for (let c = 0; c < n; c++) stairs += `L${vx(c * q)},${cy(c)}L${vx((c + 1) * q)},${cy(c)}`;
  let saw = '';
  for (let c = 0; c < n; c++) saw += `M${vx(c * q)},${ey(off)}L${vx((c + 1) * q)},${ey(off - 1)}`;
  const codeTicks = n <= 8 ? Array.from({ length: n }, (_, i) => i) : [0, 4, 8, 12, 15];
  const bracketCode = Math.min(3, n - 1);

  return (
    <FigureFrame
      title="An ADC turns a voltage into a staircase of codes"
      kind="interactive"
      hint="Drag the orange dot along the staircase: the code only changes at each step edge."
      caption={`Every input within one ${q} V step gives the same code, so the converter cannot tell where inside the step the input was. Counting from the middle of each step, the error is never more than half a step (±0.5 LSB). One LSB is VREF / 2^N; for the Uno's 10-bit ADC it is 5 V / 1024 = 4.883 mV.`}
      description={`Transfer staircase of an ideal ${bits}-bit ADC with a 5 V reference: ${n} codes, each step ${q} V wide. The input is ${vin.toFixed(3)} V, giving code ${code} (binary ${code.toString(2).padStart(bits, '0')}), which covers ${s0.toFixed(3)} V to ${s1.toFixed(3)} V. Measured from the ${mode} of the step the error is ${err.toFixed(2)} LSB (${(err * q * 1000).toFixed(0)} mV). The error plot is a sawtooth between ${mode === 'middle' ? '-0.5 and +0.5' : '-1 and 0'} LSB.`}
      controls={
        <>
          <Segmented label="Resolution" value={bits} onChange={setBits} options={[{ value: 2, label: '2 bits' }, { value: 3, label: '3 bits' }, { value: 4, label: '4 bits' }]} />
          <Segmented
            label="A code stands for"
            value={mode}
            onChange={setMode}
            options={[{ value: 'middle', label: 'middle of its step' }, { value: 'bottom', label: 'bottom of its step' }]}
          />
          <Readout label="Input" value={`${vin.toFixed(3)} V`} />
          <Readout label="Code" value={`${code} (${code.toString(2).padStart(bits, '0')})`} />
          <Readout label="Error" value={`${err >= 0 ? '+' : ''}${err.toFixed(2)} LSB = ${(err * q * 1000).toFixed(0)} mV`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="ADC transfer staircase and quantisation error">
        {/* staircase plot */}
        {codeTicks.map((c) => (
          <g key={c}>
            <line x1={P.x} x2={P.x + P.w} y1={cy(c)} y2={cy(c)} stroke={ui.grid} />
            <text x={P.x - 8} y={cy(c) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2} className="fk-num">{c}</text>
          </g>
        ))}
        {Array.from({ length: n + 1 }, (_, c) => (
          <line key={c} x1={vx(c * q)} x2={vx(c * q)} y1={P.y} y2={P.y + P.h} stroke={ui.grid} strokeDasharray="2 3" />
        ))}
        <text x={P.x - 30} y={P.y + P.h / 2} fontSize={fs} fill={ui.ink2} transform={`rotate(-90 ${P.x - 30} ${P.y + P.h / 2})`} textAnchor="middle">output code</text>
        <rect x={vx(s0)} y={P.y} width={vx(s1) - vx(s0)} height={P.h} fill={ui.accent} opacity="0.12" />
        <line x1={vx(off * q)} x2={vx(VREF)} y1={cy(0)} y2={cy(n - off)} stroke={ui.blue} strokeWidth="1.5" strokeDasharray="6 4" />
        <Label x={vx(VREF * 0.72)} y={cy(n * 0.72 - off) - 10} fs={fs - 1} color={ui.blue} anchor="end" halo={ui.paper}>ideal analog value</Label>
        <path d={stairs} fill="none" stroke={ui.ink} strokeWidth="2.5" />
        <Bracket x1={vx(bracketCode * q)} x2={vx((bracketCode + 1) * q)} y={cy(bracketCode) + 16} fs={fs - 1} below color={ui.ink} />
        <Label x={vx((bracketCode + 1) * q) + 6} y={cy(bracketCode) + 32} fs={fs - 1} halo={ui.paper}>{`1 LSB = 5 V / ${n} = ${q} V`}</Label>
        <line x1={vx(vin)} x2={vx(vin)} y1={P.y} y2={E.y + E.h} stroke={ui.accent} strokeWidth="1.2" />
        <line x1={P.x} x2={vx(vin)} y1={cy(code)} y2={cy(code)} stroke={ui.accent} strokeDasharray="3 3" />
        <line x1={P.x} x2={P.x + P.w} y1={P.y + P.h} y2={P.y + P.h} stroke={ui.ink} />
        {[0, 1, 2, 3, 4, 5].map((v) => (
          <text key={v} x={vx(v)} y={P.y + P.h + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v} V</text>
        ))}
        <text x={P.x + P.w} y={P.y + P.h + 32} textAnchor="end" fontSize={fs} fill={ui.ink2}>input voltage</text>

        {/* error plot */}
        {[-1, -0.5, 0, 0.5, 1].map((e) => (
          <g key={e}>
            <line x1={E.x} x2={E.x + E.w} y1={ey(e)} y2={ey(e)} stroke={e === 0 ? ui.ink2 : ui.grid} strokeDasharray={Math.abs(e) === 0.5 ? '4 3' : undefined} />
            <text x={E.x - 8} y={ey(e) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{e > 0 ? `+${e}` : e}</text>
          </g>
        ))}
        <text x={E.x} y={E.y - 8} fontSize={fs} fontWeight="700" fill={ui.ink}>
          Quantisation error <tspan fontWeight="400" fill={ui.ink2}>(in LSB)</tspan>
        </text>
        <path d={saw} fill="none" stroke={ui.ink} strokeWidth="2" />
        <circle cx={vx(vin)} cy={ey(err)} r="5" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        <Label x={vx(vin) + 8} y={ey(err) + (err > 0 ? 14 : -6)} fs={fs - 1} color={ui.accent} halo={ui.paper}>{`${err >= 0 ? '+' : ''}${err.toFixed(2)}`}</Label>

        <DragHandle
          svgRef={svgRef}
          x={vx(vin)}
          y={cy(code)}
          axis="x"
          label="Input voltage"
          valueText={`${vin.toFixed(3)} volts, code ${code}`}
          onDrag={(p) => setVin(Math.round(clamp(vx.invert(p.x), 0, 4.999) * 1000) / 1000)}
          onStep={(dir, big) => setVin(clamp(Math.round((vin + dir * (big ? q : 0.025)) * 1000) / 1000, 0, 4.999))}
        />

        {/* side panel: the code and the 10-bit inset */}
        <g transform={`translate(${sideX} ${sideY})`}>
          <text x="0" y="0" fontSize={fs} fontWeight="700" fill={ui.ink}>Output code</text>
          {Array.from({ length: bits }, (_, i) => {
            const b = (code >> (bits - 1 - i)) & 1;
            return (
              <g key={i}>
                <rect x={i * 36} y="10" width="32" height="34" rx="5" fill={b ? signal.high : '#fffaf0'} stroke={b ? signal.high : signal.low} strokeWidth="2" />
                <text x={i * 36 + 16} y="33" textAnchor="middle" fontSize={fs + 4} fontWeight="800" fill={b ? '#fff' : signal.low} className="fk-num">{b}</text>
              </g>
            );
          })}
          <text x={bits * 36 + 8} y="33" fontSize={fs + 2} fontWeight="800" fill={ui.ink} className="fk-num">= {code}</text>
          <text x="0" y="64" fontSize={fs - 1} fill={ui.ink2}>covers {s0.toFixed(3)} V to {s1.toFixed(3)} V</text>
          <text x="0" y="80" fontSize={fs - 1} fill={ui.ink2}>stands for {codeVoltage(code, VREF, bits, mode).toFixed(3)} V</text>
          {!narrow && (
            <g transform="translate(0 120)">
              <rect x="-10" y="-18" width="180" height="92" rx="8" fill="#fffaf0" stroke={ui.grid} strokeWidth="1.5" />
              <text x="0" y="0" fontSize={fs} fontWeight="700" fill={ui.ink}>Arduino Uno: 10 bits</text>
              <text x="0" y="20" fontSize={fs - 1} fill={ui.ink2}>1024 codes, 0 to 1023</text>
              <text x="0" y="38" fontSize={fs - 1} fill={ui.ink2}>1 LSB = 5 V / 1024</text>
              <text x="0" y="56" fontSize={fs} fontWeight="700" fill={ui.ink} className="fk-num">= 4.883 mV</text>
            </g>
          )}
          {narrow && (
            <text x="0" y="104" fontSize={fs - 1} fill={ui.ink}>Arduino Uno: 10 bits, 1 LSB = 5 V / 1024 = 4.883 mV</text>
          )}
        </g>
      </svg>
    </FigureFrame>
  );
}
