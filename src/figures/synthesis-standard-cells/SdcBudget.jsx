import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { FLOP, SDC_DEFAULT, sdcBudget } from './synthModel.js';
import { mono } from './helpers.js';

// Aha: the SDC numbers are bites out of one clock period. What is left is the logic budget that
// synthesis maps against; shrink the period or grow the outside delays and the budget goes negative.

const COL = { outside: '#cdbfa8', logic: '#2a6b43', unc: '#e2b23c', flop: '#6a4a33' };
const T_MAX = 6;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const snap = (v) => Math.round(v * 20) / 20; // 0.05 ns steps
const ns = (v) => `${v.toFixed(2)} ns`;

function Hatch({ id }) {
  return (
    <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="7" height="7" fill={COL.outside} />
      <line x1="0" y1="0" x2="0" y2="7" stroke="#fffaf0" strokeWidth="2.2" />
    </pattern>
  );
}

function Seg({ x, x1, x2, y, h, fill, label, fs, light }) {
  const w = x(x2) - x(x1);
  if (w <= 0.5) return null;
  return (
    <g>
      <rect x={x(x1)} y={y} width={w} height={h} fill={fill} stroke="#fffaf0" strokeWidth="1" />
      {label && w > label.length * fs * 0.56 && (
        <text x={x(x1) + w / 2} y={y + h / 2 + fs * 0.36} textAnchor="middle" fontSize={fs} fontWeight="700" fill={light ? '#fff' : ui.ink}>
          {label}
        </text>
      )}
    </g>
  );
}

