import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { FORMATS, IMM_RANGE, assemble, decode, encode, bits, hex32, bin, abiName, INSTR } from './riscvModel.js';
import { FIELD_COLOR, FIELD_FILL, buttonProps, useWidth, minus, MONO } from './figUtil.js';

// An instruction word the learner edits. Pick an instruction, click a field and step its value, or
// click any of the 32 bits to flip it: the fields, the hex and the decoded assembly follow.

const PICKS = ['add x3, x1, x2', 'sub x5, x6, x7', 'addi x11, x10, -1', 'lw x5, 8(x2)', 'sw x5, 12(x2)', 'beq x10, x0, 16', 'lui x5, 0x12345', 'jal x1, 2048'];
const pickLabel = (s) => s.split(' ')[0];

/** The editable values of a decoded instruction, keyed by field kind. */
function editable(d) {
  const f = d.format;
  const out = [];
  if (f === 'R' || f === 'I' || f === 'U' || f === 'J') out.push('rd');
  if (f !== 'U' && f !== 'J') out.push('rs1');
  if (f === 'R' || f === 'S' || f === 'B') out.push('rs2');
  if (f !== 'R') out.push('imm');
  return out;
}

function valueOf(d, key) {
  if (key === 'imm') return d.format === 'U' ? bits(d.word, 31, 12) : d.imm;
  return d[key];
}

function rangeOf(d, key) {
  if (key !== 'imm') return { min: 0, max: 31, step: 1 };
  if (INSTR[d.mnemonic]?.shift) return { min: 0, max: 31, step: 1 };
  return IMM_RANGE[d.format];
}

