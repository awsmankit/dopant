import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, StepControls } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { useNarrow } from './useNarrow.js';
import { simulate, fetchesFor, lineOf, SLOTS_PER_LINE, LINE_BYTES, COUNTER_BYTES } from './falseSharingModel.js';

// False sharing. counter[0] (core 0) sits in slot 0 of line 0; the learner drags counter[1] (core 1)
// to any 8-byte slot of line 0 or line 1 and steps through ten increments by each core, alternating.
// Line states and fetch counts come from the MESI model (falseSharingModel.js).
const N = 10;
const C0 = ui.accent;
const C1 = ui.blue;
const STATE_COLOR = { M: '#8e1f6b', E: '#2a6b43', S: '#b38600', I: '#8a7a68' };

export default function FalseSharingLine() {
  const [wrapRef, narrow] = useNarrow(600);
  const [slot1, setSlot1] = useState(1);
  const slots = useMemo(() => [0, slot1], [slot1]);
  const sim = useMemo(() => simulate(slots, N), [slots]);
  const stepper = useStepper(2 * N + 1, { intervalMs: 700 });
  const k = stepper.step;
  const cur = k > 0 ? sim.steps[k - 1] : null;
  const states = cur ? cur.states : [['I', 'I'], ['I', 'I']];
  const shared = lineOf(slots[0]) === lineOf(slots[1]);
  const svgRef = useRef(null);

  // Geometry.
  const W = narrow ? 420 : 760;
  const fs = narrow ? 15 : 13;
  const sw = narrow ? 46 : 40; // slot width
  const sh = 40;
  const lineX = (l) => (narrow ? 26 : 30 + l * (8 * sw + 40));
  const lineY = (l) => (narrow ? 64 + l * 82 : 64);
  const slotX = (slot) => lineX(lineOf(slot)) + (slot % SLOTS_PER_LINE) * sw;
  const slotY = (slot) => lineY(lineOf(slot));
  const coreY = narrow ? 226 : 158;
  const coreW = narrow ? 180 : 230;
  const coreX = (c) => (narrow ? 20 + c * 200 : c === 0 ? 70 : W - 70 - coreW);
  const coreH = 150;
  const H = coreY + coreH + 30;

  const nearestSlot = (pt) => {
    let best = slot1;
    let bd = Infinity;
    for (let s = 1; s < 2 * SLOTS_PER_LINE; s++) {
      const d = Math.hypot(pt.x - (slotX(s) + sw / 2), pt.y - (slotY(s) + sh / 2));
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  };
  const moveTo = (s) => setSlot1(Math.max(1, Math.min(2 * SLOTS_PER_LINE - 1, s)));

  const caption = !cur
    ? `Both caches start empty. Press Play or Next: core 0 and core 1 take turns incrementing their own counter, ${N} times each.`
    : `Write ${k} of ${2 * N}: core ${cur.core} increments counter[${cur.core}] in line ${cur.line}. ` +
      (cur.fetched
        ? cur.source === 'memory'
          ? `First touch: the line comes from memory (${cur.fetches} fetch${cur.fetches > 1 ? 'es' : ''} so far).`
          : `Core ${1 - cur.core} holds line ${cur.line} in M, so the whole 64-byte line moves to core ${cur.core} and core ${1 - cur.core}'s copy is invalidated (${cur.fetches} fetches so far).`
        : `Core ${cur.core} already holds line ${cur.line} in M: a hit, no traffic (${cur.fetches} fetches so far).`);

  const moving = cur && cur.fetched && cur.source !== 'memory';
  const fromC = moving ? 1 - cur.core : null;

  return (
    <FigureFrame
      title="False sharing: two counters, one cache line"
      kind="animation"
      hint="Drag the blue counter[1] into line 1, then press Play and compare the line fetches with keeping it next to counter[0]."
      caption={`Coherence moves whole 64-byte lines. With both 8-byte counters in one line, every increment drags the line to the other core: ${fetchesFor([0, 1], N)} fetches for ${N} increments each, and 2,000,000 for 1,000,000 each. Padding counter[1] onto its own line leaves just the 2 first-touch misses, at the cost of a whole line (64 bytes) per counter.`}
      description={`Two 64-byte cache lines drawn as eight 8-byte slots each. counter[0], written by core 0, is in slot 0 of line 0. counter[1], written by core 1, is in slot ${slot1 % 8} of line ${lineOf(slot1)}, so the counters ${shared ? 'share one line (false sharing)' : 'are on separate lines'}. With ${N} alternating increments by each core the line is fetched ${sim.fetches} times${shared ? ', each time invalidating the other core\'s copy' : ''}. At step ${k} of ${2 * N}, core 0's cache holds line 0 in ${states[0][0]} and line 1 in ${states[1][0]}; core 1's cache holds line 0 in ${states[0][1]} and line 1 in ${states[1][1]}.`}
      controls={
        <>
          <StepControls stepper={stepper} count={2 * N + 1} caption={caption} />
          <Button onClick={() => moveTo(shared ? 8 : 1)}>{shared ? 'Pad: move counter[1] to line 1' : 'Pack: put counter[1] next to counter[0]'}</Button>
          <Readout label="Fetches so far" value={cur ? cur.fetches : 0} />
          <Readout label={`Total, ${N} each`} value={sim.fetches} tone={shared ? 'bad' : 'good'} />
          <Readout label="Total, 1,000,000 each" value={fetchesFor(slots, 1_000_000).toLocaleString('en-US')} tone={shared ? 'bad' : 'good'} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two cache lines with two counters, and two cores' caches">
          <defs>
            <marker id="fs-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill={ui.bad} />
            </marker>
          </defs>
          <text x={narrow ? 20 : 30} y={22} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Memory: two {LINE_BYTES}-byte lines, eight {COUNTER_BYTES}-byte slots each
          </text>
          {[0, 1].map((l) => (
            <g key={l}>
              <text x={lineX(l)} y={lineY(l) - 8} fontSize={fs - 1} fill={ui.ink2}>
                line {l} (bytes {l * 64}–{l * 64 + 63})
              </text>
              <rect x={lineX(l) - 3} y={lineY(l) - 3} width={8 * sw + 6} height={sh + 6} rx="6" fill="none" stroke={shared && l === 0 ? ui.bad : ui.ink2} strokeWidth={shared && l === 0 ? 2.5 : 1.3} />
              {Array.from({ length: SLOTS_PER_LINE }, (_, i) => {
                const s = l * SLOTS_PER_LINE + i;
                return (
                  <g key={i} onClick={() => s !== 0 && moveTo(s)} style={{ cursor: s ? 'pointer' : 'default' }}>
                    <rect x={slotX(s)} y={slotY(s)} width={sw} height={sh} fill="#fffaf0" stroke={ui.grid} />
                    <text x={slotX(s) + sw / 2} y={slotY(s) + sh + 14} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2}>
                      +{i * 8}
                    </text>
                  </g>
                );
              })}
            </g>
          ))}
          {/* counter[0], fixed */}
          <rect x={slotX(0) + 2} y={slotY(0) + 2} width={sw - 4} height={sh - 4} rx="4" fill={C0} />
          <text x={slotX(0) + sw / 2} y={slotY(0) + sh / 2 + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill="#fff">
            c[0]
          </text>
          {shared && (
            <text x={lineX(0) + 8 * sw + (narrow ? -2 : 6)} y={lineY(0) + (narrow ? -8 : sh + 30)} textAnchor="end" fontSize={fs - 1} fontWeight="800" fill={ui.bad}>
              both counters in one line
            </text>
          )}
          {/* counter[1], draggable */}
          <DragHandle
            svgRef={svgRef}
            x={slotX(slot1) + sw / 2}
            y={slotY(slot1) + sh / 2}
            axis="xy"
            label="Position of counter[1]"
            valueText={`slot ${slot1 % 8} of line ${lineOf(slot1)}${shared ? ', same line as counter[0]' : ', its own line'}`}
            onDrag={(pt) => setSlot1(nearestSlot(pt))}
            onStep={(dir, big) => moveTo(slot1 + dir * (big ? 8 : 1))}
          >
            <rect x={-sw / 2 + 2} y={-sh / 2 + 2} width={sw - 4} height={sh - 4} rx="4" fill={C1} stroke="#fff" strokeWidth="2" />
            <text y={5} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill="#fff">
              c[1]
            </text>
          </DragHandle>

          {/* cores */}
          {[0, 1].map((c) => {
            const x = coreX(c);
            const active = cur?.core === c;
            const col = c === 0 ? C0 : C1;
            return (
              <g key={c}>
                <rect x={x} y={coreY} width={coreW} height={coreH} rx="10" fill={active ? '#fff3df' : '#fffaf0'} stroke={active ? col : ui.ink2} strokeWidth={active ? 2.6 : 1.3} />
                <text x={x + 12} y={coreY + 22} fontSize={fs} fontWeight="800" fill={col}>
                  Core {c}: counter[{c}]++
                </text>
                <text x={x + 12} y={coreY + 42} fontSize={fs - 2} fill={ui.ink2}>
                  its L1 cache
                </text>
                {[0, 1].map((l) => {
                  const st = states[l][c];
                  const yy = coreY + 56 + l * 44;
                  return (
                    <g key={l}>
                      <rect x={x + 12} y={yy} width={coreW - 24} height={36} rx="6" fill={st === 'I' ? ui.paper : '#fff'} stroke={ui.grid} />
                      <text x={x + 22} y={yy + 23} fontSize={fs - 1} fill={st === 'I' ? ui.ink2 : ui.ink}>
                        line {l}
                      </text>
                      <circle cx={x + coreW - 34} cy={yy + 18} r="14" fill={STATE_COLOR[st]} />
                      <text x={x + coreW - 34} y={yy + 23} textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">
                        {st}
                      </text>
                      {!narrow && (
                        <text x={x + 82} y={yy + 23} fontSize={fs - 2} fill={ui.ink2}>
                          {st === 'I' ? 'not here' : st === 'M' ? 'owned, dirty' : ''}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
          {moving && (
            <g>
              <path
                d={
                  narrow
                    ? `M${coreX(fromC) + coreW / 2},${coreY + coreH + 4} Q${W / 2},${coreY + coreH + 30} ${coreX(cur.core) + coreW / 2},${coreY + coreH + 6}`
                    : `M${fromC === 0 ? coreX(0) + coreW + 4 : coreX(1) - 4},${coreY + 74 + cur.line * 44} L${fromC === 0 ? coreX(1) - 8 : coreX(0) + coreW + 8},${coreY + 74 + cur.line * 44}`
                }
                fill="none"
                stroke={ui.bad}
                strokeWidth="3.5"
                markerEnd="url(#fs-arrow)"
              />
              {!narrow && (
                <text x={W / 2} y={coreY + 44 + cur.line * 44} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={ui.bad}>
                  <tspan x={W / 2}>line {cur.line} moves</tspan>
                  <tspan x={W / 2} dy={fs + 1}>core {fromC}: M → I</tspan>
                </text>
              )}
            </g>
          )}
          {cur && !cur.fetched && !narrow && (
            <text x={W / 2} y={coreY + 80 + cur.line * 44} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={ui.ok}>
              hit in M: no traffic
            </text>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}
