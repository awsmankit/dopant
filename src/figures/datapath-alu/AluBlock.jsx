import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useWidth } from '../logic/circuitHooks.js';
import { Arrows, DpStyle, ScrollOnPhone } from './dpParts.jsx';
import { COMB_FILL, CTRL, HOT, IDLE, act } from './dpTheme.js';
import { ALU_OPS, alu, aluOpBits, hex32, signed, u32, usesAdder, usesSubtract } from './datapathModel.js';

// Aha: one adder does add, subtract and both comparisons. Subtract inverts B and sets carry-in to 1;
// the carry out C answers unsigned questions, the overflow V (with the sign N) answers signed ones,
// and the two can disagree for the same bits.

const VALUES = [
  { v: 0, label: '0' },
  { v: 1, label: '1' },
  { v: 5, label: '5' },
  { v: 9, label: '9' },
  { v: 0xffffffff, label: '−1' },
  { v: 0x7fffffff, label: '0x7FFFFFFF' },
  { v: 0x80000000, label: '0x80000000' },
];
const PRESETS = [
  { name: '0x7FFFFFFF − (−1)', a: 0x7fffffff, b: 0xffffffff, op: 0b1000 },
  { name: '0x7FFFFFFF + 1', a: 0x7fffffff, b: 1, op: 0b0000 },
  { name: '−1 + 1', a: 0xffffffff, b: 1, op: 0b0000 },
  { name: 'slt 5, 9', a: 5, b: 9, op: 0b0010 },
];
// Result-mux inputs, grouped under the block that makes them.
const SLOTS = [0b0000, 0b1000, 0b0010, 0b0011, 0b0111, 0b0110, 0b0100, 0b0001, 0b0101, 0b1101];
const NAME = Object.fromEntries(ALU_OPS.map((o) => [o.code, o]));

const W = 650;
const H = 450;
const busA = 128;
const busB = 142;
const BLK = { y: 166, h: 104 };
const BOX = {
  adder: { x: 20, w: 226 },
  flags: { x: 258, w: 122 },
  logic: { x: 392, w: 104 },
  shift: { x: 508, w: 122 },
};
const SLOT_SRC = { 0: 'adder', 8: 'adder', 2: 'flags', 3: 'flags', 7: 'logic', 6: 'logic', 4: 'logic', 1: 'shift', 5: 'shift', 13: 'shift' };
const MUX = { top: 300, bot: 342, x0: 20, x1: 630, bx0: 230, bx1: 420 };

function chipRow(y, current, onPick, label) {
  let x = 44;
  return (
    <g>
      <text x={14} y={y + 19} fontSize="16" fontWeight="800" fill={ui.ink}>{label}</text>
      {VALUES.map((c) => {
        const w = c.label.length > 3 ? 98 : 40;
        const cx = x;
        x += w + 7;
        const on = current === c.v;
        return (
          <g key={c.v} className="dp-click" role="radio" aria-checked={on} tabIndex={0} aria-label={`${label} = ${c.label}`} {...act(() => onPick(c.v))}>
            <rect x={cx} y={y} width={w} height={28} rx="14" fill={on ? HOT : '#fffaf0'} stroke={on ? HOT : ui.ink2} strokeWidth="1.4" />
            <rect className="dp-hover" x={cx} y={y} width={w} height={28} rx="14" fill={ui.ink} opacity="0" />
            <rect className="dp-focus" x={cx - 3} y={y - 3} width={w + 6} height={34} rx="17" fill="none" stroke={ui.ink} strokeWidth="2" />
            <text x={cx + w / 2} y={y + 18.5} textAnchor="middle" fontSize="12" fontWeight="800" fill={on ? '#fff' : ui.ink} className="fk-num">{c.label}</text>
          </g>
        );
      })}
    </g>
  );
}

const reads = (v) => `${hex32(v)}: signed ${signed(v)}, unsigned ${u32(v)}`;