export default function SdcBudget() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const [s, setS] = useState(SDC_DEFAULT);
  const b = sdcBudget(s);
  const { period: T, inDelay, outDelay, uncertainty: u } = s;

  const W = narrow ? 380 : 720;
  const L = narrow ? 14 : 150;
  const x = linear([0, T_MAX], [L, W - 16]);
  const fs = narrow ? 9.5 : 11;
  const yClk = 34;
  const clkH = 22;
  const barH = 34;
  const yIn = narrow ? 112 : 92;
  const yOut = narrow ? 212 : 172;
  const H = yOut + barH + 42;
  const hatch = 'ssc-sdc-hatch';

  const set = (patch) =>
    setS((p) => {
      const n = { ...p, ...patch };
      n.period = clamp(snap(n.period), 1, T_MAX);
      n.inDelay = clamp(snap(n.inDelay), 0, n.period);
      n.outDelay = clamp(snap(n.outDelay), 0, n.period);
      return n;
    });

  const inEnd = T - u - FLOP.setup;
  const outStart = T - outDelay;
  const rowTitle = (y, t1, t2) =>
    narrow ? (
      <text x={L} y={y - 8} fontSize="10.5" fontWeight="800" fill={ui.ink}>{t1} <tspan fontWeight="400" fill={ui.ink2}>{t2}</tspan></text>
    ) : (
      <g>
        <text x={L - 10} y={y + barH / 2 - 2} textAnchor="end" fontSize="12" fontWeight="800" fill={ui.ink}>{t1}</text>
        <text x={L - 10} y={y + barH / 2 + 13} textAnchor="end" fontSize="10.5" fill={ui.ink2}>{t2}</text>
      </g>
    );
  const budgetText = (v, y, xa, xb) => {
    const ok = v >= 0;
    const cx = ok ? (x(xa) + x(xb)) / 2 : (x(Math.min(xa, xb)) + x(Math.max(xa, xb))) / 2;
    return (
      <text x={clamp(cx, L + 40, W - 60)} y={y + barH + 15} textAnchor="middle" fontSize={fs + 0.5} fontWeight="800" fill={ok ? ui.ok : ui.bad} className="fk-num">
        {ok ? `logic budget ${ns(v)}` : `no time left: ${ns(v)}`}
      </text>
    );
  };

  const sdc = [
    `create_clock -name clk -period ${T.toFixed(2)} [get_ports clk]`,
    `set_clock_uncertainty ${u.toFixed(2)} [get_clocks clk]`,
    `set_input_delay  ${inDelay.toFixed(2)} -clock clk [get_ports {a b clear}]`,
    `set_output_delay ${outDelay.toFixed(2)} -clock clk [get_ports {acc[*]}]`,
  ];

  return (
    <FigureFrame
      title="Constraints become a budget"
      kind="interactive"
      hint="Drag the orange handles: the clock's next edge, the end of the input delay, and the start of the output delay."
      caption="An input that arrives late, or an output the outside needs early, takes time out of the clock period, and so do the uncertainty margin and the flip-flop's own setup and clock-to-Q times. What is left is the logic budget that synthesis tries to meet."
      illustrative="setup (0.05 ns) and clock-to-Q (0.307 ns) are SKY130 dfxtp_1 values at one slew and load; the uncertainty margin is fixed at 0.25 ns."
      description={`Clock period ${ns(T)} (${b.freqMHz.toFixed(0)} MHz). Input path: input delay ${ns(inDelay)}, uncertainty ${ns(u)}, setup ${ns(FLOP.setup)}, logic budget ${ns(b.inPath)}. Output path: clock-to-Q ${ns(FLOP.clkToQ)}, uncertainty ${ns(u)}, output delay ${ns(outDelay)}, logic budget ${ns(b.outPath)}.`}
      controls={
        <>
          <Readout label="Clock" value={`${ns(T)} = ${b.freqMHz.toFixed(0)} MHz`} />
          <Readout label="Input path logic" value={ns(b.inPath)} tone={b.inPath >= 0 ? 'good' : 'bad'} />
          <Readout label="Output path logic" value={ns(b.outPath)} tone={b.outPath >= 0 ? 'good' : 'bad'} />
          <Button onClick={() => setS(SDC_DEFAULT)}>Back to 5 ns</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="One clock period split into delays and the logic budget">
          <defs>
            <Hatch id={hatch} />
          </defs>
          {/* time axis */}
          {Array.from({ length: T_MAX + 1 }, (_, k) => (
            <g key={k}>
              <line x1={x(k)} x2={x(k)} y1={yClk - 6} y2={H - 22} stroke={ui.grid} strokeWidth="1" />
              <text x={x(k)} y={H - 8} textAnchor="middle" fontSize={fs} fill={ui.ink2}>{k} ns</text>
            </g>
          ))}
          {/* clock */}
          {!narrow && <text x={L - 10} y={yClk + clkH / 2 + 4} textAnchor="end" fontSize="12" fontWeight="800" fill={ui.ink}>clock</text>}
          <path
            d={`M${x(0) - 6},${yClk + clkH} H${x(0)} V${yClk} H${x(T / 2)} V${yClk + clkH} H${x(T)} V${yClk} H${x(Math.min(T_MAX, T + T / 2))}`}
            fill="none"
            stroke={ui.ink}
            strokeWidth="2"
          />
          <line x1={x(T)} x2={x(T)} y1={yClk} y2={yOut + barH} stroke={ui.accent} strokeWidth="1.5" strokeDasharray="4 3" />
          <line x1={x(0)} x2={x(0)} y1={yClk} y2={yOut + barH} stroke={ui.ink} strokeWidth="1.2" strokeDasharray="4 3" />

          {/* input path */}
          {rowTitle(yIn, 'input → flip-flop', narrow ? '' : 'set_input_delay')}
          <Seg x={x} x1={0} x2={Math.min(inDelay, T)} y={yIn} h={barH} fill={`url(#${hatch})`} label="input delay" fs={fs} />
          <Seg x={x} x1={inDelay} x2={inEnd} y={yIn} h={barH} fill={COL.logic} label="logic" fs={fs} light />
          <Seg x={x} x1={Math.max(inDelay, inEnd)} x2={T - FLOP.setup} y={yIn} h={barH} fill={COL.unc} label={narrow ? 'unc.' : 'uncert.'} fs={fs - 1} />
          <Seg x={x} x1={T - FLOP.setup} x2={T} y={yIn} h={barH} fill={COL.flop} fs={fs} />
          {b.inPath < 0 && <rect x={x(inEnd)} y={yIn - 3} width={x(inDelay) - x(inEnd)} height={barH + 6} fill="none" stroke={ui.bad} strokeWidth="2.5" />}
          {budgetText(b.inPath, yIn, inDelay, inEnd)}

          {/* output path */}
          {rowTitle(yOut, 'flip-flop → output', narrow ? '' : 'set_output_delay')}
          <Seg x={x} x1={0} x2={FLOP.clkToQ} y={yOut} h={barH} fill={COL.flop} label={narrow ? '' : 'clk→Q'} fs={fs - 1.5} light />
          <Seg x={x} x1={FLOP.clkToQ} x2={outStart - u} y={yOut} h={barH} fill={COL.logic} label="logic" fs={fs} light />
          <Seg x={x} x1={Math.max(FLOP.clkToQ, outStart - u)} x2={outStart} y={yOut} h={barH} fill={COL.unc} label={narrow ? 'unc.' : 'uncert.'} fs={fs - 1} />
          <Seg x={x} x1={outStart} x2={T} y={yOut} h={barH} fill={`url(#${hatch})`} label="output delay" fs={fs} />
          {b.outPath < 0 && <rect x={x(outStart - u)} y={yOut - 3} width={x(FLOP.clkToQ) - x(outStart - u)} height={barH + 6} fill="none" stroke={ui.bad} strokeWidth="2.5" />}
          {budgetText(b.outPath, yOut, FLOP.clkToQ, outStart - u)}

          <DragHandle
            svgRef={svgRef}
            x={x(T)}
            y={yClk + clkH / 2}
            axis="x"
            label="Clock period (the next rising edge)"
            valueText={`${ns(T)}`}
            onDrag={(p) => set({ period: x.invert(p.x) })}
            onStep={(d, big) => set({ period: T + d * (big ? 0.5 : 0.05) })}
          />
          <DragHandle
            svgRef={svgRef}
            x={x(inDelay)}
            y={yIn + barH / 2}
            axis="x"
            label="Input delay"
            valueText={`${ns(inDelay)}, logic budget ${ns(b.inPath)}`}
            onDrag={(p) => set({ inDelay: x.invert(p.x) })}
            onStep={(d, big) => set({ inDelay: inDelay + d * (big ? 0.5 : 0.05) })}
          />
          <DragHandle
            svgRef={svgRef}
            x={x(outStart)}
            y={yOut + barH / 2}
            axis="x"
            label="Output delay (drag left to make it longer)"
            valueText={`${ns(outDelay)}, logic budget ${ns(b.outPath)}`}
            onDrag={(p) => set({ outDelay: T - x.invert(p.x) })}
            onStep={(d, big) => set({ outDelay: outDelay - d * (big ? 0.5 : 0.05) })}
          />
        </svg>
      </div>
      <pre aria-live="polite" style={{ margin: '0 12px 8px', padding: '8px 10px', background: ui.ink, color: '#fbeed6', borderRadius: 6, fontSize: narrow ? 10.5 : 12.5, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontFamily: mono }}>
        {'# constraints.sdc\n'}
        {sdc.join('\n')}
      </pre>
    </FigureFrame>
  );
}
