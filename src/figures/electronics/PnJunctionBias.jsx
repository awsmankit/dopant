import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui, signal } from '../kit/theme.js';
import { Wire, Diode, ValueKnob, Label, SchematicSvg, CurrentArrow } from './schematic.jsx';
import { JUNCTION, BIAS_RANGE, depletionWidthUm, barrierVolts, exampleCurrent } from './pnJunction.js';
import { amps } from './format.js';

// Aha: push the battery's + terminal onto the p side (forward) and the depletion region shrinks until
// carriers pour across it; turn the battery round (reverse) and the region widens and almost nothing
// flows. The anode is the p side.
const W = 640;
const H = 420;
const BX0 = 70;
const BX1 = 570;
const BY0 = 76;
const BY1 = 206;
const JX = (BX0 + BX1) / 2;
const PX_PER_UM = 70;
const KNOB_LEN = 360;
const X_ZERO = JX - KNOB_LEN / 2 + (KNOB_LEN * (0 - BIAS_RANGE.min)) / (BIAS_RANGE.max - BIAS_RANGE.min);

// fixed pseudo-random carrier positions (deterministic so the drawing does not jump)
function scatter(count, seed, x0, x1) {
  const pts = [];
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let k = 0; k < count; k++) pts.push([x0 + rnd() * (x1 - x0), BY0 + 12 + rnd() * (BY1 - BY0 - 24)]);
  return pts;
}
const HOLES = scatter(46, 7, BX0 + 8, JX - 6);
const ELECTRONS = scatter(46, 11, JX + 6, BX1 - 8);
const ROWS = [BY0 + 22, BY0 + 54, BY0 + 86, BY0 + 118];

const KEYFRAMES = `
@keyframes elx-cross { 0% { transform: translateX(0); opacity: 0; } 12% { opacity: 1; } 85% { opacity: 1; } 100% { transform: translateX(var(--d)); opacity: 0; } }
`;

