import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { PROGRAM, WORD_FIELDS, IMM_PIECES, IMM_FORMATS, immSources, immGen, pieceWidth, formatOf, hex } from './cpuModel.js';
import { MONO, useWidth, fieldColour } from './cpuStyle.js';

// The instruction word above the immediate imm_gen builds from it, with a line from every immediate
// bit to the instruction bit it copies. Clicking an instruction bit flips it.

const PICKS = [2, 8, 5, 7, 9].map((i) => PROGRAM[i]); // one instruction of each format I, S, B, U, J

const tint = (c, a) => {
  const n = parseInt(c.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export default function ImmBits() {
  const [wrapRef, width] = useWidth(760);
  const narrow = width < 600;
  const [pick, setPick] = useState(2);
  const [word, setWord] = useState(PICKS[2].word);
  const [hot, setHot] = useState(null); // { row: 'inst' | 'imm', bit }
  const p = PICKS[pick];
  const fmt = formatOf(p.word);
  const sel = IMM_FORMATS.indexOf(fmt);
  const src = immSources(fmt);
  const imm = immGen(word, sel);
  const edited = word !== p.word;

  const fieldOf = [];
  for (const [name, hi, lo] of WORD_FIELDS[fmt]) for (let b = lo; b <= hi; b++) fieldOf[b] = { name, hi, lo };

  const W = narrow ? 360 : 760;
  const pad = narrow ? 8 : 20;
  const cw = (W - 2 * pad) / 32;
  const xb = (bit) => pad + (31 - bit) * cw; // left edge of the cell for a bit
  const xc = (bit) => xb(bit) + cw / 2;
  const fs = narrow ? 9.5 : 12;
  const bh = narrow ? 22 : 26;
  const yInst = narrow ? 48 : 52;
  const gap = narrow ? 74 : 96;
  const yImm = yInst + bh + gap;
  const yPieces = yImm + bh + 6;
  const H = yPieces + (narrow ? 44 : 46);

  const instBit = (b) => (word >>> b) & 1;
  const immBit = (b) => (imm >>> b) & 1;
  const isHot = (row, b) => hot && hot.row === row && hot.bit === b;
  const lineHot = (immB) => {
    if (!hot) return false;
    if (hot.row === 'imm') return hot.bit === immB;
    return !src[immB].zero && src[immB].src === hot.bit;
  };
  const flip = (b) => setWord((w) => (w ^ (1 << b)) >>> 0);

  const pieces = [];
  {
    let bit = 31;
    for (const pc of IMM_PIECES[fmt]) {
      const w = pieceWidth(pc);
      pieces.push({ hi: bit, lo: bit - w + 1, w, pc });
      bit -= w;
    }
  }
  const sumText = `${pieces.map((q) => q.w).join(' + ')} = ${pieces.reduce((a, q) => a + q.w, 0)} bits`;

  const hotText = (() => {
    if (!hot) return null;
    if (hot.row === 'inst') {
      const f = fieldOf[hot.bit];
      const dests = src.map((s, i) => (!s.zero && s.src === hot.bit ? i : -1)).filter((i) => i >= 0);
      if (!dests.length) return `inst[${hot.bit}] is part of ${f.name}; the immediate does not use it.`;
      return `inst[${hot.bit}] (${f.name}) is copied to imm[${dests.length > 3 ? `${dests[dests.length - 1]}:${dests[0]}` : dests.reverse().join('], imm[')}]${dests.length > 3 ? `, ${dests.length} bits: the sign extension` : ''}.`;
    }
    const s = src[hot.bit];
    if (s.zero) return `imm[${hot.bit}] is a constant 0.`;
    return `imm[${hot.bit}] = inst[${s.src}]${s.sign ? ', a copy of the sign bit' : ''}.`;
  })();

  return (
    <FigureFrame
      title="Where every immediate bit comes from"
      kind="interactive"
      hint="Pick an instruction, point at a bit to trace it, and click instruction bits to flip them. Flip bit 31 and watch the top of the immediate follow."
      caption="imm_gen only rewires bits: no arithmetic. The top bits are copies of bit 31 (sign extension), branch and jump offsets get a free 0 at the bottom because they are always even, and the pieces must add up to exactly 32 bits."
      description={`${p.asm} is ${fmt}-type. Word 0x${hex(word, 8)}${edited ? ' (edited)' : ''}. Fields from bit 31: ${WORD_FIELDS[fmt].map(([n, hi, lo]) => `${n} ${hi === lo ? hi : `${hi}:${lo}`}`).join(', ')}. imm_gen concatenation widths: ${sumText}. Immediate = ${imm} (0x${hex(imm, 8)}).`}
      controls={
        <>
          <Segmented
            label="Instruction"
            value={pick}
            options={PICKS.map((q, i) => ({ value: i, label: `${formatOf(q.word)}: ${q.asm.split(',')[0]}` }))}
            onChange={(i) => {
              setPick(i);
              setWord(PICKS[i].word);
              setHot(null);
            }}
          />
          <Readout label="Immediate" value={`${imm} (0x${hex(imm, 8)})`} />
          <Readout label="Widths" value={sumText} />
          <Button onClick={() => setWord(p.word)} disabled={!edited}>
            Undo flips
          </Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Instruction bits wired to immediate bits" onMouseLeave={() => setHot(null)}>
          <text x={pad} y={14} fontSize={fs + 0.5} fontWeight="800" fill={ui.ink}>
            {edited ? 'edited word' : p.asm}
            <tspan fontWeight="400" fill={ui.ink2} fontFamily={MONO}>{`  0x${hex(word, 8)}  (${fmt}-type)`}</tspan>
          </text>
          {/* field brackets above the instruction */}
          {WORD_FIELDS[fmt].map(([name, hi, lo]) => {
            const x0 = xb(hi) + 1;
            const x1 = xb(lo) + cw - 1;
            const c = fieldColour(name);
            const short = name.replace('imm', '');
            const label = x1 - x0 > name.length * fs * 0.58 ? name : x1 - x0 > short.length * fs * 0.55 ? short : '';
            return (
              <g key={name}>
                <line x1={x0} x2={x1} y1={yInst - 6} y2={yInst - 6} stroke={c} strokeWidth="2.5" />
                {label && (
                  <text x={(x0 + x1) / 2} y={yInst - 10} textAnchor="middle" fontSize={fs - 1} fill={c} fontWeight="700" fontFamily={MONO}>
                    {label}
                  </text>
                )}
              </g>
            );
          })}
          {/* wires */}
          {src.map((s, i) => {
            if (s.zero) return null;
            const c = fieldColour(fieldOf[s.src].name);
            const on = lineHot(i);
            return (
              <line
                key={i}
                x1={xc(s.src)}
                y1={yInst + bh}
                x2={xc(i)}
                y2={yImm}
                stroke={c}
                strokeWidth={on ? 2.4 : s.sign ? 0.8 : 1.3}
                opacity={hot ? (on ? 1 : 0.15) : s.sign ? 0.4 : 0.8}
              />
            );
          })}
          {/* instruction bits */}
          {Array.from({ length: 32 }, (_, k) => 31 - k).map((b) => {
            const f = fieldOf[b];
            const c = fieldColour(f.name);
            const locked = b <= 6;
            const changed = ((word ^ p.word) >>> b) & 1;
            return (
              <g
                key={b}
                role={locked ? undefined : 'button'}
                tabIndex={locked ? undefined : 0}
                aria-label={locked ? undefined : `Instruction bit ${b} (${f.name}) is ${instBit(b)}. Press to flip.`}
                style={{ cursor: locked ? 'default' : 'pointer' }}
                onMouseEnter={() => setHot({ row: 'inst', bit: b })}
                onFocus={() => setHot({ row: 'inst', bit: b })}
                onClick={locked ? undefined : () => flip(b)}
                onKeyDown={(e) => {
                  if (!locked && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    flip(b);
                  }
                }}
              >
                <rect x={xb(b) + 0.5} y={yInst} width={cw - 1} height={bh} rx="2" fill={tint(c, isHot('inst', b) ? 0.45 : 0.18)} stroke={changed ? ui.bad : c} strokeWidth={changed ? 2 : 0.8} />
                <text x={xc(b)} y={yInst + bh / 2 + fs * 0.36} textAnchor="middle" fontSize={fs} fontFamily={MONO} fontWeight="700" fill={ui.ink}>
                  {instBit(b)}
                </text>
              </g>
            );
          })}
          {[31, 24, 20, 15, 12, 7, 0].map((b) => (
            <text key={b} x={xc(b)} y={yInst + bh + (narrow ? 9 : 11)} textAnchor="middle" fontSize={fs - 2.5} fill={ui.ink2} fontFamily={MONO}>
              {b}
            </text>
          ))}
          {/* immediate bits */}
          <text x={pad} y={yImm - 6} fontSize={fs - 1} fill={ui.ink2}>
            imm (32 bits)
          </text>
          {Array.from({ length: 32 }, (_, k) => 31 - k).map((b) => {
            const s = src[b];
            const c = s.zero ? ui.ink2 : fieldColour(fieldOf[s.src].name);
            return (
              <g key={b} onMouseEnter={() => setHot({ row: 'imm', bit: b })}>
                <rect x={xb(b) + 0.5} y={yImm} width={cw - 1} height={bh} rx="2" fill={s.zero ? '#ece2cf' : tint(c, isHot('imm', b) ? 0.45 : s.sign ? 0.1 : 0.18)} stroke={c} strokeWidth="0.8" strokeDasharray={s.sign ? '2 2' : undefined} />
                <text x={xc(b)} y={yImm + bh / 2 + fs * 0.36} textAnchor="middle" fontSize={fs} fontFamily={MONO} fontWeight="700" fill={s.zero ? ui.ink2 : ui.ink}>
                  {immBit(b)}
                </text>
              </g>
            );
          })}
          {/* the concatenation's pieces and their widths */}
          {pieces.map((q) => {
            const x0 = xb(q.hi) + 1;
            const x1 = xb(q.lo) + cw - 1;
            const lbl = q.pc.zero ? `${q.w}×0` : q.pc.copies ? `${q.w} × bit 31` : q.pc.from[0] === q.pc.from[1] ? `[${q.pc.from[0]}]` : `[${q.pc.from[0]}:${q.pc.from[1]}]`;
            const fits = x1 - x0 > lbl.length * (fs - 1.5) * 0.6;
            return (
              <g key={q.hi}>
                <path d={`M${x0},${yPieces} v5 H${x1} v-5`} fill="none" stroke={ui.ink2} strokeWidth="1.1" />
                <text x={(x0 + x1) / 2} y={yPieces + 17} textAnchor="middle" fontSize={fs - 0.5} fontWeight="800" fill={ui.ink} fontFamily={MONO}>
                  {q.w}
                </text>
                {fits && (
                  <text x={(x0 + x1) / 2} y={yPieces + 30} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2} fontFamily={MONO}>
                    {lbl}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="fk-steps__caption" aria-live="polite" style={{ margin: '4px 12px 8px', minHeight: '1.4em' }}>
        {hotText ?? 'Point at a bit to see where it goes. Opcode bits (6 to 0) stay fixed so the format does not change.'}
      </p>
    </FigureFrame>
  );
}
