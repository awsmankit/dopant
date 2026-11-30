import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { breakEvenVolume, costPerChip } from './tapeoutModel.js';
import { useNarrow, money, shortMoney, count } from './format.js';

// Cost of one chip against the number made. The NRE is shared over every chip, so the curve falls
// towards the unit cost. Where it crosses the selling price, the project has paid back its NRE:
// break-even = NRE / (price − unit cost). Drag the orange dot on the curve (NRE), the green handle on the
// price line, and the blue handle on the unit-cost line.

const DEF = { nre: 50e6, price: 250, unit: 50 };
const NRE_AT = 1e4; // the NRE handle sits on the curve at 10,000 chips

export default function BreakEven() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [nre, setNre] = useState(DEF.nre);
  const [price, setPrice] = useState(DEF.price);
  const [unit, setUnit] = useState(DEF.unit);

  const W = narrow ? 400 : 640;
  const H = narrow ? 400 : 360;
  const FS = narrow ? 15 : 12.5;
  const M = { l: narrow ? 52 : 60, r: narrow ? 38 : 50, t: 30, b: 50 };
  const xs = log10([1e3, 1e7], [M.l, W - M.r]);
  const ys = log10([1, 1e5], [H - M.b, M.t]);
  const clampY = (v) => Math.min(1e5, Math.max(1, v));

  const be = breakEvenVolume(nre, price, unit);
  const pts = [];
  for (let e = 3; e <= 7.0001; e += 0.04) {
    const n = 10 ** e;
    pts.push(`${xs(n).toFixed(1)},${ys(clampY(costPerChip(n, nre, unit))).toFixed(1)}`);
  }
  // shaded loss region: curve above the price line
  const inRange = be >= 1e3 && be <= 1e7;
  const right = W - M.r;

  const setFromY = (y, lo, hi) => {
    const v = ys.invert(Math.min(ys(1), Math.max(ys(1e5), y)));
    return Math.min(hi, Math.max(lo, Number(v.toPrecision(2))));
  };

  return (
    <FigureFrame
      title="When does a chip pay back its NRE?"
      kind="interactive"
      hint="Drag the orange dot on the curve (the NRE), the green handle (the selling price) and the blue handle (the unit cost)."
      caption="Each chip carries its share of the NRE, so the cost per chip falls as you make more. The project breaks even where that cost meets the price: NRE ÷ (price − unit cost) chips. If the price is not above the unit cost, it never does."
      illustrative="NRE, price and unit cost are example values, not data about a product. Time value of money, yield loss and the risk of a spin are ignored."
      description={`NRE ${money(nre)}, price ${money(price)}, unit cost ${money(unit)}. Break-even: ${count(be)} chips.`}
      controls={
        <>
          <Readout label="NRE" value={money(nre)} />
          <Readout label="Margin per chip" value={money(Math.max(0, price - unit))} />
          <Readout label="Break-even volume" value={Number.isFinite(be) ? `${count(be)} chips` : 'never'} tone={Number.isFinite(be) ? 'good' : 'bad'} />
          <Button onClick={() => { setNre(DEF.nre); setPrice(DEF.price); setUnit(DEF.unit); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Cost per chip against chips made, with price and unit-cost lines">
        {[1, 10, 100, 1e3, 1e4, 1e5].map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={right} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 8} y={ys(v) + 4} textAnchor="end" fontSize={FS - 1} fill={ui.ink2}>{shortMoney(v)}</text>
          </g>
        ))}
        {[1e3, 1e4, 1e5, 1e6, 1e7].map((v) => (
          <text key={`x${v}`} x={xs(v)} y={H - M.b + 18} textAnchor="middle" fontSize={FS - 1} fill={ui.ink2}>{v >= 1e6 ? `${v / 1e6}M` : `${v / 1e3}k`}</text>
        ))}
        <text x={(M.l + right) / 2} y={H - 10} textAnchor="middle" fontSize={FS} fill={ui.ink}>chips made (log scale)</text>
        <text x={M.l - 8} y={M.t - 12} fontSize={FS} fill={ui.ink}>cost per chip</text>

        {inRange && <rect x={M.l} y={M.t} width={xs(be) - M.l} height={H - M.b - M.t} fill={ui.bad} opacity="0.06" />}
        {inRange && <rect x={xs(be)} y={M.t} width={right - xs(be)} height={H - M.b - M.t} fill={ui.ok} opacity="0.07" />}
        {inRange && be > 2e3 && <text x={M.l + 8} y={H - M.b - 10} fontSize={FS} fontWeight="700" fill={ui.bad}>loss</text>}
        {inRange && be < 4e6 && <text x={right - 8} y={H - M.b - 10} textAnchor="end" fontSize={FS} fontWeight="700" fill={ui.ok}>profit</text>}

        {/* unit cost: the floor the curve approaches */}
        <line x1={M.l} x2={right} y1={ys(clampY(unit))} y2={ys(clampY(unit))} stroke={ui.blue} strokeWidth="2" strokeDasharray="6 4" />
        <text x={M.l + 6} y={ys(clampY(unit)) + 16} fontSize={FS} fontWeight="700" fill={ui.blue}>unit cost {money(unit)}</text>
        {/* price */}
        <line x1={M.l} x2={right} y1={ys(clampY(price))} y2={ys(clampY(price))} stroke={ui.ok} strokeWidth="2.5" />
        <text x={M.l + 6} y={ys(clampY(price)) - 7} fontSize={FS} fontWeight="700" fill={ui.ok}>price {money(price)}</text>
        {/* cost per chip */}
        <polyline points={pts.join(' ')} fill="none" stroke={ui.accent} strokeWidth="3" />
        <text x={xs(1.6e3)} y={ys(clampY(costPerChip(1.6e3, nre, unit))) - 10} fontSize={FS} fontWeight="800" fill={ui.accent}>cost per chip</text>

        {inRange && (
          <g>
            <line x1={xs(be)} x2={xs(be)} y1={ys(price)} y2={H - M.b} stroke={ui.ok} strokeDasharray="4 3" />
            <circle cx={xs(be)} cy={ys(clampY(price))} r="6" fill={ui.ok} />
            <text x={xs(be) + (xs(be) > right - 150 ? -8 : 8)} y={ys(clampY(price)) + 22} textAnchor={xs(be) > right - 150 ? 'end' : 'start'} fontSize={FS} fontWeight="800" fill={ui.ok}>break-even {count(be)}</text>
          </g>
        )}

        <DragHandle
          svgRef={svgRef}
          x={xs(NRE_AT)}
          y={ys(clampY(costPerChip(NRE_AT, nre, unit)))}
          axis="y"
          label="NRE (one-time cost)"
          valueText={money(nre)}
          onDrag={({ y }) => {
            const c = ys.invert(Math.min(ys(1), Math.max(ys(1e5), y)));
            setNre(Math.min(500e6, Math.max(1e6, Number((Math.max(0, c - unit) * NRE_AT).toPrecision(2)))));
          }}
          onStep={(dir, big) => setNre((v) => Math.min(500e6, Math.max(1e6, Number((v * (dir > 0 ? (big ? 2 : 1.25) : big ? 0.5 : 0.8)).toPrecision(2)))))}
        />
        <DragHandle
          svgRef={svgRef}
          x={right}
          y={ys(clampY(price))}
          axis="y"
          label="Selling price per chip"
          valueText={money(price)}
          onDrag={({ y }) => setPrice(setFromY(y, 2, 50000))}
          onStep={(dir, big) => setPrice((v) => Math.min(50000, Math.max(2, Number((v * (dir > 0 ? (big ? 2 : 1.2) : big ? 0.5 : 1 / 1.2)).toPrecision(2)))))}
        >
          <circle r="11" fill={ui.ok} opacity="0.22" />
          <rect x="-7" y="-7" width="14" height="14" rx="3" fill={ui.ok} stroke="#fff" strokeWidth="2" />
        </DragHandle>
        <DragHandle
          svgRef={svgRef}
          x={right - 26}
          y={ys(clampY(unit))}
          axis="y"
          label="Unit cost per chip"
          valueText={money(unit)}
          onDrag={({ y }) => setUnit(setFromY(y, 1, 20000))}
          onStep={(dir, big) => setUnit((v) => Math.min(20000, Math.max(1, Number((v * (dir > 0 ? (big ? 2 : 1.2) : big ? 0.5 : 1 / 1.2)).toPrecision(2)))))}
        >
          <circle r="11" fill={ui.blue} opacity="0.22" />
          <rect x="-7" y="-7" width="14" height="14" rx="3" fill={ui.blue} stroke="#fff" strokeWidth="2" />
        </DragHandle>
      </svg>
    </FigureFrame>
  );
}
