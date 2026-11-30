import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, materials } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { ROADMAP, pctChange } from './scalingModel.js';

// The IRDS 2022 roadmap rows drawn to one scale: a row of gates at the contacted gate pitch, the
// tightest metal lines at their pitch, and the node label drawn as if it were a length. The learner drags
// the year; the label shrinks far faster than anything real.

const YEARS = ROADMAP.map((r) => r.year);
const FIRST = ROADMAP[0];

export default function NodeLabelVsPitch() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const [idx, setIdx] = useState(1);
  const r = ROADMAP[idx];

  const W = narrow ? 420 : 720;
  const fs = narrow ? 13 : 12.5;
  const k = narrow ? 1.5 : 2.3; // px per nm
  const nGates = narrow ? 5 : 4;
  const left = narrow ? 24 : 150;
  const tl = linear([2021, 2028], [left + 20, W - 40]);
  const rowY = { gates: 112, metal: 232, label: 316 };
  const H = 372;
  const snap = (px) => {
    const yr = tl.invert(px);
    let best = 0;
    YEARS.forEach((v, i) => {
      if (Math.abs(v - yr) < Math.abs(YEARS[best] - yr)) best = i;
    });
    return best;
  };
  const head = (t, yy) =>
    narrow ? (
      <text x={left} y={yy} fontSize={fs} fontWeight="700" fill={ui.ink}>{t}</text>
    ) : (
      <text x={left - 12} y={yy} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>{t}</text>
    );
  const gateSpan = r.g * (nGates - 1);
  const metalCount = Math.floor(gateSpan / r.m) + 1;

  return (
    <FigureFrame
      title="A node name is a label, not a length"
      kind="interactive"
      hint="Drag the orange dot along the years and compare the label with the real pitches drawn to the same scale."
      caption={`Everything here is drawn to one scale. From 2021 to 2028 the IRDS roadmap has the label falling from 5 to 1.5, but the gate pitch only from ${FIRST.g} to 42 nm (${pctChange(FIRST.g, 42)} %). The label is smaller than the gate itself.`}
      illustrative="roadmap projections for a representative logic process (IRDS 2022, Table ES3), not any company's product; gate and metal lines are simplified strips."
      description={`${r.year}: label "${r.label} nm", contacted gate pitch ${r.g} nm, tightest metal pitch ${r.m} nm, gate length ${r.lg} nm, supply ${r.vdd} V, transistor ${r.device}. Since 2021 the gate pitch changed by ${pctChange(FIRST.g, r.g)} % and the label by ${pctChange(Number(FIRST.label), Number(r.label))} %.`}
      controls={
        <>
          <Readout label="Label" value={`"${r.label} nm"`} />
          <Readout label="Gate pitch (G)" value={`${r.g} nm`} />
          <Readout label="Metal pitch (M)" value={`${r.m} nm`} />
          <Readout label="Gate length" value={`${r.lg} nm`} />
          <Readout label="IRDS name" value={`G${r.g}M${r.m}`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Node label against real pitches, to scale">
        {/* timeline */}
        <line x1={tl(2021)} x2={tl(2028)} y1={30} y2={30} stroke={ui.grid} strokeWidth="6" strokeLinecap="round" />
        {ROADMAP.map((row, i) => (
          <g key={row.year} onClick={() => setIdx(i)} style={{ cursor: 'pointer' }}>
            <circle cx={tl(row.year)} cy={30} r="4" fill={ui.ink2} />
            <text x={tl(row.year)} y={56} textAnchor="middle" fontSize={fs} fontWeight={i === idx ? 800 : 400} fill={ui.ink}>{row.year}</text>
          </g>
        ))}
        {!narrow && head('year', 34)}
        <DragHandle
          svgRef={svgRef}
          x={tl(r.year)}
          y={30}
          axis="x"
          label="Roadmap year"
          valueText={`${r.year}, label ${r.label} nanometres`}
          onDrag={({ x }) => setIdx(snap(x))}
          onStep={(d) => setIdx((i) => Math.min(ROADMAP.length - 1, Math.max(0, i + d)))}
        />

        {/* gates at the contacted gate pitch */}
        {head(narrow ? `Gates: pitch ${r.g} nm, length ${r.lg} nm` : 'gates', narrow ? rowY.gates - 26 : rowY.gates - 6)}
        {Array.from({ length: nGates }, (_, i) => {
          const cx = left + i * r.g * k;
          return (
            <g key={i}>
              <rect x={cx} y={rowY.gates - 16} width={r.lg * k} height={52} fill={materials.gateMetal.color} />
              {i < nGates - 1 && <rect x={cx + (r.g * k + r.lg * k) / 2 - 5} y={rowY.gates} width={10} height={18} fill={materials.tungsten.color} />}
            </g>
          );
        })}
        <line x1={left} x2={left + r.g * k} y1={rowY.gates + 50} y2={rowY.gates + 50} stroke={ui.ink} />
        <text x={left + (r.g * k) / 2} y={rowY.gates + 66} textAnchor="middle" fontSize={fs} fill={ui.ink}>G = {r.g} nm</text>
        {!narrow && <text x={left + gateSpan * k + r.lg * k + 12} y={rowY.gates + 14} fontSize={fs} fill={ui.ink2}>gate length {r.lg} nm</text>}

        {/* tightest metal */}
        {head(narrow ? `Tightest metal: pitch ${r.m} nm` : 'metal', narrow ? rowY.metal - 32 : rowY.metal - 8)}
        {Array.from({ length: metalCount }, (_, i) => (
          <rect key={i} x={left + i * r.m * k} y={rowY.metal - 20} width={(r.m / 2) * k} height={34} fill={materials.copper.color} />
        ))}
        <line x1={left} x2={left + r.m * k} y1={rowY.metal + 22} y2={rowY.metal + 22} stroke={ui.ink} />
        <text x={left} y={rowY.metal + 38} fontSize={fs} fill={ui.ink}>M = {r.m} nm</text>

        {/* the label as a length */}
        {head(narrow ? `The label "${r.label} nm", as a length` : 'label', narrow ? rowY.label - 22 : rowY.label + 4)}
        <rect x={left} y={rowY.label - 8} width={Math.max(1.5, Number(r.label) * k)} height={18} fill={ui.bad} />
        <text x={left + Number(r.label) * k + 8} y={rowY.label + 6} fontSize={fs} fontWeight="700" fill={ui.bad}>
          "{r.label} nm" {narrow ? '' : `drawn as a length: far smaller than any gate or pitch`}
        </text>
        <text x={left} y={rowY.label + 36} fontSize={fs - 0.5} fill={ui.ink2}>
          Each new label is roughly 0.7 × the last: a naming convention (IRDS).
        </text>
      </svg>
    </FigureFrame>
  );
}
