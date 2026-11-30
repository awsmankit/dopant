import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { FORMATS, FORMAT_ORDER, FORMAT_USE, FIELD_INFO, assemble, decode, bits, hex32 } from './riscvModel.js';
import { FIELD_COLOR, FIELD_FILL, FIELD_LABEL, buttonProps, useWidth, minus, MONO } from './figUtil.js';
import { Legend } from './parts.jsx';

// The six RV32I formats as 32-bit bars. Click a bar to fill it with a real instruction's bits; click a
// field to light up that kind of field in every format. rd, rs1, rs2 and opcode never move.

const EXAMPLE = {
  R: 'add x3, x1, x2',
  I: 'addi x11, x10, -1',
  S: 'sw x5, 12(x2)',
  B: 'beq x10, x0, 16',
  U: 'lui x5, 0x12345',
  J: 'jal x1, 2048',
};
const SHORT = { funct7: 'f7', funct3: 'f3', opcode: 'op' };

export default function FormatChart() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [fmt, setFmt] = useState('S');
  const [kind, setKind] = useState('rd');

  const W = narrow ? 420 : 760;
  const LX = narrow ? 30 : 44;
  const bw = (W - LX - 8) / 32;
  const top = 30;
  const rowH = narrow ? 44 : 46;
  const H = top + FORMAT_ORDER.length * rowH + 8;
  const bx = (b) => LX + (31 - b) * bw; // left edge of bit b
  const word = assemble(EXAMPLE[fmt]);
  const d = decode(word);
  const guides = [31.5, 24.5, 19.5, 14.5, 11.5, 6.5].map((b) => LX + (31 - b) * bw + bw / 2);

  return (
    <FigureFrame
      title="Six formats, same register places"
      kind="interactive"
      hint="Click a format’s bar to fill it with a real instruction. Click a field (rd, rs1, imm …) to light it up in every format."
      caption="Every instruction is 32 bits. The opcode is always the low 7 bits, and rd, rs1 and rs2 sit in the same columns in every format that has them, so the hardware can fetch the registers before it knows the format. Only the immediate bits move."
      description={`Six 32-bit bars, R, I, S, B, U and J, split into fields. Selected format ${fmt} (${FORMAT_USE[fmt]}), filled with ${EXAMPLE[fmt]} = ${hex32(word)}. Highlighted field kind: ${FIELD_LABEL[kind]}. ${FIELD_INFO[kind]}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The six instruction formats">
        {[31, 25, 20, 15, 12, 7, 0].map((b) => (
          <text key={b} x={bx(b) + bw / 2} y={top - 10} fontSize={narrow ? 11 : 11.5} textAnchor="middle" fill={ui.ink2} fontFamily={MONO}>{b}</text>
        ))}
        {[24, 19, 14, 11, 6].map((b) => (
          <text key={b} x={bx(b) + bw / 2} y={top - 10} fontSize={narrow ? 11 : 11.5} textAnchor="middle" fill={ui.ink2} fontFamily={MONO} opacity="0.6">{b}</text>
        ))}
        {guides.map((x) => (
          <line key={x} x1={x} x2={x} y1={top - 4} y2={H - 4} stroke={ui.ink2} strokeDasharray="2 4" strokeWidth="1" opacity="0.5" />
        ))}
        {FORMAT_ORDER.map((f, i) => {
          const y = top + i * rowH;
          const on = f === fmt;
          return (
            <g key={f}>
              <g {...buttonProps(() => setFmt(f), `${f} format: ${FORMAT_USE[f]}`, on)}>
                <rect x="2" y={y + 4} width={LX - 8} height={rowH - 10} rx="5" fill={on ? ui.accent : ui.paper} stroke={ui.ink} strokeWidth="1.2" />
                <text x={(LX - 6) / 2 + 2} y={y + rowH / 2 + 5} textAnchor="middle" fontSize="16" fontWeight="800" fill={on ? '#fff' : ui.ink}>{f}</text>
              </g>
              {FORMATS[f].map((fl) => {
                const x = bx(fl.hi);
                const w = (fl.hi - fl.lo + 1) * bw;
                const lit = fl.kind === kind;
                const label = narrow && w < 44 ? SHORT[fl.name] ?? fl.name : fl.name;
                return (
                  <g key={fl.name + fl.lo} {...buttonProps(() => { setKind(fl.kind); setFmt(f); }, `${f} format, field ${fl.name}, bits ${fl.hi} to ${fl.lo}`, lit && on)}>
                    <rect
                      x={x} y={y + 4} width={w} height={rowH - 10}
                      fill={lit ? FIELD_COLOR[fl.kind] : FIELD_FILL[fl.kind]}
                      stroke={on ? ui.ink : '#a88d6c'} strokeWidth={on ? 1.6 : 1}
                      opacity={on || lit ? 1 : 0.7}
                    />
                    {on ? (
                      <>
                        {Array.from({ length: fl.hi - fl.lo + 1 }, (_, j) => {
                          const b = fl.hi - j;
                          return (
                            <text key={b} x={bx(b) + bw / 2} y={y + rowH / 2 + 7} textAnchor="middle" fontSize={narrow ? 11 : 13} fontFamily={MONO} fontWeight="700" fill={lit ? '#fff' : ui.ink}>
                              {bits(word, b, b)}
                            </text>
                          );
                        })}
                        <text x={x + w / 2} y={y + 14} textAnchor="middle" fontSize={narrow ? 8.5 : 9.5} fill={lit ? '#fff' : ui.ink2}>{label}</text>
                      </>
                    ) : (
                      <text x={x + w / 2} y={y + rowH / 2 + 3} textAnchor="middle" fontSize={narrow ? 9.5 : 12} fontWeight="600" fill={lit ? '#fff' : ui.ink}>{label}</text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      <Legend items={Object.keys(FIELD_COLOR).map((k2) => ({ label: FIELD_LABEL[k2], fill: FIELD_FILL[k2], stroke: FIELD_COLOR[k2] }))} />
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">
          {fmt} format: <span className="fk-num">{minus(EXAMPLE[fmt])}</span> = <span className="fk-num">{hex32(word)}</span>
        </p>
        <p>Used for {FORMAT_USE[fmt]}.{d.imm !== null && fmt !== 'R' ? ` Its immediate here is ${minus(fmt === 'U' ? `0x${bits(word, 31, 12).toString(16)} × 4096` : d.imm)}.` : ''}</p>
        <p className="fk-panel__meta">
          <strong>{FIELD_LABEL[kind]}:</strong> {FIELD_INFO[kind]}
          {!FORMATS[fmt].some((f) => f.kind === kind) && ` The ${fmt} format has no ${kind === 'funct' ? 'funct field' : kind}; ${kind === 'rd' ? 'a store or branch writes no register, so those bits hold immediate bits instead' : 'those bits hold other fields'}.`}
        </p>
      </div>
    </FigureFrame>
  );
}
