import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { JITTERS, jitterSnrDb, idealSnrDb, enob, combineSnrDb } from './amsModel.js';
import { useParentWidth, fmtHz } from './amsUtil.js';

// Aha: the faster the signal, the more a wobbly sampling clock costs. At 1 GHz, 1 ps of jitter
// leaves a 12-bit converter with about 7 bits: the clock, not the converter, sets the resolution.

const F0 = 10e6;
const F1 = 20e9;
const FREQS = [10e6, 20e6, 50e6, 100e6, 200e6, 500e6, 1e9, 2e9, 5e9, 10e9, 14e9, 20e9];
const fmtJ = (t) => (t >= 1e-12 ? `${t * 1e12} ps` : `${Math.round(t * 1e15)} fs`);

export default function JitterSnr() {
  const svgRef = useRef(null);
  const narrow = useParentWidth(svgRef) < 560;
  const [f, setF] = useState(1e9);
  const [tj, setTj] = useState(1e-12);

  const W = narrow ? 420 : 720;
  const H = narrow ? 340 : 380;
  const fs = narrow ? 15 : 12.5;
  const M = { l: narrow ? 62 : 58, r: narrow ? 12 : 20, t: 18, b: 44 };
  const xs = log10([F0, F1], [M.l, W - M.r]);
  const ys = linear([20, 100], [H - M.b, M.t]);
  const knobF = 50e6;

  const snr = jitterSnrDb(f, tj);
  const with12 = combineSnrDb(snr, idealSnrDb(12));
  const line = (t) => `M${xs(F0)},${ys(Math.min(100, jitterSnrDb(F0, t)))} L${xs(F1)},${ys(Math.max(20, jitterSnrDb(F1, t)))}`;
  const clipId = 'ams-jit-clip';

  const nearestF = (x) => FREQS.reduce((b, o) => (Math.abs(xs(o) - x) < Math.abs(xs(b) - x) ? o : b));
  const nearestJ = (y) => JITTERS.reduce((b, o) => (Math.abs(ys(jitterSnrDb(knobF, o)) - y) < Math.abs(ys(jitterSnrDb(knobF, b)) - y) ? o : b));

  return (
    <FigureFrame
      title="Clock jitter limits what an ADC can resolve"
      kind="interactive"
      hint="Drag the dot along the line to change the signal frequency, and the knob at the left end to pick how much the sampling clock wobbles (jitter)."
      caption="A sampling instant that is off by the jitter turns into a voltage error that grows with the signal's speed, so each jitter line falls 20 dB for every ten times the frequency. Where it drops below a converter's own limit, the clock, not the converter, sets the resolution."
      description={`Signal ${fmtHz(f)}, rms clock jitter ${fmtJ(tj)}. Jitter alone allows ${snr.toFixed(1)} dB, about ${enob(snr).toFixed(1)} effective bits. An ideal 12-bit converter alone allows 74.0 dB; together, ${with12.toFixed(1)} dB or ${enob(with12).toFixed(1)} bits.`}
      controls={
        <>
          <Readout label="Jitter limit" value={`${snr.toFixed(1)} dB`} />
          <Readout label="Effective bits from jitter" value={enob(snr).toFixed(1)} />
          <Readout label="A 12-bit ADC really gets" value={`${enob(with12).toFixed(1)} bits`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Signal-to-noise ratio limited by clock jitter, against signal frequency" style={{ userSelect: 'none' }}>
        <defs>
          <clipPath id={clipId}>
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
          </clipPath>
        </defs>
        {[20, 40, 60, 80, 100].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 6} y={ys(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v} dB</text>
          </g>
        ))}
        {[10e6, 100e6, 1e9, 10e9].map((v) => (
          <text key={v} x={xs(v)} y={H - M.b + 17} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{fmtHz(v)}</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" fontSize={fs} fill={ui.ink}>signal frequency</text>

        {[
          [12, '12-bit ADC, ideal: 74.0 dB'],
          [8, '8-bit ADC, ideal: 49.9 dB'],
        ].map(([b, t]) => (
          <g key={b}>
            <line x1={M.l} x2={W - M.r} y1={ys(idealSnrDb(b))} y2={ys(idealSnrDb(b))} stroke={ui.blue} strokeWidth="1.8" strokeDasharray="8 5" />
            <text x={W - M.r - 4} y={ys(idealSnrDb(b)) - 6} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={ui.blue}>{t}</text>
          </g>
        ))}

        <g clipPath={`url(#${clipId})`}>
          {JITTERS.map((t) => (
            <path key={t} d={line(t)} stroke={t === tj ? ui.accent : ui.ink2} strokeWidth={t === tj ? 3 : 1} opacity={t === tj ? 1 : 0.35} fill="none" />
          ))}
        </g>
        <text x={xs(knobF) + 4} y={ys(jitterSnrDb(knobF, tj)) + 30} fontSize={fs} fontWeight="800" fill={ui.accent} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">{`jitter ${fmtJ(tj)}`}</text>

        <line x1={xs(f)} x2={xs(f)} y1={ys(snr)} y2={H - M.b} stroke={ui.accent} strokeDasharray="3 3" />
        <text x={xs(f) + (f > 3e9 ? -10 : 10)} y={ys(snr) + 24} textAnchor={f > 3e9 ? 'end' : 'start'} fontSize={fs} fontWeight="700" fill={ui.ink} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
          {`${snr.toFixed(1)} dB ≈ ${enob(snr).toFixed(1)} bits`}
        </text>

        <DragHandle
          svgRef={svgRef}
          x={xs(knobF)}
          y={ys(jitterSnrDb(knobF, tj))}
          axis="y"
          label="Clock jitter"
          valueText={`${fmtJ(tj)} rms`}
          onDrag={({ y }) => setTj(nearestJ(y))}
          onStep={(dir) => {
            const i = JITTERS.indexOf(tj) - dir; // up = less jitter
            setTj(JITTERS[Math.min(JITTERS.length - 1, Math.max(0, i))]);
          }}
        >
          <rect x="-9" y="-9" width="18" height="18" rx="4" fill={ui.accent} stroke="#fff" strokeWidth="2" />
        </DragHandle>
        <DragHandle
          svgRef={svgRef}
          x={xs(f)}
          y={ys(snr)}
          axis="x"
          label="Signal frequency"
          valueText={fmtHz(f)}
          onDrag={({ x }) => setF(nearestF(x))}
          onStep={(dir) => {
            const i = FREQS.indexOf(f) + dir;
            setF(FREQS[Math.min(FREQS.length - 1, Math.max(0, i))]);
          }}
        />
      </svg>
    </FigureFrame>
  );
}
