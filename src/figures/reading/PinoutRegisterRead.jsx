import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { ExplorableDoc, Hot } from './ExplorableDoc.jsx';
import { useExplorer } from './explorer.js';
import DipChip from './DipChip.jsx';
import { PINS, pinByNumber, pinByPort, REGISTERS, IO_OFFSET, dataAddress, maskOf, hex2, bin8 } from './atmega328pPins.js';

// The pins the chapter's worked example names.
const NAMED = { 1: 'reset', 7: 'power', 8: 'ground', 9: 'clock', 10: 'clock', 20: 'power', 21: 'ref', 22: 'ground' };
const KIND_COLOUR = { power: ui.bad, ground: ui.ink, clock: ui.blue, reset: '#8e1f6b', ref: '#b38600' };
const KIND_TEXT = {
  power: 'Supply pin. Pins 7 (VCC) and 20 (AVCC, the supply for the analog side) both go to the supply.',
  ground: 'Ground. There are two GND pins, 8 and 22: connect both.',
  clock: 'Clock pin. XTAL1 (pin 9) and XTAL2 (pin 10) take the crystal or resonator.',
  reset: 'Pin 1 is PC6, which also carries the reset function: the datasheet labels it (PCINT14/RESET) PC6. A low level resets the chip.',
  ref: 'AREF, the reference input for the analog-to-digital converter.',
};

