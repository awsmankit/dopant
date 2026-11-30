import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { decodeData, hex } from './cpuModel.js';
import { MONO, useWidth } from './cpuStyle.js';
import { Leds } from './Leds.jsx';

// The soc's data memory map: a 32-bit address whose bits the learner flips, and where a store to it lands.
// Only bit 31 and bits 7:2 are decoded (decodeData in cpuModel.js, tested), so addresses repeat.

const PRESETS = [
  { value: 0x00000000, label: '0x00000000 (sw x1, 0(x0))' },
  { value: 0x80000000, label: '0x80000000 (sw x1, 0(x4))' },
  { value: 0x00000100, label: '0x00000100' },
  { value: 0x80001234, label: '0x80001234' },
];

const roleOf = (b) => (b === 31 ? 'sel' : b <= 7 && b >= 2 ? 'word' : b <= 1 ? 'byte' : 'ignored');
const ROLE = {
  sel: { fill: '#fde3cc', stroke: ui.accent, text: 'RAM or I/O' },
  word: { fill: '#dfe7f6', stroke: ui.blue, text: 'RAM word' },
  byte: { fill: '#efe6d6', stroke: ui.ink2, text: 'byte' },
  ignored: { fill: '#f3ece0', stroke: '#cdbfa8', text: 'ignored' },
};

