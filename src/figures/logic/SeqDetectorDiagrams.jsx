import { useEffect, useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { useReducedMotion } from '../kit/hooks.js';
import { KitStyle, ValueTag } from './circuitKit.jsx';
import { useWidth } from './circuitHooks.js';
import { levelColor } from './circuitGeom.js';
import { CHAPTER_STREAM, MEALY_EDGES, MOORE_EDGES, mooreZ, runDetector } from './seqDetectorModel.js';

// The overlapping "1011" detector as a Mealy machine (left) and a Moore machine (right), driven by
// the same input stream. The learner feeds the next bit by clicking an arrow leaving the current
// state (either diagram), or the 0 / 1 keys on the drawing. The Mealy machine is simulated at gate
// level from the chapter's equations; the trace underneath matches the chapter's table.

const W = 780;
const H = 516;
const Y = 150;
const MEALY = { r: 27, x: { S0: 62, S1: 152, S10: 242, S101: 332 } };
const MOORE = { r: 25, x: { S0: 430, S1: 510, S10: 592, S101: 674, S1011: 748 } };

// How each arrow is drawn: 'fwd' straight to the right, 'loop' above, or an arc above/below.
const MEALY_SHAPE = {
  'S0-0': ['loop'],
  'S0-1': ['fwd'],
  'S1-1': ['loop'],
  'S1-0': ['fwd'],
  'S10-1': ['fwd'],
  'S10-0': ['arc', 1, 48],
  'S101-0': ['arc', -1, 34],
  'S101-1': ['arc', 1, 92],
};
const MOORE_SHAPE = {
  'S0-0': ['loop'],
  'S0-1': ['fwd'],
  'S1-1': ['loop'],
  'S1-0': ['fwd'],
  'S10-1': ['fwd'],
  'S101-1': ['fwd'],
  'S10-0': ['arc', 1, 48],
  'S1011-1': ['arc', 1, 92],
  'S101-0': ['arc', -1, 30, 10],
  'S1011-0': ['arc', -1, 66, -8],
};

function edgeGeom(shape, xa, xb, r) {
  const [kind, side, depth, endOff = 0] = shape;
  if (kind === 'fwd') return { d: `M${xa + r},${Y} L${xb - r - 3},${Y}`, lx: (xa + xb) / 2, ly: Y - 12 };
  if (kind === 'loop')
    return { d: `M${xa - 11},${Y - r + 3} C${xa - 32},${Y - r - 40} ${xa + 32},${Y - r - 40} ${xa + 11},${Y - r + 2}`, lx: xa, ly: Y - r - 36 };
  const ya = Y + side * r * 0.96;
  const yc = Y + side * (r + depth);
  const ex = xb + endOff;
  return {
    d: `M${xa},${ya} C${xa},${yc} ${ex},${yc} ${ex},${Y + side * (r + 3)}`,
    lx: (xa + ex) / 2,
    ly: Y + side * (r + depth * 0.75) + (side > 0 ? 12 : -4),
  };
}

function useAct(fn) {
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

function Edge({ shape, xa, xb, r, label, special, state, onFeed, x }) {
  const g = edgeGeom(shape, xa, xb, r);
  const act = useAct(() => onFeed(x));
  const col = state === 'taken' ? ui.accent : state === 'next' ? ui.ink : ui.ink2;
  const w = state === 'taken' ? 3 : state === 'next' ? 2 : 1.4;
  const marker = state === 'taken' ? 'sd-arrow-hot' : 'sd-arrow';
  const pillW = label.length * 7.5 + 12;
  const body = (
    <>
      <path d={g.d} fill="none" stroke="transparent" strokeWidth="14" />
      <path d={g.d} fill="none" stroke={col} strokeWidth={w} markerEnd={`url(#${marker})`} opacity={state === 'idle' ? 0.75 : 1} />
      {state === 'next' ? (
        <>
          <rect x={g.lx - pillW / 2} y={g.ly - 12} width={pillW} height={17} rx="8.5" fill={special ? signal.high : ui.ink} />
          <rect className="lg-click__focus" x={g.lx - pillW / 2 - 3} y={g.ly - 15} width={pillW + 6} height={23} rx="11" fill="none" stroke={ui.accent} strokeWidth="2" />
          <text x={g.lx} y={g.ly + 1} textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#fff" className="fk-num">
            {label}
          </text>
        </>
      ) : (
        <text x={g.lx} y={g.ly} textAnchor="middle" fontSize="11.5" fontWeight={special || state === 'taken' ? 800 : 600} fill={special ? signal.high : col} className="fk-num">
          {label}
        </text>
      )}
    </>
  );
  if (state !== 'next') return <g>{body}</g>;
  return (
    <g className="lg-click" role="button" tabIndex={0} aria-label={`Feed input ${x}`} {...act}>
      {body}
    </g>
  );
}

function StateCircle({ cx, r, name, current, z }) {
  return (
    <g>
      <circle cx={cx} cy={Y} r={r} fill={current ? '#fff3df' : '#fffaf0'} stroke={current ? ui.accent : ui.ink} strokeWidth={current ? 3.4 : 1.7} />
      <text x={cx} y={Y + (z === undefined ? 4 : -2)} textAnchor="middle" fontSize={name.length > 4 ? 10.5 : 12} fontWeight="800" fill={ui.ink}>
        {name}
      </text>
      {z !== undefined && (
        <text x={cx} y={Y + 12} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={z ? signal.high : ui.ink2} className="fk-num">
          z={z}
        </text>
      )}
    </g>
  );
}

function FeedKey({ x, y, bit, onFeed }) {
  const act = useAct(() => onFeed(bit));
  return (
    <g className="lg-click" role="button" tabIndex={0} aria-label={`Feed input ${bit} to both machines`} {...act}>
      <rect x={x} y={y} width={34} height={30} rx="7" fill={levelColor(bit)} stroke={ui.ink} strokeWidth="1.5" />
      <rect className="lg-click__focus" x={x - 4} y={y - 4} width={42} height={38} rx="9" fill="none" stroke={ui.accent} strokeWidth="2.5" />
      <text x={x + 17} y={y + 21} textAnchor="middle" fontSize="17" fontWeight="800" fill="#fff" className="fk-num">
        {bit}
      </text>
    </g>
  );
}

export default function SeqDetectorDiagrams() {
  const [wrapRef, width] = useWidth();
  const [stream, setStream] = useState([]);
  const [auto, setAuto] = useState(null); // remaining bits of the chapter stream being played
  const reduced = useReducedMotion();
  const run = useMemo(() => runDetector(stream), [stream]);
  const last = run.rows[run.rows.length - 1];
  const feed = (x) => setStream((s) => [...s, x].slice(-200));

  useEffect(() => {
    if (!auto || auto.length === 0) return undefined;
    const id = setTimeout(
      () => {
        feed(auto[0]);
        setAuto(auto.slice(1));
      },
      reduced ? 0 : 650,
    );
    return () => clearTimeout(id);
  }, [auto, reduced]);

  const edgeState = (machine, from, x) => {
    const cur = machine === 'mealy' ? run.mealy : run.moore;
    if (last && (machine === 'mealy' ? last.mealy : last.moore) === from && last.x === x) return 'taken';
    if (from === cur && !(auto && auto.length)) return 'next';
    return 'idle';
  };

  const narrow = width < 560;
  const cols = narrow ? 6 : 12;
  const VW = narrow ? 396 : W;
  const DY = narrow ? 270 : 0;
  const shown = run.rows.slice(-cols);
  const status = !last
    ? 'Start feeding bits. The pattern to find is 1011.'
    : last.mealyZ
      ? `Cycle ${last.cycle}: the Mealy output is 1 while the final 1 is still on the input. The Moore machine is now in S1011 and shows z = 1 next cycle.`
      : last.mooreZ
        ? `Cycle ${last.cycle}: the Moore output is 1, one cycle after the Mealy output was.`
        : `Cycle ${last.cycle}: no match yet (Mealy in ${run.mealy}, Moore in ${run.moore}).`;
  const statusShort = !last
    ? 'Feed bits; the pattern to find is 1011.'
    : last.mealyZ
      ? `Cycle ${last.cycle}: Mealy z = 1 now; Moore next cycle.`
      : last.mooreZ
        ? `Cycle ${last.cycle}: Moore z = 1, a cycle after Mealy.`
        : `Cycle ${last.cycle}: no match yet.`;
  const colW = (VW - 130) / cols;
  const matchesMealy = run.rows.filter((r) => r.mealyZ === 1).length;

  return (
    <FigureFrame
      title="One detector, two styles: Mealy and Moore"
      kind="interactive"
      hint="Feed the bits 1, 0, 1, 1 by clicking an arrow that leaves the highlighted state. Which machine says z = 1 first?"
      caption="Both machines find 1011 in a serial stream, overlaps included. The Mealy machine writes its output on the arrow, so z = 1 appears in the same cycle as the final 1. The Moore machine can only show z in a state, so it needs a fifth state, S1011, and reports the match one clock later."
      description={`Left: Mealy state diagram with states S0, S1, S10, S101 and arrows labelled input/output; the only arrow with output 1 is S101 to S1 on input 1. Right: Moore diagram with states S0, S1, S10, S101, S1011, where z = 1 only in S1011. Both start in S0 after reset. ${stream.length} bits fed so far${stream.length ? ` (last 12: ${shown.map((r) => r.x).join(' ')})` : ''}. The Mealy machine is now in ${run.mealy} and the Moore machine in ${run.moore} (z = ${mooreZ(run.moore)}). ${last ? `In the last cycle the Mealy output was ${last.mealyZ} and the Moore output ${last.mooreZ}.` : ''} Matches found so far: ${matchesMealy}.`}
      controls={
        <>
          <Readout label="Mealy now in" value={run.mealy} />
          <Readout label="Moore now in" value={`${run.moore} (z = ${mooreZ(run.moore)})`} tone={mooreZ(run.moore) ? 'good' : undefined} />
          <Button onClick={() => feed(0)}>Feed 0</Button>
          <Button onClick={() => feed(1)}>Feed 1</Button>
          <Button
            primary
            onClick={() => {
              setStream([]);
              setAuto(CHAPTER_STREAM);
            }}
          >
            Play 0 1 0 1 1 0 1 1 1 0 1 1
          </Button>
          <Button
            onClick={() => {
              setAuto(null);
              setStream([]);
            }}
          >
            Reset
          </Button>
        </>
      }
    >
      <div ref={wrapRef}>
      <svg className="fk-svg" viewBox={`0 0 ${VW} ${H + DY}`} role="group" aria-label="Mealy and Moore state diagrams for a 1011 detector, with a cycle-by-cycle trace">
        <KitStyle />
        <defs>
          <marker id="sd-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.ink} />
          </marker>
          <marker id="sd-arrow-hot" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.accent} />
          </marker>
        </defs>

        <text x={16} y={22} fontSize="13" fontWeight="800" fill={ui.ink}>
          Mealy: 4 states, output on the arrow (x/z)
        </text>
        {!narrow && <line x1={384} x2={384} y1={10} y2={276} stroke={ui.grid} strokeWidth="1.5" />}

        {/* reset arrows */}
        {[
          [MEALY.x.S0, MEALY.r, 0],
          [MOORE.x.S0, MOORE.r, 1],
        ].map(([x, r, moore]) => (
          <g key={x} transform={moore && narrow ? 'translate(-380 270)' : undefined}>
            <line x1={x - r - 24} x2={x - r - 3} y1={Y} y2={Y} stroke={ui.ink} strokeWidth="1.7" markerEnd="url(#sd-arrow)" />
            <text x={x - r - 24} y={Y - 6} fontSize="10" fill={ui.ink2}>
              reset
            </text>
          </g>
        ))}

        {MEALY_EDGES.map(([from, x, to, z]) => (
          <Edge
            key={`m${from}${x}`}
            shape={MEALY_SHAPE[`${from}-${x}`]}
            xa={MEALY.x[from]}
            xb={MEALY.x[to]}
            r={MEALY.r}
            label={`${x}/${z}`}
            special={z === 1}
            state={edgeState('mealy', from, x)}
            onFeed={feed}
            x={x}
          />
        ))}
        {Object.entries(MEALY.x).map(([name, cx]) => (
          <StateCircle key={`m${name}`} cx={cx} r={MEALY.r} name={name} current={run.mealy === name} />
        ))}
        <g transform={narrow ? 'translate(-380 270)' : undefined}>
        <text x={396} y={22} fontSize="13" fontWeight="800" fill={ui.ink}>
          Moore: 5 states, output inside the state
        </text>
        {MOORE_EDGES.map(([from, x, to]) => (
          <Edge
            key={`o${from}${x}`}
            shape={MOORE_SHAPE[`${from}-${x}`]}
            xa={MOORE.x[from]}
            xb={MOORE.x[to]}
            r={MOORE.r}
            label={`${x}`}
            state={edgeState('moore', from, x)}
            onFeed={feed}
            x={x}
          />
        ))}
        {Object.entries(MOORE.x).map(([name, cx]) => (
          <StateCircle key={`o${name}`} cx={cx} r={MOORE.r} name={name} current={run.moore === name} z={mooreZ(name)} />
        ))}
        </g>

        {/* trace */}
        <g transform={`translate(0 ${DY})`}>
        <text x={16} y={300} fontSize="12" fontWeight="800" fill={ui.ink}>
          Next bit:
        </text>
        <FeedKey x={80} y={280} bit={0} onFeed={feed} />
        <FeedKey x={124} y={280} bit={1} onFeed={feed} />
        <text x={172} y={300} fontSize="11" fill={ui.ink2}>
          {narrow ? '(or click an arrow)' : '(or click an arrow leaving the highlighted state; both machines get the same bit)'}
        </text>
        <text x={16} y={334} fontSize="12" fontWeight="700" fill={last && (last.mealyZ || last.mooreZ) ? signal.high : ui.ink2}>
          {narrow ? statusShort : status}
        </text>
        {['cycle', 'input x', 'Mealy state', 'Mealy z', 'Moore state', 'Moore z'].map((lab, i) => (
          <text key={lab} x={118} y={356 + i * 26} textAnchor="end" fontSize="11.5" fontWeight="700" fill={ui.ink}>
            {lab}
          </text>
        ))}
        {shown.length === 0 && (
          <text x={130} y={408} fontSize="12" fill={ui.ink2}>
            No bits yet: the machines sit in S0 after reset.
          </text>
        )}
        {shown.map((r, i) => {
          const x = 130 + i * colW + colW / 2;
          const isLast = i === shown.length - 1;
          return (
            <g key={r.cycle}>
              {isLast && <rect x={x - colW / 2 + 2} y={338} width={colW - 4} height={160} rx="6" fill={ui.accent} opacity="0.1" />}
              <text x={x} y={356} textAnchor="middle" fontSize="11" fill={ui.ink2} className="fk-num">
                {r.cycle}
              </text>
              <ValueTag x={x} y={378} value={r.x} size={16} />
              <text x={x} y={408} textAnchor="middle" fontSize="10.5" fill={ui.ink} className="fk-num">
                {r.mealy}
              </text>
              {r.mealyZ ? <rect x={x - 13} y={420} width={26} height={18} rx="5" fill={signal.high} /> : null}
              <text x={x} y={434} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={r.mealyZ ? '#fff' : ui.ink2} className="fk-num">
                {r.mealyZ}
              </text>
              <text x={x} y={460} textAnchor="middle" fontSize={r.moore.length > 4 ? 9.5 : 10.5} fill={ui.ink} className="fk-num">
                {r.moore}
              </text>
              {r.mooreZ ? <rect x={x - 13} y={472} width={26} height={18} rx="5" fill={signal.high} /> : null}
              <text x={x} y={486} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={r.mooreZ ? '#fff' : ui.ink2} className="fk-num">
                {r.mooreZ}
              </text>
            </g>
          );
        })}
        <text x={VW - 10} y={510} textAnchor="end" fontSize="10" fill={ui.ink2}>
          states during each cycle, before its clock edge (last {cols} cycles)
        </text>
        </g>
      </svg>
      </div>
    </FigureFrame>
  );
}
