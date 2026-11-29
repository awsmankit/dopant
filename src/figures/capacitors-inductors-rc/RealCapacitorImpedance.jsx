import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Capacitor, Inductor, ValueKnob, Label, SchematicSvg } from '../electronics/schematic.jsx';
import { farads } from '../electronics/format.js';
import { idealCapImpedance, idealInductorImpedance, realCapImpedance, selfResonance } from './capModel.js';

// Aha: a real capacitor is a capacitor only below its self-resonant frequency. Above it, the part's
// own inductance (ESL) takes over and the impedance rises again, whatever the capacitance. A bigger
// capacitor moves the left side down but leaves the right side where it was.

const ESR = 0.01; // illustrative 10 mΩ
const F_MIN = 1e4;
const F_MAX = 1e9;
const Z_MIN = 1e-3;
const Z_MAX = 1e4;
const WL = 250;
const WR = 440;
const H = 400;
const P = { l: 58, r: 420, t: 40, b: 330 };
const xf = log10([F_MIN, F_MAX], [P.l, P.r]);
const yz = log10([Z_MIN, Z_MAX], [P.b, P.t]);
const C_OPTIONS = [1e-9, 10e-9, 100e-9, 1e-6, 10e-6, 100e-6];
const L_OPTIONS = [0.22e-9, 0.47e-9, 1e-9, 2.2e-9, 4.7e-9];

const hz = (f) => (f >= 1e9 ? `${Number((f / 1e9).toPrecision(3))} GHz` : f >= 1e6 ? `${Number((f / 1e6).toPrecision(3))} MHz` : `${Number((f / 1e3).toPrecision(3))} kHz`);
const zfmt = (z) => (z >= 1e3 ? `${Number((z / 1e3).toPrecision(3))} kΩ` : z >= 1 ? `${Number(z.toPrecision(3))} Ω` : `${Number((z * 1e3).toPrecision(3))} mΩ`);
const nh = (l) => `${Number((l * 1e9).toPrecision(2))} nH`;
const clampZ = (z) => Math.min(Z_MAX, Math.max(Z_MIN, z));

