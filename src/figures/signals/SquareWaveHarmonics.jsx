import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { ScopeScreen, Trace, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, sample, clamp, fmtTime, perDiv } from './scopeModel.js';
import { ORDERS, F0, idealAmplitude, slowedAmplitude, partialSum, targetWave, riseTimeAround, rmsError } from './harmonicsModel.js';

const A_MAX = 1.5;
const TR_MAX = 200e-9;
const ordinal = (n) => (n === 1 ? '1st' : n === 3 ? '3rd' : `${n}th`);

export default function SquareWaveHarmonics() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [amps, setAmps] = useState([idealAmplitude(1), 0, 0, 0, 0]);
  const [tr, setTr] = useState(0);
  const [touched, setTouched] = useState(0);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const L = scopeLayout(
    narrow
      ? { x: 34, y: 16, w: 370, h: 232, tDiv: 200e-9, vDiv: 0.5 }
      : { x: 40, y: 22, w: 450, h: 300, tDiv: 200e-9, vDiv: 0.5 },
  );
  const chart = narrow ? { x: 70, y: 310, w: 320, h: 170 } : { x: 560, y: 22, w: 200, h: 300 };
  const H = narrow ? chart.y + chart.h + 44 : 386;

  const targets = ORDERS.map((n) => slowedAmplitude(n, tr));
  const sumPts = sample((t) => partialSum(t, amps), L.t0, L.t1, 600);
  const targetPts = sample((t) => targetWave(t, tr), L.t0, L.t1, 600);
  const compPts = sample((t) => amps[touched] * Math.sin(2 * Math.PI * ORDERS[touched] * F0 * t), L.t0, L.t1, 600);
  const rise = riseTimeAround((t) => partialSum(t, amps));
  const err = rmsError(amps, tr);
  const used = ORDERS.filter((_, i) => amps[i] > 0.005);

  const ay = linear([0, A_MAX], [chart.y + chart.h, chart.y]);
  const slot = chart.w / ORDERS.length;
  const bx = (i) => chart.x + slot * (i + 0.5);
  const barW = Math.min(30, slot * 0.55);

  const setAmp = (i, v) => {
    let a = clamp(v, 0, A_MAX);
    if (Math.abs(a - targets[i]) < 0.03) a = targets[i]; // snap onto the target
    if (a < 0.02) a = 0;
    setAmps((prev) => prev.map((p, j) => (j === i ? a : p)));
    setTouched(i);
  };
  const preset = (k) => setAmps(targets.map((a, i) => (i < k ? a : 0)));

  // edge handle sits on the 90 % point of the target's rising edge at t = 1 µs
  const edgeT = 1e-6;
  const hx = L.tx(edgeT + tr / 2);
  const hy = L.vy(0.8);

  const riseText = rise === null ? 'never reaches 90 %' : fmtTime(rise, 3);
  return (
    <FigureFrame
      title="Build a square wave from sine waves"
      kind="interactive"
      hint="Drag the orange bar tops up to add harmonics and watch the sine wave sharpen into a square."
      caption="A square wave is a sum of odd sine waves at 1, 3, 5, 7 and 9 times its frequency, each 1/n as tall. The steep edges come from the high harmonics: drag the edge to slow it and the dashed outlines show how little of the 7th and 9th it still needs."
      description={`A 1 MHz square wave swinging between -1 V and +1 V, shown over 2 µs, and the sum of its odd harmonics. The ideal harmonic amplitudes are 1.27, 0.42, 0.25, 0.18 and 0.14 V at 1, 3, 5, 7 and 9 MHz. Current bars: ${amps.map((a, i) => `${ORDERS[i]} MHz ${a.toFixed(2)} V`).join(', ')}. The summed wave's 10 to 90 % edge is ${riseText}. The target edge rise time is ${tr === 0 ? 'zero (ideal)' : fmtTime(tr)}, which needs ${targets.map((a) => a.toFixed(2)).join(', ')} V of the five harmonics.`}
      controls={
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <Button onClick={() => preset(1)}>1st only</Button>
            <Button onClick={() => preset(2)}>1st + 3rd</Button>
            <Button onClick={() => preset(5)}>1st to 9th</Button>
            <Button onClick={() => setTr(tr === 0 ? 100e-9 : 0)}>{tr === 0 ? 'Slow edge to 100 ns' : 'Sharp edge'}</Button>
          </div>
          <Readout label="Harmonics in the sum" value={used.length ? used.join(', ') : 'none'} />
          <Readout label="Edge of the sum (10–90 %)" value={riseText} />
          <Readout label="Target edge" value={tr === 0 ? 'ideal (0 ns)' : fmtTime(tr)} />
          <Readout label="Miss from target (rms)" value={`${err.toFixed(2)} V`} tone={err < 0.08 ? 'good' : undefined} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Square wave built from harmonics, with harmonic amplitude bars">
        <ScopeScreen
          L={L}
          fs={fs}
          zeros={[{ v: 0, label: '0' }]}
          settings={[perDiv(L.vDiv, 'V'), perDiv(L.tDiv, 's'), { text: 'square wave 1 MHz', color: ui.ink2 }]}
        >
          <Trace L={L} points={targetPts} color={ui.ink2} width={1.6} dash="5 4" />
          {amps[touched] > 0 && <Trace L={L} points={compPts} color={ui.blue} width={1.4} opacity={0.65} />}
          <Trace L={L} points={sumPts} color={ui.ink} width={2.6} />
        </ScopeScreen>
        <Label x={L.x + 6} y={L.y + 15} fs={fs} color={ui.ink}>sum</Label>
        <Label x={L.x + 40} y={L.y + 15} fs={fs} color={ui.ink2} weight={400}>- - target</Label>
        {amps[touched] > 0 && (
          <Label x={L.x + 108} y={L.y + 15} fs={fs} color={ui.blue} weight={400}>{`${ordinal(ORDERS[touched])} harmonic alone`}</Label>
        )}
        <DragHandle
          svgRef={svgRef}
          x={hx}
          y={hy}
          axis="x"
          label="Target edge rise time"
          valueText={tr === 0 ? 'ideal edge' : `${Math.round(tr * 1e9)} nanoseconds`}
          onDrag={(p) => setTr(Math.round(clamp(2 * (L.tx.invert(p.x) - edgeT), 0, TR_MAX) * 1e9 / 5) * 5e-9)}
          onStep={(dir, big) => setTr(clamp(tr + dir * (big ? 50e-9 : 10e-9), 0, TR_MAX))}
        >
          <circle r="11" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
          <rect x="-5" y="-9" width="10" height="18" rx="3" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>
        <Label x={hx - 14} y={hy + 4} fs={fs - 1} color={ui.accent} anchor="end">drag to slow the edge</Label>

        {/* harmonic bar chart */}
        <g>
          {[0, 0.5, 1, 1.5].map((v) => (
            <g key={v}>
              <line x1={chart.x} x2={chart.x + chart.w} y1={ay(v)} y2={ay(v)} stroke={ui.grid} />
              <text x={chart.x - 6} y={ay(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v} V</text>
            </g>
          ))}
          {ORDERS.map((n, i) => {
            const top = ay(amps[i]);
            return (
              <g key={n}>
                <rect x={bx(i) - barW / 2} y={ay(targets[i])} width={barW} height={ay(0) - ay(targets[i])} fill="none" stroke={ui.ink2} strokeDasharray="4 3" strokeWidth="1.3" />
                <rect x={bx(i) - barW / 2} y={top} width={barW} height={ay(0) - top} fill={ui.accent} opacity={amps[i] > 0 ? 0.85 : 0} />
                <text x={bx(i)} y={ay(0) + fs + 4} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>{n} MHz</text>
                <text x={bx(i)} y={Math.min(top, ay(targets[i])) - 18} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} className="fk-num">
                  {amps[i].toFixed(2)}
                </text>
                <DragHandle
                  svgRef={svgRef}
                  x={bx(i)}
                  y={top}
                  axis="y"
                  label={`${ordinal(n)} harmonic amplitude, ${n} MHz`}
                  valueText={`${amps[i].toFixed(2)} volts, target ${targets[i].toFixed(2)}`}
                  onDrag={(p) => setAmp(i, ay.invert(p.y))}
                  onStep={(dir, big) => setAmp(i, amps[i] + dir * (big ? 0.1 : 0.01))}
                >
                  <circle r="11" fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
                  <rect x={-barW / 2 - 2} y="-4" width={barW + 4} height="8" rx="4" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
                </DragHandle>
              </g>
            );
          })}
          <line x1={chart.x} x2={chart.x + chart.w} y1={ay(0)} y2={ay(0)} stroke={ui.ink} />
          <text x={chart.x + chart.w / 2} y={ay(0) + 2 * fs + 10} textAnchor="middle" fontSize={fs} fill={ui.ink2}>
            {narrow ? 'harmonic amplitude (dashed = what the target needs)' : 'harmonic amplitude'}
          </text>
          {!narrow && (
            <text x={chart.x + chart.w / 2} y={ay(0) + 3 * fs + 14} textAnchor="middle" fontSize={fs} fill={ui.ink2}>
              dashed = what the target needs
            </text>
          )}
        </g>
      </svg>
    </FigureFrame>
  );
}
