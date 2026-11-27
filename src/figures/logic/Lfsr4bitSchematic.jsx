import { useEffect, useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useReducedMotion } from '../kit/hooks.js';
import { BitButtons, Gate, Junction, KitStyle, LevelLegend, ValueTag, Wire } from './circuitKit.jsx';
import { useWidth } from './circuitHooks.js';
import { LOCKUP, MAIN_START, bits4, cycleFrom, nextTable } from './lfsrModel.js';

// A 4-bit LFSR (taps Q4, Q3) simulated at gate level (lfsrModel.js). The learner clicks a flip-flop
// to flip its stored bit (choosing a seed), clicks the clock to shift once, and watches the state walk
// round the 15-state loop on the right, or sit for ever in the lock-up state.

const W = 760;
const H = 400;
const FF_W = 70;
const FF_H = 78;
const FF_Y = 104;
const FF_X = [62, 158, 254, 350];
const QY = FF_Y + 28; // D and Q pins
const CLK_Y = 214;
const RING = { cx: 604, cy: 206, r: 128 };
const XOR = { x: 226, y: 30, w: 40, h: 34 }; // drawn mirrored: points left

function act(fn) {
  return {
    onClick: fn,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    },
  };
}

export default function Lfsr4bitSchematic() {
  const [wrapRef, width] = useWidth();
  const [kind, setKind] = useState('xor');
  const [state, setState] = useState(MAIN_START.xor);
  const [steps, setSteps] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const next = useMemo(() => nextTable(kind), [kind]);
  const ring = useMemo(() => cycleFrom(MAIN_START[kind], kind), [kind]);
  const lock = LOCKUP[kind];
  const q = [0, 1, 2, 3].map((i) => (state >> i) & 1);
  const fb = next[state] & 1; // the gate output = next Q1
  const inRing = ring.indexOf(state);
  const locked = state === lock;

  const clock = () => {
    setState((s) => next[s]);
    setSteps((k) => k + 1);
  };
  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(clock, reduced ? 1200 : 650);
    return () => clearInterval(id);
  });
  const load = (s) => {
    setPlaying(false);
    setState(s);
    setSteps(0);
  };
  const flip = (i) => load(state ^ (1 << i));
  const changeKind = (k) => {
    setKind(k);
    load(MAIN_START[k]);
  };

  const gate = kind === 'xor' ? 'XOR' : 'XNOR';
  const op = kind === 'xor' ? '⊕' : 'XNOR';
  const tapIn = [XOR.x + XOR.w + 4, XOR.y + XOR.h / 3, XOR.x + XOR.w + 4, XOR.y + (2 * XOR.h) / 3];
  const gateOutX = XOR.x - (gate === 'XNOR' ? 7 : 0);

  return (
    <FigureFrame
      title="A 4-bit LFSR: four flip-flops and one XOR"
      kind="interactive"
      hint="Click the clock to shift once and follow the state round the loop. Then click a flip-flop to change the seed: what happens from 0000?"
      caption={`Each clock edge shifts the bits one place right and feeds Q4 ${op} Q3 back into Q1. With these taps the register visits all 15 non-zero patterns before repeating (2⁴ − 1), using one gate and no carry chain. The one pattern left out, ${bits4(lock)}, feeds back ${kind === 'xor' ? 'a 0' : 'a 1'} and never leaves: never seed an LFSR there.`}
      description={`Four D flip-flops Q1 to Q4 on one clock, each Q feeding the next D, and a ${gate} gate on Q4 and Q3 feeding D1. Now Q4Q3Q2Q1 = ${bits4(state)}; the feedback gate gives ${fb}, so the next state is ${bits4(next[state])}. ${locked ? `This is the lock-up state: it maps to itself.` : `This is step ${inRing + 1} of the ${ring.length}-state loop that starts at ${bits4(MAIN_START[kind])}.`} The loop in order: ${ring.map(bits4).join(', ')}. ${steps} clock edges since the seed was loaded.`}
      controls={
        <>
          {width < 560 && (
            <BitButtons label="Stored bits (click to flip)" bits={[3, 2, 1, 0].map((i) => ({ value: q[i], name: `Q${i + 1} button`, label: `Q${i + 1}=${q[i]}`, onToggle: () => flip(i) }))} />
          )}
          <Readout label="Q4 Q3 Q2 Q1" value={bits4(state)} tone={locked ? 'bad' : undefined} />
          <Readout label="Clocks since seed" value={`${steps}${!locked && steps >= ring.length ? ` (period ${ring.length})` : ''}`} />
          <Button primary onClick={clock}>
            Clock edge
          </Button>
          <Button onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Run'}</Button>
          <Segmented
            label="Feedback gate"
            value={kind}
            onChange={changeKind}
            options={[
              { value: 'xor', label: 'XOR' },
              { value: 'xnor', label: 'XNOR' },
            ]}
          />
        </>
      }
    >
      <div ref={wrapRef}>
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Four-bit LFSR schematic and its state loop">
        <KitStyle />
        <defs>
          <marker id="lf-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.ink2} />
          </marker>
        </defs>
        <LevelLegend x={20} y={20} items={[1, 0]} />

        {/* shift path Qi -> D(i+1) */}
        {[0, 1, 2].map((i) => (
          <Wire key={i} points={[[FF_X[i] + FF_W, QY], [FF_X[i + 1], QY]]} value={q[i]} width={3} />
        ))}
        {/* taps to the feedback gate */}
        <Wire points={[[FF_X[3] - 14, QY], [FF_X[3] - 14, tapIn[3]], [tapIn[2], tapIn[3]]]} value={q[2]} width={3} />
        <Junction x={FF_X[3] - 14} y={QY} value={q[2]} />
        <Wire points={[[FF_X[3] + FF_W, QY], [FF_X[3] + FF_W + 24, QY], [FF_X[3] + FF_W + 24, tapIn[1]], [tapIn[0], tapIn[1]]]} value={q[3]} width={3} />
        <text x={FF_X[3] + FF_W + 30} y={QY - 30} fontSize="10.5" fill={ui.ink2}>
          tap Q4
        </text>
        <text x={FF_X[3] - 20} y={QY - 46} textAnchor="end" fontSize="10.5" fill={ui.ink2}>
          tap Q3
        </text>
        {/* feedback into D1 */}
        <Wire points={[[gateOutX, XOR.y + XOR.h / 2], [40, XOR.y + XOR.h / 2], [40, QY], [FF_X[0], QY]]} value={fb} width={3} />
        <g transform={`translate(${2 * XOR.x + XOR.w} 0) scale(-1 1)`}>
          <Gate type={gate} x={XOR.x} y={XOR.y} w={XOR.w} h={XOR.h} value={fb} />
        </g>
        <text x={XOR.x + XOR.w / 2 + 4} y={XOR.y - 6} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>
          {gate}
        </text>
        <text x={124} y={XOR.y + XOR.h / 2 - 7} textAnchor="middle" fontSize="11" fill={ui.ink2} className="fk-num">
          Q4 {op} Q3 = {q[3]} {op} {q[2]} = {fb}
        </text>

        {/* flip-flops: click to flip the stored bit */}
        {FF_X.map((x, i) => (
          <g
            key={i}
            className="lg-click"
            role="switch"
            aria-checked={q[i] === 1}
            tabIndex={0}
            aria-label={`Flip-flop Q${i + 1}, holds ${q[i]}. Click to flip it.`}
            {...act(() => flip(i))}
          >
            <rect x={x} y={FF_Y} width={FF_W} height={FF_H} rx="7" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.8" />
            <rect className="lg-click__hover" x={x} y={FF_Y} width={FF_W} height={FF_H} rx="7" fill={ui.accent} opacity="0" />
            <rect className="lg-click__focus" x={x - 4} y={FF_Y - 4} width={FF_W + 8} height={FF_H + 8} rx="9" fill="none" stroke={ui.accent} strokeWidth="2.5" />
            <text x={x + 6} y={QY + 4} fontSize="11" fontWeight="700" fill={ui.ink2}>
              D
            </text>
            <text x={x + FF_W - 6} y={QY + 4} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink2}>
              Q
            </text>
            <path d={`M${x},${FF_Y + FF_H - 18} l9,7 l-9,7`} fill="none" stroke={ui.ink} strokeWidth="1.4" />
            <ValueTag x={x + FF_W / 2} y={FF_Y + 52} value={q[i]} size={26} />
            <text x={x + FF_W / 2} y={FF_Y - 8} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
              Q{i + 1}
            </text>
          </g>
        ))}

        {/* shared clock */}
        <line x1={40} x2={FF_X[3] + 10} y1={CLK_Y} y2={CLK_Y} stroke={ui.ink} strokeWidth="1.8" />
        {FF_X.map((x) => (
          <line key={x} x1={x + 10} x2={x + 10} y1={CLK_Y} y2={FF_Y + FF_H} stroke={ui.ink} strokeWidth="1.8" />
        ))}
        <g className="lg-click" role="button" tabIndex={0} aria-label="Clock edge: shift once" {...act(clock)}>
          <rect x={FF_X[1] + 10} y={CLK_Y + 12} width={168} height={30} rx="15" fill={ui.accent} />
          <rect className="lg-click__focus" x={FF_X[1] + 6} y={CLK_Y + 8} width={176} height={38} rx="19" fill="none" stroke={ui.ink} strokeWidth="2" />
          <path d={`M${FF_X[1] + 24},${CLK_Y + 34} h8 v-14 h8 v14 h8`} fill="none" stroke="#fff" strokeWidth="2" />
          <text x={FF_X[1] + 60} y={CLK_Y + 32} fontSize="13" fontWeight="800" fill="#fff">
            clock edge ▸
          </text>
        </g>
        <text x={40} y={CLK_Y + 18} fontSize="10.5" fill={ui.ink2}>
          one shared clock
        </text>

        {/* lock-up state */}
        <g className="lg-click" role="button" tabIndex={0} aria-label={`Load the lock-up state ${bits4(lock)}`} {...act(() => load(lock))}>
          <rect x={58} y={302} width={380} height={50} fill="transparent" />
          <path d={`M${92},${318} C${60},${300} ${60},${360} ${92},${342}`} fill="none" stroke={locked ? ui.bad : ui.ink2} strokeWidth={locked ? 2.4 : 1.5} markerEnd="url(#lf-arrow)" />
          <rect x={96} y={316} width={58} height={28} rx="8" fill={locked ? '#fbe7e2' : '#fffaf0'} stroke={locked ? ui.bad : ui.ink2} strokeWidth={locked ? 2.4 : 1.4} />
          <rect className="lg-click__focus" x={92} y={312} width={66} height={36} rx="10" fill="none" stroke={ui.accent} strokeWidth="2" />
          <text x={125} y={335} textAnchor="middle" fontSize="13" fontWeight="800" fill={locked ? ui.bad : ui.ink} className="fk-num">
            {bits4(lock)}
          </text>
          <text x={166} y={326} fontSize="12" fontWeight="800" fill={locked ? ui.bad : ui.ink}>
            lock-up state
          </text>
          <text x={166} y={342} fontSize="11" fill={ui.ink2}>
            {kind === 'xor' ? '0 XOR 0 = 0, so 0000 shifts to 0000 for ever' : '1 XNOR 1 = 1, so 1111 shifts to 1111 for ever'}
          </text>
        </g>
        {locked && (
          <text x={20} y={384} fontSize="12" fontWeight="800" fill={ui.bad}>
            Stuck: clock it as often as you like, nothing changes. Click a flip-flop to load another seed.
          </text>
        )}

        {/* the loop of states */}
        <text x={RING.cx} y={RING.cy - 6} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>
          {ring.length} states
        </text>
        <text x={RING.cx} y={RING.cy + 10} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
          read as Q4Q3Q2Q1
        </text>
        <text x={RING.cx} y={RING.cy + 24} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
          then it repeats
        </text>
        <circle cx={RING.cx} cy={RING.cy} r={RING.r} fill="none" stroke={ui.grid} strokeWidth="2" />
        {ring.map((s, i) => {
          const a = ((i - 0.5) / ring.length) * 2 * Math.PI;
          const ax = RING.cx + RING.r * Math.sin(a);
          const ay = RING.cy - RING.r * Math.cos(a);
          return <path key={`a${s}`} d={`M${ax},${ay} l0.01,0`} stroke="none" markerEnd="url(#lf-arrow)" transform={`rotate(${(a * 180) / Math.PI} ${ax} ${ay})`} />;
        })}
        {ring.map((s, i) => {
          const a = (i / ring.length) * 2 * Math.PI;
          const x = RING.cx + RING.r * Math.sin(a);
          const y = RING.cy - RING.r * Math.cos(a);
          const on = s === state;
          return (
            <g key={s} className="lg-click" role="button" tabIndex={0} aria-label={`Load state ${bits4(s)}`} aria-pressed={on} {...act(() => load(s))}>
              <rect x={x - 22} y={y - 11} width={44} height={22} rx="7" fill={on ? ui.accent : '#fffaf0'} stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 2 : 1.2} />
              <rect className="lg-click__focus" x={x - 25} y={y - 14} width={50} height={28} rx="9" fill="none" stroke={ui.ink} strokeWidth="2" />
              <text x={x} y={y + 4.5} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={on ? '#fff' : ui.ink} className="fk-num">
                {bits4(s)}
              </text>
              {i === 0 && (
                <text x={x} y={y - 16} textAnchor="middle" fontSize="10" fill={ui.ink2}>
                  start
                </text>
              )}
            </g>
          );
        })}
      </svg>
      </div>
    </FigureFrame>
  );
}
