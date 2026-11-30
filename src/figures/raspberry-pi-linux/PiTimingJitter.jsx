import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { piLateness, mcuLateness, edgeTimes, worstLate } from './piModel.js';

// A microcontroller's timer and a Python loop on the Pi both try to switch a pin on the same beat.
// Drag the "busy" meter up: the Pi's edges arrive later and more unevenly; the strip below stacks
// many edges on top of each other, the way an oscilloscope's persistence would.

const SHOWN = 12; // edges drawn in the traces (six periods)
const STACK = 80; // edges stacked in the strip

function trace(late, x0, x1, yHi, yLo) {
  const t = edgeTimes(late);
  const span = SHOWN;
  const X = (u) => x0 + (u / span) * (x1 - x0);
  const pts = [[x0, yLo]];
  let level = 0;
  for (let k = 0; k < SHOWN; k++) {
    const x = X(t[k]);
    pts.push([x, level ? yHi : yLo]);
    level = 1 - level;
    pts.push([x, level ? yHi : yLo]);
  }
  pts.push([x1, level ? yHi : yLo]);
  return pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
}

export default function PiTimingJitter() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [busy, setBusy] = useState(0.2);
  const [seed, setSeed] = useState(7);

  const piLate = useMemo(() => piLateness(STACK, busy, seed), [busy, seed]);
  const mcuLate = useMemo(() => mcuLateness(STACK), []);
  const worst = worstLate(piLate);

  const W = narrow ? 420 : 700;
  const x0 = narrow ? 78 : 110;
  const x1 = W - 16;
  const rows = [
    { label: 'microcontroller timer', late: mcuLate, y: 46, color: ui.blue },
    { label: 'Raspberry Pi, Python loop', late: piLate, y: 146, color: ui.accent },
  ];
  const TH = 52; // trace height
  const strip = { y: 256, h: 70 };
  const H = strip.y + strip.h + 34;
  const X = (u) => x0 + (u / SHOWN) * (x1 - x0);
  // strip: one half period wide, lateness 0..0.8 shown across it
  const sx0 = x0;
  const sx1 = x1;
  const SX = (l) => sx0 + (l / 0.8) * (sx1 - sx0);

  const meter = { x: narrow ? 26 : 40, y0: 60, y1: 300 };
  const MY = (b) => meter.y1 - b * (meter.y1 - meter.y0);
  const pct = (v) => `${Math.round(v * 100)} %`;

  return (
    <FigureFrame
      title="Timer edges against Linux edges"
      kind="interactive"
      hint="Drag the orange handle on the busy meter up and down, then press Run again for a new run."
      caption="Every edge from the microcontroller's timer lands on its dashed beat. Every edge from the Pi's Python loop is a little late, by a different amount each time, and much later when the Pi is busy. That spread is jitter."
      illustrative="the lateness values are invented to show the pattern; real ones depend on the load, the kernel and the library."
      description={`Two square waves meant to switch every half period. The microcontroller's edges are all exactly on time. The Pi's edges are late by up to ${pct(worst)} of a half period with the rest of the Pi ${pct(busy)} busy.`}
      controls={<Button onClick={() => setSeed((s) => s + 1)}>Run again</Button>}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two square waves, one steady and one jittery, and a busy meter" style={{ userSelect: 'none' }}>
        {/* beat lines */}
        {Array.from({ length: SHOWN }, (_, k) => (
          <line key={k} x1={X(k)} x2={X(k)} y1={30} y2={rows[1].y + TH + 6} stroke={ui.ink2} strokeDasharray="3 4" opacity="0.45" />
        ))}
        {rows.map((r) => (
          <g key={r.label}>
            <text x={x0} y={r.y - 10} fontSize="13" fontWeight="700" fill={r.color}>{r.label}</text>
            <polyline points={trace(r.late, x0, x1, r.y + 6, r.y + TH)} fill="none" stroke={r.color} strokeWidth="2.6" strokeLinejoin="round" />
          </g>
        ))}
        <text x={x1} y={rows[1].y + TH + 22} textAnchor="end" fontSize="11.5" fill={ui.ink2}>dashed lines: when each edge should happen</text>

        {/* stacked edges */}
        <text x={sx0} y={strip.y - 10} fontSize="12.5" fontWeight="700" fill={ui.ink}>{STACK} edges stacked: how late each one was</text>
        <rect x={sx0} y={strip.y} width={sx1 - sx0} height={strip.h} fill="#fffaf0" stroke={ui.grid} />
        <line x1={sx0} x2={sx1} y1={strip.y + strip.h / 2} y2={strip.y + strip.h / 2} stroke={ui.grid} />
        {mcuLate.map((l, i) => (
          <line key={`m${i}`} x1={SX(l)} x2={SX(l)} y1={strip.y + 4} y2={strip.y + strip.h / 2 - 4} stroke={ui.blue} strokeWidth="2" opacity="0.35" />
        ))}
        {piLate.map((l, i) => (
          <line key={`p${i}`} x1={SX(l)} x2={SX(l)} y1={strip.y + strip.h / 2 + 4} y2={strip.y + strip.h - 4} stroke={ui.accent} strokeWidth="2" opacity="0.4" />
        ))}
        <text x={sx0 + 6} y={strip.y + 22} fontSize="11.5" fill={ui.blue} fontWeight="700" dx={8}>timer</text>
        <text x={sx1 - 6} y={strip.y + strip.h - 10} textAnchor="end" fontSize="11.5" fill={ui.accent} fontWeight="700">Pi</text>
        {[0, 0.2, 0.4, 0.6, 0.8].map((v) => (
          <text key={v} x={SX(v)} y={strip.y + strip.h + 16} textAnchor={v === 0 ? 'start' : v === 0.8 ? 'end' : 'middle'} fontSize="11" fill={ui.ink2}>{v === 0 ? 'on time' : `${v * 100} %`}</text>
        ))}
        <text x={(sx0 + sx1) / 2} y={strip.y + strip.h + 32} textAnchor="middle" fontSize="11" fill={ui.ink2}>lateness, as a share of the half period</text>

        {/* busy meter */}
        <text x={meter.x} y={meter.y0 - 30} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.ink}>Pi busy</text>
        <text x={meter.x} y={meter.y0 - 14} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.accent}>{pct(busy)}</text>
        <rect x={meter.x - 9} y={meter.y0} width="18" height={meter.y1 - meter.y0} rx="9" fill="#eadbc0" />
        <rect x={meter.x - 9} y={MY(busy)} width="18" height={meter.y1 - MY(busy)} rx="9" fill={signal.high} opacity="0.55" />
        <DragHandle
          svgRef={svgRef}
          x={meter.x}
          y={MY(busy)}
          axis="y"
          label="How busy the rest of the Pi is"
          valueText={pct(busy)}
          onDrag={({ y }) => setBusy(Math.max(0, Math.min(1, (meter.y1 - y) / (meter.y1 - meter.y0))))}
          onStep={(dir, big) => setBusy((b) => Math.max(0, Math.min(1, Math.round((b + dir * (big ? 0.25 : 0.05)) * 100) / 100)))}
        />
      </svg>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', margin: '6px 12px 0' }}>
        <Readout label="Latest timer edge" value="on time" tone="good" />
        <Readout label="Latest Pi edge" value={`${pct(worst)} of a half period`} tone={worst > 0.25 ? 'bad' : undefined} />
      </div>
    </FigureFrame>
  );
}
