import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { ExplorableDoc, ChipRow } from './ExplorableDoc.jsx';
import { useExplorer } from './explorer.js';
import DipChip from './DipChip.jsx';
import { PINS, GROUPS, PWM, pinByNumber, pinByArduino, groupPins } from './atmega328pPins.js';

const ALT_MEANING = {
  RESET: 'reset (active low)',
  RXD: 'serial receive (USART)',
  TXD: 'serial transmit (USART)',
  INT0: 'external interrupt 0',
  INT1: 'external interrupt 1',
  XCK: 'USART external clock',
  T0: 'timer 0 counter input',
  T1: 'timer 1 counter input',
  XTAL1: 'crystal or resonator input',
  XTAL2: 'crystal or resonator output',
  TOSC1: 'timer oscillator',
  TOSC2: 'timer oscillator',
  OC0A: 'timer 0 output A (PWM)',
  OC0B: 'timer 0 output B (PWM)',
  OC1A: 'timer 1 output A (PWM)',
  OC1B: 'timer 1 output B (PWM)',
  OC2A: 'timer 2 output A (PWM)',
  OC2B: 'timer 2 output B (PWM)',
  AIN0: 'analog comparator input',
  AIN1: 'analog comparator input',
  ICP1: 'timer 1 input capture',
  CLKO: 'clock output',
  SS: 'SPI slave select',
  MOSI: 'SPI data out (controller)',
  MISO: 'SPI data in (controller)',
  SCK: 'SPI clock',
  SDA: 'I²C data',
  SCL: 'I²C clock',
};
const altMeaning = (a) => ALT_MEANING[a] ?? (/^ADC\d$/.test(a) ? `analog input ${a.slice(3)}` : /^PCINT/.test(a) ? 'pin-change interrupt' : a);
const POWER_TEXT = { 7: 'VCC: the digital supply, 5 V on the Uno.', 8: 'GND.', 20: 'AVCC: the supply for the analog side (ADC). Connect it to VCC.', 21: 'AREF: reference input for the ADC.', 22: 'GND (a second ground pin: connect both).' };
const ARD = [...Array.from({ length: 14 }, (_, i) => `D${i}`), ...Array.from({ length: 6 }, (_, i) => `A${i}`)];
const UNO_NOTE = { D0: 'RX of the serial link to the USB chip.', D1: 'TX of the serial link to the USB chip.', D13: 'Also drives the built-in LED.' };

