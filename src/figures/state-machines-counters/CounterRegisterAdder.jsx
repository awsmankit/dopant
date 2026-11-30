import { useEffect, useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useReducedMotion } from '../kit/hooks.js';
import { KitStyle, LevelLegend, ValueTag } from '../logic/circuitKit.jsx';
import { useWidth } from '../logic/circuitHooks.js';
import { Arrows, Pill } from './smcParts.jsx';
import { act } from './smcAct.js';
import { addOne, bin, statesFor } from './smcModel.js';

// A counter drawn as what it is: an n-bit register whose input is its own output plus 1. The adder is
// simulated at gate level (smcModel.js). The learner clicks the clock, flips stored bits, and adds or
// removes a flip-flop; the ring on the right shows all 2ⁿ states and the wrap back to 0.

const MAX_N = 4;
const RX = 40;
const RY = 96;
const RW = 262;
const RH = 96;
const MID = RY + RH / 2;
const CLK_X = RX + RW - 56;
const AX = 362;
const AY = 104;
const AW = 108;
const AH = 80;
const FB_Y = 36;
const CELL = 48;
const GAP = 10;

function polar(cx, cy, r, i, n) {
  const a = (i / n) * 2 * Math.PI;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

export default function CounterRegisterAdder() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const [n, setN] = useState(3);
  const [count, setCount] = useState(0);
  const [edges, setEdges] = useState(0);
  const [wraps, setWraps] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const states = statesFor(n);
  const { sum, carry } = useMemo(() => addOne(n, count), [n, count]);

  const clock = () => {
    if (carry) setWraps((w) => w + 1);
    setCount(sum);
    setEdges((e) => e + 1);
  };
  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(clock, reduced ? 1200 : 600);
    return () => clearInterval(id);
  });
  const load = (v) => {
    setCount(v);
    setEdges(0);
    setWraps(0);
  };
  const resize = (k) => {
    setN(k);
    setCount((c) => c % statesFor(k));
    setEdges(0);
    setWraps(0);
  };

  const W = narrow ? 500 : 770;
  const H = narrow ? 560 : 300;
  const ring = narrow ? { cx: 250, cy: 432, r: 92 } : { cx: 660, cy: 168, r: 88 };
  const dotR = n === 4 ? 13 : 16;
  const total = n * CELL + (n - 1) * GAP;
  const cx0 = RX + (RW - total) / 2;
  const bits = Array.from({ length: n }, (_, j) => (count >> (n - 1 - j)) & 1); // MSB first
  const busCol = ui.ink;

  return (
    <FigureFrame
      title="A counter is a register plus an adder"
      kind="interactive"
      hint="Click clock edge and watch the count go round the ring. At the top value, where does the carry go? Then add a flip-flop."
      caption={`The register holds the count. The adder works out count + 1 all the time, and each clock edge loads that into the register. ${n} flip-flops hold 2${['⁰', '¹', '²', '³', '⁴'][n]} = ${states} states, 0 to ${states - 1}. At ${states - 1} the sum needs one more bit than the register has, so that carry is lost and the count wraps to 0.`}
      description={`An ${n}-bit register holds ${count} (binary ${bin(count, n)}). Its output feeds an adder that adds 1, giving ${sum} (${bin(sum, n)}) with carry out ${carry}; the sum loops back to the register's input and is loaded at the next clock edge. A ring shows all ${states} states from 0 to ${states - 1} with an arrow from ${states - 1} back to 0. ${edges} clock edges so far, ${wraps} wraps.`}
      controls={
        <>
          {narrow && (
            <>
              <Button primary onClick={clock}>
                Clock edge
              </Button>
              <Button onClick={() => resize(n - 1)} disabled={n <= 1}>
                − flip-flop
              </Button>
              <Button onClick={() => resize(n + 1)} disabled={n >= MAX_N}>
                + flip-flop
              </Button>
            </>
          )}
          <Readout label="Count" value={`${count} = ${bin(count, n)}`} />
          <Readout label="States" value={`2${['⁰', '¹', '²', '³', '⁴'][n]} = ${states}`} />
          <Readout label="Clock edges" value={`${edges}${wraps ? `, ${wraps} wrap${wraps > 1 ? 's' : ''}` : ''}`} />
          <Button onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Run'}</Button>
          <Button onClick={() => load(0)}>Reset to 0</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Counter: a register, an adder and the ring of its states">
          <KitStyle />
          <Arrows prefix="cra" />
          {!narrow && <LevelLegend x={RX} y={H - 10} items={[1, 0]} />}

          {/* feedback: sum back to the register input */}
          <path d={`M${AX + AW / 2},${AY} V${FB_Y} H18 V${MID} H${RX - 2}`} fill="none" stroke={ui.accent} strokeWidth="3.5" markerEnd="url(#cra-hot)" />
          <text x={AX + AW / 2 + 8} y={FB_Y - 10} textAnchor="end" fontSize="13" fontWeight="800" fill={ui.accent} className="fk-num">
            next count = {sum} ({bin(sum, n)})
          </text>
          <text x={24} y={MID - 8} fontSize="11" fill={ui.ink2}>
            D
          </text>

          {/* register */}
          <text x={RX} y={RY - 12} fontSize="14" fontWeight="800" fill={ui.ink}>
            register
          </text>
          <Pill x={RX + RW - 196} y={RY - 34} w={94} h={26} fontSize={12} label="− flip-flop" ariaLabel="Remove a flip-flop" disabled={n <= 1} onClick={() => resize(n - 1)} />
          <Pill x={RX + RW - 94} y={RY - 34} w={94} h={26} fontSize={12} label="+ flip-flop" ariaLabel="Add a flip-flop" disabled={n >= MAX_N} onClick={() => resize(n + 1)} />
          <rect x={RX} y={RY} width={RW} height={RH} rx="10" fill="#fffaf0" stroke={ui.ink} strokeWidth="2" />
          {bits.map((b, j) => {
            const i = n - 1 - j;
            const x = cx0 + j * (CELL + GAP);
            return (
              <g key={i} className="lg-click" role="switch" aria-checked={b === 1} tabIndex={0} aria-label={`Flip-flop Q${i}, holds ${b}. Click to flip it.`} {...act(() => load(count ^ (1 << i)))}>
                <rect x={x} y={RY + 14} width={CELL} height={56} rx="7" fill="#fff" stroke={ui.ink2} strokeWidth="1.4" />
                <rect className="lg-click__hover" x={x} y={RY + 14} width={CELL} height={56} rx="7" fill={ui.accent} opacity="0" />
                <rect className="lg-click__focus" x={x - 4} y={RY + 10} width={CELL + 8} height={64} rx="9" fill="none" stroke={ui.accent} strokeWidth="2.5" />
                <ValueTag x={x + CELL / 2} y={RY + 40} value={b} size={26} />
                <text x={x + CELL / 2} y={RY + 64} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
                  Q{i} ×{2 ** i}
                </text>
              </g>
            );
          })}
          <text x={RX + 12} y={RY + RH - 8} fontSize="11" fill={ui.ink2}>
            {n} flip-flop{n > 1 ? 's' : ''} on one clock
          </text>

          {/* clock */}
          <path d={`M${CLK_X - 9},${RY + RH} l9,-10 l9,10`} fill="none" stroke={ui.ink} strokeWidth="1.6" />
          <line x1={CLK_X} x2={CLK_X} y1={RY + RH} y2={RY + RH + 34} stroke={ui.ink} strokeWidth="1.8" />
          <Pill x={CLK_X - 112} y={RY + RH + 34} w={168} h={32} clock primary label="clock edge ▸" ariaLabel={`Clock edge: load ${sum}`} onClick={clock} />

          {/* register output to the adder */}
          <line x1={RX + RW + 2} x2={AX - 4} y1={MID} y2={MID} stroke={busCol} strokeWidth="5" markerEnd="url(#cra-ink)" />
          <text x={(RX + RW + AX) / 2} y={MID - 10} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink} className="fk-num">
            Q = {count}
          </text>
          <text x={(RX + RW + AX) / 2} y={MID + 22} textAnchor="middle" fontSize="12" fill={ui.ink2} className="fk-num">
            {bin(count, n)}
          </text>

          {/* adder */}
          <rect x={AX} y={AY} width={AW} height={AH} rx="10" fill="#fffaf0" stroke={ui.ink} strokeWidth="2" />
          <text x={AX + AW / 2} y={AY + 42} textAnchor="middle" fontSize="26" fontWeight="800" fill={ui.ink}>
            + 1
          </text>
          <text x={AX + AW / 2} y={AY + 64} textAnchor="middle" fontSize="12" fill={ui.ink2}>
            adder
          </text>
          {/* carry out */}
          <line x1={AX + AW / 2} x2={AX + AW / 2} y1={AY + AH} y2={AY + AH + 26} stroke={carry ? ui.bad : ui.ink2} strokeWidth={carry ? 2.6 : 1.6} markerEnd={carry ? 'url(#cra-bad)' : 'url(#cra-soft)'} />
          <text x={AX + AW / 2} y={AY + AH + 44} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={carry ? ui.bad : ui.ink2} className="fk-num">
            carry out = {carry}
          </text>
          <text x={AX + AW / 2} y={AY + AH + 60} textAnchor="middle" fontSize="11" fill={carry ? ui.bad : ui.ink2}>
            {carry ? 'no flip-flop to keep it: lost' : `needed only after ${states - 1}`}
          </text>

          {/* ring of states */}
          <text x={ring.cx} y={ring.cy - ring.r - 46} textAnchor="middle" fontSize="14" fontWeight="800" fill={ui.ink}>
            all {states} states
          </text>
          {Array.from({ length: states }, (_, i) => {
            const [x1, y1] = polar(ring.cx, ring.cy, ring.r, i, states);
            const [x2, y2] = polar(ring.cx, ring.cy, ring.r, i + 1, states);
            const d = Math.hypot(x2 - x1, y2 - y1);
            const f = (dotR + 3) / d;
            const isWrap = i === states - 1;
            const hot = i === count;
            const sx = x1 + (x2 - x1) * f;
            const sy = y1 + (y2 - y1) * f;
            const ex = x2 - (x2 - x1) * f;
            const ey = y2 - (y2 - y1) * f;
            return (
              <path
                key={`e${i}`}
                d={`M${sx},${sy} A${ring.r},${ring.r} 0 0 1 ${ex},${ey}`}
                fill="none"
                stroke={isWrap ? ui.accent : hot ? ui.ink : ui.ink2}
                strokeWidth={isWrap ? 3 : hot ? 2.2 : 1.3}
                markerEnd={isWrap ? 'url(#cra-hot)' : hot ? 'url(#cra-ink)' : 'url(#cra-soft)'}
              />
            );
          })}
          {(() => {
            const [x1, y1] = polar(ring.cx, ring.cy, ring.r + 28, -0.5, states);
            return (
              <text x={x1} y={y1 + 4} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.accent}>
                wrap
              </text>
            );
          })()}
          {Array.from({ length: states }, (_, i) => {
            const [x, y] = polar(ring.cx, ring.cy, ring.r, i, states);
            const on = i === count;
            return (
              <g key={i} className="lg-click" role="button" tabIndex={0} aria-pressed={on} aria-label={`Load ${i} (${bin(i, n)})`} {...act(() => load(i))}>
                <circle cx={x} cy={y} r={dotR} fill={on ? ui.accent : '#fffaf0'} stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 2.4 : 1.3} />
                <circle className="lg-click__focus" cx={x} cy={y} r={dotR + 4} fill="none" stroke={ui.ink} strokeWidth="2" />
                <text x={x} y={y + 4.5} textAnchor="middle" fontSize={dotR > 14 ? 13 : 11.5} fontWeight="800" fill={on ? '#fff' : ui.ink} className="fk-num">
                  {i}
                </text>
              </g>
            );
          })}
          <text x={ring.cx} y={ring.cy - 2} textAnchor="middle" fontSize="22" fontWeight="800" fill={ui.ink} className="fk-num">
            {bin(count, n)}
          </text>
          <text x={ring.cx} y={ring.cy + 16} textAnchor="middle" fontSize="11" fill={ui.ink2}>
            {count} of 0 to {states - 1}
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
