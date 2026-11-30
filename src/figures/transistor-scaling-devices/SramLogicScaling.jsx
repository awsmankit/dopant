import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { MEASURED_CELLS, ROADMAP, sramVsLogic } from './scalingModel.js';

// One AI chip design (the same logic, the same SRAM bits) carried forward along the IRDS 2022 roadmap.
// The learner drags the year; the logic shrinks with the roadmap's digital block area, the SRAM with its
// bit-cell area, so memory takes a growing share of the die. Beside it: measured bit cells from papers.

const STEPS = ROADMAP.filter((r) => r.sram);
const LOGIC = '#d9621f';
const SRAM = ui.blue;
const pct = (v) => `${Math.round(v * 100)} %`;
const x2 = (v) => `${v.toFixed(2)}×`;

export default function SramLogicScaling() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [idx, setIdx] = useState(2);
  const year = STEPS[idx].year;
  const s = sramVsLogic(year);

  const W = narrow ? 420 : 720;
  const fs = narrow ? 13 : 12.5;
  const side0 = narrow ? 230 : 250;
  const die = { x: narrow ? 95 : 40, y: 96 };
  const tl = linear([2022, 2028], [die.x + 10, die.x + side0 - 10]);
  const side = side0 * Math.sqrt(s.total);
  const logicW = side * (s.logic / s.total);
  const bars = narrow ? { x: 40, y: die.y + side0 + 70, w: 300 } : { x: 380, y: 110, w: 300 };
  const H = narrow ? bars.y + 150 : 400;
  const bx = linear([0, 0.036], [0, bars.w - 70]);
  const snap = (px) => {
    const yr = tl.invert(px);
    let best = 0;
    STEPS.forEach((r, i) => {
      if (Math.abs(r.year - yr) < Math.abs(STEPS[best].year - yr)) best = i;
    });
    return best;
  };

  return (
    <FigureFrame
      title="Logic shrinks, SRAM barely does"
      kind="interactive"
      hint="Drag the orange dot along the years and watch the memory's share of the chip grow."
      caption="The same design moved to newer processes: the logic (where the multiply-accumulate units live) shrinks with each step, but the SRAM bit cell hardly changes from 2022 to 2025. On real processes the densest bit cell was 0.021 µm² in both TSMC's 5 nm (2019) and its N2 (2025)."
      illustrative="a design that starts as half logic and half SRAM is invented; the shrink factors are IRDS 2022 projections (Table ES3 digital block area, Table MM-10 bit-cell area), not any product."
      description={`${year}: die area ${x2(s.total)} the 2022 die, SRAM ${pct(s.sramShare)} of it. Logic per mm² ${x2(s.computePerArea)} of 2022, SRAM bits per mm² ${x2(s.sramPerArea)}. Measured densest bit cells: ${MEASURED_CELLS.map((c) => `${c.name} ${c.area} µm²`).join(', ')}.`}
      controls={
        <>
          <Readout label="Die area vs 2022" value={x2(s.total)} />
          <Readout label="SRAM share of die" value={pct(s.sramShare)} tone={s.sramShare > 0.52 ? 'bad' : undefined} />
          <Readout label="Logic per mm²" value={x2(s.computePerArea)} tone="good" />
          <Readout label="SRAM bits per mm²" value={x2(s.sramPerArea)} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="An AI chip's logic and SRAM areas along the roadmap">
        {/* timeline */}
        <line x1={tl(2022)} x2={tl(2028)} y1={28} y2={28} stroke={ui.grid} strokeWidth="6" strokeLinecap="round" />
        {STEPS.map((r, i) => (
          <g key={r.year} onClick={() => setIdx(i)} style={{ cursor: 'pointer' }}>
            <circle cx={tl(r.year)} cy={28} r="4" fill={ui.ink2} />
            <text x={tl(r.year)} y={54} textAnchor="middle" fontSize={fs} fontWeight={i === idx ? 800 : 400} fill={ui.ink}>{r.year}</text>
          </g>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={tl(year)}
          y={28}
          axis="x"
          label="Roadmap year"
          valueText={`${year}, SRAM ${pct(s.sramShare)} of the die`}
          onDrag={({ x }) => setIdx(snap(x))}
          onStep={(d) => setIdx((i) => Math.min(STEPS.length - 1, Math.max(0, i + d)))}
        />

        {/* the die: 2022 outline, then this year's logic and SRAM */}
        <rect x={die.x} y={die.y} width={side0} height={side0} fill="none" stroke={ui.ink2} strokeDasharray="5 4" />
        <text x={die.x + side0} y={die.y - 8} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>2022 die</text>
        <rect x={die.x} y={die.y + side0 - side} width={logicW} height={side} fill={LOGIC} opacity="0.85" />
        <rect x={die.x + logicW} y={die.y + side0 - side} width={side - logicW} height={side} fill={SRAM} opacity="0.85" />
        <text x={die.x + logicW / 2} y={die.y + side0 - side / 2} textAnchor="middle" fontSize={fs} fontWeight="700" fill="#fff">logic</text>
        <text x={die.x + logicW / 2} y={die.y + side0 - side / 2 + 17} textAnchor="middle" fontSize={fs - 1} fill="#fff">{pct(1 - s.sramShare)}</text>
        <text x={die.x + logicW + (side - logicW) / 2} y={die.y + side0 - side / 2} textAnchor="middle" fontSize={fs} fontWeight="700" fill="#fff">SRAM</text>
        <text x={die.x + logicW + (side - logicW) / 2} y={die.y + side0 - side / 2 + 17} textAnchor="middle" fontSize={fs - 1} fill="#fff">{pct(s.sramShare)}</text>
        <text x={die.x} y={die.y + side0 + 22} fontSize={fs} fill={ui.ink}>same design in {year}: {x2(s.total)} the area</text>

        {/* measured bit cells */}
        <text x={bars.x} y={bars.y - 24} fontSize={fs + 0.5} fontWeight="700" fill={ui.ink}>Densest SRAM bit cell, measured</text>
        {MEASURED_CELLS.map((c, i) => {
          const yy = bars.y + i * 34;
          return (
            <g key={c.name}>
              <text x={bars.x} y={yy + 4} fontSize={fs - 0.5} fill={ui.ink}>{c.name}</text>
              <text x={bars.x} y={yy + 19} fontSize={fs - 2.5} fill={ui.ink2}>{c.src}</text>
              <rect x={bars.x + 70} y={yy - 8} width={bx(c.area)} height={16} fill={SRAM} opacity="0.8" />
              <text x={bars.x + 76 + bx(c.area)} y={yy + 5} fontSize={fs - 1} fill={ui.ink}>{c.area} µm²</text>
            </g>
          );
        })}
        <text x={bars.x} y={bars.y + 3 * 34 + 4} fontSize={fs - 1} fill={ui.ink2}>Six years apart, the same size.</text>
      </svg>
    </FigureFrame>
  );
}
