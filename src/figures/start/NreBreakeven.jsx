import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { breakEven, totalCost } from './startModel.js';

// Total cost against volume. Buying off the shelf costs the same per chip from the first unit. A custom
// chip starts with a huge one-time cost (NRE) and then saves a little on each unit. Drag the NRE up or
// down on the left axis, and drag the right end of the custom line to change the saving per chip.

const UNIT = 3000; // illustrative off-the-shelf cost per unit, dollars
const W = 640;
const H = 360;
const M = { l: 58, r: 110, t: 34, b: 50 };
const TRACK_X = W - 56;
const ss = log10([20, 2500], [H - M.b, M.t + 14]);
const xs = log10([1e3, 1e7], [M.l, W - M.r]);
const ys = log10([1e6, 4e10], [H - M.b, M.t]);

const money = (v) => (v >= 1e9 ? `$${(v / 1e9).toPrecision(3)} billion` : v >= 1e6 ? `$${(v / 1e6).toPrecision(3)} million` : `$${Math.round(v).toLocaleString('en-US')}`);
// Compact axis labels: $1M, $10B, 100k, 1M.
const short = (v) => '$' + (v >= 1e9 ? `${v / 1e9}B` : `${v / 1e6}M`);
const shortUnits = (v) => (v >= 1e6 ? `${v / 1e6}M` : `${v / 1e3}k`);
const units = (v) => (v >= 1e6 ? `${(v / 1e6).toPrecision(3)} million` : Math.round(v).toLocaleString('en-US'));

export default function NreBreakeven() {
  const svgRef = useRef(null);
  const [nre, setNre] = useState(100e6);
  const [saving, setSaving] = useState(500);
  const p = { unitCost: UNIT, nre, saving };
  const cross = breakEven(nre, saving);

  const line = (key) => {
    const pts = [];
    for (let e = 3; e <= 7.0001; e += 0.05) {
      const n = 10 ** e;
      pts.push(`${xs(n)},${ys(Math.max(1e6, totalCost(n, p)[key]))}`);
    }
    return pts.join(' ');
  };

  return (
    <FigureFrame
      title="When a custom chip pays for itself"
      kind="interactive"
      hint="Drag the orange dot on the left axis (the one-time cost) and the blue dot on the right-hand scale (the saving per chip)."
      caption="Below the crossing, buying standard chips is cheaper. Above it, the custom chip wins. A bigger one-time cost or a smaller saving pushes the crossing to the right."
      illustrative={`the off-the-shelf price is set at $${UNIT.toLocaleString('en-US')} per chip, and time value of money and the risk of a failed tape-out are ignored.`}
      description={`One-time cost ${money(nre)}, saving ${money(saving)} per chip. The custom chip becomes cheaper above ${units(cross)} units.`}
      controls={
        <>
          <Readout label="One-time cost (NRE)" value={money(nre)} />
          <Readout label="Saving per chip" value={money(saving)} />
          <Readout label="Break-even volume" value={`${units(cross)} chips`} tone="good" />
          <Button onClick={() => { setNre(100e6); setSaving(500); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Total cost against number of chips">
        {[1e6, 1e7, 1e8, 1e9, 1e10].map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 10} y={ys(v) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{short(v)}</text>
          </g>
        ))}
        {[1e3, 1e4, 1e5, 1e6, 1e7].map((v) => (
          <text key={`x${v}`} x={xs(v)} y={H - M.b + 18} textAnchor="middle" fontSize="12" fill={ui.ink2}>{shortUnits(v)}</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 10} textAnchor="middle" fontSize="12.5" fill={ui.ink}>chips made</text>
        <text x={M.l - 10} y={M.t - 14} fontSize="12.5" fill={ui.ink}>total cost</text>

        <polyline points={line('shelf')} fill="none" stroke={ui.ink} strokeWidth="2.5" />
        <polyline points={line('custom')} fill="none" stroke={ui.blue} strokeWidth="3" />
        <text x={xs(3e3)} y={ys(3e3 * UNIT) + 18} fontSize="12.5" fontWeight="700" fill={ui.ink}>off the shelf</text>
        <text x={xs(2e3)} y={ys(nre) - 10} fontSize="12.5" fontWeight="700" fill={ui.blue}>custom chip</text>

        {cross >= 1e3 && cross <= 1e7 && (
          <g>
            <line x1={xs(cross)} x2={xs(cross)} y1={ys(cross * UNIT)} y2={H - M.b} stroke={ui.ok} strokeDasharray="4 3" />
            <circle cx={xs(cross)} cy={ys(cross * UNIT)} r="6" fill={ui.ok} />
            <text x={xs(cross) + 8} y={H - M.b - 8} fontSize="12.5" fontWeight="800" fill={ui.ok}>break-even: {units(cross)}</text>
          </g>
        )}

        <DragHandle
          svgRef={svgRef}
          x={M.l}
          y={ys(nre)}
          axis="y"
          label="One-time cost (NRE)"
          valueText={money(nre)}
          onDrag={({ y }) => setNre(Math.min(2e9, Math.max(5e6, Number(ys.invert(y).toPrecision(2)))))}
          onStep={(dir, big) => setNre((v) => Math.min(2e9, Math.max(5e6, v * (dir > 0 ? (big ? 2 : 1.25) : big ? 0.5 : 0.8))))}
        />
        {/* saving-per-chip scale */}
        <line x1={TRACK_X} x2={TRACK_X} y1={ss(2500)} y2={ss(20)} stroke={ui.blue} strokeWidth="3" strokeLinecap="round" opacity="0.35" />
        <text x={TRACK_X} y={M.t - 18} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.blue}>saving</text>
        <text x={TRACK_X} y={M.t - 5} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.blue}>per chip</text>
        {[20, 100, 500, 2500].map((v) => (
          <text key={v} x={TRACK_X + 15} y={ss(v) + 4} fontSize="11" fill={ui.ink2}>{'$' + v.toLocaleString('en-US')}</text>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={TRACK_X}
          y={ss(saving)}
          axis="y"
          label="Saving per chip"
          valueText={money(saving)}
          onDrag={({ y }) => setSaving(Math.min(2500, Math.max(20, Math.round(ss.invert(Math.min(ss(20), Math.max(ss(2500), y))) / 10) * 10)))}
          onStep={(dir, big) => setSaving((v) => Math.min(2500, Math.max(20, v + dir * (big ? 250 : 50))))}
        >
          <circle r="11" fill={ui.blue} opacity="0.22" />
          <circle r="7" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
