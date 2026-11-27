import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { BitButtons, InputSwitch, KitStyle, LevelLegend, ValueTag, WaveStrip, Wire } from './circuitKit.jsx';
import { levelColor } from './circuitGeom.js';
import { useWidth } from './circuitHooks.js';
import { CHAPTER_INPUT, CLK_TO_Q, D_DELAY, edgeTime, netlistTrace } from './assignModel.js';

// The same three-line always_ff block written with <= and with =. The learner clicks the value d
// takes before each clock edge; both versions are simulated as the hardware they synthesise to
// (logic.js flip-flops) and drawn on one time axis. Clicking a cycle shows the register values in the
// two schematics.

const X0 = 20;
const ROWH = 27;

function FlipFlop({ x, y, q, name }) {
  return (
    <g>
      <rect x={x} y={y} width={44} height={40} rx="4" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
      <text x={x + 6} y={y + 15} fontSize="10" fontWeight="700" fill={ui.ink2}>
        D
      </text>
      <text x={x + 38} y={y + 15} textAnchor="end" fontSize="10" fontWeight="700" fill={ui.ink2}>
        Q
      </text>
      <path d={`M${x},${y + 26} l7,5 l-7,5`} fill="none" stroke={ui.ink} strokeWidth="1.3" />
      <text x={x + 22} y={y + 54} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>
        {name}
      </text>
      <ValueTag x={x + 34} y={y + 29} value={q} size={14} />
    </g>
  );
}

function Design({ x, dy = 0, title, code, chain, d, q, highlight }) {
  const fx = [x + 92, x + 182, x + 272];
  const fy = 118;
  return (
    <g transform={`translate(0 ${dy})`}>
      <rect x={x} y={8} width={366} height={190} rx="10" fill={highlight ? '#fff3df' : '#fffaf0'} stroke={ui.grid} strokeWidth="1.5" />
      <text x={x + 12} y={28} fontSize="13" fontWeight="800" fill={ui.ink}>
        {title}
      </text>
      {code.map((line, i) => (
        <text key={i} x={x + 14} y={50 + i * 15} fontSize="12" style={{ fontFamily: 'var(--mono)' }} fill={i === 0 || i === code.length - 1 ? ui.ink2 : ui.ink} xmlSpace="preserve">
          {line}
        </text>
      ))}
      {/* d input */}
      <text x={x + 14} y={fy + 24} fontSize="12" fontWeight="800" fill={ui.ink}>
        d
      </text>
      <ValueTag x={x + 36} y={fy + 20} value={d} size={14} />
      {chain ? (
        <>
          <Wire points={[[x + 45, fy + 11], [fx[0], fy + 11]]} value={d} />
          <Wire points={[[fx[0] + 44, fy + 11], [fx[1], fy + 11]]} value={q[0]} />
          <Wire points={[[fx[1] + 44, fy + 11], [fx[2], fy + 11]]} value={q[1]} />
        </>
      ) : (
        <>
          <Wire points={[[x + 45, fy + 11], [fx[0], fy + 11]]} value={d} />
          <Wire points={[[x + 70, fy + 11], [x + 70, fy - 8], [fx[1] - 16, fy - 8], [fx[1] - 16, fy + 11], [fx[1], fy + 11]]} value={d} />
          <Wire points={[[fx[1] - 16, fy - 8], [fx[2] - 16, fy - 8], [fx[2] - 16, fy + 11], [fx[2], fy + 11]]} value={d} />
          <circle cx={x + 70} cy={fy + 11} r="3.4" fill={levelColor(d)} />
          <circle cx={fx[1] - 16} cy={fy - 8} r="3.4" fill={levelColor(d)} />
        </>
      )}
      <Wire points={[[fx[2] + 44, fy + 11], [fx[2] + 60, fy + 11]]} value={q[2]} />
      {fx.map((fxi, i) => (
        <FlipFlop key={i} x={fxi} y={fy - 9} q={q[i]} name={`q${i + 1}`} />
      ))}
      <text x={x + 183} y={190} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={chain ? ui.ok : ui.bad}>
        {chain ? 'a shift register: each stage takes the old value of the one before' : 'one register, three copies: every stage takes d'}
      </text>
    </g>
  );
}

