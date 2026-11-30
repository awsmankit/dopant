import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, series } from '../kit/theme.js';
import { assemble, withImmediate, immediate, immSources, immBitMap, IMM_RANGE, IMM_TOP, bits, hex32 } from './riscvModel.js';
import { buttonProps, useWidth, minus, MONO } from './figUtil.js';

// Where each bit of an immediate comes from. Top row: the instruction's bits; bottom row: the 32-bit
// value the hardware builds. Drag the value along the line; click any immediate bit to trace it.

const BASE = {
  I: 'addi x11, x10, 0',
  S: 'sw x5, 0(x2)',
  B: 'beq x10, x0, 0',
  U: 'lui x5, 0',
  J: 'jal x1, 0',
};
const START = { I: -1, S: 12, B: -12, U: 0x12345, J: 2048 };
const SEG_COLORS = [series[1], series[2], series[3], series[4], series[0]];

/** Colour per immediate bit: one colour per run of bits that come from consecutive instruction bits. */
function segments(src) {
  const color = new Array(32).fill(null);
  let seg = -1;
  for (let i = 0; i < 32; i++) {
    const s = src[i];
    if (!s.inst && s.inst !== 0) continue;
    if (s.ext) continue;
    const prev = src[i - 1];
    if (!(prev && !prev.ext && prev.inst === s.inst - 1)) seg++;
    color[i] = SEG_COLORS[seg % SEG_COLORS.length];
  }
  return color;
}

