import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Capacitor, Ground, Dot, ValueKnob, Label, SchematicSvg, SplitStage } from '../electronics/schematic.jsx';
import { ohms, farads } from '../electronics/format.js';
import { cutoff, highPassGain, highPassPhase, lowPassGain, lowPassPhase, toDb } from './capModel.js';

// Aha: the same R and C pass slow signals and shrink fast ones (low-pass), or the reverse when you
// swap them (high-pass). At the cutoff fc = 1 / (2π R C) the output is 0.707 of the input (−3 dB);
// far past it, every ten times in frequency costs another ten times in amplitude (−20 dB per decade).

const R = 1600; // the chapter's example: 1.6 kΩ and 100 nF, fc = 995 Hz
const F_MIN = 10;
const F_MAX = 1e5;
const WL = 340;
const WR = 412;
const H = 400;
const P = { l: 52, r: 380, t: 40, b: 330 };
const xf = log10([F_MIN, F_MAX], [P.l, P.r]);
const yd = linear([0, -45], [P.t, P.b]);
const hz = (f) => (f >= 1e3 ? `${Number((f / 1e3).toPrecision(3))} kHz` : `${Number(f.toPrecision(3))} Hz`);

export default function RcFilterBode() {
  const leftRef = useRef(null);
  const plotRef = useRef(null);
  const [high, setHigh] = useState(false);
  const [c, setC] = useState(100e-9);
  const [f, setF] = useState(1e4);
  const fc = cutoff(R, c);
  const gainOf = (ff, hp = high) => (hp ? highPassGain(ff, fc) : lowPassGain(ff, fc));
  const phaseOf = (ff) => (high ? highPassPhase(ff, fc) : lowPassPhase(ff, fc));
  const g = gainOf(f);
  const db = toDb(g);
  const ph = phaseOf(f);
  const curve = (hp) => {
    const pts = [];
    for (let e = 1; e <= 5.0001; e += 0.02) {
      const ff = 10 ** e;
      pts.push(`${xf(ff).toFixed(1)},${yd(Math.max(-45, toDb(gainOf(ff, hp)))).toFixed(1)}`);
    }
    return pts.join(' ');
  };
  const flip = () => setHigh((h) => !h);

  // sine panel: two cycles of input and output, output scaled by the gain and shifted by the phase
  const SX0 = 30;
  const SX1 = 320;
  const SY = 312;
  const SA = 52;
  const sine = (amp, phaseDeg) => {
    const pts = [];
    for (let k = 0; k <= 160; k++) {
      const th = (k / 160) * 4 * Math.PI;
      pts.push(`${(SX0 + (k / 160) * (SX1 - SX0)).toFixed(1)},${(SY - SA * amp * Math.sin(th + (phaseDeg * Math.PI) / 180)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const series = high ? 'C' : 'R';
  const tag = high ? 'High-pass' : 'Low-pass';
  const fcIn = fc >= F_MIN && fc <= F_MAX;

  return (
    <FigureFrame
      title="An RC pair as a filter"
      kind="interactive"
      hint="Drag the orange dot along the curve to change the frequency. Click the circuit to swap R and C."
      caption={`${tag}: at the cut-off fc = 1 / (2π R C) = ${hz(fc)} the output is 70.7 % of the input voltage (−3 dB). Far ${high ? 'below' : 'above'} it, each ten times ${high ? 'lower' : 'higher'} in frequency cuts the output ten times (20 dB per decade). A first-order filter is gentle.`}
      description={`${tag} filter, R = ${ohms(R)}, C = ${farads(c)}, cut-off ${hz(fc)}. At ${hz(f)} the output is ${g.toFixed(3)} of the input (${db.toFixed(2)} dB) and ${ph < 0 ? 'lags' : 'leads'} by ${Math.abs(ph).toFixed(1)} degrees.`}
      controls={
        <>
          <Readout label="Cut-off fc" value={hz(fc)} />
          <Readout label="Frequency" value={hz(f)} />
          <Readout label="Output / input" value={`${(g * 100).toFixed(1)} % (${db.toFixed(1)} dB)`} />
          <Readout label="Shift (phase)" value={`${ph.toFixed(1)}°`} />
        </>
      }
    >
      <SplitStage>
        <SchematicSvg svgRef={leftRef} width={WL} height={H} inSplit label={`${tag} RC filter and its input and output waves`}>
          <g
            role="button"
            tabIndex={0}
            aria-label={`${tag} filter. Press to swap R and C.`}
            onClick={flip}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                flip();
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect x={10} y={22} width={WL - 20} height={180} rx="12" fill={ui.accent} opacity="0.07" />
            <circle cx={36} cy={70} r="5" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
            <Label x={36} y={52} anchor="middle" size={13} color={ui.ink} weight={700}>in</Label>
            <Wire pts={[[41, 70], [70, 70]]} />
            {series === 'R' ? <Resistor x1={70} y1={70} x2={170} y2={70} body={56} /> : <Capacitor x1={70} y1={70} x2={170} y2={70} plate={30} />}
            <Wire pts={[[170, 70], [262, 70]]} />
            <circle cx={267} cy={70} r="5" fill={ui.paper} stroke={ui.accent} strokeWidth="2.4" />
            <Label x={267} y={52} anchor="middle" size={13} color={ui.accent} weight={700}>out</Label>
            <Dot x={210} y={70} />
            {series === 'R' ? <Capacitor x1={210} y1={70} x2={210} y2={160} plate={30} /> : <Resistor x1={210} y1={70} x2={210} y2={160} body={52} />}
            <Ground x={210} y={160} />
            <Label x={120} y={104} anchor="middle" size={13} color={ui.ink} weight={700}>{series === 'R' ? ohms(R) : farads(c)}</Label>
            <Label x={232} y={122} size={13} color={ui.ink} weight={700}>{series === 'R' ? farads(c) : ohms(R)}</Label>
            <Label x={WL / 2} y={192} anchor="middle" size={12} color={ui.accent}>{tag}. Click to swap R and C.</Label>
          </g>
          <ValueKnob
            svgRef={leftRef}
            x={series === 'R' ? 262 : 120}
            y={series === 'R' ? 146 : 128}
            axis="x"
            length={series === 'R' ? 64 : 80}
            value={c}
            min={10e-9}
            max={1e-6}
            onChange={setC}
            label="Capacitance C"
            valueText={`${farads(c)}, cut-off ${hz(fc)}`}
          />

          <Label x={SX0} y={236} size={12} color={ui.ink} weight={700}>at {hz(f)}:</Label>
          <Label x={SX0 + 82} y={236} size={12} color={ui.ink2}>in (dashed)</Label>
          <Label x={SX0 + 170} y={236} size={12} color={ui.accent} weight={700}>out × {g.toFixed(2)}</Label>
          <line x1={SX0} x2={SX1} y1={SY} y2={SY} stroke={ui.grid} />
          <polyline points={sine(1, 0)} fill="none" stroke={ui.ink2} strokeWidth="1.8" strokeDasharray="5 4" />
          <polyline points={sine(g, ph)} fill="none" stroke={ui.accent} strokeWidth="3" />
        </SchematicSvg>

        <SchematicSvg svgRef={plotRef} width={WR} height={H} inSplit label="Gain in decibels against frequency">
          {[0, -10, -20, -30, -40].map((d) => (
            <g key={d}>
              <line x1={P.l} x2={P.r} y1={yd(d)} y2={yd(d)} stroke={ui.grid} />
              <Label x={P.l - 6} y={yd(d) + 4} anchor="end" size={11}>{d} dB</Label>
            </g>
          ))}
          {[10, 100, 1e3, 1e4, 1e5].map((ff) => (
            <g key={ff}>
              <line x1={xf(ff)} x2={xf(ff)} y1={P.t} y2={P.b} stroke={ui.grid} />
              <Label x={xf(ff)} y={P.b + 18} anchor="middle" size={11}>{hz(ff)}</Label>
            </g>
          ))}
          <Label x={(P.l + P.r) / 2} y={P.b + 40} anchor="middle" size={12}>frequency (each grid step is ten times)</Label>
          <Label x={P.l} y={P.t - 14} size={12} color={ui.ink} weight={700}>output / input, in dB</Label>

          <polyline points={curve(!high)} fill="none" stroke={ui.ink2} strokeWidth="1.6" strokeOpacity="0.35" strokeDasharray="3 4" />
          <polyline points={curve(high)} fill="none" stroke={ui.ink} strokeWidth="2.6" />
          {fcIn && (
            <g>
              <line x1={xf(fc)} x2={xf(fc)} y1={yd(-3.01)} y2={P.b} stroke={ui.ok} strokeDasharray="4 3" />
              <circle cx={xf(fc)} cy={yd(-3.01)} r="5" fill={ui.ok} />
              <Label x={xf(fc) + (high ? -8 : 8)} y={yd(-3.01) + (high ? 22 : -10)} anchor={high ? 'end' : 'start'} size={12} color={ui.ok} weight={700}>−3 dB at fc</Label>
            </g>
          )}
          {(() => {
            const fl = high ? fc / 6 : fc * 6;
            if (fl < F_MIN || fl > F_MAX) return null;
            return (
              <Label x={xf(fl) + (high ? -10 : 10)} y={yd(toDb(gainOf(fl)))} anchor={high ? 'end' : 'start'} size={11.5} color={ui.ink2}>
                {high ? '+20 dB per decade' : '−20 dB per decade'}
              </Label>
            );
          })()}
          <line x1={xf(f)} x2={xf(f)} y1={yd(Math.max(-45, db))} y2={P.b} stroke={ui.accent} strokeDasharray="3 3" />
          <DragHandle
            svgRef={plotRef}
            x={xf(f)}
            y={yd(Math.max(-45, db))}
            axis="x"
            label="Signal frequency"
            valueText={`${hz(f)}, ${db.toFixed(1)} dB`}
            onDrag={({ x }) => setF(Math.min(F_MAX, Math.max(F_MIN, Number(xf.invert(x).toPrecision(2)))))}
            onStep={(dir, big) => setF((v) => Math.min(F_MAX, Math.max(F_MIN, Number((v * 10 ** (dir * (big ? 1 : 0.1))).toPrecision(2)))))}
          />
          <Label x={xf(f) + (f > 3000 ? -14 : 14)} y={yd(Math.max(-45, db)) + (db < -30 ? -14 : 24)} anchor={f > 3000 ? 'end' : 'start'} size={12} color={ui.accent} weight={700}>
            {db.toFixed(1)} dB
          </Label>
        </SchematicSvg>
      </SplitStage>
    </FigureFrame>
  );
}
