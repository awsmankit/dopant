import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { si } from '../kit/scales.js';
import { ui, signal } from '../kit/theme.js';
import { ScopeScreen, Trace, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, clamp, perDiv, digitalPoints } from './scopeModel.js';
import { VCC, TAU, FREQS, dutyOf, average, STEP, rippleEstimate, steadyRipple, startup, steadyWave, settle1pct } from './pwmModel.js';

const mvText = (v) => (v >= 0.1 ? `${(v * 1e3).toFixed(0)} mV` : `${(v * 1e3).toFixed(1)} mV`);
function niceDiv(x) {
  const mag = 10 ** Math.floor(Math.log10(x));
  return [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= x);
}

export default function PwmRcDacWaveform() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [n, setN] = useState(128);
  const [fi, setFi] = useState(0);
  const { f } = FREQS[fi];
  const d = dutyOf(n);
  const T = 1 / f;
  const rip = steadyRipple(d, f);
  const est = rippleEstimate(d, f);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const x = narrow ? 40 : 56;
  const w = narrow ? 366 : 690;
  const P = scopeLayout({ x, y: 22, w, h: 70, divX: 10, divY: 4, tDiv: (4 * T) / 10, vDiv: 2, vMid: 2.5 });
  const O = scopeLayout({ x, y: P.y + P.h + 60, w, h: narrow ? 150 : 170, divX: 12, divY: 6, tDiv: 5e-3, vDiv: 1, vMid: 2.5 });
  const zDiv = niceDiv(Math.max(rip.pp, 2e-4) / 3);
  const Z = scopeLayout({ x, y: O.y + O.h + 60, w, h: narrow ? 120 : 130, divX: 10, divY: 6, tDiv: (3 * T) / 10, vDiv: zDiv, vMid: (rip.vmax + rip.vmin) / 2 });
  const H = Z.y + Z.h + 30;

  const pwmPts = digitalPoints(
    Array.from({ length: 4 }, () => [1, 0]).flat(),
    { t0: 0, slot: 1, high: VCC, low: 0 },
  ).map(([t, v]) => {
    // map slot index to real time: even slots are the high parts (d·T), odd the low parts ((1−d)·T)
    const k = Math.floor(t / 2);
    const r = t - 2 * k;
    return [k * T + (r <= 1 ? r * d * T : d * T + (r - 1) * (1 - d) * T), v];
  });
  const start = startup(d, f, O.t1);
  const zoom = steadyWave(d, f, 3, 60);

  return (
    <FigureFrame
      title="A PWM pin plus an RC filter makes a slow, rippling DAC"
      kind="interactive"
      hint="Drag the PWM's falling edge to set the duty cycle, then switch to 31.4 kHz and watch the ripple collapse."
      caption="The filter's output settles at duty × 5 V, the average of the square wave. It takes 4.6 time constants (46 ms with 10 kΩ and 1 µF) to get within 1 %, and it never stops wobbling at the PWM frequency: 255 mV at the default 490 Hz, but only 4 mV at 31.4 kHz, a 64 times faster PWM."
      description={`PWM at ${FREQS[fi].label}, analogWrite(${n}), duty ${(d * 100).toFixed(1)} %, into R = 10 kΩ and C = 1 µF. The output rises from 0 towards ${average(n).toFixed(2)} V with a 10 ms time constant, within 1 % after 46 ms. Steady ripple ${mvText(rip.pp)} peak to peak (the chapter's estimate gives ${mvText(est)}), which is ${(rip.pp / STEP).toFixed(1)} steps of 19.6 mV.`}
      controls={
        <>
          <Segmented label="PWM frequency" value={fi} onChange={setFi} options={FREQS.map((x2, i) => ({ value: i, label: x2.label }))} />
          <Readout label="analogWrite" value={`${n} → ${(d * 100).toFixed(1)} %`} />
          <Readout label="Average" value={`${average(n).toFixed(3)} V`} />
          <Readout label="Ripple p-p" value={`${mvText(rip.pp)} = ${(rip.pp / STEP).toFixed(1)} steps`} tone={rip.pp < STEP ? 'good' : 'bad'} />
          <Readout label="Settles (1 %)" value={`${Math.round(settle1pct() * 1e3)} ms`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="PWM, filtered output and ripple">
        <text x={x} y={P.y - 8} fontSize={fs} fontWeight="700" fill={ui.ink}>
          PWM pin <tspan fontWeight="400" fill={ui.ink2}>{`(${FREQS[fi].label}, ${FREQS[fi].note}; 4 periods shown)`}</tspan>
        </text>
        <ScopeScreen L={P} fs={fs} showCentre={false} zeros={[{ v: 0, label: '0' }]}>
          <line x1={P.x} x2={P.x + P.w} y1={P.vy(average(n))} y2={P.vy(average(n))} stroke={ui.blue} strokeDasharray="5 4" />
          <Trace L={P} points={pwmPts} color={signal.high} width={2.2} />
        </ScopeScreen>
        <Label x={P.x + P.w - 4} y={P.vy(average(n)) - 4} fs={fs - 1} color={ui.blue} anchor="end">{`average ${average(n).toFixed(2)} V`}</Label>
        <DragHandle
          svgRef={svgRef}
          x={P.tx(d * T)}
          y={P.vy(VCC / 2)}
          axis="x"
          label="Duty cycle (falling edge)"
          valueText={`analogWrite ${n}, ${(d * 100).toFixed(1)} percent`}
          onDrag={(p) => setN(Math.round(clamp(P.tx.invert(p.x) / T, 0, 1) * 255))}
          onStep={(dir, big) => setN(clamp(n + dir * (big ? 16 : 1), 0, 255))}
        >
          <circle r="12" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
          <rect x="-5" y="-12" width="10" height="24" rx="3" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>

        <text x={x} y={O.y - 8} fontSize={fs} fontWeight="700" fill={ui.ink}>
          Filter output after switch-on <tspan fontWeight="400" fill={ui.ink2}>(0 to 60 ms, RC = 10 ms)</tspan>
        </text>
        <ScopeScreen L={O} fs={fs} zeros={[{ v: 0, label: '0' }]} showCentre={false} settings={[perDiv(1, 'V'), perDiv(O.tDiv, 's')]}>
          <line x1={O.x} x2={O.x + O.w} y1={O.vy(average(n))} y2={O.vy(average(n))} stroke={ui.blue} strokeDasharray="5 4" />
          <line x1={O.tx(TAU)} x2={O.tx(TAU)} y1={O.y} y2={O.y + O.h} stroke={ui.ink2} strokeDasharray="2 3" />
          <line x1={O.tx(settle1pct())} x2={O.tx(settle1pct())} y1={O.y} y2={O.y + O.h} stroke={ui.ok} strokeDasharray="4 3" strokeWidth="1.5" />
          <Trace L={O} points={start} color={ui.ink} width={1.6} />
        </ScopeScreen>
        <Label x={O.tx(TAU) + 4} y={O.y + 14} fs={fs - 1} color={ui.ink2}>τ = 10 ms</Label>
        <Label x={O.tx(settle1pct()) + 4} y={O.y + 14} fs={fs - 1} color={ui.ok}>{narrow ? '1 %: 46 ms' : 'within 1 %: 46 ms'}</Label>

        <text x={x} y={Z.y - 8} fontSize={fs} fontWeight="700" fill={ui.ink}>
          Ripple, magnified <tspan fontWeight="400" fill={ui.ink2}>{`(settled, ${si(zDiv, 'V', 2)}/div around ${average(n).toFixed(2)} V)`}</tspan>
        </text>
        <ScopeScreen L={Z} fs={fs} showCentre={false} settings={[perDiv(zDiv, 'V'), perDiv(Z.tDiv, 's')]}>
          <Trace L={Z} points={zoom} color={ui.ink} width={2.2} />
        </ScopeScreen>
        {rip.pp > 0 && (
          <g>
            <line x1={Z.tx(d * T)} x2={Z.tx(d * T)} y1={Z.vy(rip.vmax)} y2={Z.vy(rip.vmin)} stroke={ui.accent} strokeWidth="2" />
            <line x1={Z.tx(d * T) - 6} x2={Z.tx(d * T) + 6} y1={Z.vy(rip.vmax)} y2={Z.vy(rip.vmax)} stroke={ui.accent} strokeWidth="2" />
            <line x1={Z.tx(d * T) - 6} x2={Z.tx(d * T) + 6} y1={Z.vy(rip.vmin)} y2={Z.vy(rip.vmin)} stroke={ui.accent} strokeWidth="2" />
            <Label x={Z.tx(d * T) + 8} y={(Z.vy(rip.vmax) + Z.vy(rip.vmin)) / 2 + 4} fs={fs} color={ui.accent} weight={800}>
              {`${mvText(rip.pp)} p-p`}
            </Label>
          </g>
        )}
      </svg>
    </FigureFrame>
  );
}
