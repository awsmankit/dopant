import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { signal, ui } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { Z0, RS, gamma, zFromGamma, loadReflection, roundOhms } from './siModel.js';

// A 3.3 V step through a matched 50 Ω source into a 50 Ω line that ends in a resistor RL. The learner
// drags RL along a scale that is linear in Γ (short at the left, open at the right, 50 Ω in the middle).
// The line shows the incident and reflected waves; two small plots show the voltage at the load and at
// the source, which is what a time-domain reflectometer (TDR) displays.

const TICKS = [
  { r: 0, label: 'short' },
  { r: 10, label: '10' },
  { r: 25, label: '25' },
  { r: 50, label: '50 Ω' },
  { r: 100, label: '100' },
  { r: 250, label: '250' },
  { r: Infinity, label: 'open' },
];

const ohms = (r) => (r === Infinity ? 'open' : r === 0 ? '0 Ω (short)' : r >= 1000 ? `${r / 1000} kΩ` : `${r} Ω`);
const volts = (v) => `${v < -0.0005 ? '−' : v > 0.0005 ? '+' : ''}${Math.abs(v).toFixed(2)} V`;
const sgn = (g) => (Math.abs(g) < 0.0005 ? '0' : `${g < 0 ? '−' : '+'}${Math.abs(g).toFixed(2)}`);

function fromTrack(g) {
  if (g <= -0.985) return 0;
  if (g >= 0.985) return Infinity;
  if (Math.abs(g) < 0.03) return 50;
  return roundOhms(zFromGamma(g));
}

