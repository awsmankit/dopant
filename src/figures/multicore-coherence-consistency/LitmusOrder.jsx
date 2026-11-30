import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { Arrowheads } from './parts.jsx';
import { useNarrow } from './useNarrow.js';
import { TESTS, MODELS, OUTCOMES, keptPairs, outcomeOf, outcomeKey, allowedOutcomes, anyOrderFor } from './litmusModel.js';

// One component, two figures: the store-buffering test (litmus-sb-timeline) and the message-passing test
// (litmus-mp-fences). The learner clicks the four operations in the order memory performs them; the
// drawing shows which same-core pairs the chosen model keeps in order (solid arrows), which may swap
// (dashed), and whether the chosen order breaks a kept pair (red). The grid lists every result the model
// allows, from litmusModel.js. Clicking a result fills in an order that produces it.

const CORE_COLOR = [ui.accent, ui.blue];
const KIND_WORD = { W: 'write', R: 'read' };

const SETUP = {
  sb: {
    title: 'Store buffering: can both cores read 0?',
    model: 'sc',
    hint: 'Click the four operations in the order memory performs them, or click a result in the grid. Then switch to TSO and look for r1 = 0, r2 = 0.',
    caption:
      'Under sequential consistency one of the two loads always sees a 1. A store buffer lets each load go to memory before its own core\'s store, so TSO and RVWMO also allow r1 = 0, r2 = 0. A fence w,r on both cores rules it out again.',
    coreNames: ['Core 0', 'Core 1'],
  },
  mp: {
    title: 'Message passing: can the flag arrive before the data?',
    model: 'rvwmo',
    hint: 'Click a result in the grid, or click the operations in the order memory performs them. Add a fence on one core, then on both, and watch r1 = 1, r2 = 0.',
    caption:
      'Under RVWMO the two writes, and the two reads, may each appear in either order, so the consumer can see the flag (r1 = 1) and still read old data (r2 = 0). SC and TSO forbid it. Under RVWMO it takes a fence w,w on the producer and a fence r,r on the consumer.',
    coreNames: ['Core 0, producer', 'Core 1, consumer'],
  },
};

function layout(narrow) {
  if (narrow) {
    return { W: 372, H: 424, col: [8, 190], colW: 174, strip: { x: 8, y: 236, w: 86 }, grid: { x: 8, y: 356, w: 89, h: 58, cols: 4 } };
  }
  return { W: 660, H: 312, col: [12, 196], colW: 170, strip: { x: 12, y: 236, w: 88 }, grid: { x: 396, y: 50, w: 124, h: 64, cols: 2 } };
}