export default function PnJunctionBias() {
  const svgRef = useRef(null);
  const reduced = useReducedMotion();
  const [v, setV] = useState(0);
  const wUm = depletionWidthUm(v);
  const half = (wUm * PX_PER_UM) / 2;
  const dl = JX - half;
  const dr = JX + half;
  const i = exampleCurrent(v);
  const forward = v > 0.001;
  const reverse = v < -0.001;
  // how many carriers are drawn crossing: grows with the log of the current (a visual cue)
  const crossers = forward ? Math.max(1, Math.min(8, Math.round(2 * Math.log10(i / 1e-9)))) : 0;
  const ions = useMemo(() => {
    const list = [];
    const step = 15;
    for (let x = JX - step / 2; x > dl + 3; x -= step) ROWS.forEach((yy, k) => list.push({ x, y: yy + (k % 2) * 6, sign: '−' }));
    for (let x = JX + step / 2; x < dr - 3; x += step) ROWS.forEach((yy, k) => list.push({ x, y: yy + (k % 2) * 6, sign: '+' }));
    return list;
  }, [dl, dr]);

  const state = forward ? 'Forward bias' : reverse ? 'Reverse bias' : 'No bias';
  const plusOnP = v >= 0;

  return (
    <FigureFrame
      title="Inside a PN junction: forward and reverse bias"
      kind="interactive"
      hint="Drag the battery knob right to put + on the p side, then left to turn the battery round."
      caption="With + on the p side (the anode) the barrier drops, the depletion region narrows, and holes and electrons cross it: current flows. Turn the battery round and the region widens: only a tiny leakage flows. Above about 0.5 V the barrier is nearly gone and the current climbs steeply (see the I–V curve)."
      illustrative="The depletion width is to scale for the chapter's example junction (1e15 cm⁻³ on both sides, built-in potential 0.59 V), from the depletion approximation. Carrier dots are not to scale, and the number drawn crossing is only a cue. The current read-out is for a 1N4148 (the chapter's fit), a real diode at the same voltage."
      description={`${state} at ${v.toFixed(2)} V. The depletion region is ${wUm.toFixed(2)} µm wide (1.24 µm with no bias) and the barrier is ${barrierVolts(v).toFixed(2)} V. A 1N4148 at this voltage would carry ${amps(i)}.`}
      controls={
        <>
          <Readout label="Battery" value={`${v > 0 ? '+' : ''}${v.toFixed(2)} V`} />
          <Readout label="Depletion width" value={`${wUm.toFixed(2)} µm`} />
          <Readout label="Barrier" value={`${barrierVolts(v).toFixed(2)} V`} />
          <Readout label="1N4148 current" value={Math.abs(i) < 1e-7 ? `${(i * 1e9).toFixed(2)} nA` : amps(i)} tone={forward && i > 1e-5 ? 'good' : undefined} />
          <Button onClick={() => setV(0.5)}>Forward 0.5 V</Button>
          <Button onClick={() => setV(0)}>0 V</Button>
          <Button onClick={() => setV(-5)}>Reverse 5 V</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Cross-section of a PN junction connected to an adjustable battery">
        <style>{KEYFRAMES}</style>
        {/* the two regions */}
        <rect x={BX0} y={BY0} width={JX - BX0} height={BY1 - BY0} fill="#f6d3b5" stroke={ui.ink} strokeWidth="1.5" />
        <rect x={JX} y={BY0} width={BX1 - JX} height={BY1 - BY0} fill="#cfdbf2" stroke={ui.ink} strokeWidth="1.5" />
        <rect x={dl} y={BY0} width={dr - dl} height={BY1 - BY0} fill={ui.paper} opacity="0.92" style={{ transition: reduced ? 'none' : 'x 120ms, width 120ms' }} />
        <line x1={dl} x2={dl} y1={BY0} y2={BY1} stroke={ui.ink2} strokeDasharray="4 3" />
        <line x1={dr} x2={dr} y1={BY0} y2={BY1} stroke={ui.ink2} strokeDasharray="4 3" />
        <line x1={JX} x2={JX} y1={BY0} y2={BY1} stroke={ui.ink} strokeOpacity="0.35" />

        <Label x={(BX0 + JX) / 2} y={BY0 - 30} anchor="middle" size={15} color={ui.ink} weight={700}>p-type: anode</Label>
        <Label x={(BX0 + JX) / 2} y={BY0 - 12} anchor="middle" size={12} color={signal.hole}>○ mobile holes (+)</Label>
        <Label x={(JX + BX1) / 2} y={BY0 - 30} anchor="middle" size={15} color={ui.ink} weight={700}>n-type: cathode</Label>
        <Label x={(JX + BX1) / 2} y={BY0 - 12} anchor="middle" size={12} color={signal.electron}>● mobile electrons (−)</Label>

        {/* mobile carriers, absent inside the depletion region */}
        {HOLES.filter(([hx]) => hx < dl - 5).map(([hx, hy]) => (
          <circle key={`h${hx}`} cx={hx} cy={hy} r="4.2" fill="#fff" stroke={signal.hole} strokeWidth="2" />
        ))}
        {ELECTRONS.filter(([ex]) => ex > dr + 5).map(([ex, ey]) => (
          <circle key={`e${ex}`} cx={ex} cy={ey} r="3.8" fill={signal.electron} />
        ))}
        {/* fixed charged atoms left behind */}
        {ions.map((ion) => (
          <text key={`${ion.x}-${ion.y}`} x={ion.x} y={ion.y + 4} fontSize="12" textAnchor="middle" fill={ion.sign === '+' ? signal.electron : signal.hole} fontWeight="700">
            {ion.sign}
          </text>
        ))}
        {/* the built-in field points from the + ions (n side) to the − ions (p side) */}
        {half > 22 && <CurrentArrow x1={JX + half - 8} y1={BY1 - 12} x2={JX - half + 12} y2={BY1 - 12} color={ui.ink} width={1.8} />}
        <Label x={JX} y={BY1 + 18} anchor="middle" size={12} color={ui.ink}>
          depletion region {wUm.toFixed(2)} µm{half > 22 ? ' (arrow: its field)' : ''}
        </Label>

        {/* carriers crossing in forward bias */}
        {forward &&
          !reduced &&
          Array.from({ length: crossers }, (_, k) => {
            const yy = BY0 + 20 + ((k * 37) % (BY1 - BY0 - 40));
            const dur = 2.2;
            const delay = -(k * dur) / crossers;
            const common = { animationName: 'elx-cross', animationDuration: `${dur}s`, animationTimingFunction: 'linear', animationIterationCount: 'infinite', animationDelay: `${delay}s` };
            return (
              <g key={k}>
                <circle cx={dl - 34} cy={yy} r="4.2" fill="#fff" stroke={signal.hole} strokeWidth="2.4" style={{ ...common, '--d': `${dr - dl + 68}px` }} />
                <circle cx={dr + 34} cy={yy + 14} r="3.8" fill={signal.electron} style={{ ...common, '--d': `${-(dr - dl + 68)}px` }} />
              </g>
            );
          })}
        {forward && (
          <g>
            <CurrentArrow x1={dl - 70} y1={BY0 + 8} x2={dl - 20} y2={BY0 + 8} color={signal.hole} width={2} />
            <CurrentArrow x1={dr + 70} y1={BY1 - 8} x2={dr + 20} y2={BY1 - 8} color={signal.electron} width={2} />
          </g>
        )}

        {/* the external circuit */}
        <Wire pts={[[BX0, 140], [36, 140], [36, 316], [JX - 26, 316]]} amps={reverse ? 0 : -i} />
        <Wire pts={[[JX + 26, 316], [604, 316], [604, 140], [BX1, 140]]} amps={reverse ? 0 : -i} />
        <g stroke={ui.ink} strokeLinecap="round">
          <line x1={JX - 6} x2={JX - 6} y1={plusOnP ? 296 : 306} y2={plusOnP ? 336 : 326} strokeWidth={plusOnP ? 2.6 : 5} />
          <line x1={JX + 6} x2={JX + 6} y1={plusOnP ? 306 : 296} y2={plusOnP ? 326 : 336} strokeWidth={plusOnP ? 5 : 2.6} />
          <line x1={JX - 26} x2={JX - 6} y1={316} y2={316} strokeWidth="2.2" />
          <line x1={JX + 6} x2={JX + 26} y1={316} y2={316} strokeWidth="2.2" />
        </g>
        <Label x={plusOnP ? JX - 20 : JX + 20} y={302} anchor="middle" size={16} color={ui.ink} weight={700}>+</Label>
        <Label x={JX} y={280} anchor="middle" size={14} color={ui.accent} weight={700}>
          {v >= 0 ? `${v.toFixed(2)} V, + on the p side` : `${Math.abs(v).toFixed(2)} V, + on the n side`}
        </Label>
        <ValueKnob
          svgRef={svgRef}
          x={JX}
          y={360}
          axis="x"
          length={KNOB_LEN}
          value={v}
          min={BIAS_RANGE.min}
          max={BIAS_RANGE.max}
          scale="linear"
          step={0.05}
          onChange={setV}
          label="Battery voltage on the p side"
          valueText={`${v.toFixed(2)} volts, ${state}`}
        />
        <Label x={JX - KNOB_LEN / 2 - 14} y={364} anchor="end" size={11}>reverse 5 V</Label>
        <Label x={JX + KNOB_LEN / 2 + 14} y={364} size={11}>forward 0.5 V</Label>
        <line x1={X_ZERO} x2={X_ZERO} y1={371} y2={379} stroke={ui.ink2} strokeWidth="1.5" />
        <Label x={X_ZERO} y={393} anchor="middle" size={11}>0 V</Label>

        {/* the schematic symbol, aligned with the slab */}
        <Diode x1={JX - 90} y1={250} x2={JX + 90} y2={250} />
        <Label x={JX - 96} y={254} anchor="end" size={12} color={ui.ink}>anode (p)</Label>
        <Label x={JX + 96} y={254} size={12} color={ui.ink}>cathode (n)</Label>
        <Label x={W - 8} y={H - 6} anchor="end" size={11} color={ui.ink2}>
          {reverse ? `almost no current: ${(i * 1e9).toFixed(2)} nA ideal leakage` : forward ? `current flows: ${amps(i)} for a 1N4148` : 'no current'}
        </Label>
        <Label x={8} y={H - 6} size={11} color={ui.ink2}>barrier {barrierVolts(v).toFixed(2)} V (built in: {JUNCTION.vbi} V)</Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
