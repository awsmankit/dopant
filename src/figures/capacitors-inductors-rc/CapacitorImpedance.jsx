import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { farads, ohms } from '../electronics/format.js';
import { cutoff, idealCapImpedance, lowPassGain } from './capModel.js';

// Aha: a resistor has the same ohms at every frequency, but a capacitor's impedance falls as the
// frequency rises: ten times the frequency, a tenth of the ohms. Where the two lines cross, the
// capacitor's impedance equals R, and that frequency is the RC pair's cut-off, 1 / (2π R C).

const R = 1600;
const F_MIN = 10;
const F_MAX = 1e5;
const Z_MIN = 1;
const Z_MAX = 1e7;
const W = 560;
const H = 420;
const P = { l: 70, r: 470, t: 64, b: 360 };
const xf = log10([F_MIN, F_MAX], [P.l, P.r]);
const yz = log10([Z_MIN, Z_MAX], [P.b, P.t]);
const SIZES = [10e-9, 100e-9, 1e-6];
const hz = (f) => (f >= 1e3 ? `${Number((f / 1e3).toPrecision(3))} kHz` : `${Number(f.toPrecision(3))} Hz`);
const zfmt = (z) => (z >= 1e6 ? `${Number((z / 1e6).toPrecision(3))} MΩ` : ohms(z));