export default function RealCapacitorImpedance() {
  const leftRef = useRef(null);
  const plotRef = useRef(null);
  const [c, setC] = useState(100e-9);
  const [esl, setEsl] = useState(1e-9);
  const [f, setF] = useState(1e8);
  const part = { c, esr: ESR, esl };
  const srf = selfResonance(c, esl);
  const z = realCapImpedance(f, part);
  const acts = f < srf * 0.8 ? 'a capacitor' : f > srf * 1.25 ? 'an inductor' : 'a resistor (the ESR)';
  const line = (fn) => {
    const pts = [];
    for (let e = 4; e <= 9.0001; e += 0.02) {
      const ff = 10 ** e;
      const zz = fn(ff);
      if (zz >= Z_MIN && zz <= Z_MAX) pts.push(`${xf(ff).toFixed(1)},${yz(zz).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <FigureFrame
      title="A real capacitor turns into an inductor"
      kind="interactive"
      hint="Drag the knobs on C and ESL, then drag the orange dot along the curve to read the impedance."
      caption={`Below its self-resonant frequency (here ${hz(srf)}) the part acts as a capacitor; above it, its own inductance takes over. A bigger C lowers the left side only: at high frequency a bigger capacitor is not a better one.`}
      illustrative="ESR is fixed at 10 mΩ and ESL is a free choice; real values depend on the part and how it is mounted, so read its datasheet."
      description={`A real capacitor modelled as C = ${farads(c)} in series with ESR = 10 mΩ and ESL = ${nh(esl)}. Impedance against frequency from 10 kHz to 1 GHz on log axes: it falls like an ideal capacitor, bottoms out at the ESR at the self-resonant frequency ${hz(srf)}, then rises like an ideal inductor. At ${hz(f)} the impedance is ${zfmt(z)} and the part acts as ${acts}.`}
      controls={
        <>
          <Readout label="Self-resonance" value={hz(srf)} />
          <Readout label="Frequency" value={hz(f)} />
          <Readout label="Impedance |Z|" value={zfmt(z)} />
          <Readout label="Acts as" value={acts} />
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ flex: '1 1 240px', maxWidth: 290 }}>
        <SchematicSvg svgRef={leftRef} width={WL} height={H} label="A real capacitor: C, ESR and ESL in series">
          <rect x={34} y={40} width={134} height={312} rx="14" fill="none" stroke={ui.ink2} strokeDasharray="5 4" />
          <Label x={101} y={26} anchor="middle" size={14} color={ui.ink2}>one real part</Label>
          <Wire pts={[[70, 40], [70, 60]]} />
          <circle cx={70} cy={40} r="4" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
          <circle cx={70} cy={352} r="4" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
          <Capacitor x1={70} y1={60} x2={70} y2={130} plate={34} />
          <Wire pts={[[70, 130], [70, 160]]} />
          <Resistor x1={70} y1={160} x2={70} y2={240} body={46} />
          <Wire pts={[[70, 240], [70, 260]]} />
          <Inductor x1={70} y1={260} x2={70} y2={340} body={56} />
          <Wire pts={[[70, 340], [70, 348]]} />
          <Label x={90} y={90} size={15} color={ui.ink} weight={700}>C</Label>
          <Label x={90} y={106} size={14} color={ui.ink}>{farads(c)}</Label>
          <Label x={90} y={198} size={15} color={ui.ink} weight={700}>ESR</Label>
          <Label x={90} y={214} size={14} color={ui.ink}>10 mΩ</Label>
          <Label x={90} y={296} size={15} color={ui.blue} weight={700}>ESL</Label>
          <Label x={90} y={312} size={14} color={ui.blue}>{nh(esl)}</Label>
          <ValueKnob svgRef={leftRef} x={200} y={95} length={110} value={c} options={C_OPTIONS} onChange={setC} label="Capacitance C" valueText={`${farads(c)}, self-resonance ${hz(srf)}`} />
          <ValueKnob svgRef={leftRef} x={200} y={300} length={90} value={esl} options={L_OPTIONS} onChange={setEsl} label="Series inductance ESL" valueText={`${nh(esl)}, self-resonance ${hz(srf)}`} color={ui.blue} />
        </SchematicSvg>
        </div>
        <div style={{ flex: '2 1 330px', minWidth: 0 }}>
        <SchematicSvg svgRef={plotRef} width={WR} height={H} label="Impedance against frequency">
          {[1e-3, 1e-2, 0.1, 1, 10, 100, 1e3, 1e4].map((v) => (
            <g key={v}>
              <line x1={P.l} x2={P.r} y1={yz(v)} y2={yz(v)} stroke={ui.grid} />
              <Label x={P.l - 6} y={yz(v) + 4} anchor="end" size={10.5}>{zfmt(v)}</Label>
            </g>
          ))}
          {[1e4, 1e5, 1e6, 1e7, 1e8, 1e9].map((v) => (
            <g key={v}>
              <line x1={xf(v)} x2={xf(v)} y1={P.t} y2={P.b} stroke={ui.grid} />
              <Label x={xf(v)} y={P.b + 18} anchor="middle" size={10.5}>{hz(v)}</Label>
            </g>
          ))}
          <Label x={(P.l + P.r) / 2} y={P.b + 40} anchor="middle" size={12}>frequency</Label>
          <Label x={P.l} y={P.t - 14} size={12} color={ui.ink} weight={700}>impedance |Z| (lower = better bypass)</Label>

          <polyline points={line((ff) => idealCapImpedance(ff, c))} fill="none" stroke={ui.ink2} strokeWidth="1.6" strokeDasharray="4 4" strokeOpacity="0.6" />
          <polyline points={line((ff) => idealInductorImpedance(ff, esl))} fill="none" stroke={ui.blue} strokeWidth="1.6" strokeDasharray="4 4" strokeOpacity="0.6" />
          <polyline points={line((ff) => realCapImpedance(ff, part))} fill="none" stroke={ui.ink} strokeWidth="2.8" strokeLinejoin="round" />

          {srf >= F_MIN && srf <= F_MAX && (
            <g>
              <line x1={xf(srf)} x2={xf(srf)} y1={P.t} y2={P.b} stroke={ui.ok} strokeDasharray="4 3" />
              <Label x={xf(srf)} y={P.t + 14} anchor="middle" size={11.5} color={ui.ok} weight={700}>self-resonance</Label>
              <Label x={Math.max(P.l + 4, xf(srf) - 8)} y={P.b - 10} anchor="end" size={11} color={ui.ink}>capacitor</Label>
              <Label x={Math.min(P.r - 4, xf(srf) + 8)} y={P.b - 10} size={11} color={ui.blue}>inductor</Label>
            </g>
          )}

          <DragHandle
            svgRef={plotRef}
            x={xf(f)}
            y={yz(clampZ(z))}
            axis="x"
            label="Frequency probe"
            valueText={`${hz(f)}, ${zfmt(z)}, acts as ${acts}`}
            onDrag={({ x }) => setF(Math.min(F_MAX, Math.max(F_MIN, Number(xf.invert(x).toPrecision(2)))))}
            onStep={(dir, big) => setF((v) => Math.min(F_MAX, Math.max(F_MIN, Number((v * 10 ** (dir * (big ? 1 : 0.1))).toPrecision(2)))))}
          />
          <Label x={xf(f) + (f > 1e7 ? -14 : 14)} y={yz(clampZ(z)) - 12} anchor={f > 1e7 ? 'end' : 'start'} size={12} color={ui.accent} weight={700}>
            {zfmt(z)}
          </Label>
        </SchematicSvg>
        </div>
      </div>
    </FigureFrame>
  );
}
