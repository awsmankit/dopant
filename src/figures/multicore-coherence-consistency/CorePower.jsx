import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { SvgButton } from './parts.jsx';
import { useNarrow } from './useNarrow.js';
import { corePower, coreThroughput, clockForBudget } from './multicoreModel.js';

// Aha: at the same power budget, several slower cores get more work done than one fast core, because
// power grows much faster than the clock rate (here ∝ clock³), while work grows only with the clock.

const W = 420;
const H = 380;
const F_MIN = 0.3;
const MAX_CORES = 8;
const TOP = 58;
const BOT = 196;
const yOf = (f) => BOT - (BOT - TOP) * f;
const fOf = (y) => Math.min(1, Math.max(F_MIN, (BOT - y) / (BOT - TOP)));
const GX0 = 120;
const GX1 = 400;
const GMAX = 4;
const gx = (v) => GX0 + ((GX1 - GX0) * Math.min(v, GMAX)) / GMAX;
const fmt = (v) => v.toFixed(2);

function Gauge({ y, label, value, budget, tone, sm }) {
  const over = value > GMAX;
  return (
    <g>
      <text x={14} y={y + 15} fontSize="13" fontWeight="800" fill={ui.ink}>
        {label}
      </text>
      <rect x={GX0} y={y} width={GX1 - GX0} height={22} rx="4" fill="#fffaf0" stroke={ui.ink2} />
      <rect x={GX0} y={y} width={gx(value) - GX0} height={22} rx="4" fill={tone} style={{ transition: 'width 120ms' }} />
      {[0, 1, 2, 3, 4].map((t) => (
        <g key={t}>
          <line x1={gx(t)} x2={gx(t)} y1={y + 22} y2={y + 27} stroke={ui.ink2} />
          <text x={gx(t)} y={y + 39} fontSize={sm} textAnchor="middle" fill={ui.ink2}>
            {t}
          </text>
        </g>
      ))}
      {budget && (
        <g>
          <line x1={gx(1)} x2={gx(1)} y1={y - 8} y2={y + 30} stroke={ui.ink} strokeWidth="2" strokeDasharray="4 3" />
          <text x={gx(1) + 4} y={y - 10} fontSize={sm} fill={ui.ink}>
            budget
          </text>
        </g>
      )}
      <text x={Math.min(gx(value) + 6, GX1 - 4)} y={y + 16} fontSize="13" fontWeight="800" textAnchor={gx(value) > GX1 - 50 ? 'end' : 'start'} fill={gx(value) > GX1 - 50 ? '#fff' : ui.ink}>
        {over ? `${fmt(value)} ›` : fmt(value)}
      </text>
    </g>
  );
}

export default function CorePower() {
  const svgRef = useRef(null);
  const [wrapRef, narrow] = useNarrow(480);
  const sm = narrow ? 14 : 11;
  const [cores, setCores] = useState(2);
  const [f, setF] = useState(0.8);
  const power = corePower(cores, f);
  const work = coreThroughput(cores, f);
  const overBudget = power > 1.03;
  const cw = Math.min(44, (300 - (cores - 1) * 8) / cores);
  const x0 = 24;
  const setClock = (v) => setF(Math.round(Math.min(1, Math.max(F_MIN, v)) * 100) / 100);
  const fit = () => setClock(clockForBudget(cores));

  return (
    <FigureFrame
      title="Many slower cores beat one fast core"
      kind="interactive"
      hint="Drag the orange clock handle up and down, and add or remove cores. Try to get the most work done without crossing the power budget."
      caption="Two cores at 0.8 of the full clock use about the power of one full-speed core (2 × 0.8³ = 1.02) but do 1.6 times the work. Power grows much faster than the clock rate, so slower cores spend a power budget better, if the software can split the work."
      illustrative="Power per core is taken as proportional to clock³ (supply voltage scaled with the clock), leakage is ignored, and the work is assumed to split perfectly between cores, which real programs rarely do."
      description={`${cores} core${cores > 1 ? 's' : ''} at ${fmt(f)} of the full clock rate. Power ${fmt(power)} and work per second ${fmt(work)}, both relative to one core at the full clock. ${overBudget ? 'Over' : 'Within'} the power budget of 1.`}
      controls={
        <>
          <Button onClick={fit} primary>
            Fit the power budget
          </Button>
          <Readout label="Cores" value={cores} />
          <Readout label="Clock" value={`${fmt(f)} × full`} />
          <Readout label="Power" value={fmt(power)} tone={overBudget ? 'bad' : 'good'} />
          <Readout label="Work per second" value={fmt(work)} />
        </>
      }
    >
      <div ref={wrapRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 580, margin: '0 auto' }} role="group" aria-label="Cores with a shared clock-rate handle, and power and work gauges">
        <text x={14} y={22} fontSize="14" fontWeight="800" fill={ui.ink}>
          {cores} core{cores > 1 ? 's' : ''}, each at {Math.round(f * 100)} % of the full clock
        </text>
        <text x={14} y={40} fontSize={sm} fill={ui.ink2}>
          bar height = clock rate
        </text>
        {Array.from({ length: cores }, (_, i) => {
          const x = x0 + i * (cw + 8);
          return (
            <g key={i}>
              <rect x={x} y={TOP} width={cw} height={BOT - TOP} rx="5" fill="#fffaf0" stroke={ui.ink2} />
              <rect x={x + 3} y={yOf(f)} width={cw - 6} height={BOT - yOf(f) - 3} rx="3" fill={ui.accentSoft} opacity="0.85" />
              <text x={x + cw / 2} y={BOT + 15} fontSize={sm} textAnchor="middle" fill={ui.ink2}>
                {cw > 30 && !narrow ? `core ${i}` : i}
              </text>
            </g>
          );
        })}
        <line x1={x0 - 6} x2={340} y1={yOf(f)} y2={yOf(f)} stroke={ui.accent} strokeWidth="2" strokeDasharray="5 4" />
        <line x1={x0 - 6} x2={340} y1={yOf(1)} y2={yOf(1)} stroke={ui.ink2} strokeWidth="1" />
        <text x={340} y={yOf(1) - 6} fontSize={sm} textAnchor="end" fill={ui.ink2}>
          full clock
        </text>
        <DragHandle
          svgRef={svgRef}
          x={360}
          y={yOf(f)}
          axis="y"
          label="Clock rate of every core"
          valueText={`${Math.round(f * 100)} % of the full clock`}
          onDrag={({ y }) => setClock(fOf(y))}
          onStep={(dir, big) => setClock(f + dir * (big ? 0.1 : 0.01))}
        />
        <SvgButton x={x0} y={BOT + 24} w={86} h={28} label="− core" ariaLabel="Remove a core" tone={cores > 1 ? ui.ink2 : '#c9b79c'} onClick={() => setCores((n) => Math.max(1, n - 1))} />
        <SvgButton x={x0 + 96} y={BOT + 24} w={86} h={28} label="+ core" ariaLabel="Add a core" tone={cores < MAX_CORES ? ui.ink2 : '#c9b79c'} onClick={() => setCores((n) => Math.min(MAX_CORES, n + 1))} />
        <Gauge y={276} label="Power" value={power} budget tone={overBudget ? ui.bad : ui.ok} sm={sm} />
        <Gauge y={334} label={narrow ? 'Work' : 'Work / second'} value={work} tone={ui.blue} sm={sm} />
        <text x={GX1} y={256} fontSize={sm} textAnchor="end" fill={ui.ink2}>
          1 = one core at the full clock
        </text>
      </svg>
      </div>
    </FigureFrame>
  );
}
