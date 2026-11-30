import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from './cacheUi.js';
import { LATENCY, latencyZone, latencyRatio, formatKiB } from './cacheLessonsModel.js';

// The measured latency staircase: the learner drags the working-set size along the curve and watches
// the time per load step up as the buffer outgrows each level, while the hierarchy beside the plot
// lights the level the data now lives in.

const TIERS = [
  { key: 'reg', name: 'Registers', sub: '32 words in RISC-V', w: 0.56 },
  { key: 'l1', name: 'L1 cache', sub: 'tens of KiB, SRAM', w: 0.7 },
  { key: 'mid', name: 'L2 and L3 caches', sub: 'hundreds of KiB to MiB, SRAM', w: 0.86 },
  { key: 'dram', name: 'Main memory', sub: 'GiB, DRAM', w: 1 },
];
const LIT = { l1: ['l1'], mid: ['mid'], edge: ['mid', 'dram'], dram: ['dram'] };
const ZONES = [
  { from: 4, to: 64, label: 'fits in L1' },
  { from: 64, to: 4096, label: 'larger caches' },
  { from: 16384, to: 262144, label: 'DRAM' },
];

export default function LatencyStaircase() {
  const [i, setI] = useState(4); // 1 MiB
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const p = LATENCY[i];
  const zone = latencyZone(p.kib);

  const W = narrow ? 360 : 760;
  const P = narrow ? { x0: 48, x1: 340, y0: 34, y1: 262 } : { x0: 62, x1: 470, y0: 34, y1: 280 };
  const pyr = narrow ? { x: 20, y: 346, w: 320, h: 40 } : { x: 520, y: 70, w: 220, h: 50 };
  const H = narrow ? pyr.y + TIERS.length * (pyr.h + 6) + 10 : 330;
  const fs = narrow ? 12 : 12.5;

  const x = log10([4, 262144], [P.x0 + 8, P.x1 - 8]);
  const y = log10([0.5, 200], [P.y1, P.y0]);
  const path = LATENCY.map((q, k) => `${k ? 'L' : 'M'}${x(q.kib)},${y(q.ns)}`).join('');
  const snap = (px) => {
    let best = 0;
    LATENCY.forEach((q, k) => {
      if (Math.abs(x(q.kib) - px) < Math.abs(x(LATENCY[best].kib) - px)) best = k;
    });
    return best;
  };
  const lit = LIT[zone.key];
  const desc = `Measured time per dependent load against buffer size on one machine: ${LATENCY.map((q) => `${formatKiB(q.kib)} ${q.ns} ns`).join(', ')}. Selected: a ${formatKiB(p.kib)} buffer takes about ${p.ns} ns per load, ${latencyRatio(p.ns)} times the smallest, and lives in ${zone.name}.`;

  return (
    <FigureFrame
      title="Memory gets slower in steps"
      hint="Drag the orange dot to a bigger buffer and watch where the data has to live."
      caption="While the data fits in a small cache, each load takes about 1 ns. Once it outgrows every cache it comes from DRAM, about 100 times slower. Each level is bigger and slower than the one above it."
      illustrative="measured on one laptop-class machine in 2026; your steps will fall at your own cache sizes. The zone names are read from the steps, not from that machine's data sheet."
      description={desc}
      controls={
        <>
          <Readout label="Buffer size" value={formatKiB(p.kib)} />
          <Readout label="Time per load" value={`about ${p.ns} ns`} tone={p.ns > 50 ? 'bad' : p.ns <= 1 ? 'good' : undefined} />
          <Readout label="Compared with L1" value={`${latencyRatio(p.ns)}×`} />
        </>
      }
    >
      <div ref={wrapRef} style={{ maxWidth: narrow ? 460 : 860, margin: '0 auto' }}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Latency against buffer size, with the memory hierarchy" style={{ userSelect: 'none' }}>
          {/* zones */}
          {ZONES.map((z, k) => (
            <g key={z.label}>
              <rect x={x(z.from)} y={P.y0} width={x(z.to) - x(z.from)} height={P.y1 - P.y0} fill={k === 1 ? '#f6e3c3' : k === 0 ? '#e5eedf' : '#f3d9d2'} opacity="0.7" />
              <text x={(x(z.from) + x(z.to)) / 2} y={P.y0 + 14} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink2}>{z.label}</text>
            </g>
          ))}
          {/* axes */}
          {[1, 10, 100].map((v) => (
            <g key={v}>
              <line x1={P.x0} x2={P.x1} y1={y(v)} y2={y(v)} stroke={ui.grid} />
              <text x={P.x0 - 6} y={y(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v} ns</text>
            </g>
          ))}
          <line x1={P.x0} x2={P.x1} y1={P.y1} y2={P.y1} stroke={ui.ink2} />
          <line x1={P.x0} x2={P.x0} y1={P.y0} y2={P.y1} stroke={ui.ink2} />
          {LATENCY.filter((_, k) => k % 2 === 0).map((q) => (
            <text key={q.kib} x={x(q.kib)} y={P.y1 + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{formatKiB(q.kib)}</text>
          ))}
          <text x={(P.x0 + P.x1) / 2} y={P.y1 + 34} textAnchor="middle" fontSize={fs} fill={ui.ink}>buffer size (log scale)</text>
          <text x={P.x0} y={P.y0 - 12} fontSize={fs} fontWeight="700" fill={ui.ink}>time per load (log scale)</text>

          <path d={path} fill="none" stroke={ui.ink} strokeWidth="2.2" />
          {LATENCY.map((q, k) => (
            <circle key={q.kib} cx={x(q.kib)} cy={y(q.ns)} r="4" fill={k === i ? ui.accent : ui.paper} stroke={ui.ink} strokeWidth="1.5" style={{ cursor: 'pointer' }} onClick={() => setI(k)} />
          ))}
          <text
            x={x(p.kib) + (i > 5 ? -14 : 14)}
            y={y(p.ns) + (i > 5 ? 22 : -12)}
            textAnchor={i > 5 ? 'end' : 'start'}
            fontSize={fs + 1}
            fontWeight="800"
            fill={ui.accent}
            stroke={ui.paper}
            strokeWidth="4"
            paintOrder="stroke"
          >
            {formatKiB(p.kib)}: {p.ns} ns
          </text>
          <DragHandle
            svgRef={svgRef}
            x={x(p.kib)}
            y={y(p.ns)}
            axis="x"
            label="Buffer size"
            valueText={`${formatKiB(p.kib)}, about ${p.ns} ns per load`}
            onDrag={(pt) => setI(snap(pt.x))}
            onStep={(d) => setI(Math.max(0, Math.min(LATENCY.length - 1, i + d)))}
          />

          {/* the hierarchy */}
          <text x={pyr.x + pyr.w / 2} y={pyr.y - (narrow ? 12 : 16)} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>
            {narrow ? 'Where the data lives' : 'Where the data lives now'}
          </text>
          {TIERS.map((t, k) => {
            const on = lit.includes(t.key);
            const w = pyr.w * t.w;
            const tx = pyr.x + (pyr.w - w) / 2;
            const ty = pyr.y + k * (pyr.h + 6);
            return (
              <g key={t.key}>
                <rect x={tx} y={ty} width={w} height={pyr.h} rx="6" fill={on ? '#fde2cc' : ui.paper} stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 2.5 : 1.2} />
                <text x={pyr.x + pyr.w / 2} y={ty + pyr.h / 2 - 2} textAnchor="middle" fontSize={fs} fontWeight="800" fill={on ? ui.accent : ui.ink}>{t.name}</text>
                <text x={pyr.x + pyr.w / 2} y={ty + pyr.h / 2 + 13} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{t.sub}</text>
              </g>
            );
          })}
          {!narrow && (
            <g fontSize={fs - 1} fill={ui.ink2}>
              <text x={pyr.x} y={pyr.y + 4 * (pyr.h + 6) + 14}>↑ smaller, faster, closer to the core</text>
            </g>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}