export default function CapacitorImpedance() {
  const svgRef = useRef(null);
  const [c, setC] = useState(100e-9);
  const [f, setF] = useState(100);
  const z = idealCapImpedance(f, c);
  const fc = cutoff(R, c);
  const out = lowPassGain(f, fc);
  const clampF = (x) => Math.min(F_MAX, Math.max(F_MIN, Number(x.toPrecision(2))));
  const line = (cc) => `M${xf(F_MIN)},${yz(idealCapImpedance(F_MIN, cc))} L${xf(F_MAX)},${yz(idealCapImpedance(F_MAX, cc))}`;
  const keyClick = (fn) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
  const compare = z > R * 1.15 ? 'more than R' : z < R / 1.15 ? 'less than R' : 'about equal to R';

  return (
    <FigureFrame
      title="A capacitor's impedance falls as the frequency rises"
      kind="interactive"
      hint="Drag the orange dot along the capacitor's line. Click a capacitor size to change it."
      caption={`A resistor's ohms stay the same at every frequency. A capacitor's impedance, 1 / (2π f C), falls ten times for every ten times in frequency. The lines cross where the capacitor's impedance equals R: for ${ohms(R)} and ${farads(c)} that is at ${hz(fc)}, the cut-off of the filter in the next drawing.`}
      description={`Log-log plot of impedance (1 Ω to 10 MΩ) against frequency (10 Hz to 100 kHz). A flat line for a ${ohms(R)} resistor and a falling straight line for a ${farads(c)} capacitor; they cross at ${hz(fc)}. At ${hz(f)} the capacitor's impedance is ${zfmt(z)}, ${compare}, and a low-pass filter made of the two lets ${(out * 100).toFixed(1)} % of the signal voltage through.`}
      controls={
        <>
          <Readout label="Frequency f" value={hz(f)} />
          <Readout label={`Capacitor ${farads(c)}`} value={zfmt(z)} />
          <Readout label="Resistor" value={ohms(R)} />
          <Readout label="Low-pass output" value={`${(out * 100).toFixed(1)} %`} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Impedance of a capacitor and a resistor against frequency">
        {[1, 10, 100, 1e3, 1e4, 1e5, 1e6, 1e7].map((zz) => (
          <g key={zz}>
            <line x1={P.l} x2={P.r} y1={yz(zz)} y2={yz(zz)} stroke={ui.grid} />
            <Label x={P.l - 6} y={yz(zz) + 4} anchor="end" size={11}>{zfmt(zz)}</Label>
          </g>
        ))}
        {[10, 100, 1e3, 1e4, 1e5].map((ff) => (
          <g key={ff}>
            <line x1={xf(ff)} x2={xf(ff)} y1={P.t} y2={P.b} stroke={ui.grid} />
            <Label x={xf(ff)} y={P.b + 18} anchor="middle" size={11}>{hz(ff)}</Label>
          </g>
        ))}
        <Label x={(P.l + P.r) / 2} y={P.b + 40} anchor="middle" size={12}>frequency (each grid step is ten times)</Label>
        <Label x={P.l} y={P.t - 12} size={12} color={ui.ink} weight={700}>impedance, in ohms (each step ten times)</Label>

        {/* capacitor size choices */}
        {SIZES.map((s, k) => {
          const on = s === c;
          return (
            <g key={s} role="button" tabIndex={0} aria-label={`Choose ${farads(s)}`} aria-pressed={on} onClick={() => setC(s)} onKeyDown={keyClick(() => setC(s))} style={{ cursor: 'pointer' }}>
              <rect x={P.r + 12} y={P.t + 6 + k * 34} width={70} height={26} rx="13" fill={on ? ui.accent : ui.paper} stroke={ui.accent} strokeWidth="1.6" />
              <text x={P.r + 47} y={P.t + 24 + k * 34} textAnchor="middle" fontSize="13" fill={on ? '#fff' : ui.accent} fontWeight="700">{farads(s)}</text>
            </g>
          );
        })}
        <Label x={P.r + 47} y={P.t + 124} anchor="middle" size={11} color={ui.ink2}>click a size</Label>

        {/* resistor: flat */}
        <line x1={P.l} x2={P.r} y1={yz(R)} y2={yz(R)} stroke={ui.blue} strokeWidth="2.4" />
        <Label x={P.r - 4} y={yz(R) - 8} anchor="end" size={12} color={ui.blue} weight={700}>resistor {ohms(R)}</Label>

        {/* capacitor: falling */}
        {SIZES.filter((s) => s !== c).map((s) => (
          <path key={s} d={line(s)} stroke={ui.ink2} strokeOpacity="0.25" strokeWidth="1.6" fill="none" />
        ))}
        <path d={line(c)} stroke={ui.ink} strokeWidth="2.8" fill="none" />
        <Label x={xf(F_MIN) + 8} y={yz(idealCapImpedance(F_MIN, c)) + 20} size={12} color={ui.ink} weight={700}>capacitor {farads(c)}</Label>

        {/* the crossing: the cut-off */}
        <line x1={xf(fc)} x2={xf(fc)} y1={yz(R)} y2={P.b} stroke={ui.ok} strokeDasharray="4 3" />
        <circle cx={xf(fc)} cy={yz(R)} r="5.5" fill={ui.ok} />
        <Label x={xf(fc) + (fc > 300 ? -8 : 8)} y={yz(R) + (fc > 300 ? 22 : -10)} anchor={fc > 300 ? 'end' : 'start'} size={12} color={ui.ok} weight={700}>equal at {hz(fc)}</Label>

        <Label x={P.l + 10} y={P.t + 16} size={11.5} color={ui.ink2}>slow signals: C blocks (many ohms)</Label>
        <Label x={P.r - 8} y={P.b - 10} anchor="end" size={11.5} color={ui.ink2}>fast signals: C lets them through</Label>

        <DragHandle
          svgRef={svgRef}
          x={xf(f)}
          y={yz(z)}
          axis="x"
          label="Signal frequency"
          valueText={`${hz(f)}, capacitor ${zfmt(z)}`}
          onDrag={({ x }) => setF(clampF(xf.invert(x)))}
          onStep={(dir, big) => setF((old) => clampF(old * 10 ** (dir * (big ? 1 : 0.1))))}
        />
        <Label x={xf(f) + (f > 3000 ? -14 : 14)} y={yz(z) + (f > 3000 ? -12 : -10)} anchor={f > 3000 ? 'end' : 'start'} size={12} color={ui.accent} weight={700}>
          {zfmt(z)} at {hz(f)}
        </Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