export default function Encoder() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [word, setWord] = useState(() => assemble('sw x5, 12(x2)'));
  const [key, setKey] = useState('imm');
  const [typed, setTyped] = useState('');
  const d = decode(word);
  const keys = d.valid ? editable(d) : [];
  const active = keys.includes(key) ? key : keys[0];
  const fields = d.format ? FORMATS[d.format] : null;

  const change = (k, v) => {
    const r = rangeOf(d, k);
    const nv = Math.max(r.min, Math.min(r.max, v));
    const cur = { rd: d.rd, rs1: d.rs1, rs2: d.rs2, imm: valueOf(d, 'imm') ?? 0 };
    setWord(encode(d.mnemonic, { ...cur, [k]: nv }));
  };
  const nudge = (dir, big) => {
    if (!active) return;
    const r = rangeOf(d, active);
    const stepSize = r.step * (big ? (active === 'imm' ? 64 : 4) : 1);
    change(active, valueOf(d, active) + dir * stepSize);
  };
  const flip = (b) => setWord((w) => (w ^ (1 << b)) >>> 0);

  // Layout
  const W = narrow ? 380 : 760;
  const LX = 6;
  const bw = (W - 2 * LX) / 32;
  const yField = 8;
  const yBits = 62;
  const bh = narrow ? 30 : 34;
  const yHex = yBits + bh + 20;
  const H = yHex + 12;
  const bx = (b) => LX + (31 - b) * bw;
  const kindAt = (b) => fields?.find((f) => b <= f.hi && b >= f.lo)?.kind ?? 'opcode';

  const val = active ? valueOf(d, active) : null;
  const valText = active === 'imm'
    ? d.format === 'U' ? `0x${val.toString(16)} (adds 0x${val.toString(16)} × 4096)` : minus(val)
    : `x${val} (${abiName(val)})`;

  return (
    <FigureFrame
      title="Encode and decode an instruction"
      kind="interactive"
      hint="Click a field box (rd, rs1, imm …) and press + or −, or click any bit to flip it. Watch the hex and the assembly change."
      caption="An instruction is just a 32-bit number. Each field is a register number or part of a constant, written in binary at a fixed place. Four bits make one hex digit, so the hex is the same 32 bits written shorter."
      description={`The 32 bits of ${hex32(word)}: ${bin(word, 32)}. ${d.valid ? `It decodes as ${d.asm} (${d.asmAbi}), format ${d.format}.` : `It is not an instruction this model decodes; its opcode cell is ${d.cell.name}.`} Selected field: ${active ?? 'none'}${active ? ` = ${valText}` : ''}.`}
      controls={
        <>
          <Segmented
            label="Start from"
            value={PICKS.find((p) => assemble(p) === word) ?? null}
            onChange={(p) => setWord(assemble(p))}
            options={PICKS.map((p) => ({ value: p, label: pickLabel(p) }))}
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const t = typed.trim().replace(/^0x/i, '');
              if (/^[0-9a-f]{1,8}$/i.test(t)) setWord(parseInt(t, 16) >>> 0);
            }}
            style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}
          >
            <label htmlFor="riscv-enc-hex" style={{ fontSize: '0.9rem' }}>Decode a hex word</label>
            <input
              id="riscv-enc-hex" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="0x00112623"
              className="fk-num" style={{ width: '9.5em', padding: '4px 6px', borderRadius: 6, border: `1.5px solid ${ui.ink2}` }}
            />
            <Button type="submit">Decode</Button>
          </form>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The fields and the 32 bits of the instruction">
        {fields?.map((f) => {
          const x = bx(f.hi);
          const w = (f.hi - f.lo + 1) * bw;
          const k = f.kind;
          const isKey = keys.includes(k);
          const on = k === active;
          const v = k === 'imm' ? null : k === 'opcode' ? bin(d.opcode, 7) : k === 'funct' ? bin(bits(word, f.hi, f.lo), f.hi - f.lo + 1) : `x${d[k]}`;
          const split = d.format === 'S' || d.format === 'B';
          const imm = k !== 'imm' ? null : d.format === 'U' ? `0x${bits(word, 31, 12).toString(16)}` : split ? bin(bits(word, f.hi, f.lo), f.hi - f.lo + 1) : String(d.imm ?? '');
          const label = narrow && w < 50 ? f.name.replace('funct', 'f') : f.name;
          const content = (
            <>
              <rect x={x + 1} y={yField} width={w - 2} height={44} rx="5" fill={on ? FIELD_COLOR[k] : FIELD_FILL[k]} stroke={on ? ui.ink : FIELD_COLOR[k]} strokeWidth={on ? 2 : 1.3} />
              <text x={x + w / 2} y={yField + 15} textAnchor="middle" fontSize={narrow ? 9.5 : 10.5} fill={on ? '#fff' : ui.ink2}>{label}</text>
              <text x={x + w / 2} y={yField + 35} textAnchor="middle" fontSize={narrow ? 11.5 : 14} fontWeight="800" fontFamily={MONO} fill={on ? '#fff' : ui.ink}>
                {minus(imm ?? v)}
              </text>
            </>
          );
          return isKey ? (
            <g key={f.name + f.lo} {...buttonProps(() => setKey(k), `Edit ${f.name}`, on)}>{content}</g>
          ) : (
            <g key={f.name + f.lo}>{content}</g>
          );
        })}
        {!fields && (
          <text x={W / 2} y={yField + 30} textAnchor="middle" fontSize="14" fill={ui.bad} fontWeight="700">
            opcode {bin(d.opcode, 7)}: {d.cell.custom ? `${d.cell.name}, free for custom instructions` : `${d.cell.name}, not decoded here`}
          </text>
        )}
        {Array.from({ length: 32 }, (_, j) => {
          const b = 31 - j;
          const k = kindAt(b);
          const one = bits(word, b, b) === 1;
          const lit = k === active || (active === 'imm' && k === 'imm');
          return (
            <g key={b} {...buttonProps(() => flip(b), `Bit ${b} is ${one ? 1 : 0}; click to flip`, one)}>
              <rect
                x={bx(b) + 0.5} y={yBits} width={bw - 1} height={bh} rx="2"
                fill={one ? FIELD_COLOR[k] : '#fffaf0'}
                stroke={lit ? ui.ink : FIELD_COLOR[k]} strokeWidth={lit ? 1.6 : 0.8}
              />
              <text x={bx(b) + bw / 2} y={yBits + bh / 2 + 5} textAnchor="middle" fontSize={narrow ? 12 : 14} fontFamily={MONO} fontWeight="700" fill={one ? '#fff' : ui.ink2}>{one ? 1 : 0}</text>
            </g>
          );
        })}
        {Array.from({ length: 8 }, (_, n) => {
          const hi = 31 - 4 * n;
          const x0 = bx(hi);
          return (
            <g key={n}>
              <path d={`M${x0 + 2} ${yBits + bh + 4} v4 h${4 * bw - 4} v-4`} fill="none" stroke={ui.ink2} strokeWidth="1" />
              <text x={x0 + 2 * bw} y={yHex + 4} textAnchor="middle" fontSize={narrow ? 13 : 15} fontWeight="800" fontFamily={MONO} fill={ui.ink}>
                {bits(word, hi, hi - 3).toString(16)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': d.valid ? ui.accent : ui.bad }}>
        <p className="fk-panel__title fk-num" style={{ fontSize: '1.1rem' }}>
          {hex32(word)} = {d.valid ? minus(d.asm) : 'not an instruction this model decodes'}
        </p>
        {d.valid && <p className="fk-panel__meta">With software names: <span className="fk-num">{minus(d.asmAbi)}</span>. Format {d.format}{d.ext === 'M' ? ', from the M extension' : ''}.</p>}
        {active && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            <Button onClick={() => nudge(-1, false)} aria-label={`Decrease ${active}`}>−</Button>
            <Button onClick={() => nudge(1, false)} aria-label={`Increase ${active}`}>+</Button>
            <Button onClick={() => nudge(1, true)} aria-label={`Increase ${active} by a big step`}>+ big step</Button>
            <span><strong>{active}</strong> = <span className="fk-num">{valText}</span></span>
          </div>
        )}
        {active === 'imm' && (d.format === 'B' || d.format === 'J') && (
          <p className="fk-panel__meta">Branch and jump offsets count bytes and are always even, so they step by 2 and bit 0 is never stored.</p>
        )}
      </div>
    </FigureFrame>
  );
}