export default function ImmediateBits() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [fmt, setFmt] = useState('B');
  const [vals, setVals] = useState(START);
  const [pick, setPick] = useState(0);
  const v = vals[fmt];
  const r = IMM_RANGE[fmt];
  const src = immSources(fmt);
  const map = immBitMap(fmt);
  const colors = segments(src);
  const word = withImmediate(assemble(BASE[fmt]), fmt, fmt === 'U' ? v * 4096 : v);
  const imm = immediate(word, fmt);

  const W = narrow ? 380 : 760;
  const LX = narrow ? 34 : 44;
  const bw = (W - LX - 8) / 32;
  const yI = 30;
  const bh = narrow ? 24 : 28;
  const yM = yI + bh + (narrow ? 84 : 96);
  const yL = yM + bh + 52;
  const H = yL + 34;
  const bx = (b) => LX + (31 - b) * bw;
  const cx = (b) => bx(b) + bw / 2;
  const lx0 = LX + 10;
  const lx1 = W - 14;
  const toX = (val) => lx0 + ((val - r.min) / (r.max - r.min)) * (lx1 - lx0);
  const fromX = (x) => {
    const raw = r.min + ((x - lx0) / (lx1 - lx0)) * (r.max - r.min);
    return Math.max(r.min, Math.min(r.max, Math.round(raw / r.step) * r.step));
  };
  const set = (nv) => setVals((s) => ({ ...s, [fmt]: Math.max(r.min, Math.min(r.max, nv)) }));
  const fs = narrow ? 11.5 : 13;
  const top = IMM_TOP[fmt];

  const ps = src[pick];
  const pickText = ps.zero
    ? `imm[${pick}] is always 0: ${fmt === 'U' ? 'lui and auipc fill the low 12 bits with zeros' : 'offsets are a multiple of 2 bytes, so bit 0 is never stored'}.`
    : ps.ext
      ? `imm[${pick}] is a copy of inst[31], the sign bit (sign extension).`
      : `imm[${pick}] comes from inst[${ps.inst}].`;
  const valueText = fmt === 'U' ? `0x${v.toString(16)} × 4096 = ${hex32(imm)}` : `${minus(imm)} = ${hex32(imm)}`;

  return (
    <FigureFrame
      title="Where the immediate bits live"
      kind="interactive"
      hint="Drag the orange dot to change the constant. Click any bit in the lower row to trace where it comes from."
      caption="The hardware builds a 32-bit constant from bits scattered through the instruction. The sign bit is always inst[31], copied into every upper bit (sign extension). B and J offsets are even, so their bit 0 is not stored: a branch reaches −4096 to +4094 bytes."
      description={`Format ${fmt}. The value ${valueText}. Instruction ${hex32(word)}. Bits above imm[${top}] are copies of inst[31]. ${pickText}`}
      controls={
        <Segmented
          label="Format"
          value={fmt}
          onChange={(f) => { setFmt(f); setPick(f === 'U' ? 12 : 0); }}
          options={['I', 'S', 'B', 'U', 'J'].map((f) => ({ value: f, label: f }))}
        />
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Instruction bits above, immediate bits below, with lines between">
        <defs>
          <pattern id="rv-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#f3e6b3" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#b38600" strokeWidth="2" />
          </pattern>
        </defs>
        <text x={4} y={yI + bh / 2 + 5} fontSize={narrow ? 11 : 13} fontWeight="700" fill={ui.ink2}>inst</text>
        <text x={4} y={yM + bh / 2 + 5} fontSize={narrow ? 11 : 13} fontWeight="700" fill={ui.ink2}>imm</text>
        {[31, 24, 20, 12, 7, 0].map((b) => (
          <text key={b} x={cx(b)} y={yI - 8} fontSize="10.5" textAnchor="middle" fill={ui.ink2} fontFamily={MONO}>{b}</text>
        ))}
        {[31, top, 12, 11, 1, 0].filter((b, i, a) => a.indexOf(b) === i).map((b) => (
          <text key={b} x={cx(b)} y={yM + bh + 13} fontSize="10.5" textAnchor="middle" fill={ui.ink2} fontFamily={MONO}>{b}</text>
        ))}

        {/* Lines: each stored immediate bit back to its instruction bit. */}
        {src.map((s, i) => (s.inst === undefined || s.ext ? null : (
          <line
            key={i} x1={cx(s.inst)} y1={yI + bh} x2={cx(i)} y2={yM}
            stroke={colors[i]} strokeWidth={i === pick ? 3.2 : 1.2} opacity={i === pick ? 1 : 0.55}
          />
        )))}
        {top < 31 && (
          <path
            d={`M${cx(31)} ${yI + bh} C ${cx(31)} ${yM - 30}, ${cx(31)} ${yM - 30}, ${bx(31)} ${yM} M${cx(31)} ${yI + bh} C ${cx(31)} ${yM - 30}, ${bx(top) - 4} ${yM - 30}, ${bx(top + 1) + bw} ${yM}`}
            fill="none" stroke={ui.bad} strokeWidth={src[pick].ext ? 3 : 1.6} strokeDasharray="5 3"
          />
        )}
        {top < 31 && (
          <text x={(bx(31) + bx(top + 1) + bw) / 2} y={yM - 8} textAnchor="middle" fontSize={narrow ? 10 : 12} fontWeight="700" fill={ui.bad}>
            copies of inst[31]
          </text>
        )}

        {Array.from({ length: 32 }, (_, j) => {
          const b = 31 - j;
          const isImm = map[b] !== null;
          const one = bits(word, b, b) === 1;
          const lit = ps.inst === b && !ps.zero;
          return (
            <g key={`i${b}`}>
              <rect x={bx(b) + 0.5} y={yI} width={bw - 1} height={bh} rx="2" fill={isImm ? (one ? colors[map[b]] ?? ui.bad : '#fffaf0') : '#e9e0d2'} stroke={lit ? ui.ink : isImm ? colors[map[b]] ?? ui.bad : '#cbbca6'} strokeWidth={lit ? 2 : 0.8} />
              <text x={cx(b)} y={yI + bh / 2 + 4.5} textAnchor="middle" fontSize={fs} fontFamily={MONO} fontWeight="700" fill={isImm ? (one ? '#fff' : ui.ink) : '#b0a08b'}>{bits(word, b, b)}</text>
            </g>
          );
        })}
        {Array.from({ length: 32 }, (_, j) => {
          const i = 31 - j;
          const s = src[i];
          const one = bits(imm, i, i) === 1;
          const on = i === pick;
          const fill = s.ext ? 'url(#rv-hatch)' : s.zero ? '#e9e0d2' : one ? colors[i] : '#fffaf0';
          return (
            <g key={`m${i}`} {...buttonProps(() => setPick(i), `Immediate bit ${i}`, on)}>
              <rect x={bx(i) + 0.5} y={yM} width={bw - 1} height={bh} rx="2" fill={fill} stroke={on ? ui.ink : s.ext ? ui.bad : colors[i] ?? '#cbbca6'} strokeWidth={on ? 2.4 : 0.8} />
              <text x={cx(i)} y={yM + bh / 2 + 4.5} textAnchor="middle" fontSize={fs} fontFamily={MONO} fontWeight="700" fill={one && !s.ext && !s.zero ? '#fff' : s.zero ? '#9b8a73' : ui.ink}>{bits(imm, i, i)}</text>
            </g>
          );
        })}

        {/* The value line. */}
        <line x1={lx0} x2={lx1} y1={yL} y2={yL} stroke={ui.ink} strokeWidth="1.5" />
        {[r.min, fmt === 'U' ? null : 0, r.max].filter((t) => t !== null).map((t) => (
          <g key={t}>
            <line x1={toX(t)} x2={toX(t)} y1={yL - 5} y2={yL + 5} stroke={ui.ink} />
            <text x={toX(t)} y={yL + 19} fontSize="11" textAnchor={t === r.min ? 'start' : t === r.max ? 'end' : 'middle'} fill={ui.ink2} fontFamily={MONO}>
              {fmt === 'U' ? `0x${t.toString(16)}` : minus(t)}
            </text>
          </g>
        ))}
        <text x={toX(v)} y={yL - 14} fontSize="13" fontWeight="800" textAnchor={toX(v) < 70 ? 'start' : toX(v) > W - 70 ? 'end' : 'middle'} fill={ui.accent} fontFamily={MONO}>
          {fmt === 'U' ? `0x${v.toString(16)}` : minus(v)}
        </text>
        <DragHandle
          svgRef={svgRef} x={toX(v)} y={yL} axis="x"
          onDrag={({ x }) => set(fromX(x))}
          onStep={(dir, big) => set(v + dir * r.step * (big ? 64 : 1))}
          label={`${fmt} immediate value`} valueText={fmt === 'U' ? `0x${v.toString(16)}` : String(v)}
        />
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title fk-num">{fmt === 'U' ? `upper = 0x${v.toString(16)}` : `offset = ${minus(v)}`} → immediate {valueText}</p>
        <p>{pickText}</p>
        <p className="fk-panel__meta">
          {fmt === 'B' && 'Range −4096 to +4094 bytes, in steps of 2.'}
          {fmt === 'J' && 'Range about ±1 MiB (−1,048,576 to +1,048,574 bytes), in steps of 2.'}
          {(fmt === 'I' || fmt === 'S') && 'Range −2048 to +2047. S keeps the low 5 bits where I has rd, because a store has no destination register.'}
          {fmt === 'U' && 'The 20 bits become the top of the value; the low 12 bits are zero.'}
        </p>
      </div>
    </FigureFrame>
  );
}