export default function AluBlock() {
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const [a, setA] = useState(0x7fffffff);
  const [b, setB] = useState(0xffffffff);
  const [op, setOp] = useState(0b1000);
  const out = alu(a, b, op);
  const addOn = usesAdder(op);
  const sub = op === 0b0000 ? false : true; // the adder subtracts unless the op is ADD
  const ad = out.adder ?? alu(a, b, 0b1000).adder;
  const src = SLOT_SRC[op];
  const cmpOn = usesSubtract(op);
  const slotW = (MUX.x1 - MUX.x0) / SLOTS.length;
  const slotX = (i) => MUX.x0 + slotW * (i + 0.5);
  const blockCx = (k) => BOX[k].x + BOX[k].w / 2;
  const on = (k) => src === k || (k === 'adder' && cmpOn) || (k === 'flags' && addOn);
  const stroke = (hot) => (hot ? HOT : IDLE);
  const opInfo = NAME[op];

  return (
    <FigureFrame
      title="One adder adds, subtracts and compares"
      kind="interactive"
      hint="Click values for A and B, then click an operation on the result multiplexer at the bottom. Try the presets: same bits, different answers."
      caption="Subtracting inverts B and adds 1 through the carry-in, so A − B reuses the adder. Its carry out C answers unsigned questions (ltu = NOT C) and its overflow V, with the sign bit N, answers signed ones (lt = N XOR V)."
      description={`A = ${reads(a)}. B = ${reads(b)}. Operation ${opInfo.name} (alu_op ${aluOpBits(op)}): ${opInfo.text}. Result ${reads(out.result)}. The adder is ${sub ? 'subtracting: A + ~B + 1' : 'adding: A + B'}, giving ${hex32(ad.sum)} with carry out C = ${ad.c}, sign N = ${ad.n}, overflow V = ${ad.v}. From A − B: zero = ${out.zero}, lt = ${out.lt}, ltu = ${out.ltu}.`}
      controls={
        <>
          <Readout label={`Result (${opInfo.name})`} value={`${hex32(out.result)} = ${signed(out.result)}`} />
          <Readout label="Carry out C" value={addOn ? ad.c : '—'} />
          <Readout label="Overflow V" value={addOn ? ad.v : '—'} tone={addOn && ad.v ? 'bad' : undefined} />
          {PRESETS.map((p) => (
            <Button key={p.name} onClick={() => { setA(p.a); setB(p.b); setOp(p.op); }}>{p.name}</Button>
          ))}
        </>
      }
    >
      <div ref={wrapRef}>
        <ScrollOnPhone narrow={narrow} min={600}>
          <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="An ALU: an adder, a comparison block, logic gates, a shifter and a result multiplexer">
            <DpStyle />
            <Arrows prefix="alu" />
            <g role="radiogroup" aria-label="Value of A">{chipRow(8, a, setA, 'A')}</g>
            <g role="radiogroup" aria-label="Value of B">{chipRow(44, b, setB, 'B')}</g>
            <text x={14} y={96} fontSize="11.5" fill={ui.ink} className="fk-num">A = {reads(a)}</text>
            <text x={14} y={112} fontSize="11.5" fill={ui.ink} className="fk-num">B = {reads(b)}</text>

            {/* buses */}
            <line x1={14} x2={W - 14} y1={busA} y2={busA} stroke={ui.ink} strokeWidth="3" />
            <line x1={14} x2={W - 14} y1={busB} y2={busB} stroke={ui.ink2} strokeWidth="3" />
            <text x={W - 14} y={busA - 4} textAnchor="end" fontSize="10" fontWeight="700" fill={ui.ink}>A[31:0]</text>
            <text x={W - 14} y={busB + 13} textAnchor="end" fontSize="10" fontWeight="700" fill={ui.ink2}>B[31:0]</text>

            {/* adder block with the B inverter */}
            {(() => {
              const x = BOX.adder.x;
              const hot = on('adder');
              return (
                <g>
                  <line x1={x + 22} x2={x + 22} y1={busA} y2={BLK.y + 50} stroke={stroke(hot)} strokeWidth="2.5" markerEnd={hot ? 'url(#alu-hot)' : 'url(#alu-idle)'} />
                  <line x1={x + 170} x2={x + 170} y1={busB} y2={BLK.y - 2} stroke={stroke(hot)} strokeWidth="2.5" markerEnd={hot ? 'url(#alu-hot)' : 'url(#alu-idle)'} />
                  <rect x={x + 120} y={BLK.y} width={100} height={36} rx="6" fill={COMB_FILL} stroke={stroke(hot)} strokeWidth="1.6" />
                  <text x={x + 170} y={BLK.y + 15} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>{sub ? 'invert: ~B' : 'pass: B'}</text>
                  <text x={x + 170} y={BLK.y + 29} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>32 XOR gates</text>
                  <line x1={x + 170} x2={x + 170} y1={BLK.y + 36} y2={BLK.y + 50} stroke={stroke(hot)} strokeWidth="2.5" markerEnd={hot ? 'url(#alu-hot)' : 'url(#alu-idle)'} />
                  <rect x={x} y={BLK.y + 52} width={BOX.adder.w} height={52} rx="8" fill={COMB_FILL} stroke={stroke(hot)} strokeWidth="2" />
                  <text x={x + 10} y={BLK.y + 72} fontSize="12" fontWeight="800" fill={ui.ink}>{sub ? 'adder: A + ~B + 1' : 'adder: A + B'}</text>
                  <text x={x + 10} y={BLK.y + 92} fontSize="12" fontWeight="800" fill={hot ? HOT : ui.ink2} className="fk-num">{sub ? 'D' : 'sum'} = {hex32(ad.sum)}</text>
                  <text x={x + 66} y={BLK.y + 30} textAnchor="middle" fontSize="10" fill={CTRL} fontWeight="700">{`carry-in = ${sub ? 1 : 0}`}</text>
                  <line x1={x + 66} x2={x + 66} y1={BLK.y + 35} y2={BLK.y + 50} stroke={CTRL} strokeWidth="1.5" markerEnd="url(#alu-ctrl)" />
                  {/* flags out */}
                  <line x1={x + BOX.adder.w} x2={BOX.flags.x - 2} y1={BLK.y + 78} y2={BLK.y + 78} stroke={stroke(hot)} strokeWidth="2" markerEnd={hot ? 'url(#alu-hot)' : 'url(#alu-idle)'} />
                </g>
              );
            })()}

            {/* flags and comparisons */}
            {(() => {
              const x = BOX.flags.x;
              const hot = on('flags');
              const line = (i, text, strong, dim) => (
                <text x={x + 8} y={BLK.y + 18 + i * 15.5} fontSize="11" fontWeight={strong ? 800 : 600} fill={dim ? IDLE : strong ? HOT : ui.ink} className="fk-num">{text}</text>
              );
              return (
                <g>
                  <rect x={x} y={BLK.y} width={BOX.flags.w} height={BLK.h} rx="8" fill={COMB_FILL} stroke={stroke(hot)} strokeWidth="1.6" />
                  {line(0, `C (carry out) = ${ad.c}`, false, !addOn)}
                  {line(1, `N (sign) = ${ad.n}`, false, !addOn)}
                  {line(2, `V (overflow) = ${ad.v}`, false, !addOn)}
                  {line(3, `zero = ${out.zero}`, false, !cmpOn)}
                  {line(4, `lt = N⊕V = ${out.lt}`, op === 0b0010, !cmpOn)}
                  {line(5, `ltu = NOT C = ${out.ltu}`, op === 0b0011, !cmpOn)}
                </g>
              );
            })()}

            {/* logic and shifter */}
            {['logic', 'shift'].map((k) => {
              const { x, w } = BOX[k];
              const hot = on(k);
              return (
                <g key={k}>
                  <line x1={x + 30} x2={x + 30} y1={busA} y2={BLK.y - 2} stroke={stroke(hot)} strokeWidth="2.5" markerEnd={hot ? 'url(#alu-hot)' : 'url(#alu-idle)'} />
                  <line x1={x + w - 30} x2={x + w - 30} y1={busB} y2={BLK.y - 2} stroke={stroke(hot)} strokeWidth="2.5" markerEnd={hot ? 'url(#alu-hot)' : 'url(#alu-idle)'} />
                  <rect x={x} y={BLK.y} width={w} height={BLK.h} rx="8" fill={COMB_FILL} stroke={stroke(hot)} strokeWidth="1.6" />
                  {k === 'logic' ? (
                    <>
                      <text x={x + w / 2} y={BLK.y + 30} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>AND, OR, XOR</text>
                      <text x={x + w / 2} y={BLK.y + 50} textAnchor="middle" fontSize="10" fill={ui.ink2}>one gate per bit</text>
                      <text x={x + w / 2} y={BLK.y + 64} textAnchor="middle" fontSize="10" fill={ui.ink2}>for each operation</text>
                    </>
                  ) : (
                    <>
                      <text x={x + w / 2} y={BLK.y + 30} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>barrel shifter</text>
                      <text x={x + w / 2} y={BLK.y + 50} textAnchor="middle" fontSize="10" fill={ui.ink2}>5 stages of muxes</text>
                      <text x={x + w / 2} y={BLK.y + 64} textAnchor="middle" fontSize="10" fill={ui.ink2} className="fk-num">shift by B[4:0] = {b & 31}</text>
                    </>
                  )}
                </g>
              );
            })}

            {/* wires from blocks to the result-mux inputs */}
            {SLOTS.map((code, i) => {
              const k = SLOT_SRC[code];
              const hot = code === op;
              const sx = blockCx(k) + (k === 'flags' ? (code === 2 ? -20 : 20) : 0);
              return (
                <path key={code} d={`M${sx},${BLK.y + BLK.h} C${sx},${BLK.y + BLK.h + 18} ${slotX(i)},${MUX.top - 18} ${slotX(i)},${MUX.top}`} fill="none" stroke={hot ? HOT : IDLE} strokeWidth={hot ? 3 : 1.3} opacity={hot ? 1 : 0.8} />
              );
            })}

            {/* result multiplexer */}
            <path d={`M${MUX.x0},${MUX.top} L${MUX.x1},${MUX.top} L${MUX.bx1},${MUX.bot} L${MUX.bx0},${MUX.bot} Z`} fill={COMB_FILL} stroke={ui.ink} strokeWidth="1.8" />
            {SLOTS.map((code, i) => {
              const hot = code === op;
              const x = slotX(i) - slotW / 2 + 3;
              return (
                <g key={code} className="dp-click" role="radio" aria-checked={hot} tabIndex={0} aria-label={`Operation ${NAME[code].name}: ${NAME[code].text}`} {...act(() => setOp(code))}>
                  <rect x={x} y={MUX.top + 3} width={slotW - 6} height={20} rx="5" fill={hot ? HOT : '#fff'} stroke={hot ? HOT : '#dfc59a'} />
                  <rect className="dp-hover" x={x} y={MUX.top + 3} width={slotW - 6} height={20} rx="5" fill={ui.ink} opacity="0" />
                  <rect className="dp-focus" x={x - 2} y={MUX.top + 1} width={slotW - 2} height={24} rx="6" fill="none" stroke={ui.ink} strokeWidth="2" />
                  <text x={slotX(i)} y={MUX.top + 17} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={hot ? '#fff' : ui.ink}>{NAME[code].name}</text>
                </g>
              );
            })}
            <text x={(MUX.bx0 + MUX.bx1) / 2} y={MUX.bot - 5} textAnchor="middle" fontSize="10" fill={ui.ink2}>result multiplexer</text>
            <line x1={MUX.bx1 + 60} x2={MUX.bx1 + 6} y1={MUX.bot - 10} y2={MUX.bot - 10} stroke={CTRL} strokeWidth="1.6" markerEnd="url(#alu-ctrl)" />
            <text x={MUX.bx1 + 64} y={MUX.bot - 6} fontSize="11" fontWeight="700" fill={CTRL} className="fk-num">alu_op = {aluOpBits(op)} ({opInfo.name})</text>

            {/* result */}
            <line x1={(MUX.bx0 + MUX.bx1) / 2} x2={(MUX.bx0 + MUX.bx1) / 2} y1={MUX.bot} y2={MUX.bot + 22} stroke={HOT} strokeWidth="3.5" markerEnd="url(#alu-hot)" />
            <rect x={150} y={MUX.bot + 26} width={350} height={52} rx="8" fill="#fff" stroke={HOT} strokeWidth="2" />
            <text x={325} y={MUX.bot + 46} textAnchor="middle" fontSize="11" fill={ui.ink2}>result: {opInfo.text}</text>
            <text x={325} y={MUX.bot + 68} textAnchor="middle" fontSize="15" fontWeight="800" fill={ui.ink} className="fk-num">{hex32(out.result)} = {signed(out.result)}</text>
          </svg>
        </ScrollOnPhone>
      </div>
    </FigureFrame>
  );
}
