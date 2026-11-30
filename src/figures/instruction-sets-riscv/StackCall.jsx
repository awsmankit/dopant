import { useMemo, useRef } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { CALL_PROGRAM, CALL_START, runCall, makeState, loadWord } from './riscvModel.js';
import { buttonProps, useWidth, dec, minus, MONO } from './figUtil.js';

// main calls f(20); f saves ra on the stack, calls g, restores ra and returns. The stack is drawn with
// addresses increasing upward, so sp moving down means the stack growing.

const FN_COLOR = { main: ui.ink2, f: ui.accent, g: ui.blue };
const SLOTS = [0x1000, 0xffc, 0xff8, 0xff4, 0xff0];
const REGS = [
  { r: 'pc', name: 'pc' },
  { r: 1, name: 'ra' },
  { r: 2, name: 'sp' },
  { r: 10, name: 'a0' },
];
const hx = (v) => `0x${v.toString(16)}`;

export default function StackCall() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const trace = useMemo(() => runCall(), []);
  const count = trace.length + 1;
  const stepper = useStepper(count, { intervalMs: 1200 });
  const k = stepper.step;
  const start = useMemo(() => makeState({ pc: CALL_START.pc, regs: { 2: CALL_START.sp, 1: CALL_START.ra } }), []);
  const state = k === 0 ? start : trace[k - 1].state;
  const last = k === 0 ? null : trace[k - 1];
  const pcIdx = state.pc / 4;
  const stored = new Set(trace.slice(0, k).filter((t) => t.store).map((t) => t.store.addr));

  const W = narrow ? 420 : 760;
  const lineH = narrow ? 25 : 23;
  const listX = 6;
  const listW = narrow ? W - 12 : 400;
  const listTop = 8;
  const listH = CALL_PROGRAM.length * lineH;
  const fs = narrow ? 14 : 13;
  const sx = narrow ? 120 : 500; // stack column
  const sy = narrow ? listTop + listH + 30 : 30;
  const slotH = 34;
  const slotW = narrow ? 150 : 140;
  const regX = narrow ? 6 : 440;
  const regY = narrow ? sy + SLOTS.length * slotH + 30 : sy + SLOTS.length * slotH + 40;
  const H = regY + 2 * 36 + 10;
  const slotY = (addr) => sy + SLOTS.indexOf(addr) * slotH;
  const sp = state.regs[2];

  const note = last ? `${CALL_PROGRAM[last.index].shown ?? CALL_PROGRAM[last.index].asm}: ${CALL_PROGRAM[last.index].note}.` : 'main is about to call f(20). sp points at 0x1000; the memory above belongs to whoever called main.';
  const caption = k === count - 1 ? `Back in main with a0 = ${dec(state.regs[10])} (g doubled 20, f added 1), and sp exactly where it started.` : note;

  return (
    <FigureFrame
      title="A call, a frame, a return"
      kind="animation"
      hint="Press Next to run one instruction. Watch sp move down to make room, ra get saved, overwritten by the inner call, and restored."
      caption="A call writes the return address into ra. A function that calls another must first save ra on the stack, or its own return would be lost. sp moves down to reserve space and must come back to exactly where it was."
      illustrative="addresses are made up, and g is a stand-in that doubles its argument; f is the compiler’s code with the call’s offset filled in."
      description={`Step ${k} of ${trace.length}. pc = ${state.pc}, ra = ${state.regs[1]}, sp = ${hx(sp)}, a0 = ${dec(state.regs[10])}. Saved ra at 0xffc: ${stored.has(0xffc) ? loadWord(state, 0xffc) : 'nothing yet'}.`}
      controls={<StepControls stepper={stepper} count={count} caption={caption} />}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The program for main, f and g, the stack, and the registers">
        <defs>
          <marker id="rv-sp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={ui.accent} />
          </marker>
        </defs>
        {CALL_PROGRAM.map((p, i) => {
          const y = listTop + i * lineH;
          const cur = i === pcIdx && k < count - 1;
          const first = i === 0 || CALL_PROGRAM[i - 1].fn !== p.fn;
          return (
            <g key={i} {...buttonProps(() => stepper.next(), `${p.fn}, address ${i * 4}: ${p.shown ?? p.asm}. Click to run the next instruction.`, cur)}>
              <rect x={listX} y={y} width={listW} height={lineH - 2} rx="4" fill={cur ? '#fde3cf' : 'transparent'} stroke={cur ? ui.accent : 'none'} strokeWidth="1.5" />
              {first && <text x={listX + 4} y={y + lineH / 2 + 4} fontSize={fs} fontWeight="800" fill={FN_COLOR[p.fn]}>{p.fn}:</text>}
              <text x={listX + 70} y={y + lineH / 2 + 4} fontSize={fs - 1} fontFamily={MONO} fill={ui.ink2} textAnchor="end">{i * 4}</text>
              <text x={listX + 80} y={y + lineH / 2 + 4} fontSize={fs} fill={cur ? ui.accent : ui.ink2} fontWeight="800">{cur ? '▶' : ''}</text>
              <text x={listX + 96} y={y + lineH / 2 + 4} fontSize={fs} fontFamily={MONO} fill={ui.ink} fontWeight={cur ? 800 : 500}>{minus(p.asm)}</text>
              {p.shown && !narrow && <text x={listX + listW - 6} y={y + lineH / 2 + 4} fontSize="11.5" fill={ui.ink2} textAnchor="end">({p.shown})</text>}
            </g>
          );
        })}

        <text x={sx} y={sy - 12} fontSize="12" fontWeight="700" fill={ui.ink2}>Stack (higher addresses up)</text>
        {SLOTS.map((a) => {
          const y = slotY(a);
          const caller = a === 0x1000;
          const has = stored.has(a);
          const justStored = last?.store?.addr === a;
          return (
            <g key={a}>
              <rect x={sx} y={y} width={slotW} height={slotH - 4} rx="3" fill={caller ? '#e9e0d2' : justStored ? '#ffd2b0' : '#fffaf0'} stroke={justStored ? ui.accent : ui.ink2} strokeWidth={justStored ? 2.4 : 1} />
              <text x={sx + slotW / 2} y={y + slotH / 2 + 2} textAnchor="middle" fontSize="13" fontFamily={MONO} fontWeight="700" fill={caller ? ui.ink2 : ui.ink}>
                {caller ? 'caller’s data' : has ? `ra = ${loadWord(state, a)}` : '—'}
              </text>
              <text x={sx + slotW + 8} y={y + slotH / 2 + 2} fontSize="11.5" fontFamily={MONO} fill={ui.ink2}>{hx(a)}</text>
            </g>
          );
        })}
        {sp === 0xff0 && (
          <g>
            <path d={`M${sx - 8} ${slotY(0xffc)} h-6 v${4 * slotH - 4} h6`} fill="none" stroke={ui.accent} strokeWidth="2" />
            <text x={sx - 18} y={slotY(0xff8) + 4} textAnchor="end" fontSize="11.5" fontWeight="700" fill={ui.accent}>f’s frame</text>
            <text x={sx - 18} y={slotY(0xff8) + 18} textAnchor="end" fontSize="11.5" fontWeight="700" fill={ui.accent}>16 bytes</text>
          </g>
        )}
        {/* sp arrow points at the slot whose address equals sp. */}
        <g style={{ transform: `translateY(${slotY(sp) + slotH / 2 - 2}px)`, transition: 'transform 500ms' }}>
          <line x1={sx + slotW + 90} x2={sx + slotW + 62} y1="0" y2="0" stroke={ui.accent} strokeWidth="2.5" markerEnd="url(#rv-sp-arrow)" />
          <text x={sx + slotW + 94} y="5" fontSize="13" fontWeight="800" fill={ui.accent}>sp</text>
        </g>

        {REGS.map((g, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cw = narrow ? (W - 12) / 2 : (W - regX - 8) / 2;
          const x = regX + col * cw;
          const y = regY + row * 36;
          const v = g.r === 'pc' ? state.pc : state.regs[g.r];
          const changed = g.r === 'pc' ? false : last?.wrote?.reg === g.r;
          return (
            <g key={g.name}>
              <rect x={x + 2} y={y} width={cw - 4} height="30" rx="5" fill={changed ? '#ffd2b0' : '#fffaf0'} stroke={changed ? ui.accent : '#cbbca6'} strokeWidth={changed ? 2.4 : 1} />
              <text x={x + 10} y={y + 20} fontSize="13" fontWeight="800" fontFamily={MONO} fill={ui.ink}>{g.name}</text>
              <text x={x + cw - 10} y={y + 20} fontSize="14" fontWeight="700" fontFamily={MONO} fill={ui.ink} textAnchor="end">{g.r === 2 ? hx(v) : dec(v)}</text>
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