export default function LitmusOrder({ spec }) {
  const which = spec?.id === 'litmus-mp-fences' ? 'mp' : 'sb';
  const test = TESTS[which];
  const setup = SETUP[which];
  const [wrapRef, narrow] = useNarrow(600);
  const [model, setModel] = useState(setup.model);
  const [fences, setFences] = useState([false, false]);
  const [order, setOrder] = useState([]);
  const L = layout(narrow);

  const allowed = allowedOutcomes(test, model, fences);
  const kept = keptPairs(test, model, fences);
  const pos = Object.fromEntries(order.map((id, k) => [id, k]));
  const at = (id) => pos[id] ?? Infinity;
  const brokenNow = kept.filter((p) => at(p.to) < at(p.from));
  const done = order.length === 4;
  const regs = done ? outcomeOf(test, order) : null;
  const key = regs ? outcomeKey(regs) : null;
  const mName = MODELS[model].name;

  const clickOp = (id) => setOrder((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const clickOutcome = (k) => setOrder(allowed[k] ?? anyOrderFor(test, k));
  const toggleFence = (c) => setFences((f) => f.map((v, i) => (i === c ? !v : v)));
  const opById = Object.fromEntries(test.ops.map((o) => [o.id, o]));

  let verdict;
  let tone = '';
  if (!done) {
    verdict = order.length
      ? `Keep clicking: ${4 - order.length} operation${order.length === 3 ? '' : 's'} to place.`
      : 'Click the operations in the order memory performs them, or click a result in the grid to see an order that gives it.';
  } else if (!brokenNow.length) {
    tone = 'fk-panel--ok';
    verdict = `Allowed under ${mName}: r1 = ${regs.r1}, r2 = ${regs.r2}. This order keeps every pair ${mName} keeps in order.${key === test.surprise ? ' This is the surprising result.' : ''}`;
  } else {
    tone = 'fk-panel--bad';
    const p = brokenNow[0];
    const a = opById[p.from];
    const b = opById[p.to];
    const why = p.why === 'fence' ? `the ${test.fences[a.core].text} on core ${a.core} keeps them in order` : `${mName} keeps core ${a.core}'s ${KIND_WORD[a.kind]} and ${KIND_WORD[b.kind]} in program order`;
    verdict = `Not allowed under ${mName}: this order puts ${b.text} before ${a.text}, but ${why}. ${allowed[key] ? `The result r1 = ${regs.r1}, r2 = ${regs.r2} is still possible through another order.` : `No allowed order gives r1 = ${regs.r1}, r2 = ${regs.r2}.`}`;
  }

  const allowedList = OUTCOMES.filter((k) => allowed[k]);
  const description = `${test.name} test. ${test.ops.map((o) => `Core ${o.core}: ${o.text}`).join('; ')}. Model ${MODELS[model].long}${fences.some(Boolean) ? `, with ${fences.map((f, c) => (f ? `${test.fences[c].text} on core ${c}` : null)).filter(Boolean).join(' and ')}` : ''}. Allowed results (r1, r2): ${allowedList.map((k) => `(${k})`).join(', ')}. ${verdict}`;

  const tileH = 42;
  const y1 = 44;
  const yF = y1 + tileH + 12;
  const y2 = yF + 38;

  return (
    <FigureFrame
      title={setup.title}
      kind="interactive"
      hint={setup.hint}
      caption={setup.caption}
      illustrative="Each run is drawn as one order in which memory performs the four operations, with each read taking the latest write before it; this is how the RISC-V specification defines its model. Variables start at 0."
      description={description}
      controls={
        <>
          <Segmented
            label="Memory model"
            value={model}
            onChange={setModel}
            options={[
              { value: 'sc', label: 'SC' },
              { value: 'tso', label: 'TSO (x86)' },
              { value: 'rvwmo', label: 'RVWMO (RISC-V)' },
            ]}
          />
          <Button onClick={() => setOrder([])}>Clear the order</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} style={{ maxWidth: narrow ? 520 : 760, margin: '0 auto' }} role="group" aria-label={`${test.name} litmus test`}>
          <Arrowheads prefix={`lit-${which}`} colors={{ k: ui.ink, f: '#b9a487', x: ui.bad }} />
          {[0, 1].map((c) => {
            const x = L.col[c];
            const ops = test.ops.filter((o) => o.core === c);
            const pair = kept.find((p) => opById[p.from].core === c);
            const broken = brokenNow.find((p) => opById[p.from].core === c);
            const fence = test.fences[c];
            const ax = x + L.colW - 12;
            const arrowColor = broken ? ui.bad : pair ? ui.ink : '#b9a487';
            return (
              <g key={c}>
                <text x={x} y={22} fontSize="13.5" fontWeight="800" fill={CORE_COLOR[c]}>
                  {setup.coreNames[c]}
                </text>
                <text x={x} y={37} fontSize="11" fill={ui.ink2}>
                  program order, top to bottom
                </text>
                {ops.map((o, i) => {
                  const y = i === 0 ? y1 : y2;
                  const placed = o.id in pos;
                  const read = placed && o.kind === 'R' ? outcomeOf(test, order)[o.reg] : null;
                  const toggle = () => clickOp(o.id);
                  return (
                    <g
                      key={o.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={placed}
                      aria-label={`Core ${c}: ${o.text}${placed ? `, placed ${pos[o.id] + 1} in the memory order; click to remove` : ', click to place it next in the memory order'}`}
                      onClick={toggle}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggle();
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                      className="fk-drag"
                    >
                      <rect x={x} y={y} width={L.colW - 30} height={tileH} rx="8" fill={placed ? CORE_COLOR[c] : '#fffaf0'} stroke={CORE_COLOR[c]} strokeWidth="2" />
                      <text x={x + 10} y={y + 26} fontSize="15" fontWeight="800" fill={placed ? '#fff' : ui.ink} className="fk-num">
                        {o.text}
                        {read !== null && (
                          <tspan fontSize="12" dx="6">
                            gets {read}
                          </tspan>
                        )}
                      </text>
                      {o.note && (
                        <text x={x + 10} y={y + 38} fontSize="10" fill={placed ? '#fff' : ui.ink2}>
                          {o.note}
                        </text>
                      )}
                      {placed && (
                        <g>
                          <circle cx={x + L.colW - 50} cy={y + tileH / 2} r="11" fill="#fff" />
                          <text x={x + L.colW - 50} y={y + tileH / 2 + 4.5} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={CORE_COLOR[c]}>
                            {pos[o.id] + 1}
                          </text>
                        </g>
                      )}
                      <rect x={x - 3} y={y - 3} width={L.colW - 24} height={tileH + 6} rx="10" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
                    </g>
                  );
                })}
                {/* the order arrow between the two operations */}
                <line
                  x1={ax}
                  x2={ax}
                  y1={y1 + 8}
                  y2={y2 + tileH - 8}
                  stroke={arrowColor}
                  strokeWidth={pair ? 2.6 : 1.8}
                  strokeDasharray={pair ? undefined : '5 4'}
                  markerEnd={`url(#lit-${which}-${broken ? 'x' : pair ? 'k' : 'f'})`}
                />
                <text x={ax + 6} y={(y1 + y2 + tileH) / 2 + 4} fontSize="10.5" fill={arrowColor} fontWeight="700" transform={`rotate(90 ${ax + 6} ${(y1 + y2 + tileH) / 2 + 4})`} textAnchor="middle">
                  {broken ? 'broken' : pair ? 'kept' : 'may swap'}
                </text>
                {/* the fence slot */}
                <g
                  role="switch"
                  tabIndex={0}
                  aria-checked={fences[c]}
                  aria-label={`${fence.text} on core ${c}`}
                  onClick={() => toggleFence(c)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleFence(c);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                  className="fk-drag"
                >
                  <rect x={x + 8} y={yF} width={L.colW - 46} height={26} rx="6" fill={fences[c] ? ui.ink : 'transparent'} stroke={fences[c] ? ui.ink : ui.ink2} strokeDasharray={fences[c] ? undefined : '4 3'} />
                  <text x={x + 8 + (L.colW - 46) / 2} y={yF + 17.5} textAnchor="middle" fontSize="12" fontWeight="800" fill={fences[c] ? '#fff' : ui.ink2}>
                    {fences[c] ? fence.text : `+ ${fence.text}`}
                  </text>
                  <rect x={x + 5} y={yF - 3} width={L.colW - 40} height={32} rx="8" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
                </g>
              </g>
            );
          })}

          {/* the memory order strip */}
          <text x={L.strip.x} y={L.strip.y - 12} fontSize="12.5" fontWeight="800" fill={ui.ink}>
            The order memory performs them
          </text>
          {[0, 1, 2, 3].map((k) => {
            const id = order[k];
            const o = id ? opById[id] : null;
            const x = L.strip.x + k * L.strip.w;
            return (
              <g key={k}>
                <rect x={x} y={L.strip.y} width={L.strip.w - 6} height={36} rx="6" fill={o ? '#fff' : 'transparent'} stroke={o ? CORE_COLOR[o.core] : ui.grid} strokeWidth={o ? 2 : 1.2} strokeDasharray={o ? undefined : '4 3'} />
                <text x={x + (L.strip.w - 6) / 2} y={L.strip.y + 23} textAnchor="middle" fontSize="13" fontWeight="800" fill={o ? CORE_COLOR[o.core] : ui.ink2} className="fk-num">
                  {o ? o.text : k + 1}
                </text>
                {k < 3 && <text x={x + L.strip.w - 4} y={L.strip.y + 23} textAnchor="middle" fontSize="11" fill={ui.ink2}>›</text>}
              </g>
            );
          })}
          {done && (
            <text x={L.strip.x} y={L.strip.y + 60} fontSize="14" fontWeight="800" fill={brokenNow.length ? ui.bad : ui.ok}>
              Result: r1 = {regs.r1}, r2 = {regs.r2}
            </text>
          )}

          {/* the outcome grid */}
          <text x={L.grid.x} y={L.grid.y - 26} fontSize="13" fontWeight="800" fill={ui.ink}>
            Results {mName} allows
          </text>
          <text x={L.grid.x} y={L.grid.y - 10} fontSize="11" fill={ui.ink2}>
            click one to see an order that gives it
          </text>
          {OUTCOMES.map((k, i) => {
            const gx = L.grid.x + (i % L.grid.cols) * L.grid.w;
            const gy = L.grid.y + Math.floor(i / L.grid.cols) * (L.grid.h + 8);
            const ok = !!allowed[k];
            const [r1, r2] = k.split(',');
            const current = key === k;
            const surprise = k === test.surprise;
            const pick = () => clickOutcome(k);
            return (
              <g
                key={k}
                role="button"
                tabIndex={0}
                aria-label={`Result r1 = ${r1}, r2 = ${r2}: ${ok ? 'allowed' : 'never'} under ${mName}`}
                onClick={pick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pick();
                  }
                }}
                style={{ cursor: 'pointer' }}
                className="fk-drag"
              >
                <rect x={gx} y={gy} width={L.grid.w - 8} height={L.grid.h} rx="8" fill={ok ? '#e3f0e6' : '#efe6d8'} stroke={current ? ui.accent : surprise ? ui.ink : ui.grid} strokeWidth={current ? 3 : surprise ? 2 : 1.2} />
                <text x={gx + (L.grid.w - 8) / 2} y={gy + 24} textAnchor="middle" fontSize={narrow ? 12.5 : 14} fontWeight="800" fill={ui.ink} className="fk-num">
                  r1={r1} r2={r2}
                </text>
                <text x={gx + (L.grid.w - 8) / 2} y={gy + 46} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={ok ? ui.ok : ui.ink2}>
                  {ok ? 'allowed' : 'never'}
                </text>
                <rect x={gx - 3} y={gy - 3} width={L.grid.w - 2} height={L.grid.h + 6} rx="10" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
              </g>
            );
          })}
          {!narrow && (
            <text x={L.grid.x} y={L.grid.y + 2 * (L.grid.h + 8) + 14} fontSize="11" fill={ui.ink2}>
              <tspan x={L.grid.x}>arrows: kept = must stay in program order,</tspan>
              <tspan x={L.grid.x} dy="14">may swap = the model lets them reorder</tspan>
            </text>
          )}
        </svg>
      </div>
      <div className={`fk-panel ${tone}`} aria-live="polite">
        <p>{verdict}</p>
      </div>
    </FigureFrame>
  );
}
