import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { farads } from '../electronics/format.js';
import { charge } from './capModel.js';

// Aha: a capacitor holds charge in proportion to the voltage across it, Q = C × V. C is how much
// charge it holds per volt, so a bigger capacitor holds more at the same voltage.

const SIZES = [1e-6, 4.7e-6, 10e-6];
const PLATE = { 1e-6: 56, 4.7e-6: 96, 10e-6: 132 }; // drawn wider for more capacitance (not to scale)
const PER_SIGN = 5e-6; // one + and one − on the plates for every 5 µC
const W = 560;
const H = 360;
const P = { l: 262, r: 520, t: 44, b: 290 };
const xv = linear([0, 5], [P.l, P.r]);
const yq = linear([0, 50e-6], [P.b, P.t]);
const CX = 112;
const uC = (q) => `${Number((q * 1e6).toPrecision(3))} µC`;

export default function CapacitorStoresCharge() {
  const svgRef = useRef(null);
  const [c, setC] = useState(10e-6);
  const [v, setV] = useState(3);
  const q = charge(c, v);
  const signs = Math.round(q / PER_SIGN);
  const pw = PLATE[c];
  const next = () => setC((old) => SIZES[(SIZES.indexOf(old) + 1) % SIZES.length]);
  const clampV = (x) => Math.min(5, Math.max(0, Math.round(x * 4) / 4));
  const keyClick = (fn) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };

  return (
    <FigureFrame
      title="A capacitor stores charge: Q = C × V"
      kind="interactive"
      hint="Drag the orange dot to change the voltage. Click the capacitor to change its size."
      caption="Charge Q, in coulombs, is C × V: the voltage across the capacitor times its capacitance. Double the voltage and the charge doubles. A bigger capacitor (bigger C) holds more charge at the same voltage."
      illustrative="each + and − on the plates stands for 5 µC, and the plate widths are drawn only to show that more capacitance means bigger plates."
      description={`A ${farads(c)} capacitor drawn as two plates with an insulator between, at ${v} V. It holds Q = C × V = ${farads(c)} × ${v} V = ${uC(q)}: positive charge on the top plate, an equal negative charge on the bottom. Beside it, charge against voltage for 1 µF, 4.7 µF and 10 µF: three straight lines from zero, reaching 5 µC, 23.5 µC and 50 µC at 5 V.`}
      controls={
        <>
          <Readout label="Voltage V" value={`${v} V`} />
          <Readout label="Capacitance C" value={farads(c)} />
          <Readout label="Charge Q = C × V" value={uC(q)} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A capacitor's charge against its voltage">
        {/* the capacitor: clickable to change its size */}
        <g role="button" tabIndex={0} aria-label={`Capacitor, ${farads(c)}. Press to change its size.`} onClick={next} onKeyDown={keyClick(next)} style={{ cursor: 'pointer' }} className="fk-drag">
          <rect x={CX - 82} y={64} width={164} height={232} rx="12" fill={ui.accent} opacity="0.08" />
          <line x1={CX} y1={76} x2={CX} y2={150} stroke={ui.ink} strokeWidth="2.2" />
          <line x1={CX} y1={186} x2={CX} y2={262} stroke={ui.ink} strokeWidth="2.2" />
          <rect x={CX - pw / 2} y={150} width={pw} height={7} rx="2" fill={ui.ink} />
          <rect x={CX - pw / 2} y={157} width={pw} height={22} fill={ui.grid} opacity="0.9" />
          <rect x={CX - pw / 2} y={179} width={pw} height={7} rx="2" fill={ui.ink} />
          {Array.from({ length: signs }, (_, k) => {
            const sx = CX - pw / 2 + ((k + 0.5) * pw) / signs;
            return (
              <g key={k}>
                <text x={sx} y={144} fontSize="14" fontWeight="800" fill={ui.accent} textAnchor="middle">+</text>
                <text x={sx} y={202} fontSize="15" fontWeight="800" fill={ui.blue} textAnchor="middle">−</text>
              </g>
            );
          })}
          <circle className="fk-drag__focus" cx={CX} cy={168} r="76" fill="none" stroke={ui.accent} strokeWidth="2" />
        </g>
        <Label x={CX} y={52} anchor="middle" size={14} color={ui.ink} weight={700}>{v} V across it</Label>
        <Label x={CX} y={282} anchor="middle" size={14} color={ui.ink} weight={700}>C = {farads(c)}</Label>
        <Label x={CX} y={316} anchor="middle" size={12} color={ui.ink2}>insulator between the plates</Label>
        <Label x={CX} y={336} anchor="middle" size={12} color={ui.accent}>click to change the size</Label>

        {/* charge against voltage */}
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <g key={`v${k}`}>
            <line x1={xv(k)} x2={xv(k)} y1={P.t} y2={P.b} stroke={ui.grid} />
            <Label x={xv(k)} y={P.b + 18} anchor="middle" size={11}>{k} V</Label>
          </g>
        ))}
        {[0, 10, 20, 30, 40, 50].map((k) => (
          <g key={`q${k}`}>
            <line x1={P.l} x2={P.r} y1={yq(k * 1e-6)} y2={yq(k * 1e-6)} stroke={ui.grid} />
            <Label x={P.l - 6} y={yq(k * 1e-6) + 4} anchor="end" size={11}>{k} µC</Label>
          </g>
        ))}
        <Label x={P.l} y={P.t - 16} size={12} color={ui.ink} weight={700}>charge stored</Label>
        <Label x={(P.l + P.r) / 2} y={P.b + 40} anchor="middle" size={12}>voltage across the capacitor</Label>
        {SIZES.map((s) => {
          const on = s === c;
          const endV = Math.min(5, 50e-6 / s);
          return (
            <g key={s} role="button" tabIndex={0} aria-label={`Choose ${farads(s)}`} onClick={() => setC(s)} onKeyDown={keyClick(() => setC(s))} style={{ cursor: 'pointer' }}>
              <line x1={xv(0)} y1={yq(0)} x2={xv(endV)} y2={yq(charge(s, endV))} stroke={on ? ui.accent : ui.ink2} strokeOpacity={on ? 1 : 0.4} strokeWidth={on ? 3 : 2} />
              <Label x={xv(endV) - 4} y={yq(charge(s, endV)) - 8} anchor="end" size={12} color={on ? ui.accent : ui.ink2} weight={on ? 700 : 400}>{farads(s)}</Label>
            </g>
          );
        })}
        <line x1={xv(v)} x2={xv(v)} y1={yq(q)} y2={P.b} stroke={ui.accent} strokeDasharray="3 3" />
        <line x1={P.l} x2={xv(v)} y1={yq(q)} y2={yq(q)} stroke={ui.accent} strokeDasharray="3 3" />
        <DragHandle
          svgRef={svgRef}
          x={xv(v)}
          y={yq(q)}
          axis="x"
          label="Voltage across the capacitor"
          valueText={`${v} volts, ${uC(q)}`}
          onDrag={({ x }) => setV(clampV(xv.invert(x)))}
          onStep={(dir, big) => setV((old) => clampV(old + dir * (big ? 1 : 0.25)))}
        />
        <Label x={xv(v) + (v < 1 ? 14 : -14)} y={Math.max(P.t + 14, yq(q) - 12)} anchor={v < 1 ? 'start' : 'end'} size={12} color={ui.accent} weight={700}>
          Q = {uC(q)}
        </Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