export default function Atmega328pPinoutUnoMap() {
  const related = (id) => {
    if (id.startsWith('grp-')) return groupPins(id.slice(4)).map((n) => `pin-${n}`);
    if (id.startsWith('ard-')) return [`pin-${pinByArduino(id.slice(4)).n}`];
    return [];
  };
  const ex = useExplorer({ related });

  const items = {};
  for (const p of PINS) {
    const shown = p.alt.filter((a) => !/^PCINT/.test(a));
    items[`pin-${p.n}`] = {
      tag: `Pin ${p.n}`,
      title: p.port ? `${p.name}: port ${p.port}, bit ${p.bit}` : p.name,
      body: p.port
        ? `${p.alt.map((a) => `${a} = ${altMeaning(a)}`).join('; ')}.${p.arduino ? '' : ' On the Uno this pin is used by the 16 MHz resonator, so it has no Arduino number.'}`
        : POWER_TEXT[p.n],
      facts: [
        ['Arduino pin', p.arduino ? `${p.arduino}${PWM.includes(p.arduino) ? ' (~ PWM)' : ''}` : '–'],
        ...(p.arduino && UNO_NOTE[p.arduino] ? [['On the Uno', UNO_NOTE[p.arduino]]] : []),
        ...(shown.length ? [['Datasheet label', `(${[...p.alt].reverse().join('/')}) ${p.name}`]] : []),
      ],
    };
  }
  for (const [g, def] of Object.entries(GROUPS)) {
    const pins = groupPins(g).map(pinByNumber);
    items[`grp-${g}`] = {
      tag: 'Function',
      tone: ui.blue,
      title: def.label,
      body: `Lit: ${pins.map((p) => `pin ${p.n} (${p.arduino ?? p.name})`).join(', ')}.`,
    };
  }
  for (const a of ARD) {
    const p = pinByArduino(a);
    items[`ard-${a}`] = { tag: 'Arduino pin', tone: ui.ok, title: `${a} → ${p.name} → chip pin ${p.n}`, body: `Arduino ${a} is port ${p.port}, bit ${p.bit}, on physical pin ${p.n}.${UNO_NOTE[a] ? ` ${UNO_NOTE[a]}` : ''}` };
  }

  const intro = {
    title: 'Three names for one pin',
    body: 'Every pin has a physical number, a port name from the datasheet (PB5 = port B, bit 5) and, on the Uno, an Arduino number printed on the board. Hover a pin, or pick a function or an Arduino pin below.',
  };

  const ardColour = (a) => (a.startsWith('A') ? ui.ok : ui.blue);

  return (
    <FigureFrame
      title="ATmega328P pins, port bits and Arduino pin numbers"
      hint="Pick an Arduino pin or a function below, or hover the chip: the matching physical pins light up."
      caption="Arduino D0 to D7 are port D, D8 to D13 are PB0 to PB5, and A0 to A5 are PC0 to PC5. The pin number on the chip, the port bit in the datasheet and the number on the board all name the same wire."
      illustrative="Redrawn from the datasheet's 28-pin SPDIP diagram and the Uno pin mapping; not the vendor's artwork."
      description={`The ATmega328P 28-pin DIP with pin 1 at the top-left notch. ${PINS.map((p) => `Pin ${p.n} ${p.name}${p.alt.length ? ` (${p.alt.join(', ')})` : ''}${p.arduino ? ` = Arduino ${p.arduino}` : ''}`).join('; ')}. PWM pins on the Uno: 3, 5, 6, 9, 10, 11.`}
    >
      <ExplorableDoc
        ex={ex}
        items={items}
        intro={intro}
        scrollMin={600}
        minDrawing={520}
        panelWidth={250}
        below={
          <div style={{ padding: '0 4px 6px' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: ui.ink2, marginTop: 6 }}>Light up a function</div>
            <ChipRow ex={ex} ids={Object.keys(GROUPS).map((g) => `grp-${g}`)} items={items} label="Functions" render={(id) => GROUPS[id.slice(4)].label} />
            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: ui.ink2, marginTop: 8 }}>Find an Arduino pin</div>
            <ChipRow ex={ex} ids={ARD.map((a) => `ard-${a}`)} items={items} label="Arduino pins" render={(id) => `${id.slice(4)}${PWM.includes(id.slice(4)) ? '~' : ''}`} />
          </div>
        }
      >
        <svg className="fk-svg" viewBox="0 0 760 432" role="group" aria-label="ATmega328P pinout with Arduino Uno pin labels">
          <DipChip
            cx={380}
            top={20}
            pitch={28}
            bodyW={92}
            labelW={318}
            style={(p) => (p.kind === 'power' ? { fill: ui.bad, stroke: ui.bad } : p.kind === 'ground' ? { fill: ui.ink, stroke: ui.ink } : {})}
            label={(p, { side, y, x, lit }) => {
              const L = side === 'L';
              const alt = p.alt.filter((a) => !/^PCINT/.test(a));
              const nameCol = p.kind === 'power' ? ui.bad : p.kind === 'ground' ? ui.ink : p.kind === 'io' ? ui.ink : '#8e1f6b';
              const boxX = L ? 14 : 700;
              return (
                <g>
                  <text x={L ? x - 6 : x + 6} y={y + 4} textAnchor={L ? 'end' : 'start'} fontSize="13" fontWeight="800" fill={lit ? ui.accent : nameCol}>
                    {p.name}
                  </text>
                  {alt.length > 0 && (
                    <text x={L ? x - 46 : x + 46} y={y + 4} textAnchor={L ? 'end' : 'start'} fontSize="11.5" fill={lit ? ui.accent : ui.ink2}>
                      {alt.join(' · ')}
                    </text>
                  )}
                  {p.arduino && (
                    <g>
                      <rect x={boxX} y={y - 10} width="46" height="20" rx="5" fill={ardColour(p.arduino)} stroke={lit ? ui.accent : "none"} strokeWidth="3" />
                      <text x={boxX + 23} y={y + 4} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">
                        {p.arduino}
                        {PWM.includes(p.arduino) ? '~' : ''}
                      </text>
                    </g>
                  )}
                </g>
              );
            }}
          />
          <text x="38" y="428" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.ink2}>
            Uno pin
          </text>
          <text x="722" y="428" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.ink2}>
            Uno pin
          </text>
          <text x="380" y="428" textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
            ~ marks the Uno&apos;s PWM pins
          </text>
        </svg>
      </ExplorableDoc>
    </FigureFrame>
  );
}
