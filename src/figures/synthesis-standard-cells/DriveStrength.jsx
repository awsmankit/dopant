import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Gate } from '../logic/circuitKit.jsx';
import { useWidth } from '../logic/circuitHooks.js';
import { FANOUT_MAX, FANOUT_MIN, PIN_CAP, SIZES, compareSizes } from './synthModel.js';
import { ClickStyle, Pill } from './parts.jsx';
import { act, fmtNum, mono } from './helpers.js';

// Aha: a stronger U2 speeds up its own stage but slows U1, which now drives a bigger input. With one
// load the small inverter wins; with a dozen or more the big one does.

const C1 = '#2457b5'; // U1's delay
const C2 = '#d9621f'; // U2's delay
const GATE = { 1: [36, 30], 2: [46, 38], 4: [60, 50] };

export default function DriveStrength() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const [size, setSize] = useState(1);
  const [n, setN] = useState(4);
  const cmp = compareSizes(n);
  const cur = cmp.rows.find((r) => r.size === size);

  const W = narrow ? 380 : 720;
  const midY = 96;
  const u1x = narrow ? 40 : 70;
  const u2x = narrow ? 128 : 240;
  const [gw, gh] = GATE[size];
  const gridX = narrow ? 214 : 470;
  const cols = 4;
  const cellW = narrow ? 22 : 30;
  const cellH = 21;
  const gridTop = 14;
  const nRange = linear([FANOUT_MIN, FANOUT_MAX], [gridTop + 8, gridTop + 8 * cellH]);
  const shown = Array.from({ length: n }, (_, k) => k);
  const busX = gridX - 12;
  const lastRowY = gridTop + Math.ceil(n / cols) * cellH;

  const chartTop = 248;
  const barH = 26;
  const barGap = 40;
  const x0 = narrow ? 56 : 120;
  const xs = linear([0, 500], [x0, W - (narrow ? 56 : 90)]);
  const H = chartTop + 3 * barGap + 28;

  const setFan = (v) => setN(Math.max(FANOUT_MIN, Math.min(FANOUT_MAX, Math.round(v))));
  const nextSize = () => setSize(SIZES[(SIZES.indexOf(size) + 1) % SIZES.length]);
  const ps = (v) => `${fmtNum(v * 1000)} ps`;

  return (
    <FigureFrame
      title="Pick a drive strength for U2"
      kind="interactive"
      hint="Click U2 (or its x1, x2, x4 chips) to resize it, and drag the orange handle to change how many inputs it drives."
      caption="A stronger inverter drives its load faster but has a bigger input, so the gate before it slows down. With one load inv_1 is fastest; with a dozen or more, inv_4 is. Sizing tools make this trade on every net, using the library's tables."
      illustrative={`delays read from the SKY130 inv_1, inv_2 and inv_4 Liberty tables (typical corner); U1's input edge is 0.0531 ns long, wires are ignored, and one edge is shown: U1's output falls and U2's rises.`}
      description={`U1 is inv_1. U2 is inv_${size}, driving ${n} inv_1 inputs (${(n * PIN_CAP.inv_1_A).toFixed(4)} pF). ${cmp.rows.map((r) => `With inv_${r.size}: U1 ${ps(r.d1)}, U2 ${ps(r.d2)}, total ${ps(r.total)}`).join('; ')}. Fastest: inv_${cmp.best}.`}
      controls={
        <>
          <Readout label="U2 input capacitance (U1's load)" value={`${cur.cin} pF`} />
          <Readout label="U2 area" value={`${cur.area} µm²`} />
          <Readout label="Both stages" value={ps(cur.total)} tone={cmp.best === size ? 'good' : undefined} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="An inverter chain with a resizable middle inverter, and a delay comparison">
          <ClickStyle />
          {/* wires */}
          <path d={`M${u1x - 24},${midY} H${u1x}`} stroke={ui.ink} strokeWidth="2" fill="none" />
           <text x={u1x - 24} y={midY - 6} textAnchor="start" fontSize="11" fill={ui.ink2} fontFamily={mono}>in</text>
          <path d={`M${u1x + 36 + 7},${midY} H${u2x}`} stroke={C1} strokeWidth="3" fill="none" />
          <path d={`M${u2x + gw + 7},${midY} H${busX} M${busX},${gridTop + cellH / 2} V${Math.max(midY, lastRowY - cellH / 2)}`} stroke={C2} strokeWidth="3" fill="none" />
          <Gate type="NOT" x={u1x} y={midY - 15} w={36} h={30} />
          <text x={u1x + 18} y={midY + 32} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.ink}>U1</text>
          <text x={u1x + 18} y={midY + 46} textAnchor="middle" fontSize="10" fill={ui.ink2} fontFamily={mono}>inv_1</text>
          <text x={(u1x + 43 + u2x) / 2} y={midY - 8} textAnchor="middle" fontSize="10" fill={C1}>{narrow ? 'U1 load' : `load ${cur.cin} pF`}</text>

          <g className="ssc-click" role="button" tabIndex={0} aria-label={`U2 is inv_${size}. Click for the next size.`} {...act(nextSize)}>
            <rect className="ssc-hover" x={u2x - 8} y={midY - 34} width={gw + 26} height={68} rx="8" fill={ui.accent} opacity="0" />
            <rect className="ssc-focus" x={u2x - 8} y={midY - 34} width={gw + 26} height={68} rx="8" fill="none" stroke={ui.ink} strokeWidth="2" />
            <Gate type="NOT" x={u2x} y={midY - gh / 2} w={gw} h={gh} highlight />
          </g>
          <text x={u2x + gw / 2} y={midY - 40} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.accent}>U2: inv_{size}</text>
          {SIZES.map((s, i) => (
            <Pill key={s} x={u2x - 22 + i * 34} y={midY + 40} w={30} h={24} fontSize={11} label={`x${s}`} on={size === s} onClick={() => setSize(s)} ariaLabel={`Make U2 inv_${s}`} />
          ))}

          {/* the receivers: N inv_1 inputs */}
          {shown.map((k) => {
            const cx = gridX + (k % cols) * cellW;
            const cy = gridTop + Math.floor(k / cols) * cellH;
            return (
              <g key={k}>
                <path d={`M${busX},${cy + cellH / 2} H${cx}`} stroke={C2} strokeWidth="1.2" opacity="0.5" />
                <path d={`M${cx},${cy + 3} L${cx + 13},${cy + cellH / 2} L${cx},${cy + cellH - 3} Z`} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.2" />
              </g>
            );
          })}
          <text x={gridX - 12} y={gridTop + 8 * cellH + 18} fontSize="11" fontWeight="800" fill={ui.ink}>
            {n} load{n > 1 ? 's' : ''} <tspan fontWeight="400" fill={ui.ink2}>= {narrow ? '' : `${n} × 0.002302 = `}{(n * PIN_CAP.inv_1_A).toFixed(4)} pF</tspan>
          </text>
          <g fontSize="9.5" fill={ui.ink2}>
            <line x1={gridX + cols * cellW + 10} x2={gridX + cols * cellW + 10} y1={nRange(FANOUT_MIN)} y2={nRange(FANOUT_MAX)} stroke={ui.accent} strokeWidth="2" strokeDasharray="3 3" opacity="0.6" />
            <text x={gridX + cols * cellW + 24} y={nRange(FANOUT_MIN) + 3}>1</text>
            <text x={gridX + cols * cellW + 24} y={nRange(FANOUT_MAX) + 3}>32 loads</text>
          </g>
          <DragHandle
            svgRef={svgRef}
            x={gridX + cols * cellW + 10}
            y={nRange(n)}
            axis="y"
            label="Number of inv_1 inputs U2 drives"
            valueText={`${n} loads`}
            onDrag={(p) => setFan(nRange.invert(p.y))}
            onStep={(d, big) => setFan(n + d * (big ? 4 : 1))}
          />

          {/* the delay comparison */}
          <text x={x0} y={chartTop - 14} fontSize={narrow ? 10.5 : 12} fontWeight="800" fill={ui.ink}>
            Delay of both stages with each U2 size, at {n} load{n > 1 ? 's' : ''}
          </text>
          {cmp.rows.map((r, i) => {
            const y = chartTop + i * barGap;
            const on = r.size === size;
            const best = r.size === cmp.best;
            return (
              <g key={r.size} className="ssc-click" role="button" tabIndex={0} aria-pressed={on} aria-label={`Choose inv_${r.size}: total ${ps(r.total)}`} {...act(() => setSize(r.size))}>
                <rect className="ssc-hover" x={4} y={y - 6} width={W - 8} height={barH + 12} rx="6" fill={ui.accent} opacity="0" />
                <rect className="ssc-focus" x={4} y={y - 6} width={W - 8} height={barH + 12} rx="6" fill="none" stroke={ui.ink} strokeWidth="2" />
                <text x={x0 - 8} y={y + barH / 2 + 4} textAnchor="end" fontSize={narrow ? 10.5 : 12} fontWeight={on ? 800 : 600} fill={on ? ui.accent : ui.ink} fontFamily={mono}>inv_{r.size}</text>
                <rect x={xs(0)} y={y} width={xs(r.d1 * 1000) - xs(0)} height={barH} fill={C1} opacity={on ? 1 : 0.55} />
                <rect x={xs(r.d1 * 1000)} y={y} width={xs(r.total * 1000) - xs(r.d1 * 1000)} height={barH} fill={C2} opacity={on ? 1 : 0.55} />
                {on && <rect x={xs(0)} y={y} width={xs(r.total * 1000) - xs(0)} height={barH} fill="none" stroke={ui.ink} strokeWidth="1.6" />}
                <text x={xs(r.total * 1000) + 6} y={y + barH / 2 + 4} fontSize={narrow ? 10 : 11.5} fontWeight="800" fill={best ? ui.ok : ui.ink} className="fk-num">
                  {fmtNum(r.total * 1000)} ps{best ? (narrow ? ' ✓' : ' fastest') : ''}
                </text>
              </g>
            );
          })}
          <g fontSize={narrow ? 9.5 : 11} fill={ui.ink2}>
            <rect x={x0} y={H - 16} width="12" height="10" fill={C1} />
            <text x={x0 + 16} y={H - 7}>U1 (inv_1) driving U2</text>
            <rect x={x0 + (narrow ? 130 : 170)} y={H - 16} width="12" height="10" fill={C2} />
            <text x={x0 + (narrow ? 146 : 186)} y={H - 7}>U2 driving the loads</text>
          </g>
        </svg>
      </div>
    </FigureFrame>
  );
}
