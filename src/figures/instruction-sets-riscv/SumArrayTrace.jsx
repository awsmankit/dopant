import { useMemo, useRef } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { SUM_ARRAY, runSumArray, makeState, hex32, loadWord } from './riscvModel.js';
import { buttonProps, useWidth, dec, minus, MONO } from './figUtil.js';

// The compiler's sum_array loop, run one instruction at a time on the array {1, 2, 3, 4}. The pc
// arrow walks the listing, the bne jumps back, and a5 walks along the array in steps of 4 bytes.

const VALUES = [1, 2, 3, 4];
const ADDR = 0x100;
const RET = 0x80;
const REGS = [
  { r: 10, name: 'a0', role: 'a, then the sum' },
  { r: 11, name: 'a1', role: 'n, then n × 4' },
  { r: 15, name: 'a5', role: 'pointer' },
  { r: 13, name: 'a3', role: 'end pointer' },
  { r: 14, name: 'a4', role: 'loaded number' },
];
const isPtr = (r) => r === 15 || r === 13;

export default function SumArrayTrace() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const trace = useMemo(() => runSumArray(VALUES, { addr: ADDR, retAddr: RET }), []);
  const count = trace.length + 1;
  const stepper = useStepper(count, { intervalMs: 900 });
  const k = stepper.step;
  const start = useMemo(() => makeState({ pc: 0, regs: { 1: RET, 10: ADDR, 11: VALUES.length } }), []);
  const state = k === 0 ? start : trace[k - 1].state;
  const lastStep = k === 0 ? null : trace[k - 1];
  const pcIdx = state.pc === RET ? null : state.pc / 4;
  const done = state.pc === RET;

  const W = narrow ? 420 : 760;
  const lineH = narrow ? 26 : 24;
  const listX = 6;
  const listW = narrow ? W - 12 : 430;
  const listTop = 10;
  const listH = SUM_ARRAY.length * lineH;
  const rx = narrow ? 6 : 460;
  const ry = narrow ? listTop + listH + 22 : listTop;
  const regH = 34;
  const memY = ry + REGS.length * regH + 34;
  const H = Math.max(memY + 70, narrow ? 0 : listTop + listH + 8);
  const cellW = narrow ? 92 : 64;
  const fs = narrow ? 14 : 13;

  const show = (r, v) => (isPtr(r) || (r === 10 && k < 5) ? `0x${v.toString(16)}` : dec(v));
  const caption = k === 0
    ? 'Before the call: a0 holds the address of the array (0x100), a1 holds n = 4. Press Next.'
    : done
      ? `Done after ${trace.length} instructions (4n + 6 with n = 4). The sum, ${dec(state.regs[10])}, is in a0.`
      : `${SUM_ARRAY[lastStep.index].shown.replace(/\s+/g, ' ')}: ${SUM_ARRAY[lastStep.index].note}${lastStep.taken === true ? ' (taken)' : lastStep.taken === false ? ' (not taken, falls through)' : ''}.`;
  const ptr = state.regs[15];
  const ptrIdx = k >= 2 ? (ptr - ADDR) / 4 : null;

  // Arrow from the bne back to .L3 when it was just taken.
  const yOf = (i) => listTop + i * lineH + lineH / 2;
  const back = lastStep?.taken && SUM_ARRAY[lastStep.index].asm.startsWith('bne');

  return (
    <FigureFrame
      title="Run the compiler’s loop"
      kind="animation"
      hint="Press Next (or click the code) to run one instruction. Watch the bne jump back and a5 walk along the array."
      caption="The loop body is four instructions: load, add, step the pointer by 4 bytes (one int), branch back. The compiler dropped the index i and uses an end pointer instead. With n numbers it runs 4n + 6 instructions."
      illustrative="the array’s address (0x100) and the return address are made up for the trace; the instructions are the compiler’s."
      description={`sum_array on {1, 2, 3, 4}. ${k} of ${trace.length} instructions run. pc = ${state.pc}. a0 = ${dec(state.regs[10])}, a5 = 0x${state.regs[15].toString(16)}, a3 = 0x${state.regs[13].toString(16)}, a4 = ${dec(state.regs[14])}.`}
      controls={<StepControls stepper={stepper} count={count} caption={caption} />}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The loop's listing, its registers and the array in memory">
        {SUM_ARRAY.map((p, i) => {
          const y = listTop + i * lineH;
          const cur = i === pcIdx;
          return (
            <g key={i} {...buttonProps(() => stepper.next(), `Address ${i * 4}: ${p.shown}. Click to run the next instruction.`, cur)}>
              <rect x={listX} y={y} width={listW} height={lineH - 2} rx="4" fill={cur ? '#fde3cf' : 'transparent'} stroke={cur ? ui.accent : 'none'} strokeWidth="1.5" />
              <text x={listX + 6} y={y + lineH / 2 + 4} fontSize={fs} fill={cur ? ui.accent : ui.ink2} fontWeight="800">{cur ? '▶' : ''}</text>
              <text x={listX + 34} y={y + lineH / 2 + 4} fontSize={fs} fontFamily={MONO} fill={ui.ink2} textAnchor="end">{i * 4}</text>
              <text x={listX + 44} y={y + lineH / 2 + 4} fontSize={fs - 1} fontFamily={MONO} fill={ui.ink2}>{hex32(p.word).slice(2)}</text>
              {p.label && <text x={listX + (narrow ? 124 : 130)} y={y + lineH / 2 + 4} fontSize={fs - 1} fontFamily={MONO} fill={ui.blue} fontWeight="700">{p.label}</text>}
              <text x={listX + (narrow ? 160 : 170)} y={y + lineH / 2 + 4} fontSize={fs} fontFamily={MONO} fill={ui.ink} fontWeight={cur ? 800 : 500}>{minus(p.shown.replace(/\s+/g, ' '))}</text>
            </g>
          );
        })}
        {back && (
          <path d={`M${listX + listW - 6} ${yOf(8)} C ${listX + listW + 18} ${yOf(8)}, ${listX + listW + 18} ${yOf(5)}, ${listX + listW - 6} ${yOf(5)}`} fill="none" stroke={ui.accent} strokeWidth="2.5" markerEnd="url(#rv-arrow)" />
        )}
        <defs>
          <marker id="rv-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={ui.accent} />
          </marker>
        </defs>

        {REGS.map((g, i) => {
          const y = ry + i * regH;
          const changed = lastStep?.wrote?.reg === g.r;
          return (
            <g key={g.r}>
              <rect x={rx} y={y} width={narrow ? W - 12 : W - rx - 8} height={regH - 6} rx="5" fill={changed ? '#ffd2b0' : '#fffaf0'} stroke={changed ? ui.accent : '#cbbca6'} strokeWidth={changed ? 2.4 : 1} style={{ transition: 'fill 250ms' }} />
              <text x={rx + 10} y={y + regH / 2 + 2} fontSize="14" fontWeight="800" fill={ui.ink} fontFamily={MONO}>{g.name}</text>
              <text x={rx + 46} y={y + regH / 2 + 2} fontSize="12" fill={ui.ink2}>{g.role}</text>
              <text x={(narrow ? W - 12 : W - 8) - 10} y={y + regH / 2 + 2} fontSize="15" fontWeight="800" fill={ui.ink} fontFamily={MONO} textAnchor="end">{show(g.r, state.regs[g.r])}</text>
            </g>
          );
        })}
        <text x={rx} y={memY - 10} fontSize="12" fill={ui.ink2} fontWeight="700">Memory: the array a[0..3], one int every 4 bytes</text>
        {VALUES.map((_, i) => {
          const x = rx + i * cellW;
          const at = ptrIdx === i && !done;
          const read = lastStep && SUM_ARRAY[lastStep.index].asm.startsWith('lw') && (state.regs[15] - ADDR) / 4 === i;
          return (
            <g key={i}>
              <rect x={x + 2} y={memY} width={cellW - 4} height={30} rx="4" fill={read ? '#ffd2b0' : '#fffaf0'} stroke={at ? ui.accent : ui.ink2} strokeWidth={at ? 2.6 : 1} />
              <text x={x + cellW / 2} y={memY + 20} textAnchor="middle" fontSize="15" fontWeight="800" fontFamily={MONO} fill={ui.ink}>{loadWord(state, ADDR + 4 * i)}</text>
              <text x={x + cellW / 2} y={memY + 46} textAnchor="middle" fontSize="11" fontFamily={MONO} fill={ui.ink2}>0x{(ADDR + 4 * i).toString(16)}</text>
            </g>
          );
        })}
        {ptrIdx === 4 && !done && (
          <text x={rx} y={memY + 62} fontSize="12" fontWeight="800" fill={ui.accent}>a5 has reached a3 (0x110), the end: bne falls through</text>
        )}
        {ptrIdx !== null && ptrIdx < 4 && !done && (
          <text x={rx + ptrIdx * cellW + cellW / 2} y={memY + 62} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.accent}>▲ a5</text>
        )}
      </svg>
    </FigureFrame>
  );
}
