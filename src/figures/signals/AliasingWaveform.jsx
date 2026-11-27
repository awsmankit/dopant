import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, si } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { ScopeScreen, Trace, Bracket, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, sample, clamp, perDiv } from './scopeModel.js';
import { UNO_FS, SIGNAL_F, nyquist, aliasFrequency, reconstruct, samplesOf } from './aliasModel.js';

const FS_MIN = 3e3;
const FS_MAX = 30e3;
const F_AXIS = 30e3;
const RED = ui.bad;
const hz = (f) => si(Math.round(f), 'Hz', 4);

export default function AliasingWaveform() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [fs, setFs] = useState(UNO_FS);
  const [f, setF] = useState(SIGNAL_F);

  const W = narrow ? 420 : 780;
  const fs12 = narrow ? 13 : 12;
  const L = scopeLayout({ x: narrow ? 30 : 44, y: 24, w: narrow ? 380 : 712, h: narrow ? 190 : 210, divX: 10, divY: 6, tDiv: 0.4e-3, vDiv: 0.5 });
  const spec = { x: L.x, y: L.y + L.h + 92, w: L.w, h: 66 };
  const fx = linear([0, F_AXIS], [spec.x, spec.x + spec.w]);
  const H = spec.y + spec.h + 40;

  const fa = aliasFrequency(f, fs);
  const ny = nyquist(fs);
  const aliased = f > ny;
  const truePts = sample((t) => Math.sin(2 * Math.PI * f * t), L.t0, L.t1, 3000);
  const aliasPts = sample((t) => reconstruct(t, f, fs), L.t0, L.t1, 800);
  const dots = samplesOf(f, fs, L.t0, L.t1);
  const t10 = 10 / fs;

  return (
    <FigureFrame
      title="A fast signal sampled too slowly turns into a slow one"
      kind="interactive"
      hint="Drag the orange sample dot to change the sample rate, and watch the red curve the samples trace."
      caption="The Uno's ADC samples about 9615 times a second, so it can only follow tones below 4808 Hz. A 10 kHz tone gives samples that trace a 385 Hz sine, and nothing in the numbers says it was ever fast. Only a filter before the ADC prevents it."
      description={`Top: ${hz(f)} sine over 0 to 4 ms, sampled at ${hz(fs)} (one sample every ${si(1 / fs, 's', 3)}). The samples trace a ${hz(fa)} sine${aliased ? ', a false alias' : ', the true signal'}. Bottom: frequency axis 0 to 30 kHz with the signal at ${hz(f)}, the Nyquist frequency at ${hz(ny)} and the apparent frequency at ${hz(fa)}.`}
      controls={
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <Button onClick={() => { setFs(UNO_FS); setF(SIGNAL_F); }}>Uno, 10 kHz tone</Button>
            <Button onClick={() => { setFs(UNO_FS); setF(6e3); }}>Uno, 6 kHz tone</Button>
            <Button onClick={() => setFs(25e3)}>Sample at 25 kHz</Button>
          </div>
          <Readout label="Sample rate" value={hz(fs)} />
          <Readout label="Nyquist (half of it)" value={hz(ny)} />
          <Readout label="Signal" value={hz(f)} />
          <Readout label="Samples look like" value={hz(fa)} tone={aliased ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Aliasing: a sampled sine and its frequency axis">
        <ScopeScreen L={L} fs={fs12} zeros={[{ v: 0, label: '0' }]} settings={[perDiv(L.vDiv, 'V'), perDiv(L.tDiv, 's'), { text: `${si(Math.round(fs), 'S/s', 4)}`, color: ui.accent }]}>
          <Trace L={L} points={truePts} color={ui.blue} width={1.1} opacity={0.75} />
          <Trace L={L} points={aliasPts} color={RED} width={2.6} />
          {dots.map(([t, v]) => (
            <circle key={t} cx={L.tx(t)} cy={L.vy(v)} r={narrow ? 3.2 : 3.6} fill={ui.ink} stroke="#fff" strokeWidth="1.2" />
          ))}
        </ScopeScreen>
        <Label x={L.x + 8} y={L.y + 16} fs={fs12} color={ui.blue}>{`${hz(f)} signal`}</Label>
        <Label x={L.x + (narrow ? 120 : 130)} y={L.y + 16} fs={fs12} color={RED}>{`what the samples show: ${hz(fa)}`}</Label>
        <Bracket x1={L.tx(0)} x2={L.tx(t10)} y={L.y + L.h - 10} fs={fs12 - 1} color={ui.accent} />
        <Label x={L.tx(t10) + 8} y={L.y + L.h - 6} fs={fs12 - 1} color={ui.accent}>{`10 samples, ${si(t10, 's', 3)}`}</Label>
        <DragHandle
          svgRef={svgRef}
          x={L.tx(t10)}
          y={L.vy(Math.sin(2 * Math.PI * f * t10))}
          axis="x"
          label="Sample interval (tenth sample)"
          valueText={`${Math.round(fs)} samples per second`}
          onDrag={(p) => setFs(clamp(10 / Math.max(1e-6, L.tx.invert(p.x)), FS_MIN, FS_MAX))}
          onStep={(dir, big) => setFs(clamp(fs + dir * (big ? 1000 : 100), FS_MIN, FS_MAX))}
        />

        {/* frequency axis */}
        <text x={spec.x} y={spec.y - 30} fontSize={fs12} fontWeight="700" fill={ui.ink}>Frequency</text>
        <rect x={fx(ny)} y={spec.y - 6} width={Math.max(0, fx(F_AXIS) - fx(ny))} height={spec.h - 14} fill={RED} opacity="0.07" />
        <text x={fx(F_AXIS) - 4} y={spec.y + 8} textAnchor="end" fontSize={fs12 - 1} fill={RED}>{narrow ? 'aliases' : 'above Nyquist: aliases'}</text>
        <line x1={spec.x} x2={spec.x + spec.w} y1={spec.y + spec.h - 20} y2={spec.y + spec.h - 20} stroke={ui.ink} />
        {[0, 5, 10, 15, 20, 25, 30].map((k) => (
          <g key={k}>
            <line x1={fx(k * 1e3)} x2={fx(k * 1e3)} y1={spec.y + spec.h - 20} y2={spec.y + spec.h - 15} stroke={ui.ink} />
            <text x={fx(k * 1e3)} y={spec.y + spec.h - 2} textAnchor={k === 30 ? 'end' : k === 0 ? 'start' : 'middle'} fontSize={fs12 - 1} fill={ui.ink2}>{k} kHz</text>
          </g>
        ))}
        <line x1={fx(ny)} x2={fx(ny)} y1={spec.y - 10} y2={spec.y + spec.h - 20} stroke={ui.ink2} strokeDasharray="4 3" />
        <Label x={fx(ny)} y={spec.y - 14} fs={fs12 - 1} color={ui.ink2} anchor="middle" halo={ui.paper}>{`Nyquist ${hz(ny)}`}</Label>
        {aliased && (
          <path
            d={`M${fx(f)},${spec.y + 14} Q${(fx(f) + fx(fa)) / 2},${spec.y - 26} ${fx(fa)},${spec.y + 14}`}
            fill="none"
            stroke={RED}
            strokeDasharray="3 3"
            markerEnd=""
          />
        )}
        <line x1={fx(fa)} x2={fx(fa)} y1={spec.y + 14} y2={spec.y + spec.h - 20} stroke={RED} strokeWidth="4" />
        <Label x={fx(fa) + 6} y={spec.y + 26} fs={fs12 - 1} color={RED} halo={ui.paper}>{aliased ? 'alias' : ''}</Label>
        <line x1={fx(f)} x2={fx(f)} y1={spec.y + 4} y2={spec.y + spec.h - 20} stroke={ui.blue} strokeWidth="4" />
        <DragHandle
          svgRef={svgRef}
          x={fx(f)}
          y={spec.y + 4}
          axis="x"
          label="Signal frequency"
          valueText={`${Math.round(f)} hertz`}
          onDrag={(p) => setF(Math.round(clamp(fx.invert(p.x), 500, 28e3) / 100) * 100)}
          onStep={(dir, big) => setF(clamp(f + dir * (big ? 1000 : 100), 500, 28e3))}
        >
          <circle r="11" fill={ui.blue} opacity="0.2" className="fk-drag__halo" />
          <circle r="6" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
        <line x1={fx(fs)} x2={fx(fs)} y1={spec.y + 30} y2={spec.y + spec.h - 20} stroke={ui.accent} strokeWidth="2" />
        <Label x={fx(fs) + 5} y={spec.y + 40} fs={fs12 - 1} color={ui.accent} halo={ui.paper}>fs</Label>
      </svg>
    </FigureFrame>
  );
}
