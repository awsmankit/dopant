import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { InputSwitch, Junction, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { useWidth } from '../logic/circuitHooks.js';
import { Arrows, Pill } from './smcParts.jsx';
import { act } from './smcAct.js';
import { DETECTOR, detectorNext, detectorZ } from './smcModel.js';

// The three blocks of every state machine, running the chapter's 1011 detector. The learner flips the
// input x (the logic blocks react at once), clicks the clock (only then does the register change), and
// clicks the dashed wire from x to the output logic to switch between a Mealy and a Moore machine.
// Two layouts: left to right on wide screens, top to bottom on phones.

const WIDE = {
  W: 780,
  H: 370,
  ns: { x: 118, y: 102, w: 178, h: 122 },
  rg: { x: 356, y: 102, w: 160, h: 122 },
  out: { x: 584, y: 102, w: 150, h: 122 },
  hist: { x: 14, y: 336, dx: 26, tag: 18, x0: 84 },
};
const NARROW = {
  W: 360,
  H: 640,
  ns: { x: 50, y: 78, w: 260, h: 108 },
  rg: { x: 50, y: 226, w: 260, h: 152 },
  out: { x: 50, y: 430, w: 260, h: 104 },
  hist: { x: 10, y: 590, dx: 22, tag: 17, x0: 70 },
};

function Box({ b, title, hot, children }) {
  return (
    <g transform={`translate(${b.x} ${b.y})`}>
      <rect width={b.w} height={b.h} rx="10" fill="#fffaf0" stroke={hot ? ui.accent : ui.ink} strokeWidth={hot ? 2.6 : 2} />
      <text x={b.w / 2} y={21} textAnchor="middle" fontSize="14" fontWeight="800" fill={ui.ink}>
        {title}
      </text>
      {children}
    </g>
  );
}

export default function FsmBlockDiagram() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const L = narrow ? NARROW : WIDE;
  const [kind, setKind] = useState('mealy');
  const [state, setState] = useState('S0');
  const [x, setX] = useState(1);
  const [hist, setHist] = useState([]);
  const m = DETECTOR[kind];
  const next = detectorNext(kind, state, x);
  const z = detectorZ(kind, state, x);
  const code = m.codes[state].split('').map(Number);
  const nextCode = m.codes[next];
  const mealy = kind === 'mealy';

  const clock = () => {
    setHist((h) => [...h, { x, z }].slice(-12));
    setState(next);
  };
  const switchKind = (k) => {
    setKind(k);
    setState('S0');
    setHist([]);
  };
  const reset = () => {
    setState('S0');
    setHist([]);
  };
  const flipX = () => setX((v) => 1 - v);
  const toggleWire = () => switchKind(mealy ? 'moore' : 'mealy');

  const rule = mealy ? 'z = 1 in S101 when x = 1' : 'z = 1 in S1011';
  const fed = hist.map((h) => h.x).join('');
  const { ns, rg, out } = L;

  // ---- wire geometry for the two layouts ----
  let g;
  if (!narrow) {
    const my = ns.y + ns.h / 2 + 4;
    const xin = { x: 50, y: my };
    const jx = xin.x + 34;
    const top = 46;
    const loopY = 300;
    const ox = out.x + out.w / 2;
    g = {
      xin,
      xLabel: 'top',
      xWire: [[xin.x + 15, my], [ns.x - 3, my]],
      xArrow: [ns.x - 12, my, ns.x - 3, my],
      junction: [jx, my],
      mealyPath: [[jx, my], [jx, top], [ox, top], [ox, out.y - 2]],
      cutA: `M${jx},${my} V${top} H${ox - 70}`,
      cutB: `M${ox - 50},${top} H${ox} V${out.y - 2}`,
      cross: [ox - 60, top + 5],
      pill: { x: 250, y: top - 31, w: 290, text: mealy ? 'Mealy: outputs also see x (click to cut)' : 'Moore: outputs see only the state (click)' },
      nextLine: [ns.x + ns.w, my, rg.x - 3, my],
      nextLabel: [(ns.x + ns.w + rg.x) / 2, my - 10, 'middle'],
      clockTri: `M${rg.x + rg.w / 2 - 9},${rg.y + rg.h} l9,-10 l9,10`,
      clockLine: [rg.x + rg.w / 2, rg.y + rg.h, rg.x + rg.w / 2, rg.y + rg.h + 16],
      clockPill: { x: rg.x + rg.w / 2 - 80, y: rg.y + rg.h + 16, w: 160 },
      stateLine: [rg.x + rg.w, my, out.x - 3, my],
      stateLabel: [(rg.x + rg.w + out.x) / 2, my - 10, 'middle'],
      stateDot: [rg.x + rg.w + 24, my],
      loop: `M${rg.x + rg.w + 24},${my} V${loopY} H${ns.x + ns.w / 2} V${ns.y + ns.h + 3}`,
      loopLabel: [(ns.x + ns.w / 2 + rg.x + rg.w + 24) / 2 + 40, loopY - 8],
      zWire: [[out.x + out.w, my], [L.W - 14, my]],
      zLabel: [L.W - 14, my - 10, 'end'],
    };
  } else {
    const cx = ns.x + ns.w / 2;
    const xin = { x: 70, y: 38 };
    const right = 338;
    const left = 22;
    const tapY = rg.y + rg.h + 22;
    const mealyY = out.y + out.h / 2;
    g = {
      xin,
      xLabel: 'left',
      xWire: [[xin.x + 15, xin.y], [cx, xin.y], [cx, ns.y - 3]],
      xArrow: [cx, ns.y - 12, cx, ns.y - 3],
      junction: [cx, xin.y],
      mealyPath: [[cx, xin.y], [right, xin.y], [right, mealyY], [out.x + out.w + 2, mealyY]],
      cutA: `M${cx},${xin.y} H${right} V${mealyY - 90}`,
      cutB: `M${right},${mealyY - 60} V${mealyY} H${out.x + out.w + 2}`,
      cross: [right, mealyY - 70],
      pill: { x: cx + 8, y: xin.y + 8, w: right - cx - 16, text: mealy ? 'Mealy: z sees x' : 'Moore: cut (click)' },
      nextLine: [cx, ns.y + ns.h, cx, rg.y - 3],
      nextLabel: [cx + 12, (ns.y + ns.h + rg.y) / 2 + 5, 'start'],
      clockTri: null,
      clockLine: null,
      clockPill: { x: rg.x + rg.w / 2 - 80, y: rg.y + 110, w: 160 },
      stateLine: [cx, rg.y + rg.h, cx, out.y - 3],
      stateLabel: [cx + 12, tapY - 6, 'start'],
      stateDot: [cx, tapY],
      loop: `M${cx},${tapY} H${left} V${ns.y + ns.h / 2} H${ns.x - 3}`,
      loopLabel: null,
      zWire: [[cx, out.y + out.h], [cx, out.y + out.h + 22]],
      zLabel: [cx + 12, out.y + out.h + 20, 'start'],
    };
  }
  const H = L.H;
  const hy = L.hist.y;

  return (
    <FigureFrame
      title="Every state machine has three parts"
      kind="interactive"
      hint="Flip the input x and watch which boxes change at once. Then click clock edge. Click the dashed wire to switch between Mealy and Moore."
      caption="Only the state register remembers anything, and it changes only at a clock edge. The two logic blocks are plain gates: their outputs follow their inputs at once. In a Mealy machine the output logic also sees the input, so z can change the moment x does. In a Moore machine z depends on the state alone."
      illustrative="The machine is the chapter's 1011 detector. The Moore version's 3-bit codes (S0 = 000 to S1011 = 100) are one possible choice."
      description={`A ${mealy ? 'Mealy' : 'Moore'} machine. Input x = ${x} enters the next-state logic, which also receives the current state ${state} (code ${m.codes[state]}) fed back from the state register, and computes the next state ${next} (code ${nextCode}). The state register (${m.codes[state].length} flip-flops) loads it at the next clock edge. The output logic computes z = ${z} from ${mealy ? 'the state and x' : 'the state only'}; ${rule}. Bits fed so far: ${fed || 'none'}.`}
      controls={
        <>
          <Readout label="State now" value={`${state} (${m.codes[state]})`} />
          <Readout label="Output z" value={String(z)} tone={z ? 'ok' : undefined} />
          <Readout label="Bits fed" value={fed || '–'} />
          <Button onClick={reset}>Reset to S0</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${L.W} ${H}`} role="group" aria-label="Finite state machine block diagram">
          <KitStyle />
          <Arrows prefix="fsm" />

          {/* the Mealy-only wire from x to the output logic: click to connect or cut */}
          <g
            className="lg-click"
            role="switch"
            aria-checked={mealy}
            tabIndex={0}
            aria-label={mealy ? 'Wire from x to the output logic: connected (Mealy). Click to cut it and make a Moore machine.' : 'Wire from x to the output logic: cut (Moore). Click to connect it and make a Mealy machine.'}
            {...act(toggleWire)}
          >
            <path d={g.mealyPath.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('')} fill="none" stroke="transparent" strokeWidth="22" />
            <path className="lg-click__focus" d={g.mealyPath.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('')} fill="none" stroke={ui.accent} strokeWidth="8" opacity="0" />
            {mealy ? (
              <Wire points={g.mealyPath} value={x} width={3} dashed />
            ) : (
              <>
                <path d={g.cutA} fill="none" stroke={ui.ink2} strokeWidth="1.6" strokeDasharray="5 5" opacity="0.6" />
                <path d={g.cutB} fill="none" stroke={ui.ink2} strokeWidth="1.6" strokeDasharray="5 5" opacity="0.6" />
                <text x={g.cross[0]} y={g.cross[1]} textAnchor="middle" fontSize="16" fontWeight="800" fill={ui.bad}>
                  ✕
                </text>
              </>
            )}
            <rect x={g.pill.x} y={g.pill.y} width={g.pill.w} height={22} rx="11" fill={mealy ? '#fdebd9' : '#f3ead8'} stroke={ui.accent} strokeWidth="1.2" />
            <text x={g.pill.x + g.pill.w / 2} y={g.pill.y + 15.5} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={mealy ? ui.accent : ui.ink2}>
              {g.pill.text}
            </text>
          </g>

          {/* input x */}
          <InputSwitch x={g.xin.x} y={g.xin.y} value={x} onToggle={flipX} label="x" name="Input x" size={30} labelSide={g.xLabel} />
          <Wire points={g.xWire} value={x} width={3} />
          <Junction x={g.junction[0]} y={g.junction[1]} value={mealy ? x : undefined} />
          <line x1={g.xArrow[0]} y1={g.xArrow[1]} x2={g.xArrow[2]} y2={g.xArrow[3]} stroke="none" markerEnd="url(#fsm-ink)" />

          {/* next-state logic */}
          <Box b={ns} title="next-state logic">
            <text x={ns.w / 2} y={46} textAnchor="middle" fontSize="13" fill={ui.ink2}>
              state {state}, x = {x}
            </text>
            <text x={ns.w / 2} y={narrow ? 76 : 78} textAnchor="middle" fontSize="21" fontWeight="800" fill={ui.accent}>
              next: {next}
            </text>
            <text x={ns.w / 2} y={narrow ? 97 : 102} textAnchor="middle" fontSize="11.5" fill={ui.ink2}>
              gates, no memory
            </text>
          </Box>
          <line x1={g.nextLine[0]} y1={g.nextLine[1]} x2={g.nextLine[2]} y2={g.nextLine[3]} stroke={ui.accent} strokeWidth="3.5" markerEnd="url(#fsm-hot)" />
          <text x={g.nextLabel[0]} y={g.nextLabel[1]} textAnchor={g.nextLabel[2]} fontSize="12.5" fontWeight="800" fill={ui.accent} className="fk-num">
            {narrow ? `next state ${nextCode}` : nextCode}
          </text>

          {/* state register */}
          <Box b={rg} title="state register" hot>
            <text x={rg.w / 2} y={52} textAnchor="middle" fontSize="23" fontWeight="800" fill={ui.ink}>
              {state}
            </text>
            {code.map((b, i) => (
              <ValueTag key={i} x={rg.w / 2 + (i - (code.length - 1) / 2) * 26} y={74} value={b} size={20} />
            ))}
            <text x={rg.w / 2} y={101} textAnchor="middle" fontSize="11.5" fill={ui.ink2}>
              {code.length} flip-flops: the only memory
            </text>
          </Box>
          {g.clockTri && <path d={g.clockTri} fill="none" stroke={ui.ink} strokeWidth="1.6" />}
          {g.clockLine && <line x1={g.clockLine[0]} y1={g.clockLine[1]} x2={g.clockLine[2]} y2={g.clockLine[3]} stroke={ui.ink} strokeWidth="1.8" />}
          <Pill x={g.clockPill.x} y={g.clockPill.y} w={g.clockPill.w} h={32} clock primary label="clock edge ▸" ariaLabel={`Clock edge: load ${next}`} onClick={clock} />

          {/* state out: to the output logic and back to the next-state logic */}
          <line x1={g.stateLine[0]} y1={g.stateLine[1]} x2={g.stateLine[2]} y2={g.stateLine[3]} stroke={ui.ink} strokeWidth="3.5" markerEnd="url(#fsm-ink)" />
          <text x={g.stateLabel[0]} y={g.stateLabel[1]} textAnchor={g.stateLabel[2]} fontSize="12.5" fontWeight="800" fill={ui.ink}>
            state
          </text>
          <circle cx={g.stateDot[0]} cy={g.stateDot[1]} r="4" fill={ui.ink} />
          <path d={g.loop} fill="none" stroke={ui.ink} strokeWidth="3" markerEnd="url(#fsm-ink)" />
          {g.loopLabel && (
            <text x={g.loopLabel[0]} y={g.loopLabel[1]} textAnchor="middle" fontSize="12" fill={ui.ink2}>
              the state is fed back
            </text>
          )}

          {/* output logic */}
          <Box b={out} title="output logic">
            <text x={out.w / 2} y={46} textAnchor="middle" fontSize="12" fill={ui.ink2}>
              {rule}
            </text>
            <text x={out.w / 2 - 10} y={84} textAnchor="middle" fontSize="21" fontWeight="800" fill={ui.ink}>
              z =
            </text>
            <ValueTag x={out.w / 2 + 26} y={77} value={z} size={26} />
          </Box>
          <Wire points={g.zWire} value={z} width={3} />
          <text x={g.zLabel[0]} y={g.zLabel[1]} textAnchor={g.zLabel[2]} fontSize="13" fontWeight="800" fill={ui.ink}>
            z
          </text>

          {/* history: one column per clock cycle */}
          <text x={L.hist.x} y={hy - 2} fontSize="12" fontWeight="800" fill={ui.ink}>
            x fed
          </text>
          <text x={L.hist.x} y={hy + 24} fontSize="12" fontWeight="800" fill={ui.ink}>
            z seen
          </text>
          {hist.length === 0 && (
            <text x={L.hist.x0 - 12} y={hy + 10} fontSize="12" fill={ui.ink2}>
              {narrow ? 'Set x, click clock edge. Try 1, 0, 1, 1.' : 'Set x, then click clock edge. Feed 1, 0, 1, 1 to find the pattern.'}
            </text>
          )}
          {hist.map((h, i) => (
            <g key={i}>
              <ValueTag x={L.hist.x0 + i * L.hist.dx} y={hy - 6} value={h.x} size={L.hist.tag} />
              <ValueTag x={L.hist.x0 + i * L.hist.dx} y={hy + 20} value={h.z} size={L.hist.tag} />
            </g>
          ))}
          {hist.length > 0 && !narrow && (
            <text x={L.hist.x0 + hist.length * L.hist.dx + 8} y={hy + 10} fontSize="11" fill={ui.ink2}>
              one column per clock cycle
            </text>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}
