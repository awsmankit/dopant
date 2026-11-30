import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { achievable, decodeBound, decodePower, decodeStep, TARGETS } from './sizingModel.js';
import { useWidth } from './useWidth.js';

// Aha: at batch 1 almost all the power moves bytes. The MAC slice is a hairline; the DRAM slice is most
// of the bar and its size depends on an energy per bit that two published sources disagree on by 3.5×.

const MAX_RATE = decodeBound(achievable(64), decodeStep().bytes); // 33.9 tokens/s
const PMAX = 7;
const PARTS = [
  { key: 'dram', name: 'DRAM', color: ui.blue },
  { key: 'sram', name: 'SRAM', color: ui.ok },
  { key: 'mac', name: 'MACs', color: ui.accent },
];

export default function EnergyBreakdown() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [rate, setRate] = useState(20);
  const lo = decodePower(rate, 'low');
  const hi = decodePower(rate, 'high');

  const W = narrow ? 380 : 680;
  const fs = narrow ? 13 : 12.5;
  const L = 16;
  const R = W - 18;
  const xp = linear([0, PMAX], [L, R]);
  const xr = linear([0, 35], [L + 10, R - 10]);
  const ry = 44;
  const barH = 34;
  const rows = [{ y: 142, p: lo, name: narrow ? 'Low: 3.97 pJ/bit DRAM' : 'Low case: DRAM 3.97 pJ/bit (HBM2 figure), 32 KB SRAM' }, { y: 228, p: hi, name: narrow ? 'High: 14.0 pJ/bit DRAM' : 'High case: DRAM 14.0 pJ/bit (GDDR5 figure), 1 MB SRAM' }];
  const H = 330;
  const clampRate = (v) => Math.max(5, Math.min(Number(MAX_RATE.toFixed(1)), Math.round(v * 2) / 2));
  const w = (v) => `${v < 0.1 ? `${(v * 1000).toFixed(v < 0.01 ? 1 : 0)} mW` : `${v.toFixed(2)} W`}`;

  const bar = ({ y, p, name }) => {
    let x = L;
    return (
      <g key={name}>
        <text x={L} y={y - 10} fontSize={fs} fontWeight="800" fill={ui.ink}>{name}</text>
        {PARTS.map((part) => {
          const x0 = x;
          const ww = xp(p[part.key]) - L;
          x += ww;
          return (
            <g key={part.key}>
              <rect x={x0} y={y} width={Math.max(part.key === 'mac' ? 2 : 0, ww)} height={barH} fill={part.color} />
              {ww > (part.name.length + 7) * (fs * 0.6) + 8 && (
                <text x={x0 + ww / 2} y={y + barH / 2 + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill="#fff">
                  {part.name} {w(p[part.key])}
                </text>
              )}
            </g>
          );
        })}
        {p.total < TARGETS.powerW && (
          <rect x={xp(p.total)} y={y} width={xp(TARGETS.powerW) - xp(p.total)} height={barH} fill="url(#eb-hatch)" opacity="0.8" />
        )}
        <text x={L} y={y + barH + 17} fontSize={fs} fill={ui.ink}>
          <tspan fontWeight="800" fill={p.total > TARGETS.powerW ? ui.bad : ui.ink}>total {p.total.toFixed(2)} W</tspan>
          {`${narrow ? '' : ` · DRAM ${w(p.dram)}`} · SRAM ${w(p.sram)} · MACs ${w(p.mac)}`}
        </text>
      </g>
    );
  };

  return (
    <FigureFrame
      title="Where the decode power goes"
      kind="interactive"
      hint="Drag the orange marker on the speed ruler to change the token rate."
      caption="Almost all the power moves weights from DRAM into the chip; the MACs are a sliver you can barely see. The hatched gap up to 5 W is left for what the model does not count: clock, leakage, control, PHYs and the host link."
      illustrative="energies are published 45 nm (MAC, SRAM) and HBM2 and GDDR5 (DRAM) figures, not LPDDR5X or 7 nm values; each weight byte counts one SRAM write and one read."
      description={`At ${rate} tokens per second: low case DRAM ${w(lo.dram)}, SRAM ${w(lo.sram)}, MACs ${w(lo.mac)}, total ${w(lo.total)}; high case DRAM ${w(hi.dram)}, SRAM ${w(hi.sram)}, MACs ${w(hi.mac)}, total ${w(hi.total)}. Budget 5 W.`}
      controls={
        <>
          <Readout label="Token rate" value={`${rate} tokens/s`} />
          <Readout label="Energy per token" value={`${(lo.total / rate).toFixed(3)} to ${(hi.total / rate).toFixed(2)} J`} />
          <Readout label="DRAM share" value={`${Math.round((Math.min(lo.dram / lo.total, hi.dram / hi.total)) * 100)} to ${Math.round(Math.max(lo.dram / lo.total, hi.dram / hi.total) * 100)} %`} tone="bad" />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Decode power split into DRAM, SRAM and MACs">
          <defs>
            <pattern id="eb-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="#efdcb8" />
              <line x1="0" y1="0" x2="0" y2="8" stroke={ui.ink2} strokeWidth="2" opacity="0.5" />
            </pattern>
          </defs>

          <text x={L} y={ry - 18} fontSize={fs} fontWeight="800" fill={ui.ink}>Decode speed, one user</text>
          <line x1={xr(0)} x2={xr(35)} y1={ry} y2={ry} stroke={ui.ink2} strokeWidth="2" />
          {[0, 5, 10, 15, 20, 25, 30, 35].map((v) => (
            <g key={v}>
              <line x1={xr(v)} x2={xr(v)} y1={ry - 5} y2={ry + 5} stroke={ui.ink2} />
              <text x={xr(v)} y={ry + 20} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
            </g>
          ))}
          <line x1={xr(MAX_RATE)} x2={xr(MAX_RATE)} y1={ry - 10} y2={ry + 8} stroke={ui.bad} strokeWidth="2" />
          <text x={xr(MAX_RATE)} y={ry - 13} textAnchor="end" fontSize={fs - 1} fill={ui.bad}>memory limit {MAX_RATE.toFixed(1)}</text>
          <text x={xr(20)} y={ry + 36} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>target 20</text>
          <DragHandle
            svgRef={svgRef}
            x={xr(rate)}
            y={ry}
            axis="x"
            label="Decode token rate"
            valueText={`${rate} tokens per second`}
            onDrag={({ x }) => setRate(clampRate(xr.invert(x)))}
            onStep={(d, big) => setRate((r) => clampRate(r + d * (big ? 5 : 1)))}
          />

          {rows.map(bar)}
          <line x1={xp(TARGETS.powerW)} x2={xp(TARGETS.powerW)} y1={rows[0].y - 4} y2={rows[1].y + barH + 4} stroke={ui.bad} strokeWidth="2" strokeDasharray="6 4" />
          <line x1={xp(TARGETS.powerW)} x2={xp(TARGETS.powerW)} y1={rows[1].y + barH + 24} y2={H - 26} stroke={ui.bad} strokeWidth="2" strokeDasharray="6 4" />
          <text x={xp(TARGETS.powerW) + 4} y={H - 28} fontSize={fs - 1} fontWeight="700" fill={ui.bad}>5 W budget</text>
          {[...PARTS, { key: 'un', name: narrow ? 'not modelled' : 'not modelled (up to 5 W)', color: 'url(#eb-hatch)' }].map((part, i) => (
            <g key={`lg${part.key}`} transform={`translate(${L + (narrow ? [0, 70, 140, 210][i] : [0, 80, 160, 250][i])} 96)`}>
              <rect width="12" height="12" rx="2" fill={part.color} stroke={part.key === 'un' ? ui.ink2 : 'none'} strokeWidth="0.5" />
              <text x="17" y="11" fontSize={fs - 1} fill={ui.ink}>{part.name}</text>
            </g>
          ))}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((v) => (
            <text key={`p${v}`} x={xp(v)} y={H - 8} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v} W</text>
          ))}
        </svg>
      </div>
    </FigureFrame>
  );
}