export default function MemoryMap() {
  const [wrapRef, width] = useWidth(760);
  const narrow = width < 600;
  const [addr, setAddr] = useState(0x80000000);
  const d = decodeData(addr);
  const flip = (b) => setAddr((a) => (a ^ (1 << b)) >>> 0);

  const W = narrow ? 360 : 760;
  const pad = narrow ? 8 : 20;
  const cw = (W - 2 * pad) / 32;
  const xb = (b) => pad + (31 - b) * cw;
  const fs = narrow ? 10 : 12;
  const yBits = 44;
  const bh = narrow ? 24 : 28;
  const yMap = yBits + bh + (narrow ? 44 : 50);
  const cell = narrow ? 19 : 24;
  const ramX = narrow ? 12 : 60;
  const ramY = yMap + 22;
  const ledX = narrow ? 196 : 440;
  const ledY = narrow ? yMap + 22 : yMap + 22;
  const ledW = narrow ? 156 : 240;
  const H = ramY + 8 * cell + (narrow ? 28 : 46);

  const target = d.io ? [ledX + ledW / 2, ledY] : [ramX + (d.word % 8) * cell + cell / 2, ramY + Math.floor(d.word / 8) * cell];
  const from = d.io ? [xb(31) + cw / 2, yBits + bh] : [(xb(7) + xb(2) + cw) / 2, yBits + bh];
  const aliases = d.io ? 'any address 0x80000000 to 0xffffffff' : [0, 1, 2].map((k) => `0x${hex(d.word * 4 + k * 0x100, 3)}`).join(', ') + ' … (every 0x100)';

  return (
    <FigureFrame
      title="Where a store lands"
      kind="interactive"
      hint="Click the address bits to flip them, starting with bit 31, or pick an address below. Watch which RAM word or LED register the store reaches."
      caption="The soc looks at only seven address bits. Bit 31 chooses RAM or the LED register, bits 7:2 choose one of 64 RAM words, and every other bit is ignored, so many addresses reach the same place."
      description={`Address 0x${hex(addr, 8)}. Bit 31 is ${d.io}, so a store goes to ${d.io ? 'the LED register' : `RAM word ${d.word} (bits 7:2 = ${d.word.toString(2).padStart(6, '0')})`}. The same place is reached by ${aliases}. The instruction ROM is on a separate bus and is not part of this map.`}
      controls={
        <>
          <Segmented label="Try an address" value={addr} options={PRESETS} onChange={setAddr} />
          <Readout label="Address" value={`0x${hex(addr, 8)}`} />
          <Readout label="A store goes to" value={d.io ? 'LED register' : `RAM word ${d.word}`} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Data address bits and the memory map">
          <text x={pad} y={14} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>
            dmem_addr = <tspan fontFamily={MONO}>0x{hex(addr, 8)}</tspan>
          </text>
          {/* bands above the bits */}
          {[
            ['sel', 31, 31],
            ['ignored', 30, 8],
            ['word', 7, 2],
            ['byte', 1, 0],
          ].map(([role, hi, lo]) => {
            const x0 = xb(hi) + 1;
            const x1 = xb(lo) + cw - 1;
            const r = ROLE[role];
            const txt = role === 'sel' ? (narrow ? '31' : 'bit 31') : role === 'byte' && narrow ? '' : r.text;
            return (
              <g key={role}>
                <line x1={x0} x2={x1} y1={yBits - 6} y2={yBits - 6} stroke={r.stroke} strokeWidth="2.5" />
                <text x={role === 'sel' ? x0 : (x0 + x1) / 2} y={yBits - 11} textAnchor={role === 'sel' ? 'start' : 'middle'} fontSize={fs - 1} fill={role === 'ignored' ? ui.ink2 : r.stroke} fontWeight="700">
                  {txt}
                </text>
              </g>
            );
          })}
          {Array.from({ length: 32 }, (_, k) => 31 - k).map((b) => {
            const r = ROLE[roleOf(b)];
            const v = (addr >>> b) & 1;
            return (
              <g
                key={b}
                role="button"
                tabIndex={0}
                aria-label={`Address bit ${b} (${r.text}) is ${v}. Press to flip.`}
                style={{ cursor: 'pointer' }}
                onClick={() => flip(b)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    flip(b);
                  }
                }}
              >
                <rect x={xb(b) + 0.5} y={yBits} width={cw - 1} height={bh} rx="2" fill={r.fill} stroke={r.stroke} strokeWidth={roleOf(b) === 'ignored' ? 0.8 : 1.4} />
                <text x={xb(b) + cw / 2} y={yBits + bh / 2 + fs * 0.38} textAnchor="middle" fontSize={fs + 0.5} fontWeight="700" fontFamily={MONO} fill={roleOf(b) === 'ignored' ? '#a8987f' : ui.ink}>
                  {v}
                </text>
              </g>
            );
          })}
          {[31, 24, 16, 8, 7, 2, 0].map((b) => (
            <text key={b} x={xb(b) + cw / 2} y={yBits + bh + 10} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2} fontFamily={MONO}>
              {b}
            </text>
          ))}

          {/* the route from the decoded bits to the target */}
          <path d={`M${from[0]},${from[1] + 12} C${from[0]},${(from[1] + target[1]) / 2} ${target[0]},${(from[1] + target[1]) / 2 - 10} ${target[0]},${target[1] - 4}`} fill="none" stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
          <path d={`M${target[0]},${target[1] - 2} l-5,-8 h10 z`} fill={ui.accent} />

          {/* RAM */}
          <text x={ramX} y={yMap + 12} fontSize={fs} fontWeight="800" fill={d.io ? ui.ink2 : ui.ink}>
            data RAM, 64 words <tspan fontWeight="400" fill={ui.ink2}>(bit 31 = 0)</tspan>
          </text>
          {Array.from({ length: 64 }, (_, w) => {
            const x = ramX + (w % 8) * cell;
            const y = ramY + Math.floor(w / 8) * cell;
            const on = !d.io && d.word === w;
            return (
              <g key={w}>
                <rect x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} rx="2" fill={on ? ui.accent : '#fffaf0'} stroke={on ? '#a8410f' : '#d6c4a6'} />
                <text x={x + cell / 2} y={y + cell / 2 + 3.5} textAnchor="middle" fontSize={fs - 3} fill={on ? '#fff' : '#a8987f'} fontFamily={MONO}>
                  {w}
                </text>
              </g>
            );
          })}

          {/* LED register */}
          <g>
            <rect x={ledX} y={ledY} width={ledW} height={narrow ? 74 : 80} rx="8" fill={d.io ? '#fde3cc' : '#fffaf0'} stroke={d.io ? ui.accent : ui.ink2} strokeWidth={d.io ? 2.4 : 1.2} />
            <text x={ledX + 10} y={ledY + 18} fontSize={fs} fontWeight="800" fill={d.io ? '#a8410f' : ui.ink}>
              LED register, 8 bits
            </text>
            <text x={ledX + 10} y={ledY + 32} fontSize={fs - 1.5} fill={ui.ink2}>
              bit 31 = 1: the rest is ignored
            </text>
            <Leds x={ledX + (ledW - 7 * (narrow ? 17 : 22)) / 2} y={ledY + (narrow ? 52 : 56)} value={d.io ? 0x37 : 0} r={narrow ? 6 : 7} gap={narrow ? 17 : 22} label={false} />
          </g>
          <text x={ledX} y={ledY + (narrow ? 92 : 100)} fontSize={fs - 1.5} fill={ui.ink2}>
            {d.io ? 'sw x1 here shows 55 = 0x37 = 0011 0111' : 'Not selected: bit 31 is 0'}
          </text>

          {/* ROM note */}
          <g>
            <rect x={ledX} y={ledY + (narrow ? 104 : 116)} width={ledW} height={narrow ? 44 : 46} rx="8" fill="none" stroke={ui.ink2} strokeDasharray="4 3" />
            <text x={ledX + 10} y={ledY + (narrow ? 121 : 134)} fontSize={fs - 1} fill={ui.ink}>
              Instruction ROM: its own bus,
            </text>
            <text x={ledX + 10} y={ledY + (narrow ? 137 : 151)} fontSize={fs - 1} fill={ui.ink2}>
              imem_addr[9:2], not in this map
            </text>
          </g>
          <text x={ramX} y={ramY + 8 * cell + 16} fontSize={fs - 0.5} fill={ui.ink}>
            Same place: <tspan fontFamily={MONO}>{aliases}</tspan>
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}