export default function BlockingVsNonblocking() {
  const [inputs, setInputs] = useState(CHAPTER_INPUT);
  const [edge, setEdge] = useState(2); // selected edge (0-based)
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const W = narrow ? 400 : 780;
  const X1 = W - 20;
  const LW = narrow ? 70 : 118;
  const WAVE_Y = narrow ? 436 : 236;
  const r = useMemo(() => netlistTrace(inputs), [inputs]);
  const n = inputs.length;
  const T1 = r.end;
  const xs = (t) => X0 + LW + (t / T1) * (X1 - X0 - LW);
  const nb = r.states.nonblocking[edge];
  const bl = r.states.blocking[edge];
  const flip = (k) => setInputs((s) => s.map((v, i) => (i === k ? 1 - v : v)));

  const rows = [
    { label: 'clk', wave: r.waves.clk },
    { label: 'd', wave: r.waves.d },
    { label: '<=  q1', wave: r.waves.nb1 },
    { label: '<=  q2', wave: r.waves.nb2 },
    { label: '<=  q3', wave: r.waves.nb3 },
    { label: '=  q1', wave: r.waves.b1 },
    { label: '=  q2', wave: r.waves.b2 },
    { label: '=  q3', wave: r.waves.b3 },
  ];
  const SW_Y = WAVE_Y - 6;
  const ROWS_Y = WAVE_Y + 28;
  const H = ROWS_Y + rows.length * ROWH + 34;
  const dStart = (k) => (k === 0 ? 0 : edgeTime(k - 1) + D_DELAY);
  const fmt = (q) => `(${q.join(',')})`;

  return (
    <FigureFrame
      title="Blocking versus nonblocking: the same three lines, two circuits"
      kind="interactive"
      hint="Click the d boxes to change the input before each clock edge, and click a cycle in the waveform to see the registers in both circuits."
      caption="With <= every flip-flop samples the old values at the edge, so the bit moves one stage per clock. With = each line sees the line before it already updated, so all three registers load d on every edge: one register, built three times."
      description={`Clocked block with q1, q2, q3 written once with nonblocking assignments and once with blocking assignments, simulated as flip-flops. Input d before edges 1 to ${n}: ${inputs.join(', ')}. Nonblocking states after each edge: ${r.states.nonblocking.map(fmt).join(' ')}. Blocking states: ${r.states.blocking.map(fmt).join(' ')}. After edge ${edge + 1} the nonblocking registers hold ${fmt(nb)} and the blocking ones ${fmt(bl)}.`}
      controls={
        <>
          {narrow && (
            <>
              <BitButtons label="d before each edge" bits={inputs.map((val, k) => ({ value: val, name: `d before edge ${k + 1} (button)`, label: `e${k + 1}: ${val}`, onToggle: () => flip(k) }))} />
              <Segmented label="Show registers after" value={edge} options={inputs.map((_, k) => ({ value: k, label: `edge ${k + 1}` }))} onChange={setEdge} />
            </>
          )}
          <Readout label={`After edge ${edge + 1}, with <=`} value={`(q1,q2,q3) = ${fmt(nb)}`} />
          <Readout label={`After edge ${edge + 1}, with =`} value={`(q1,q2,q3) = ${fmt(bl)}`} />
          <Button onClick={() => setInputs(CHAPTER_INPUT)}>Chapter input 1, 0, 1, 1, 0</Button>
        </>
      }
    >
      <div ref={wrapRef}>
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two clocked blocks, their hardware and their waveforms">
        <KitStyle />
        <Design
          x={narrow ? 17 : 16}
          title="Nonblocking  (<=)"
          chain
          code={['always_ff @(posedge clk) begin', '  q1 <= d;', '  q2 <= q1;', '  q3 <= q2;', 'end']}
          d={inputs[edge]}
          q={nb}
        />
        <Design
          x={narrow ? 17 : 398}
          dy={narrow ? 200 : 0}
          title="Blocking  (=)"
          code={['always_ff @(posedge clk) begin', '  q1 = d;', '  q2 = q1;', '  q3 = q2;', 'end']}
          d={inputs[edge]}
          q={bl}
        />
        <text x={X0} y={WAVE_Y - 24} fontSize="12" fontWeight="800" fill={ui.ink}>
          d before each edge (click to change)
        </text>
        <LevelLegend x={W - 160} y={WAVE_Y - 24} />

        {/* cycle columns: click to select an edge */}
        {inputs.map((_, k) => {
          const a = xs(edgeTime(k) + CLK_TO_Q);
          const b = xs(k + 1 < n ? edgeTime(k + 1) + CLK_TO_Q : T1);
          const sel = k === edge;
          return (
            <g
              key={`c${k}`}
              className="lg-click"
              role="button"
              tabIndex={0}
              aria-pressed={sel}
              aria-label={`Show the registers after clock edge ${k + 1}`}
              onClick={() => setEdge(k)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setEdge(k);
                }
              }}
            >
              <rect x={a} y={ROWS_Y + 2 * ROWH - 2} width={b - a} height={6 * ROWH + 4} fill={ui.accent} opacity={sel ? 0.1 : 0} />
              <rect className="lg-click__hover" x={a} y={ROWS_Y + 2 * ROWH - 2} width={b - a} height={6 * ROWH + 4} fill={ui.accent} opacity="0" />
              <rect className="lg-click__focus" x={a + 1} y={ROWS_Y + 2 * ROWH - 1} width={b - a - 2} height={6 * ROWH + 2} fill="none" stroke={ui.accent} strokeWidth="2" rx="4" />
            </g>
          );
        })}
        {/* separator between the two designs */}
        <line x1={X0} x2={X1} y1={ROWS_Y + 5 * ROWH} y2={ROWS_Y + 5 * ROWH} stroke={ui.ink2} strokeDasharray="4 4" strokeWidth="1" />
        <g style={{ pointerEvents: 'none' }}>
          <WaveStrip
            rows={rows}
            t0={0}
            t1={T1}
            x0={X0}
            x1={X1}
            y0={ROWS_Y}
            rowH={ROWH}
            traceH={14}
            labelW={LW}
            tick={T1}
          />
        </g>
        {/* edge markers */}
        {inputs.map((_, k) => (
          <g key={`e${k}`} style={{ pointerEvents: 'none' }}>
            <line x1={xs(edgeTime(k))} x2={xs(edgeTime(k))} y1={ROWS_Y - 2} y2={ROWS_Y + rows.length * ROWH} stroke={ui.ink2} strokeWidth="1" strokeDasharray="2 3" opacity="0.7" />
            <text x={xs(edgeTime(k))} y={ROWS_Y + rows.length * ROWH + 14} textAnchor="middle" fontSize="10.5" fontWeight={k === edge ? 800 : 500} fill={k === edge ? ui.accent : ui.ink2}>
              {narrow ? k + 1 : `edge ${k + 1}`}
            </text>
          </g>
        ))}
        {/* register values printed on each cycle */}
        {inputs.map((_, k) => {
          const a = xs(edgeTime(k) + CLK_TO_Q);
          const b = xs(k + 1 < n ? edgeTime(k + 1) + CLK_TO_Q : T1);
          const vals = [...r.states.nonblocking[k], ...r.states.blocking[k]];
          return vals.map((val, j) => (
            <text
              key={`v${k}${j}`}
              x={(a + b) / 2}
              y={ROWS_Y + (2 + j) * ROWH + ROWH / 2 + 4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill={levelColor(val)}
              stroke="#fbeed6"
              strokeWidth="3"
              paintOrder="stroke"
              className="fk-num"
              style={{ pointerEvents: 'none' }}
            >
              {val}
            </text>
          ));
        })}
        {/* d switches */}
        {inputs.map((val, k) => {
          const a = xs(dStart(k));
          const b = xs(edgeTime(k));
          return (
            <InputSwitch key={`d${k}`} x={(a + b) / 2} y={SW_Y} value={val} size={22} name={`Value of d before edge ${k + 1}`} onToggle={() => flip(k)} />
          );
        })}
      </svg>
      </div>
    </FigureFrame>
  );
}
