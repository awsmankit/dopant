import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, series } from '../kit/theme.js';
import { useWidth } from './useWidth.js';
import { stripMine } from './microModel.js';

// c[i] = a[i] + b[i] with a vector register of a few lanes. The learner drags the end of the arrays to
// change how many numbers there are, drags the right edge of the register to change its lane count,
// and clicks a pass to see which numbers that one vector add handles. The last pass may leave lanes off.

const MAXN = 16;
const LANES = [1, 2, 4, 8];
const PASS_COLORS = [series[1], series[2], series[3], series[4], series[5]];
const a = (i) => i + 1;
const b = (i) => 2 * (i + 1);

export default function SimdLanes() {
  const svgRef = useRef(null);
  const [wrapRef, px] = useWidth();
  const narrow = px < 560;
  const W = narrow ? 360 : 640;
  const fs = narrow ? 10.5 : 13;
  const [n, setN] = useState(10);
  const [lanes, setLanes] = useState(4);
  const [sel, setSel] = useState(0);
  const passes = stripMine(n, lanes);
  const p = Math.min(sel, passes.length - 1);
  const pass = passes[p];
  const passOf = (i) => passes.findIndex((q) => i >= q.start && i < q.start + q.vl);
  const colour = (k) => PASS_COLORS[k % PASS_COLORS.length];

  const lab = narrow ? 38 : 76;
  const cell = (W - lab - (narrow ? 14 : 30)) / MAXN;
  const cx = (i) => lab + i * cell;
  const rowY = { a: 34, b: 66, c: 98 };
  const ch = 26;
  const bracketY = rowY.c + ch + 8;

  const regY = bracketY + 70;
  const laneW = narrow ? 38 : 62;
  const regX = narrow ? 44 : 120;
  const regH = 44;
  const H = regY + regH + 46;

  const setNn = (v) => {
    setN(Math.max(1, Math.min(MAXN, v)));
  };
  const setL = (v) => setLanes(LANES[Math.max(0, Math.min(LANES.length - 1, v))]);
  const laneIdx = LANES.indexOf(lanes);
  const pickPass = (k) => setSel(k);

  return (
    <FigureFrame
      title="One instruction adds several numbers at once"
      kind="interactive"
      hint="Drag the end of the arrays to change how many numbers there are, drag the right edge of the register to change its lanes, and click a pass."
      caption="Each pass loads a lane's worth of a and b, does one vector add across every lane at once, and stores c. Ten numbers on 4 lanes take 3 vector adds instead of 10 scalar ones; the last pass has only 2 numbers, so 2 lanes sit idle."
      illustrative="the hardware here always takes as many numbers as fit (vl = 4, 4, 2 for ten numbers). The RISC-V vector specification also allows splitting the last two passes evenly (4, 3, 3)."
      description={`Adding ${n} pairs of numbers with a ${lanes}-lane vector register takes ${passes.length} passes, with vl = ${passes.map((q) => q.vl).join(', ')}, against ${n} scalar adds. Pass ${p + 1} handles elements ${pass.start} to ${pass.start + pass.vl - 1}${pass.vl < lanes ? ` and leaves ${lanes - pass.vl} lanes off` : ''}.`}
      controls={
        <>
          <Readout label="Numbers to add (n)" value={n} />
          <Readout label="Lanes in the register" value={`${lanes} × 32 bits = ${lanes * 32} bits`} />
          <Readout label="Adds needed" value={`${passes.length} vector, against ${n} scalar`} tone="good" />
          <Readout label="vl in each pass" value={passes.map((q) => q.vl).join(', ')} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Vector lanes adding arrays" style={{ userSelect: 'none' }}>
          {Object.entries(rowY).map(([name, y]) => (
            <text key={name} x={lab - 6} y={y + ch / 2 + 4} textAnchor="end" fontSize={fs + 1} fontWeight="800" fill={ui.ink}>{name}</text>
          ))}
          <text x={lab} y={18} fontSize={fs} fill={ui.ink2}>{narrow ? 'c[i] = a[i] + b[i]' : 'c[i] = a[i] + b[i], one row of numbers per array'}</text>
          {Array.from({ length: MAXN }, (_, i) => {
            const inArr = i < n;
            const k = passOf(i);
            const active = inArr && k === p;
            return (
              <g key={i}>
                {['a', 'b', 'c'].map((row) => (
                  <g key={row}>
                    <rect
                      x={cx(i) + 1}
                      y={rowY[row]}
                      width={cell - 2}
                      height={ch}
                      rx="3"
                      fill={!inArr ? 'transparent' : active ? '#fde3cc' : '#fffaf0'}
                      stroke={!inArr ? ui.grid : active ? ui.accent : colour(k)}
                      strokeWidth={active ? 2 : 1}
                      strokeDasharray={inArr ? undefined : '2 3'}
                    />
                    {inArr && (
                      <text x={cx(i) + cell / 2} y={rowY[row] + ch / 2 + 4} textAnchor="middle" fontSize={fs} className="fk-num" fill={row === 'c' && k > p ? ui.grid : ui.ink}>
                        {row === 'a' ? a(i) : row === 'b' ? b(i) : k > p ? '?' : a(i) + b(i)}
                      </text>
                    )}
                  </g>
                ))}
              </g>
            );
          })}
          <DragHandle
            svgRef={svgRef}
            x={cx(n)}
            y={rowY.a - 6}
            axis="x"
            label="Number of elements"
            valueText={`${n} elements`}
            onDrag={({ x }) => setNn(Math.round((x - lab) / cell))}
            onStep={(dir) => setNn(n + dir)}
          />

          {/* passes */}
          {passes.map((q, k) => {
            const x1 = cx(q.start) + 2;
            const x2 = cx(q.start + q.vl) - 2;
            const on = k === p;
            return (
              <g
                key={k}
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`Pass ${k + 1}: vl = ${q.vl}`}
                style={{ cursor: 'pointer' }}
                onClick={() => pickPass(k)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pickPass(k);
                  }
                }}
              >
                <rect x={x1 - 2} y={bracketY - 4} width={x2 - x1 + 4} height={narrow ? 36 : 40} fill="transparent" />
                <path d={`M${x1},${bracketY} L${x1},${bracketY + 8} L${x2},${bracketY + 8} L${x2},${bracketY}`} fill="none" stroke={on ? ui.accent : colour(k)} strokeWidth={on ? 3 : 2} />
                <text x={(x1 + x2) / 2} y={bracketY + 23} textAnchor="middle" fontSize={fs - (narrow && q.vl < 2 ? 1.5 : 0)} fontWeight={on ? 800 : 600} fill={on ? ui.accent : colour(k)}>
                  {narrow ? (q.vl >= 2 ? `vl=${q.vl}` : q.vl) : `pass ${k + 1}: vl = ${q.vl}`}
                </text>
              </g>
            );
          })}

          {/* the vector register for the selected pass */}
          <text x={regX} y={regY - 10} fontSize={fs} fontWeight="700" fill={ui.ink}>
            {narrow ? `pass ${p + 1}: one vadd, ${lanes} lanes` : `Pass ${p + 1}: one vector add, all ${lanes} lanes at the same time`}
          </text>
          {Array.from({ length: lanes }, (_, l) => {
            const i = pass.start + l;
            const on = l < pass.vl;
            const x = regX + l * laneW;
            return (
              <g key={l}>
                <rect x={x} y={regY} width={laneW} height={regH} fill={on ? '#fde3cc' : '#eee3d0'} stroke={ui.ink} strokeWidth="1.2" />
                <text x={x + laneW / 2} y={regY + 18} textAnchor="middle" fontSize={fs - 1} className="fk-num" fill={on ? ui.ink : ui.ink2}>
                  {on ? `${a(i)}+${b(i)}` : 'off'}
                </text>
                <text x={x + laneW / 2} y={regY + 35} textAnchor="middle" fontSize={fs} fontWeight="800" className="fk-num" fill={on ? ui.accent : ui.ink2}>
                  {on ? a(i) + b(i) : ''}
                </text>
                <text x={x + laneW / 2} y={regY + regH + 14} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>lane {l}</text>
              </g>
            );
          })}
          <rect x={regX} y={regY} width={lanes * laneW} height={regH} fill="none" stroke={ui.ink} strokeWidth="2.2" />
          <text x={regX - 6} y={regY + regH / 2 + 4} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={ui.ink2}>{narrow ? 'v2' : 'register v2'}</text>
          <DragHandle
            svgRef={svgRef}
            x={regX + lanes * laneW}
            y={regY + regH / 2}
            axis="x"
            label="Lanes in the vector register"
            valueText={`${lanes} lanes`}
            onDrag={({ x }) => {
              const want = (x - regX) / laneW;
              let best = 0;
              LANES.forEach((v, k) => {
                if (Math.abs(v - want) < Math.abs(LANES[best] - want)) best = k;
              });
              setL(best);
            }}
            onStep={(dir) => setL(laneIdx + dir)}
          />
        </svg>
      </div>
    </FigureFrame>
  );
}
