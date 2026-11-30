import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { series, ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { cpiContributions, EXAMPLE_MIX, weightedCpi } from './perfModel.js';

// Aha: each kind of instruction is a column: its width is how often it runs, its height is how many
// cycles it takes. CPI is the average height, and each column's area is its share of the CPI, so the
// kind that runs most often matters most.

const C_MAX = 8;
const COLORS = [series[1], series[2], series[3], series[4], series[5]];
const START = { shares: EXAMPLE_MIX.map((k) => Math.round(k.share * 100)), cycles: EXAMPLE_MIX.map((k) => k.cycles) };

export default function InstructionMix() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const svgRef = useRef(null);
  const [shares, setShares] = useState(START.shares);
  const [cyc, setCyc] = useState(START.cycles);
  const [sel, setSel] = useState(0);

  const mix = EXAMPLE_MIX.map((k, i) => ({ name: k.name, share: shares[i] / 100, cycles: cyc[i] }));
  const cpi = weightedCpi(mix);
  const parts = cpiContributions(mix);

  const W = narrow ? 380 : 680;
  const fs = narrow ? 14 : 13;
  const P = { l: 44, r: narrow ? 56 : 64, t: 34, h: narrow ? 220 : 230 };
  const xs = linear([0, 100], [P.l, W - P.r]);
  const ys = linear([0, C_MAX], [P.t + P.h, P.t]);
  const base = P.t + P.h;
  const H = base + (narrow ? 96 : 84);

  const cum = [0];
  shares.forEach((s) => cum.push(cum[cum.length - 1] + s));

  const moveDivider = (i, pos) => {
    // divider i sits between kind i and kind i + 1
    const lo = cum[i] + 1;
    const hi = cum[i + 2] - 1;
    const p = Math.max(lo, Math.min(hi, Math.round(pos)));
    setShares((s) => {
      const n = [...s];
      n[i] = p - cum[i];
      n[i + 1] = cum[i + 2] - p;
      return n;
    });
  };
  const setCycles = (i, v) => setCyc((c) => c.map((x, j) => (j === i ? Math.max(1, Math.min(C_MAX, Math.round(v))) : x)));

  const s = mix[sel];
  const fmt = (v) => String(Number(v.toFixed(2)));

  return (
    <FigureFrame
      title="CPI is an average over the instruction mix"
      kind="interactive"
      hint="Drag the dividers under the columns to change how often each kind of instruction runs. Click a column, then drag its top to change how many cycles it takes."
      caption="Each column's width is how often that kind of instruction runs and its height is the cycles it takes. CPI is the average height (the dashed line), and each column's area is its part of the CPI."
      illustrative="the starting mix and cycle counts are the worked example from Wikipedia's Cycles per instruction article, for a simple processor that takes several cycles per instruction."
      description={`Instruction mix: ${mix.map((k) => `${k.name} ${Math.round(k.share * 100)} % at ${k.cycles} cycles`).join(', ')}. CPI = ${mix.map((k) => `${k.share.toFixed(2)} × ${k.cycles}`).join(' + ')} = ${cpi.toFixed(2)}.`}
      controls={
        <>
          <Readout label="CPI" value={cpi.toFixed(2)} />
          <Readout label={`${s.name} adds`} value={`${fmt(parts[sel].part)} of ${fmt(cpi)}`} />
          <Button onClick={() => { setShares(START.shares); setCyc(START.cycles); }}>Back to the example mix</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Instruction mix as columns of width share and height cycles">
          {[0, 2, 4, 6, 8].map((v) => (
            <g key={v}>
              <line x1={P.l} x2={W - P.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
              <text x={P.l - 6} y={ys(v) + 4} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
            </g>
          ))}
          <text x={P.l} y={P.t - 14} fontSize={fs} fill={ui.ink2}>cycles each</text>
          {mix.map((k, i) => {
            const x0 = xs(cum[i]);
            const x1 = xs(cum[i + 1]);
            const active = i === sel;
            return (
              <g
                key={k.name}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`${k.name}: ${shares[i]} % of instructions, ${k.cycles} cycles`}
                onClick={() => setSel(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSel(i);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <rect x={x0} y={ys(k.cycles)} width={Math.max(0, x1 - x0)} height={base - ys(k.cycles)} fill={COLORS[i]} fillOpacity={active ? 0.85 : 0.55} stroke={active ? ui.ink : ui.paper} strokeWidth={active ? 2 : 1} />
                {x1 - x0 > (narrow ? 34 : 30) && (
                  <text x={(x0 + x1) / 2} y={base - 8} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill="#fff">
                    {fmt(parts[i].part)}
                  </text>
                )}
              </g>
            );
          })}
          {/* average height = CPI */}
          <line x1={P.l} x2={W - P.r} y1={ys(cpi)} y2={ys(cpi)} stroke={ui.ink} strokeWidth="2" strokeDasharray="7 4" />
          <text x={W - P.r + 6} y={ys(cpi) - 4} fontSize={fs} fontWeight="800" fill={ui.ink}>
            CPI
          </text>
          <text x={W - P.r + 6} y={ys(cpi) + fs + 2} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>
            {cpi.toFixed(2)}
          </text>
          {/* top handle of the selected column */}
          <DragHandle
            svgRef={svgRef}
            x={(xs(cum[sel]) + xs(cum[sel + 1])) / 2}
            y={ys(s.cycles)}
            axis="y"
            label={`Cycles for ${s.name}`}
            valueText={`${s.name}: ${s.cycles} cycles`}
            onDrag={({ y }) => setCycles(sel, ys.invert(y))}
            onStep={(d) => setCycles(sel, s.cycles + d)}
          >
            <rect x={-16} y={-6} width={32} height={12} rx="4" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          </DragHandle>
          {/* dividers between kinds */}
          <line x1={P.l} x2={W - P.r} y1={base} y2={base} stroke={ui.ink} strokeWidth="1.5" />
          {shares.slice(0, -1).map((_, i) => (
            <DragHandle
              key={i}
              svgRef={svgRef}
              x={xs(cum[i + 1])}
              y={base + 12}
              axis="x"
              hitRadius={14}
              label={`Divider between ${mix[i].name} and ${mix[i + 1].name}`}
              valueText={`${mix[i].name} ${shares[i]} %, ${mix[i + 1].name} ${shares[i + 1]} %`}
              onDrag={({ x }) => moveDivider(i, xs.invert(x))}
              onStep={(d) => moveDivider(i, cum[i + 1] + d)}
            >
              <path d="M0,-11 L-7,1 L7,1 Z" fill={ui.accent} />
              <rect x={-3} y={0} width={6} height={10} fill={ui.accent} />
            </DragHandle>
          ))}
          {/* names: under wide columns, standing up above narrow ones */}
          {mix.map((k, i) => {
            const x0 = xs(cum[i]);
            const x1 = xs(cum[i + 1]);
            const wide = x1 - x0 > (narrow ? 52 : 60);
            const weight = i === sel ? 800 : 500;
            return wide ? (
              <text key={k.name} x={(x0 + x1) / 2} y={base + 38} textAnchor="middle" fontSize={fs - 1} fontWeight={weight} fill={ui.ink}>
                {k.name} {shares[i]} %
              </text>
            ) : (
              <text key={k.name} x={(x0 + x1) / 2 + 4} y={ys(k.cycles) - 6} transform={`rotate(-90 ${(x0 + x1) / 2 + 4} ${ys(k.cycles) - 6})`} fontSize={fs - 2} fontWeight={weight} fill={ui.ink} stroke={ui.paper} strokeWidth="3" paintOrder="stroke">
                {k.name} {shares[i]} %
              </text>
            );
          })}
          <text x={P.l} y={H - 12} fontSize={fs} fill={ui.ink}>
            <tspan fontWeight="800" fill={COLORS[sel]}>{s.name}</tspan>: {shares[sel]} % × {s.cycles} cycles = {fmt(parts[sel].part)} of the CPI
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
