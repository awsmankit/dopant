import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { signal, ui } from '../kit/theme.js';
import { MARCH_C_MINUS, firstFail, runMarch } from './dftModel.js';
import { useNarrow } from './useNarrow.js';

// Memory BIST running March C− on an 8-word memory. Click a word to give it a fault, then play the test
// and watch where the first failing read appears.

const N = 8;
// Wide: elements in one row, memory on the left, the current operation on the right.
// Narrow (phones): elements in two rows and no operation box (the caption below says the same).
const LAYOUT = {
  wide: { W: 520, H: 312, elW: 80, elGap: 85, perRow: 6, cell: { x: 150, y: 70, w: 64, h: 26 }, keyY: 60 },
  narrow: { W: 330, H: 372, elW: 100, elGap: 108, perRow: 3, cell: { x: 120, y: 114, w: 64, h: 26 }, keyY: 104 },
};
const FAULT_CYCLE = [null, 'sa0', 'sa1', 'coupling'];
const FAULT_TEXT = { sa0: 'stuck at 0', sa1: 'stuck at 1', coupling: 'flips when its neighbour is written 0 → 1' };

const opText = (op) => (op[0] === 'w' ? `write ${op[1]}` : `read, expect ${op[1]}`);
const cellText = (v) => (v === null ? '?' : String(v));
const cellFill = (v) => (v === null ? '#f3e6cf' : v ? signal.high : signal.low);

function makeFault(cell, type) {
  if (!type) return null;
  if (type === 'coupling') return { type, cell, aggressor: cell === N - 1 ? cell - 1 : cell + 1 };
  return { type, cell };
}

