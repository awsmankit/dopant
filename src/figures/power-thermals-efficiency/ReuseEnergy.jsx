import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10, decadeTicks } from '../kit/scales.js';
import { FETCH, MAC_PJ, breakEvenReuse, decodeReuse, energyPerMac } from './powerModel.js';
import { useWidth, fmt } from './figureHelpers.js';

// Energy per multiply-add against reuse: how many multiply-adds each fetched 64-bit word feeds. The fetch
// cost is shared over the reuse, so the curve falls towards the arithmetic floor. The learner drags the
// dot along the reuse axis and switches where the word comes from.

const R_MIN = 1;
const R_MAX = 10000;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pct = (x) => (x > 0.99 && x < 1 ? (Math.floor(x * 1000) / 10).toFixed(1) : String(Math.round(x * 100)));
const pj = (v) => (v >= 100 ? fmt(v) : v >= 10 ? fmt(v, 1) : fmt(v, 2));

export default function ReuseEnergy() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [src, setSrc] = useState('dram');
  const [reuse, setReuse] = useState(4);
  const fetchPj = FETCH[src].pj;
  const e = energyPerMac(reuse, fetchPj);
  const even = breakEvenReuse(fetchPj);

  const W = narrow ? 380 : 660;
  const H = 360;
  const barW = narrow ? 0 : 90;
  const M = narrow ? { l: 44, r: 26, t: 22, b: 50 } : { l: 62, r: 24 + barW + 30, t: 22, b: 50 };
  const xs = log10([R_MIN, R_MAX], [M.l, W - M.r]);
  const ys = log10([1, 2000], [H - M.b, M.t]);
  const fs = 12.5;

  const curve = [];
  for (let l = 0; l <= 4.0001; l += 0.02) {
    const r = 10 ** l;
    curve.push(`${xs(r)},${ys(energyPerMac(r, fetchPj).total)}`);
  }
  const decode = decodeReuse(1);

  // stacked share bar (wide layout only)
  const bx = W - barW - 10;
  const by = M.t + 10;
  const bh = H - M.b - by;

  return (
    <FigureFrame
      title="Reuse pays for the trip"
      kind="interactive"
      hint="Drag the orange dot to the right: each fetched word now feeds more multiply-adds. Then switch the source to SRAM."
      caption="Each fetch's energy is shared among the multiply-adds that use the word. From DRAM, a word must feed several hundred multiply-adds before the arithmetic costs as much as the fetch; from a small SRAM, about a dozen. A batch-1 decode step uses each weight once."
      illustrative="energies are Horowitz's 45 nm figures (a 16-bit float multiply plus add, 1.1 + 0.4 = 1.5 pJ; a 64-bit DRAM read at the low end, 1.3 nJ; a 32 KB SRAM read, 20 pJ). Moving data across the chip and the control overhead are left out."
      description={`Fetching 64-bit words from ${FETCH[src].label} at ${fetchPj} pJ, each word feeding ${fmt(reuse)} multiply-adds: ${pj(e.total)} pJ per multiply-add, of which ${pct(e.moveShare)} % is data movement. Movement and arithmetic cost the same at a reuse of about ${fmt(even)}.`}
      controls={
        <>
          <Segmented label="Words come from" value={src} options={[{ value: 'dram', label: 'DRAM' }, { value: 'sram', label: '32 KB SRAM' }]} onChange={setSrc} />
          <Readout label="Multiply-adds per word" value={fmt(reuse)} />
          <Readout label="Energy per multiply-add" value={`${pj(e.total)} pJ`} />
          <Readout label="Spent moving data" value={`${pct(e.moveShare)} %`} tone={e.moveShare > 0.5 ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Energy per multiply-add against reuse">
        {[1, 10, 100, 1000].map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
            <text x={M.l - 8} y={ys(v) + 4} textAnchor="end" fontSize={fs} fill={ui.ink2}>{fmt(v)}</text>
          </g>
        ))}
        {decadeTicks(R_MIN, R_MAX).map((v) => (
          <text key={`x${v}`} x={xs(v)} y={H - M.b + 18} textAnchor="middle" fontSize={fs} fill={ui.ink2}>{fmt(v)}</text>
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 10} textAnchor="middle" fontSize="13" fill={ui.ink}>multiply-adds per fetched word (log)</text>
        <text x={M.l + 6} y={M.t + 4} fontSize="13" fill={ui.ink}>pJ per multiply-add (log)</text>

        <line x1={M.l} x2={W - M.r} y1={ys(MAC_PJ)} y2={ys(MAC_PJ)} stroke={ui.blue} strokeWidth="2" strokeDasharray="6 4" />
        <text x={M.l + 8} y={ys(MAC_PJ) - 7} fontSize={fs} fontWeight="700" fill={ui.blue}>arithmetic alone, 1.5 pJ</text>

        {even <= R_MAX && (
          <g>
            <line x1={xs(even)} x2={xs(even)} y1={ys(150) + 6} y2={H - M.b} stroke={ui.ok} strokeDasharray="4 3" />
            <circle cx={xs(even)} cy={ys(2 * MAC_PJ)} r="4.5" fill={ui.ok} />
            <text x={xs(even) + (even > 300 ? 4 : 6)} y={ys(150)} textAnchor={even > 300 ? 'end' : 'start'} fontSize={fs} fontWeight="700" fill={ui.ok}>half and half at {fmt(even)}</text>
          </g>
        )}
        <g>
          <line x1={xs(decode)} x2={xs(decode)} y1={M.t + 30} y2={H - M.b} stroke={ui.ink2} strokeDasharray="2 3" />
          <text x={xs(decode) + 5} y={M.t + 40} fontSize={fs - 0.5} fill={ui.ink2}>decode, batch 1</text>
          <text x={xs(decode) + 5} y={M.t + 55} fontSize={fs - 0.5} fill={ui.ink2}>(16-bit weights)</text>
        </g>

        <polyline points={curve.join(' ')} fill="none" stroke={ui.accent} strokeWidth="3" />

        <DragHandle
          svgRef={svgRef}
          x={xs(reuse)}
          y={ys(e.total)}
          axis="x"
          label="Multiply-adds per fetched word"
          valueText={`${fmt(reuse)} multiply-adds per word, ${pj(e.total)} picojoules each`}
          onDrag={({ x }) => {
            const r = xs.invert(clamp(x, M.l, W - M.r));
            setReuse(clamp(Number(r.toPrecision(r < 10 ? 1 : 2)), R_MIN, R_MAX));
          }}
          onStep={(dir, big) => setReuse((r) => clamp(Number((r * (dir > 0 ? (big ? 10 : 2) : big ? 0.1 : 0.5)).toPrecision(2)), R_MIN, R_MAX))}
        />

        {!narrow && (
          <g>
            <text x={bx + barW / 2} y={by - 8} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>where it goes</text>
            <rect x={bx} y={by} width={barW} height={bh * e.moveShare} fill={ui.accent} style={{ transition: 'height 0.15s' }} />
            <rect x={bx} y={by + bh * e.moveShare} width={barW} height={bh * (1 - e.moveShare)} fill={ui.blue} style={{ transition: 'all 0.15s' }} />
            <rect x={bx} y={by} width={barW} height={bh} fill="none" stroke={ui.ink2} />
            <text x={bx + barW / 2} y={by + Math.max(16, (bh * e.moveShare) / 2 + 4)} textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">{e.moveShare > 0.08 ? `move ${pct(e.moveShare)} %` : ''}</text>
            <text x={bx + barW / 2} y={by + bh * e.moveShare + Math.max(16, (bh * (1 - e.moveShare)) / 2 + 4)} textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">{e.moveShare < 0.92 ? `math ${pct(1 - e.moveShare)} %` : ''}</text>
          </g>
        )}
      </svg>
    </FigureFrame>
  );
}
