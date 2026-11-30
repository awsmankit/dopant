import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { log10, decadeTicks } from '../kit/scales.js';
import { ENERGY_45NM, energyRatio } from './powerModel.js';
import { SvgButton } from './parts.jsx';
import { useWidth, fmt } from './figureHelpers.js';

// Horowitz's 45 nm energy table as bars on a log axis. Clicking a row makes it the yardstick, and every
// other row shows how many times its energy that is.

const COLOR = { math: ui.blue, move: ui.accent };
const pjText = (v) => (v >= 1000 ? `${fmt(v / 1000, 1)} nJ` : `${v} pJ`);
const ratioText = (r) => {
  const f = (x) => (x >= 10 ? fmt(x) : x >= 1 ? fmt(x, 1) : fmt(x, 2));
  return r.low === r.high ? `×${f(r.low)}` : `×${f(r.low)} to ${f(r.high)}`;
};

export default function EnergyLadder() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [refId, setRefId] = useState('fmul16');
  const ref = ENERGY_45NM.find((e) => e.id === refId);
  const dram = ENERGY_45NM.find((e) => e.id === 'dram');

  const W = narrow ? 360 : 680;
  const rowH = narrow ? 38 : 28;
  const top = 46;
  const H = top + ENERGY_45NM.length * rowH + 34;
  const x0 = narrow ? 12 : 196;
  const x1 = narrow ? W - 96 : W - 140;
  const xs = log10([0.01, 10000], [x0, x1]);
  const fs = narrow ? 13 : 12.5;

  return (
    <FigureFrame
      title="Energy of one step, 45 nm chip (2014)"
      kind="interactive"
      hint="Click any row to make it the yardstick. Start with the 8-bit add, then click the DRAM read."
      caption="On this 45 nm chip, reading 64 bits from DRAM cost over a thousand times as much as a 16-bit multiply. Even a read from a small on-chip SRAM cost more than the arithmetic. Newer chips use less energy for everything, but moving data still costs far more than computing with it."
      description={`Energies at 45 nm and 0.9 V from Horowitz, ISSCC 2014: ${ENERGY_45NM.map((e) => `${e.label} ${e.pjHigh ? `${e.pj} to ${e.pjHigh}` : e.pj} pJ`).join('; ')}. Yardstick: ${ref.label}. A DRAM read costs ${ratioText(energyRatio(dram, ref))} as much.`}
      controls={
        <>
          <Readout label="Yardstick" value={`${ref.label}, ${pjText(ref.pj)}`} />
          <Readout label="One DRAM read costs" value={`${ratioText(energyRatio(dram, ref))} as much`} tone="bad" />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Energy per operation on a log scale">
        <rect x={x0} y="8" width="12" height="12" fill={COLOR.math} />
        <text x={x0 + 18} y="19" fontSize={fs} fill={ui.ink}>arithmetic</text>
        <rect x={x0 + 108} y="8" width="12" height="12" fill={COLOR.move} />
        <text x={x0 + 126} y="19" fontSize={fs} fill={ui.ink}>reading 64 bits of data</text>
        {decadeTicks(0.01, 10000).map((v) => (
          <g key={v}>
            <line x1={xs(v)} x2={xs(v)} y1={top - 6} y2={H - 30} stroke={ui.grid} />
            <text x={xs(v)} y={H - 12} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v >= 1 ? fmt(v) : v}</text>
          </g>
        ))}
        <text x={W - 8} y="19" textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{narrow ? 'pJ, log' : 'picojoules, log scale'}</text>
        {ENERGY_45NM.map((e, i) => {
          const y = top + i * rowH;
          const sel = e.id === refId;
          const barY = narrow ? y + 18 : y + 5;
          const barH = narrow ? 14 : 17;
          const r = energyRatio(e, ref);
          return (
            <SvgButton key={e.id} onClick={() => setRefId(e.id)} label={`${e.label}, ${e.pjHigh ? `${e.pj} to ${e.pjHigh}` : e.pj} picojoules. Use as yardstick.`} pressed={sel}>
              <rect x="2" y={y} width={W - 4} height={rowH - 2} rx="4" fill={sel ? '#fde3c7' : 'transparent'} stroke={sel ? ui.accent : 'none'} />
              <text x={narrow ? x0 : x0 - 10} y={narrow ? y + 13 : y + 18} textAnchor={narrow ? 'start' : 'end'} fontSize={fs} fontWeight={sel ? 800 : 500} fill={ui.ink}>{e.label}</text>
              <rect x={x0} y={barY} width={xs(e.pj) - x0} height={barH} fill={COLOR[e.group]} />
              {e.pjHigh && <rect x={xs(e.pj)} y={barY} width={xs(e.pjHigh) - xs(e.pj)} height={barH} fill={COLOR[e.group]} opacity="0.4" />}
              <text
                x={e.pj >= 100 ? xs(e.pj) - 5 : xs(e.pj) + 5}
                y={barY + barH - 3}
                textAnchor={e.pj >= 100 ? 'end' : 'start'}
                fontSize={fs - 1}
                fontWeight={e.pj >= 100 ? 700 : 400}
                fill={e.pj >= 100 ? '#fff' : ui.ink2}
              >{e.pjHigh ? `${fmt(e.pj / 1000, 1)}–${fmt(e.pjHigh / 1000, 1)} nJ` : pjText(e.pj)}</text>
              <text x={W - 8} y={barY + barH - 3} textAnchor="end" fontSize={fs} fontWeight="800" fill={sel ? ui.accent : r.low >= 1 ? ui.bad : ui.ok}>{sel ? 'yardstick' : ratioText(r)}</text>
            </SvgButton>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