export default function PinoutRegisterRead() {
  const [reg, setReg] = useState('DDRB');
  const [bits, setBits] = useState([5]);
  const mask = maskOf(bits);
  const r = REGISTERS[reg];

  const related = (id) => {
    if (id.startsWith('bit-')) {
      const p = pinByPort('B', Number(id.slice(4)));
      return p ? [`pin-${p.n}`] : [];
    }
    if (id.startsWith('pin-')) {
      const p = pinByNumber(Number(id.slice(4)));
      return p.port === 'B' ? [`bit-${p.bit}`] : [];
    }
    return [];
  };
  const ex = useExplorer({ related });

  const items = {};
  for (const p of PINS) {
    const kind = NAMED[p.n];
    items[`pin-${p.n}`] = {
      tag: `Pin ${p.n}`,
      tone: kind ? KIND_COLOUR[kind] : ui.ink2,
      title: p.alt.length ? `(${[...p.alt].reverse().join('/')}) ${p.name}` : p.name,
      body: kind
        ? KIND_TEXT[kind]
        : p.port === 'B'
          ? `Port B, bit ${p.bit}. Bit ${p.bit} of DDRB sets its direction and bit ${p.bit} of PORTB its output level.`
          : `Port ${p.port}, bit ${p.bit}. Its direction is bit ${p.bit} of DDR${p.port}.`,
      facts: [['Arduino pin', p.arduino ?? '–']],
    };
  }
  for (let b = 0; b < 8; b++) {
    const p = pinByPort('B', b);
    items[`bit-${b}`] = {
      tag: `${reg} bit ${b}`,
      tone: ui.accent,
      title: `${r.bits}${b} → PB${b} → pin ${p.n}`,
      body: `${r.job}. Click the box to toggle it.${b >= 6 ? ' On the Uno, PB6 and PB7 are the clock pins (XTAL1, XTAL2), so leave them alone.' : ''}`,
      facts: [
        ['Mask', `1 << ${b} = ${hex2(1 << b)}`],
        ['Arduino pin', p.arduino ?? '– (clock)'],
      ],
    };
  }

  const focusBit = ex.active?.startsWith('bit-') ? Number(ex.active.slice(4)) : ex.active?.startsWith('pin-') && pinByNumber(Number(ex.active.slice(4))).port === 'B' ? pinByNumber(Number(ex.active.slice(4))).bit : bits.length === 1 ? bits[0] : 5;
  const focusPin = pinByPort('B', focusBit);
  const intro = {
    title: 'From a question to a bit',
    body: 'Hover a pin on the chip or a bit of the register: the matching pin and bit light up together. Click bits to build a mask.',
  };

  const toggleBit = (b) => setBits((s) => (s.includes(b) ? s.filter((x) => x !== b) : [...s, b].sort((a, c) => c - a)));

  return (
    <FigureFrame
      title="From a question to the right pin and bit"
      hint="Click the bit boxes of the register: each one lights the pin it controls, and the mask updates."
      caption={`Question first, then the right table: the pinout says which pin (pin ${focusPin.n} is PB${focusBit}), the register summary says which register and bit (${reg} at ${hex2(r.io)}, bit ${focusBit}). Bit ${focusBit} as a mask is 1 << ${focusBit} = ${hex2(1 << focusBit)}.`}
      illustrative="Redrawn from the datasheet's pinout and register summary; not the vendor's artwork."
      description={`Left: the ATmega328P 28-pin DIP, pin 1 (PC6/RESET) beside the notch, with VCC (7), GND (8), XTAL1 (9), XTAL2 (10), AVCC (20), AREF (21) and GND (22) highlighted. Right: the ${reg} register, I/O address ${hex2(r.io)}, data-space address ${hex2(dataAddress(r.io))}, bits ${bits.length ? bits.join(', ') : 'none'} set, mask ${hex2(mask)} (binary ${bin8(mask)}).`}
      controls={
        <>
          <Segmented
            label="Register"
            value={reg}
            options={[
              { value: 'DDRB', label: 'DDRB' },
              { value: 'PORTB', label: 'PORTB' },
            ]}
            onChange={setReg}
          />
          <Readout label="Mask" value={hex2(mask)} />
          <Readout label="Binary" value={bin8(mask)} />
          <Readout label="Address" value={`${hex2(r.io)} I/O, ${hex2(dataAddress(r.io))} data`} />
        </>
      }
    >
      <ExplorableDoc ex={ex} items={items} intro={intro} minDrawing={500} panelWidth={250}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <svg viewBox="0 0 400 420" style={{ flex: '1 1 260px', minWidth: 0, maxWidth: 440, display: 'block' }} role="group" aria-label="ATmega328P 28-pin DIP pinout">
            <text x="200" y="16" textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink2}>
              Pinout · 28-pin DIP, seen from above
            </text>
            <DipChip
              cx={200}
              top={30}
              pitch={26}
              bodyW={84}
              labelW={110}
              style={(p) => {
                const kind = NAMED[p.n];
                const on = p.port === 'B' && bits.includes(p.bit);
                if (on) return { fill: ui.accent, stroke: ui.accent };
                return kind ? { fill: KIND_COLOUR[kind], stroke: KIND_COLOUR[kind] } : {};
              }}
              label={(p, { side, y, x }) => {
                const kind = NAMED[p.n];
                const on = p.port === 'B' && bits.includes(p.bit);
                const main = p.n === 1 ? 'RESET' : p.alt.find((a) => /XTAL/.test(a)) ?? null;
                const txt = main ? `${p.name}/${main}` : p.name;
                return (
                  <g>
                    <text x={side === 'L' ? x - 5 : x + 5} y={y + 4} textAnchor={side === 'L' ? 'end' : 'start'} fontSize="12" fontWeight={kind || on ? 800 : 500} fill={on ? ui.accent : kind ? KIND_COLOUR[kind] : ui.ink2}>
                      {txt}
                    </text>
                    {on && reg === 'DDRB' && (
                      <text x={side === 'L' ? x - 44 : x + 40} y={y + 4} textAnchor={side === 'L' ? 'end' : 'start'} fontSize="10" fontWeight="800" fill={ui.accent}>
                        out
                      </text>
                    )}
                  </g>
                );
              }}
            />
            <text x="200" y="414" textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
              notch marks the pin 1 end · pins count down the left, up the right
            </text>
          </svg>

          <svg viewBox="0 0 400 300" style={{ flex: '1 1 260px', minWidth: 0, maxWidth: 440, display: 'block', alignSelf: 'center' }} role="group" aria-label={`${reg} register bits`}>
            <text x="200" y="18" textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink2}>
              Register summary row
            </text>
            <text x="20" y="52" fontSize="20" fontWeight="800" fill={ui.ink}>
              {reg}
            </text>
            <text x="380" y="34" textAnchor="end" fontSize="12" fill={ui.ink2} className="fk-num">
              I/O {hex2(r.io)}
            </text>
            <text x="380" y="50" textAnchor="end" fontSize="12" fill={ui.ink2} className="fk-num">
              data space ({hex2(dataAddress(r.io))}) = {hex2(r.io)} + {hex2(IO_OFFSET)}
            </text>
            {Array.from({ length: 8 }, (_, k) => {
              const b = 7 - k;
              const on = bits.includes(b);
              const x = 20 + k * 45;
              return (
                <Hot key={b} id={`bit-${b}`} label={`${r.bits}${b}, ${on ? 'set' : 'clear'}. Press to toggle.`} onActivate={() => toggleBit(b)}>
                  {({ lit }) => (
                    <g>
                      <rect x={x} y="76" width="42" height="52" rx="4" fill={on ? ui.accent : '#fff'} stroke={lit ? ui.ink : '#b99a62'} strokeWidth={lit ? 3 : 1.5} />
                      <text x={x + 21} y="110" textAnchor="middle" fontSize="20" fontWeight="800" fill={on ? '#fff' : ui.ink2} className="fk-num">
                        {on ? 1 : 0}
                      </text>
                      <text x={x + 21} y="146" textAnchor="middle" fontSize="10" fontWeight="700" fill={lit ? ui.accent : ui.ink2}>
                        {r.bits}
                        {b}
                      </text>
                      <text x={x + 21} y="70" textAnchor="middle" fontSize="10" fill={ui.ink2}>
                        bit {b}
                      </text>
                    </g>
                  )}
                </Hot>
              );
            })}
            <text x="20" y="180" fontSize="13" fill={ui.ink2}>
              mask
            </text>
            <text x="70" y="180" fontSize="18" fontWeight="800" fill={ui.ink} className="fk-num">
              {hex2(mask)}
            </text>
            <text x="140" y="180" fontSize="15" fill={ui.ink2} className="fk-num">
              = {bin8(mask)}
            </text>
            <text x="20" y="204" fontSize="12" fill={ui.ink2} className="fk-num">
              {bits.length ? bits.map((b) => `(1 << ${b})`).join(' | ') : 'no bits set'}
            </text>
            {/* the reading trail */}
            {[
              ['Question', `drive Arduino ${focusPin.arduino ?? `PB${focusBit}`}`],
              ['Pinout', `pin ${focusPin.n} = PB${focusBit}`],
              ['Register', `${reg} ${hex2(r.io)}`],
              ['Bit', `bit ${focusBit} = ${hex2(1 << focusBit)}`],
            ].map(([h, t], i) => (
              <g key={h} transform={`translate(${20 + i * 92} 226)`}>
                <rect width="84" height="52" rx="8" fill="#fff3df" stroke={ui.accent} />
                <text x="42" y="19" textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.accent}>
                  {h}
                </text>
                <text x="42" y="38" textAnchor="middle" fontSize="10.5" fill={ui.ink}>
                  {t}
                </text>
                {i < 3 && <path d="M86,26 L92,26" stroke={ui.accent} strokeWidth="2" />}
              </g>
            ))}
          </svg>
        </div>
      </ExplorableDoc>
    </FigureFrame>
  );
}