function Plot({ x0, y0, w, h, steps, title, fs, final }) {
  const tx = linear([-0.5, 4], [x0, x0 + w]);
  const vy = linear([0, 3.6], [y0 + h, y0]);
  const pts = [[-0.5, 0], [0, 0]];
  let v = 0;
  for (const [t, vv] of steps) {
    pts.push([t, v], [t, vv]);
    v = vv;
  }
  pts.push([4, v]);
  return (
    <g>
      <text x={x0} y={y0 - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>{title}</text>
      <rect x={x0} y={y0} width={w} height={h} fill="#fffaf0" stroke={ui.grid} />
      {[1, 2, 3, 4].map((t) => (
        <g key={t}>
          <line x1={tx(t)} x2={tx(t)} y1={y0} y2={y0 + h} stroke={ui.grid} />
          <text x={tx(t)} y={y0 + h + 15} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{`${t}T`}</text>
        </g>
      ))}
      <text x={tx(0)} y={y0 + h + 15} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>0</text>
      {[1.65, 3.3].map((vv) => (
        <g key={vv}>
          <line x1={x0} x2={x0 + w} y1={vy(vv)} y2={vy(vv)} stroke={ui.ink2} strokeDasharray="4 4" opacity="0.6" />
          <text x={x0 - 4} y={vy(vv) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{vv}</text>
        </g>
      ))}
      <text x={x0 - 4} y={vy(0) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>0</text>
      <polyline points={pts.map(([t, vv]) => `${tx(t)},${vy(vv)}`).join(' ')} fill="none" stroke={ui.ink} strokeWidth="2.6" />
      <text x={x0 + w - 4} y={vy(final) - y0 < 22 ? vy(final) + 17 : vy(final) - 6} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={ui.ink} paintOrder="stroke" stroke="#fffaf0" strokeWidth="4">{`${final.toFixed(2)} V`}</text>
    </g>
  );
}

export default function LoadReflection() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [rl, setRl] = useState(Infinity);

  const r = loadReflection(rl);
  const g = gamma(rl);
  const W = narrow ? 400 : 720;
  const fs = narrow ? 14 : 12.5;

  // schematic
  const sy = 62; // line centre
  const xSrc = 26;
  const xLine0 = narrow ? 120 : 150;
  const xLine1 = W - (narrow ? 80 : 120);
  const xLoad = xLine1 + 26;
  const midLine = (xLine0 + xLine1) / 2;

  // Γ track
  const ty = sy + 120;
  const tk = linear([-1, 1], [narrow ? 40 : 90, W - (narrow ? 40 : 90)]);

  // plots
  const py = ty + (narrow ? 100 : 82);
  const ph = narrow ? 110 : 120;
  const plots = narrow
    ? [{ x0: 46, y0: py, w: W - 70 }, { x0: 46, y0: py + ph + 58, w: W - 70 }]
    : [{ x0: 70, y0: py, w: 270 }, { x0: 420, y0: py, w: 270 }];
  const H = plots[1].y0 + ph + 30;

  const reflCol = Math.abs(g) < 0.005 ? ui.ok : g > 0 ? signal.high : signal.low;
  const reflW = 1.5 + 5 * Math.abs(g);
  const status = Math.abs(g) < 0.005 ? 'matched: the wave is absorbed' : g > 0 ? 'same sign: the voltage jumps up' : 'opposite sign: the voltage drops';

  return (
    <FigureFrame
      title="The end of the line decides the echo"
      kind="interactive"
      hint="Drag the load resistor's value from short to open and watch the reflected wave and the two voltages."
      caption="A wave arriving at a different impedance sends a fraction Γ = (RL − Z0) ÷ (RL + Z0) back. An open end reflects all of it with the same sign, a short reflects all of it inverted, and a resistor equal to Z0 (50 Ω) absorbs it: no echo."
      illustrative="a lossless 50 Ω line, a 3.3 V step and a source that is also 50 Ω, so the echo is absorbed when it returns and there is only one bounce."
      description={`A 3.3 V step through a 50 ohm source launches 1.65 V into a 50 ohm line ending in ${ohms(rl)}. Reflection coefficient ${sgn(g)}, so the reflected wave is ${volts(r.reflected)}. The load sees ${r.final.toFixed(2)} V from time T. The source end sees 1.65 V until 2T, then ${r.final.toFixed(2)} V.`}
      controls={
        <>
          {[0, 50, Infinity].map((v) => (
            <Button key={v} onClick={() => setRl(v)} primary={rl === v}>{v === 0 ? 'Short' : v === 50 ? 'Matched 50 Ω' : 'Open'}</Button>
          ))}
          <Readout label="Γ = (RL − 50) ÷ (RL + 50)" value={sgn(g)} tone={Math.abs(g) < 0.005 ? 'good' : undefined} />
          <Readout label="Reflected wave" value={`${sgn(g)} × 1.65 = ${volts(r.reflected)}`} />
          <Readout label="Steady current in RL" value={rl === Infinity ? '0 mA' : `${(r.current * 1000).toFixed(0)} mA`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A line ending in a resistor, with the incident and reflected waves">
        {/* source */}
        <circle cx={xSrc} cy={sy + 8} r="13" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
        <path d={`M${xSrc - 8},${sy + 13} h5 v-10 h8`} fill="none" stroke={ui.ink} strokeWidth="1.5" />
        <text x={xSrc} y={sy - 14} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>3.3 V</text>
        <line x1={xSrc} x2={xSrc} y1={sy + 21} y2={sy + 32} stroke={ui.ink} strokeWidth="1.5" />
        <line x1={xSrc - 8} x2={xSrc + 8} y1={sy + 32} y2={sy + 32} stroke={ui.ink} strokeWidth="1.5" />
        <path d={`M${xSrc + 13},${sy + 8} H${xLine0 - 62} l4,-7 l8,14 l8,-14 l8,14 l8,-14 l8,14 l4,-7 H${xLine0}`} fill="none" stroke={ui.ink} strokeWidth="1.8" />
        <text x={xLine0 - 34} y={sy - 8} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>{`Rs ${RS} Ω`}</text>

        {/* the line */}
        <line x1={xLine0} x2={xLine1} y1={sy + 4} y2={sy + 4} stroke={ui.ink} strokeWidth="2" />
        <line x1={xLine0} x2={xLine1} y1={sy + 12} y2={sy + 12} stroke={ui.ink} strokeWidth="2" />
        <text x={midLine} y={sy + 30} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{`line: Z0 = ${Z0} Ω, delay T`}</text>

        {/* incident wave */}
        <line x1={xLine0 + 10} x2={xLine1 - 16} y1={sy - 12} y2={sy - 12} stroke={signal.high} strokeWidth="3" />
        <path d={`M${xLine1 - 8},${sy - 12} l-10,-6 v12 Z`} fill={signal.high} />
        <text x={midLine} y={sy - 20} textAnchor="middle" fontSize={fs} fontWeight="700" fill={signal.high}>incident 1.65 V →</text>

        {/* reflected wave */}
        {Math.abs(g) >= 0.005 ? (
          <g>
            <line x1={xLine1 - 10} x2={xLine0 + 18} y1={sy + 44} y2={sy + 44} stroke={reflCol} strokeWidth={reflW} />
            <path d={`M${xLine0 + 8},${sy + 44} l10,-${3 + reflW} v${6 + 2 * reflW} Z`} fill={reflCol} />
            <text x={midLine} y={sy + 66} textAnchor="middle" fontSize={fs} fontWeight="700" fill={reflCol}>{`← reflected ${volts(r.reflected)}`}</text>
          </g>
        ) : (
          <text x={midLine} y={sy + 58} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ok}>no reflection</text>
        )}

        {/* load resistor to ground */}
        <path d={`M${xLine1},${sy + 8} H${xLoad}`} fill="none" stroke={ui.ink} strokeWidth="1.8" />
        {rl === Infinity ? (
          <g>
            <line x1={xLoad} x2={xLoad} y1={sy + 8} y2={sy + 16} stroke={ui.ink} strokeWidth="1.8" />
            <line x1={xLoad} x2={xLoad} y1={sy + 40} y2={sy + 56} stroke={ui.ink} strokeWidth="1.8" />
          </g>
        ) : rl === 0 ? (
          <line x1={xLoad} x2={xLoad} y1={sy + 8} y2={sy + 56} stroke={ui.ink} strokeWidth="1.8" />
        ) : (
          <path d={`M${xLoad},${sy + 8} v8 l-6,3 l12,5 l-12,5 l12,5 l-12,5 l6,3 v15`} fill="none" stroke={ui.accent} strokeWidth="2.2" />
        )}
        <line x1={xLoad - 9} x2={xLoad + 9} y1={sy + 56} y2={sy + 56} stroke={ui.ink} strokeWidth="1.5" />
        <line x1={xLoad - 5} x2={xLoad + 5} y1={sy + 60} y2={sy + 60} stroke={ui.ink} strokeWidth="1.5" />
        <text x={xLoad + 12} y={sy + 34} fontSize={fs} fontWeight="800" fill={ui.accent}>RL</text>
        <text x={xLoad} y={sy - 14} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.accent}>{ohms(rl)}</text>

        {/* RL scale, linear in Γ */}
        <text x={tk(-1)} y={ty - 34} fontSize={fs} fontWeight="700" fill={ui.ink}>load resistor RL</text>
        <text x={narrow ? W / 2 : tk(1)} y={narrow ? ty + 46 : ty - 34} textAnchor={narrow ? 'middle' : 'end'} fontSize={fs} fill={reflCol} fontWeight="700">{status}</text>
        <line x1={tk(-1)} x2={tk(1)} y1={ty} y2={ty} stroke={ui.ink2} strokeWidth="3" strokeLinecap="round" />
        {TICKS.map((t) => {
          const tg = gamma(t.r);
          return (
            <g key={t.label}>
              <line x1={tk(tg)} x2={tk(tg)} y1={ty - 6} y2={ty + 6} stroke={ui.ink2} />
              <text x={tk(tg)} y={ty - 12} textAnchor="middle" fontSize={fs - 1.5} fill={t.r === 50 ? ui.ok : ui.ink2} fontWeight={t.r === 50 ? 800 : 400}>{t.label}</text>
              <text x={tk(tg)} y={ty + 22} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{sgn(tg)}</text>
            </g>
          );
        })}
        <text x={tk(-1) - 26} y={ty + 22} textAnchor="end" fontSize={fs - 2} fontWeight="700" fill={ui.ink2}>Γ</text>
        <DragHandle
          svgRef={svgRef}
          x={tk(g)}
          y={ty}
          axis="x"
          label="Load resistor RL"
          valueText={`${ohms(rl)}, reflection coefficient ${sgn(g)}`}
          onDrag={(p) => setRl(fromTrack(Math.min(1, Math.max(-1, tk.invert(p.x)))))}
          onStep={(dir, big) => setRl(fromTrack(Math.min(1, Math.max(-1, g + dir * (big ? 0.2 : 0.05)))))}
        />

        <Plot {...plots[0]} h={ph} fs={fs} steps={r.load.slice(1)} final={r.final} title="Voltage at the load" />
        <Plot {...plots[1]} h={ph} fs={fs} steps={[[0, r.incident], [2, r.final]]} final={r.final} title="At the source (what a TDR shows)" />
      </svg>
    </FigureFrame>
  );
}
