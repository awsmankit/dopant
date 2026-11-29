import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { HEX_DIGITS, bitsToValue, placeValue, singleBit, toBin8, toHex2, valueToBits } from './programModel.js';

// Eight switches make one byte. Flip them and read the same number in decimal, hex and binary. With
// one switch on, the value is 1 << n. Bit 5 is wired to a lamp, as bit 5 of PORTB drives pin 13.

const LAMP_BIT = 5;

export default function ByteSwitches() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 500;
  const [bits, setBits] = useState(() => valueToBits(1 << LAMP_BIT));
  const v = bitsToValue(bits);
  const one = singleBit(v);

  const flip = (i) => setBits((b) => b.map((x, j) => (j === i ? 1 - x : x)));

  const step = narrow ? 44 : 64;
  const M = narrow ? 14 : 24;
  const W = M * 2 + step * 8;
  const fs = narrow ? 15 : 14;
  const sw = narrow ? 30 : 36;
  const top = 74;
  const H = 236;
  const cx = (i) => M + step * i + step / 2;
  const lampOn = bits[7 - LAMP_BIT] === 1;

  return (
    <FigureFrame
      title="A byte is a row of eight switches"
      kind="interactive"
      hint="Click the switches to flip them. Try to make 255, then 0x20, then 1 << 3."
      caption="Each switch is worth double the one on its right. Add up the switches that are on to get the number. Four switches make one hex digit, so a byte is always two hex digits. 1 << 5 is the byte with only switch 5 on: 32, or 0x20."
      description={`Switches from bit 7 to bit 0: ${bits.join(' ')}. Decimal ${v}, hex ${toHex2(v)}, binary ${toBin8(v)}.${one !== null ? ` Only bit ${one} is on, so this is 1 << ${one}.` : ''} The pin 13 lamp on bit 5 is ${lampOn ? 'on' : 'off'}.`}
      controls={
        <>
          <Button onClick={() => setBits(valueToBits(0))}>All off</Button>
          <Button onClick={() => setBits(valueToBits(255))}>All on</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Eight switches, bit 7 on the left to bit 0 on the right" style={{ userSelect: 'none' }}>
        {/* lamp on bit 5 */}
        <g>
          {lampOn && <circle cx={cx(7 - LAMP_BIT)} cy={20} r={17} fill={signal.high} opacity="0.3" />}
          <circle cx={cx(7 - LAMP_BIT)} cy={20} r={10} fill={lampOn ? '#e0322b' : '#e9d3b4'} stroke={ui.ink} strokeWidth="1.8" />
          <line x1={cx(7 - LAMP_BIT)} x2={cx(7 - LAMP_BIT)} y1={30} y2={top - 22} stroke={ui.ink2} strokeDasharray="3 3" />
          <text x={cx(7 - LAMP_BIT) + 18} y={18} fontSize={fs - 1} fill={ui.ink}>PORTB bit 5</text>
          <text x={cx(7 - LAMP_BIT) + 18} y={34} fontSize={fs - 1} fill={ui.ink2}>= pin 13 on an Uno</text>
        </g>
        {bits.map((b, i) => {
          const n = 7 - i;
          const x = cx(i);
          const on = b === 1;
          return (
            <g
              key={n}
              role="switch"
              tabIndex={0}
              aria-checked={on}
              aria-label={`Bit ${n}, worth ${placeValue(n)}`}
              onClick={() => flip(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  flip(i);
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect x={x - step / 2 + 2} y={top - 20} width={step - 4} height={136} fill="transparent" />
              <text x={x} y={top - 6} fontSize={fs} textAnchor="middle" fontWeight="700" fill={on ? ui.accent : ui.ink2}>{placeValue(n)}</text>
              <rect x={x - sw / 2} y={top} width={sw} height={64} rx={sw / 2} fill={on ? ui.accent : '#e9d3b4'} stroke={ui.ink} strokeWidth="1.8" style={{ transition: 'fill 150ms' }} />
              <circle cx={x} cy={on ? top + sw / 2 : top + 64 - sw / 2} r={sw / 2 - 4} fill="#fff" stroke={ui.ink} strokeWidth="1.2" style={{ transition: 'cy 150ms' }} />
              <text x={x} y={top + 88} fontSize={fs + 4} textAnchor="middle" fontWeight="800" fill={ui.ink} style={{ fontFamily: 'var(--mono)' }}>{b}</text>
              <text x={x} y={top + 106} fontSize={fs - 2} textAnchor="middle" fill={ui.ink2}>bit {n}</text>
            </g>
          );
        })}
        {/* two groups of four: one hex digit each */}
        {[0, 1].map((g) => {
          const x0 = cx(g * 4) - step / 2 + 6;
          const x1 = cx(g * 4 + 3) + step / 2 - 6;
          const nib = (v >> (g === 0 ? 4 : 0)) & 15;
          const y = top + 118;
          return (
            <g key={g}>
              <path d={`M${x0} ${y} v6 H${x1} v-6`} fill="none" stroke={ui.ink2} strokeWidth="1.5" />
              <text x={(x0 + x1) / 2} y={y + 30} fontSize={fs + 6} textAnchor="middle" fontWeight="800" fill={ui.blue} style={{ fontFamily: 'var(--mono)' }}>
                {HEX_DIGITS[nib]}
              </text>
              {nib >= 10 && <text x={(x0 + x1) / 2 + (narrow ? 14 : 18)} y={y + 28} fontSize={fs - 2} fill={ui.ink2}>= {nib}</text>}
            </g>
          );
        })}
      </svg>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '4px 12px 0' }} aria-live="polite">
        <Readout label="Decimal" value={String(v)} />
        <Readout label="Hex" value={toHex2(v)} />
        <Readout label="Binary" value={toBin8(v)} />
        <Readout label="As a shift" value={one !== null ? `1 << ${one}` : v === 0 ? 'no bits on' : 'more than one bit on'} tone={one !== null ? 'good' : undefined} />
      </div>
    </FigureFrame>
  );
}
