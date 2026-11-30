import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear, log10 } from '../kit/scales.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { dennardAt, MAX_GEN } from './scalingModel.js';

// Power density over six process generations (each a 0.7× shrink that doubles transistors per area).
// The learner drags a cursor through the generations, and drags the red flag that marks when the supply
// voltage stops falling. Before the flag, Dennard's rules keep power density flat; after it, every
// shrink makes the chip hotter per mm², so a growing share of it has to sit idle.

const GRID = 8; // the chip drawing: 8 × 8 blocks
const fmt = (v) => (v >= 10 ? v.toFixed(0) : v.toFixed(2).replace(/\.?0+$/, ''));

export default function DennardPowerDensity() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [gen, setGen] = useState(4);
  const [stop, setStop] = useState(2);

  const W = narrow ? 420 : 720;
  const P = narrow ? { l: 52, r: 404, t: 40, b: 290 } : { l: 58, r: 470, t: 40, b: 300 };
  const chip = narrow ? { x: 120, y: 400, s: 180 } : { x: 520, y: 90, s: 170 };
  const H = narrow ? chip.y + chip.s + 58 : 364;
  const fs = narrow ? 13 : 12.5;

  const x = linear([0, MAX_GEN], [P.l, P.r]);
  const y = log10([0.5, 64], [P.b, P.t]);
  const at = dennardAt(gen, stop);
  const line = (key) =>
    Array.from({ length: MAX_GEN + 1 }, (_, n) => `${x(n)},${y(Math.min(64, dennardAt(n, stop)[key]))}`).join(' ');
  const lit = Math.round(GRID * GRID * at.usable);
  const snap = (v) => Math.min(MAX_GEN, Math.max(0, Math.round(x.invert(v))));
  const cell = chip.s / GRID;

  return (
    <FigureFrame
      title="Dennard scaling, and what happened when it stopped"
      kind="interactive"
      hint="Drag the orange dot through the generations. Then drag the red flag to choose when the voltage stops falling."
      caption="While voltage shrinks with size, twice the transistors use the same power per mm². Once voltage stops falling, each shrink makes the chip hotter per mm², so at the same clock only part of it can run at once."
      illustrative="each generation shrinks lengths by 0.7 (area by half); dynamic power only (C × V² × f), so leakage would make it worse; generations are steps, not dates."
      description={`Generation ${gen}, voltage stops falling after generation ${stop}. Transistors per mm²: ${at.transistors} times generation 0. Supply voltage ${fmt(at.voltage)} of the original. Power density at a held clock: ${fmt(at.powerDensity)} times; if the clock kept rising: ${fmt(at.powerDensityFastClock)} times. At generation 0's power density, ${Math.round(at.usable * 100)} % of the chip can switch at once.`}
      controls={
        <>
          <Readout label="Transistors per mm²" value={`×${at.transistors}`} />
          <Readout label="Supply voltage" value={`×${fmt(at.voltage)}`} />
          <Readout label="Power per mm²" value={`×${fmt(at.powerDensity)}`} tone={at.powerDensity > 1.01 ? 'bad' : 'good'} />
          <Readout label="Can run at once" value={`${Math.round(at.usable * 100)} %`} tone={at.usable < 0.99 ? 'bad' : 'good'} />
          <Button onClick={() => setStop(MAX_GEN)}>Dennard forever</Button>
          <Button onClick={() => { setGen(4); setStop(2); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Power density against process generation">
        {/* after-the-stop shading */}
        {stop < MAX_GEN && <rect x={x(stop)} y={P.t} width={P.r - x(stop)} height={P.b - P.t} fill={ui.bad} opacity="0.06" />}
        {[0.5, 1, 2, 4, 8, 16, 32, 64].map((v) => (
          <g key={v}>
            <line x1={P.l} x2={P.r} y1={y(v)} y2={y(v)} stroke={ui.grid} />
            <text x={P.l - 8} y={y(v) + 4} textAnchor="end" fontSize={fs} fill={ui.ink2}>×{v}</text>
          </g>
        ))}
        {Array.from({ length: MAX_GEN + 1 }, (_, n) => (
          <text key={n} x={x(n)} y={P.b + 28} textAnchor="middle" fontSize={fs} fill={ui.ink2}>{n}</text>
        ))}
        <text x={(P.l + P.r) / 2} y={P.b + 48} textAnchor="middle" fontSize={fs} fill={ui.ink}>process generation (each: 2× transistors per mm²)</text>
        <text x={P.l - 8} y={P.t - 16} fontSize={fs} fontWeight="700" fill={ui.ink}>power per mm²</text>

        <polyline points={line('powerDensityFastClock')} fill="none" stroke={ui.blue} strokeWidth="2" strokeDasharray="6 4" />
        <polyline points={line('powerDensity')} fill="none" stroke={ui.ink} strokeWidth="3" />
        <line x1={P.l} x2={P.r} y1={y(1)} y2={y(1)} stroke={ui.ok} strokeWidth="2" strokeDasharray="2 3" />
        <text x={P.r - 4} y={y(1) + 16} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ok}>Dennard: flat</text>
        {stop < MAX_GEN - 1 && (
          <>
            <text x={P.r - 4} y={y(dennardAt(MAX_GEN, stop).powerDensity) - 8} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>clock held</text>
            {dennardAt(MAX_GEN, stop).powerDensityFastClock <= 64 && (
              <text x={P.r - 4} y={y(dennardAt(MAX_GEN, stop).powerDensityFastClock) - 8} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.blue}>clock still rising</text>
            )}
          </>
        )}

        {/* the cursor */}
        <line x1={x(gen)} x2={x(gen)} y1={P.t} y2={P.b} stroke={ui.accent} strokeWidth="1.5" opacity="0.6" />
        <circle cx={x(gen)} cy={y(Math.min(64, at.powerDensity))} r="5" fill={ui.ink} />
        <DragHandle
          svgRef={svgRef}
          x={x(gen)}
          y={P.b}
          axis="x"
          label="Process generation"
          valueText={`generation ${gen}`}
          onDrag={({ x: px }) => setGen(snap(px))}
          onStep={(d) => setGen((g) => Math.min(MAX_GEN, Math.max(0, g + d)))}
        />

        {/* the "voltage stops falling" flag */}
        <DragHandle
          svgRef={svgRef}
          x={x(stop)}
          y={P.t}
          axis="x"
          label="Generation after which the voltage stops falling"
          valueText={stop >= MAX_GEN ? 'voltage keeps falling' : `after generation ${stop}`}
          onDrag={({ x: px }) => setStop(snap(px))}
          onStep={(d) => setStop((s) => Math.min(MAX_GEN, Math.max(0, s + d)))}
        >
          <line x1="0" x2="0" y1="0" y2={P.b - P.t} stroke={ui.bad} strokeWidth="2" strokeDasharray="5 4" />
          <path d="M0,-14 L0,6 M0,-14 L20,-9 L0,-4 Z" fill={ui.bad} stroke={ui.bad} strokeWidth="2" />
        </DragHandle>
        <text
          x={stop > MAX_GEN / 2 ? x(stop) - 8 : x(stop) + 24}
          y={P.t - 4}
          textAnchor={stop > MAX_GEN / 2 ? 'end' : 'start'}
          fontSize={fs}
          fontWeight="700"
          fill={ui.bad}
        >
          {stop >= MAX_GEN ? 'voltage keeps falling' : 'voltage stops falling'}
        </text>

        {/* the chip: which blocks can run within generation 0's power per mm² */}
        <text x={chip.x + chip.s / 2} y={chip.y - 30} textAnchor="middle" fontSize={fs + 1} fontWeight="700" fill={ui.ink}>Chip at generation {gen}</text>
        <text x={chip.x + chip.s / 2} y={chip.y - 12} textAnchor="middle" fontSize={fs} fill={ui.ink2}>same power per mm² as gen 0</text>
        {Array.from({ length: GRID * GRID }, (_, i) => {
          const r = Math.floor(i / GRID);
          const c = i % GRID;
          return (
            <rect
              key={i}
              x={chip.x + c * cell + 1}
              y={chip.y + r * cell + 1}
              width={cell - 2}
              height={cell - 2}
              rx="2"
              fill={i < lit ? ui.accentSoft : '#5a4a3c'}
              opacity={i < lit ? 0.95 : 0.55}
            />
          );
        })}
        <text x={chip.x + chip.s / 2} y={chip.y + chip.s + 20} textAnchor="middle" fontSize={fs} fontWeight="700" fill={lit < GRID * GRID ? ui.bad : ui.ok}>
          {lit < GRID * GRID ? `${Math.round(at.usable * 100)} % can run; the rest must idle` : 'all of it can run'}
        </text>
        <text x={chip.x + chip.s / 2} y={chip.y + chip.s + 38} textAnchor="middle" fontSize={fs - 0.5} fill={ui.ink2}>
          {at.transistors}× the transistors of gen 0
        </text>
      </svg>
    </FigureFrame>
  );
}
