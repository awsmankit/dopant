import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { ScopeScreen, Trace, Bracket, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, sample, clamp } from './scopeModel.js';
import { T, V_LOGIC, sine, pulse, triangle, square, noisyDc, measure, riseTime } from './galleryModel.js';

const MEAN = ui.blue;
const RMS = ui.ok;
const v2 = (v) => `${v.toFixed(2)} V`;

export default function WaveformGallery() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [peak, setPeak] = useState(1.5);
  const [duty, setDuty] = useState(0.25);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const sx = narrow ? 20 : 120;
  const sw = narrow ? 380 : 470;
  const rowH = narrow ? 84 : 84;
  const gap = narrow ? 60 : 22;
  const mx = sx + sw + 18; // measurement column (desktop)
  const y0 = 30;
  const row = (i, vMid, vDiv) => scopeLayout({ x: sx, y: y0 + i * (rowH + gap) + (narrow ? 18 : 0), w: sw, h: rowH, divX: 8, divY: 4, tDiv: 1e-6, vDiv, vMid });
  const R = [row(0, 0, 1), row(1, 1.75, 1.1), row(2, 1.75, 1.1), row(3, 0, 1), row(4, 2.5, 0.25)];
  const H = R[4].y + rowH + (narrow ? 50 : 30);

  const fns = [(t) => sine(t, peak), (t) => square(t), (t) => pulse(t, duty), (t) => triangle(t, 1.5), (t) => noisyDc(t)];
  const m = fns.map((f) => measure(f, 0, T));
  const mNoise = measure(fns[4], 0, 2 * T, 40000);
  const edge = riseTime(fns[1], 0, V_LOGIC);
  const pts = fns.map((f, i) => sample(f, 0, 2 * T, i === 4 ? 800 : i === 2 ? 1600 : 400));

  const names = ['Sine', 'Square, 50 %', 'Pulse train', 'Triangle', 'Noisy DC'];
  const notes = [
    [`peak ${v2(peak)}`, `peak to peak ${v2(m[0].pp)}`, `RMS ${v2(m[0].rms)} = peak / √2`, 'period T = 4 µs, f = 250 kHz'],
    [`0 to 3.3 V, mean ${v2(m[1].mean)}`, `rise (10–90 %) ${(edge.tr * 1e6).toFixed(1)} µs`],
    [`duty ${(duty * 100).toFixed(1)} %`, `mean ${m[2].mean.toFixed(3)} V`, `RMS ${m[2].rms.toFixed(2)} V`],
    [`peak ${v2(1.5)}`, `RMS ${v2(m[3].rms)} = peak / √3`],
    [`mean ${v2(mNoise.mean)}`, `noise ${v2(mNoise.pp)} peak to peak`],
  ];

  const hline = (L, v, color, label, right = true) => (
    <g key={label}>
      <line x1={L.x} x2={L.x + L.w} y1={L.vy(v)} y2={L.vy(v)} stroke={color} strokeDasharray="6 4" strokeWidth="1.5" />
      <Label x={right ? L.x + L.w - 4 : L.x + 4} y={L.vy(v) + (right ? -4 : 13)} fs={fs - 1} color={color} anchor={right ? 'end' : 'start'} weight={700}>{label}</Label>
    </g>
  );

  return (
    <FigureFrame
      title="Five waveforms and what each measurement means"
      kind="interactive"
      hint="Drag the pulse's falling edge to change its duty cycle, and watch the mean and RMS lines move apart."
      caption="Period, peak, peak to peak, mean, RMS, duty cycle and rise time, each drawn where you would read it on a scope. Mean and RMS are different questions: a 3.3 V pulse at 25 % duty averages 0.825 V (what a meter on DC shows) but heats a resistor like 1.65 V."
      description={`Five waveforms over two 4 µs periods. Sine: peak ${v2(peak)}, ${v2(m[0].pp)} peak to peak, RMS ${v2(m[0].rms)}. Square: 0 to 3.3 V, 50 % duty, mean ${v2(m[1].mean)}, 10-90 % rise time ${(edge.tr * 1e6).toFixed(1)} µs. Pulse: 0 to 3.3 V at ${(duty * 100).toFixed(1)} % duty, mean ${m[2].mean.toFixed(3)} V, RMS ${m[2].rms.toFixed(2)} V. Triangle: 1.5 V peak, RMS ${v2(m[3].rms)}. Noisy DC: mean ${v2(mNoise.mean)} with about ${v2(mNoise.pp)} of noise.`}
      controls={
        <>
          <Button onClick={() => { setDuty(0.25); setPeak(1.5); }}>Chapter values</Button>
          <Button onClick={() => setDuty(0.125)}>12.5 % duty</Button>
          <Readout label="Pulse mean" value={`${m[2].mean.toFixed(3)} V`} />
          <Readout label="Pulse RMS" value={`${m[2].rms.toFixed(2)} V`} />
          <Readout label="Sine RMS" value={v2(m[0].rms)} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Gallery of waveforms with measurements">
        {[0, 2, 4, 6, 8].map((t) => (
          <text key={t} x={R[0].tx(t * 1e-6)} y={16} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{t} µs</text>
        ))}
        {R.map((L, i) => (
          <g key={names[i]}>
            {narrow ? (
              <text x={L.x} y={L.y - 6} fontSize={fs} fontWeight="700" fill={ui.ink}>{names[i]}</text>
            ) : (
              <text x={L.x - 12} y={L.y + L.h / 2 + 4} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>{names[i]}</text>
            )}
            <ScopeScreen L={L} fs={fs} showCentre={false} gridOpacity={0.7}>
              {i === 0 && [hline(L, peak, ui.ink2, 'peak', false), hline(L, m[0].rms, RMS, 'RMS')]}
              {i === 1 && hline(L, m[1].mean, MEAN, 'mean')}
              {i === 2 && [hline(L, m[2].rms, RMS, `RMS ${m[2].rms.toFixed(2)} V`), hline(L, m[2].mean, MEAN, `mean ${m[2].mean.toFixed(3)} V`)]}
              {i === 3 && [hline(L, 1.5, ui.ink2, 'peak', false), hline(L, m[3].rms, RMS, 'RMS')]}
              {i === 4 && hline(L, mNoise.mean, MEAN, 'mean', false)}
              <Trace L={L} points={pts[i]} color={ui.ink} width={i === 4 ? 1 : 2.2} opacity={i === 4 ? 0.8 : 1} />
            </ScopeScreen>
            {!narrow &&
              notes[i].map((n, k) => (
                <text key={n} x={mx} y={L.y + 14 + k * 16} fontSize={fs - 1} fill={ui.ink}>{n}</text>
              ))}
            {narrow && (
              <text x={L.x} y={L.y + L.h + 16} fontSize={fs - 2} fill={ui.ink}>{notes[i].slice(0, 3).join(' · ')}</text>
            )}
          </g>
        ))}
        {/* sine: period and peak-to-peak */}
        <Bracket x1={R[0].tx(0)} x2={R[0].tx(T)} y={R[0].vy(-1.8)} label="" color={ui.ink} tick={4} />
        <Label x={R[0].tx(T * 0.3)} y={R[0].vy(-1.8) - 5} fs={fs - 1} anchor="middle" weight={800}>period T = 4 µs</Label>
        <line x1={R[0].tx(1.75 * T)} x2={R[0].tx(1.75 * T)} y1={R[0].vy(peak)} y2={R[0].vy(-peak)} stroke={ui.accent} strokeWidth="1.6" />
        <Label x={R[0].tx(1.75 * T) - 6} y={R[0].vy(-peak) + 4} fs={fs - 1} color={ui.accent} weight={700} anchor="end">{`p-p ${v2(2 * peak)}`}</Label>
        <DragHandle
          svgRef={svgRef}
          x={R[0].tx(1.25 * T)}
          y={R[0].vy(peak)}
          axis="y"
          label="Sine peak voltage"
          valueText={`${peak.toFixed(2)} volts`}
          onDrag={(p) => setPeak(Math.round(clamp(R[0].vy.invert(p.y), 0.3, 1.8) * 20) / 20)}
          onStep={(dir) => setPeak(clamp(Math.round((peak + dir * 0.05) * 20) / 20, 0.3, 1.8))}
        />
        {/* square: rise time on the second rising edge */}
        <g>
          <line x1={R[1].tx(T + edge.t10) - 10} x2={R[1].tx(T + edge.t10) + 4} y1={R[1].vy(0.33)} y2={R[1].vy(0.33)} stroke={ui.accent} />
          <line x1={R[1].tx(T + edge.t90) - 4} x2={R[1].tx(T + edge.t90) + 10} y1={R[1].vy(2.97)} y2={R[1].vy(2.97)} stroke={ui.accent} />
          <Bracket x1={R[1].tx(T + edge.t10)} x2={R[1].tx(T + edge.t90)} y={R[1].vy(1.0)} color={ui.accent} tick={3} />
          <Label x={R[1].tx(T + edge.t90) + 6} y={R[1].vy(0.4)} fs={fs - 1} color={ui.accent} weight={700}>rise 10–90 %</Label>
        </g>
        {/* pulse: drag the falling edge */}
        <DragHandle
          svgRef={svgRef}
          x={R[2].tx(T + duty * T)}
          y={R[2].vy(V_LOGIC / 2)}
          axis="x"
          label="Pulse duty cycle (falling edge)"
          valueText={`${(duty * 100).toFixed(1)} percent`}
          onDrag={(p) => setDuty(Math.round(clamp((R[2].tx.invert(p.x) - T) / T, 0.05, 0.95) * 200) / 200)}
          onStep={(dir, big) => setDuty(clamp(Math.round((duty + dir * (big ? 0.1 : 0.025)) * 200) / 200, 0.05, 0.95))}
        >
          <circle r="12" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
          <rect x="-5" y="-12" width="10" height="24" rx="3" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>
        <Bracket x1={R[2].tx(T)} x2={R[2].tx(T + duty * T)} y={R[2].y + 10} color={ui.accent} tick={3} />
      </svg>
    </FigureFrame>
  );
}