export default function MarchTest() {
  const [wrapRef, narrow] = useNarrow();
  const L = narrow ? LAYOUT.narrow : LAYOUT.wide;
  const { W, H } = L;
  const CELL = L.cell;
  const [cell, setCell] = useState(3);
  const [type, setType] = useState('sa0');
  const fault = makeFault(cell, type);
  const steps = useMemo(() => runMarch(N, makeFault(cell, type)), [cell, type]);
  const fail = firstFail(steps);
  const stepper = useStepper(steps.length + 1, { intervalMs: 260 });
  const k = stepper.step; // operations done
  const cur = k > 0 ? steps[k - 1] : null;
  const mem = cur ? cur.mem : steps.length ? Array(N).fill(null).map((_, i) => (fault && fault.cell === i && type !== 'coupling' ? (type === 'sa0' ? 0 : 1) : null)) : [];
  const failsSoFar = steps.slice(0, k).filter((s) => s.fail).length;

  const click = (i) => {
    stepper.reset();
    if (i === cell) setType((t) => FAULT_CYCLE[(FAULT_CYCLE.indexOf(t) + 1) % FAULT_CYCLE.length]);
    else {
      setCell(i);
      setType('sa0');
    }
  };

  const caption = cur
    ? `Operation ${k} of ${steps.length}: element ${cur.element + 1}, word ${cur.addr}, ${opText(cur.op)}${cur.read !== null ? `: read ${cur.read}${cur.fail ? ', FAIL' : ', ok'}` : ''}.`
    : `Ready: ${steps.length} operations, 10 for each of the ${N} words. ${fault ? `Word ${cell} is ${FAULT_TEXT[type]}.` : 'No fault placed.'}`;

  return (
    <FigureFrame
      title="Memory BIST: a march test finds a bad cell"
      kind="animation"
      hint="Click a word to give it a fault (click again to change the kind), then press Play and watch for the first red read."
      caption="The on-chip controller writes and reads every word in a fixed order, up the addresses and then down. March C− uses 10 operations per word, so its time grows only in step with the memory's size, and it catches stuck cells and cells that a neighbour disturbs."
      illustrative="an 8-word memory with one bit per word and one fault at a time; real memories are tested word-wide, with thousands of words."
      description={`${caption} ${fail === -1 ? 'This memory passes the whole test.' : `The first failing read is operation ${fail + 1}.`}`}
      controls={<StepControls stepper={stepper} count={steps.length + 1} caption={caption} />}
    >
      <div ref={wrapRef}>
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="March C− test on an 8-word memory">
        <style>{`.mt-word { cursor: pointer; outline: none; } .mt-word:focus-visible .mt-focus { opacity: 1; } .mt-focus { opacity: 0; }`}</style>
        {/* the six march elements */}
        {MARCH_C_MINUS.map((el, i) => {
          const active = cur && cur.element === i;
          const done = cur && cur.element > i;
          const x = 8 + (i % L.perRow) * L.elGap;
          const y = 8 + Math.floor(i / L.perRow) * 42;
          return (
            <g key={i}>
              <rect x={x} y={y} width={L.elW} height="36" rx="7" fill={active ? ui.accent : done ? '#f3e0c2' : '#fffaf0'} stroke={active ? ui.accent : ui.grid} strokeWidth="1.6" />
              <text x={x + L.elW / 2} y={y + 23} textAnchor="middle" fontSize="14" fontWeight="800" fill={active ? '#fff' : ui.ink}>
                {el.sym} {el.ops.join(',')}
              </text>
            </g>
          );
        })}
        <text x="8" y={L.keyY} fontSize="12.5" fill={ui.ink2}>{narrow ? '⇑ up, ⇓ down, ⇕ either; r0 = read, expect 0' : '⇑ up the addresses, ⇓ down, ⇕ either way; r0 = read and expect 0, w1 = write 1'}</text>

        {/* memory words */}
        {mem.map((v, i) => {
          const y = CELL.y + 8 + i * (CELL.h + 2);
          const here = cur && cur.addr === i;
          const bad = fault && fault.cell === i;
          const agg = fault && fault.type === 'coupling' && fault.aggressor === i;
          return (
            <g
              key={i}
              className="mt-word"
              role="button"
              tabIndex={0}
              aria-label={`Word ${i}${bad ? `, ${FAULT_TEXT[type]}` : ''}. Click to ${i === cell ? 'change its fault' : 'put a fault here'}.`}
              onClick={() => click(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  click(i);
                }
              }}
            >
              <text x={CELL.x - 12} y={y + 18} textAnchor="end" fontSize="13" fill={ui.ink2}>word {i}</text>
              <rect x={CELL.x} y={y} width={CELL.w} height={CELL.h} rx="4" fill={cellFill(v)} stroke={bad ? ui.bad : ui.ink} strokeWidth={bad ? 3 : 1.4} />
              <text x={CELL.x + CELL.w / 2} y={y + 18} textAnchor="middle" fontSize="15" fontWeight="800" fill={v === null ? ui.ink2 : '#fff'} className="fk-num">{cellText(v)}</text>
              <rect className="mt-focus" x={CELL.x - 4} y={y - 3} width={CELL.w + 8} height={CELL.h + 6} rx="6" fill="none" stroke={ui.accent} strokeWidth="2.5" />
              {here && <path d={`M${CELL.x - 72},${y + 13} l-10,-7 v14 z`} fill={ui.accent} transform={`translate(${-8} 0)`} />}
              {bad && <text x={CELL.x + CELL.w + 10} y={y + 18} fontSize="13" fontWeight="800" fill={ui.bad}>{type === 'coupling' ? 'victim' : FAULT_TEXT[type]}</text>}
              {agg && <text x={CELL.x + CELL.w + 10} y={y + 18} fontSize="13" fontWeight="700" fill={ui.ink2}>neighbour</text>}
            </g>
          );
        })}

        {narrow && (
          <text x="8" y={H - 10} fontSize="13" fontWeight="700" fill={fail >= 0 ? ui.bad : ui.ok}>
            {fail >= 0 ? `first failing read: operation ${fail + 1} of ${steps.length}` : 'this memory passes all 80 operations'}
          </text>
        )}
        {/* the current operation */}
        {!narrow && (
        <>
        <g transform="translate(330 80)">
          <rect width="182" height="150" rx="10" fill="#fffaf0" stroke={cur?.fail ? ui.bad : ui.grid} strokeWidth="2" />
          <text x="12" y="24" fontSize="13" fill={ui.ink2}>operation {k} of {steps.length}</text>
          <text x="12" y="50" fontSize="15" fontWeight="800" fill={ui.ink}>{cur ? `word ${cur.addr}: ${cur.op}` : 'press Play'}</text>
          {cur && cur.read !== null && (
            <>
              <text x="12" y="76" fontSize="13.5" fill={ui.ink}>expected {cur.expect}, read {cur.read}</text>
              <text x="12" y="100" fontSize="15" fontWeight="800" fill={cur.fail ? ui.bad : ui.ok}>{cur.fail ? 'FAIL' : 'ok'}</text>
            </>
          )}
          {cur && cur.read === null && <text x="12" y="76" fontSize="13.5" fill={ui.ink}>{opText(cur.op)}</text>}
          <text x="12" y="134" fontSize="13" fontWeight="700" fill={failsSoFar ? ui.bad : ui.ink2}>failing reads so far: {failsSoFar}</text>
        </g>

        {/* progress through all operations, with the first failure marked */}
        <rect x="330" y="246" width="182" height="10" rx="5" fill="#f3e0c2" />
        <rect x="330" y="246" width={(182 * k) / steps.length} height="10" rx="5" fill={ui.accent} />
        {fail >= 0 && <line x1={330 + (182 * (fail + 1)) / steps.length} x2={330 + (182 * (fail + 1)) / steps.length} y1="240" y2="262" stroke={ui.bad} strokeWidth="2.5" />}
        <text x="330" y="280" fontSize="12.5" fill={ui.ink2}>{fail >= 0 ? `red mark: first failing read, op ${fail + 1}` : 'this memory passes'}</text>
        </>
        )}
      </svg>
      </div>
    </FigureFrame>
  );
}
