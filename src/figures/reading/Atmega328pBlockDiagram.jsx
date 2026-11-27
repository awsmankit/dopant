import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { ExplorableDoc, Hot } from './ExplorableDoc.jsx';
import { useExplorer } from './explorer.js';
import { REGISTERS, dataAddress, hex2 } from './atmega328pPins.js';

const PROG = ui.blue;
const DATA = ui.ok;
const PORTB = REGISTERS.PORTB.io;

// [id, x, y, w, h, label, sub, group]
const BLOCKS = [
  ['flash', 20, 30, 150, 58, 'Flash program memory', '32 KB', 'prog'],
  ['ir', 20, 112, 150, 30, 'Instruction register', '', 'prog'],
  ['dec', 20, 160, 150, 30, 'Instruction decoder', '', 'prog'],
  ['pc', 20, 208, 150, 30, 'Program counter', '', 'prog'],
  ['regs', 225, 30, 175, 62, '32 × 8 general-purpose', 'registers', 'cpu'],
  ['alu', 250, 126, 125, 40, 'ALU', '', 'cpu'],
  ['sreg', 250, 186, 125, 30, 'Status register', '', 'cpu'],
  ['sram', 450, 150, 115, 58, 'Data SRAM', '2 KB', 'mem'],
  ['eeprom', 585, 150, 115, 58, 'EEPROM', '1 KB', 'mem'],
  ['int', 210, 272, 78, 46, 'Interrupt', 'unit', 'per'],
  ['portb', 292, 272, 66, 46, 'Port B', '', 'per'],
  ['portc', 362, 272, 66, 46, 'Port C', '', 'per'],
  ['portd', 432, 272, 66, 46, 'Port D', '', 'per'],
  ['wdt', 502, 272, 92, 46, 'Watchdog', 'timer', 'per'],
  ['acomp', 598, 272, 102, 46, 'Analog', 'comparator', 'per'],
  ['t0', 210, 356, 66, 46, 'Timer 0', '', 'per'],
  ['t1', 280, 356, 66, 46, 'Timer 1', '', 'per'],
  ['t2', 350, 356, 66, 46, 'Timer 2', '', 'per'],
  ['adc', 420, 356, 66, 46, 'ADC', '', 'per'],
  ['usart', 490, 356, 66, 46, 'USART', '', 'per'],
  ['spi', 560, 356, 60, 46, 'SPI', '', 'per'],
  ['twi', 624, 356, 76, 46, 'TWI', '(I²C)', 'per'],
];

const INFO = {
  flash: ['Program memory', 'Flash program memory', 'Non-volatile: the sketch stays when power is off. 32 KB, of which 512 bytes hold the bootloader on the Uno. It has its own bus to the instruction register.'],
  ir: ['Program side', 'Instruction register', 'Holds the instruction just fetched from flash.'],
  dec: ['Program side', 'Instruction decoder', 'Turns the instruction into control signals for the registers, the ALU and the buses.'],
  pc: ['Program side', 'Program counter', 'The address in flash of the next instruction.'],
  regs: ['CPU datapath', '32 × 8 general-purpose registers', 'Thirty-two 8-bit registers, r0 to r31. The ALU takes its operands from here and writes results back.'],
  alu: ['CPU datapath', 'ALU', 'Adds, subtracts and does logic on 8-bit values. Most instructions take a single clock cycle: 62.5 ns at 16 MHz.'],
  sreg: ['CPU datapath', 'Status register', 'Records flags about the last result (zero, carry, negative, ...), which branch instructions test.'],
  sram: ['Data memory', 'Data SRAM', '2 KB of working memory for variables and the stack. Lost when power goes. Reached over the 8-bit data bus.'],
  eeprom: ['Data memory', 'EEPROM', '1 KB of non-volatile data memory, for settings that must survive power-off.'],
  int: ['Peripheral', 'Interrupt unit', 'Lets a peripheral or pin stop the program and run a handler.'],
  portb: ['Peripheral', 'Port B', `Pins PB0 to PB7, controlled by DDRB, PORTB and PINB. PORTB is at I/O address ${hex2(PORTB)}, data address ${hex2(dataAddress(PORTB))}: writing that address drives the pins.`],
  portc: ['Peripheral', 'Port C', 'Pins PC0 to PC6 (A0 to A5 and reset on the Uno).'],
  portd: ['Peripheral', 'Port D', 'Pins PD0 to PD7 (Arduino D0 to D7).'],
  wdt: ['Peripheral', 'Watchdog timer', 'Resets the chip if the program stops checking in.'],
  acomp: ['Peripheral', 'Analog comparator', 'Compares two analog voltages and reports which is higher.'],
  t0: ['Peripheral', 'Timer 0', 'Counts clock ticks. On the Uno it keeps millis() and drives PWM on pins 5 and 6.'],
  t1: ['Peripheral', 'Timer 1', 'A 16-bit timer; PWM on pins 9 and 10 on the Uno.'],
  t2: ['Peripheral', 'Timer 2', 'PWM on pins 3 and 11 on the Uno.'],
  adc: ['Peripheral', 'ADC', '10-bit analog-to-digital converter: analogRead() returns 0 to 1023.'],
  usart: ['Peripheral', 'USART', 'Serial port. On the Uno it talks to the USB chip on pins 0 and 1.'],
  spi: ['Peripheral', 'SPI', 'Serial peripheral interface: clock, data out, data in, select.'],
  twi: ['Peripheral', 'TWI (I²C)', 'Two-wire interface, Atmel’s name for I²C: SDA and SCL on A4 and A5.'],
  progbus: ['Bus', 'Program bus', 'Carries instructions from flash to the instruction register. Separate from the data bus: a Harvard architecture.'],
  databus: ['Bus', '8-bit data bus', 'Joins the registers to SRAM, EEPROM and every peripheral. Peripheral registers sit at addresses on it: memory-mapped I/O.'],
};

const STEPS = [
  { lights: ['pc', 'flash', 'progbus', 'ir'], caption: '1. Fetch. The program counter points into flash, and the instruction travels over the program bus (blue) into the instruction register.' },
  { lights: ['ir', 'dec'], caption: '2. Decode. The decoder turns the instruction, say ADD r16, r17, into control signals.' },
  { lights: ['regs', 'alu', 'sreg', 'flash', 'progbus', 'ir'], caption: '3. Execute, and fetch the next. r16 and r17 go through the ALU and the sum returns to r16. Because the program bus is separate, the next instruction is fetched at the same time.' },
  { lights: ['regs', 'databus', 'portb'], caption: `4. Write a peripheral. OUT PORTB, r16 sends the value over the 8-bit data bus (green) to port B at I/O address ${hex2(PORTB)} (data address ${hex2(dataAddress(PORTB))}): the pins change.` },
  { lights: ['regs', 'databus', 'sram'], caption: '5. Use data memory. A load or store to SRAM uses the same data bus. Program and data never share a bus.' },
];

export default function Atmega328pBlockDiagram() {
  const ex = useExplorer();
  const stepper = useStepper(STEPS.length, { intervalMs: 2600 });
  const stepLit = new Set(stepper.playing || stepper.step > 0 || ex.active === null ? STEPS[stepper.step].lights : []);
  const showStep = !ex.active;
  const isOn = (id) => (showStep ? stepLit.has(id) : ex.lit.has(id));
  const anyOn = showStep ? stepLit.size > 0 : ex.lit.size > 0;

  const items = Object.fromEntries(Object.entries(INFO).map(([id, [tag, title, body]]) => [id, { tag, title, body, tone: tag === 'Bus' ? (id === 'progbus' ? PROG : DATA) : undefined }]));
  const intro = {
    title: 'CPU, memories and peripherals',
    body: 'Hover any block to see what it does. Step through one instruction to watch the two buses: blue carries the program, green carries data.',
  };

  const busStroke = (id, colour) => ({ stroke: colour, strokeWidth: isOn(id) ? 9 : 6, opacity: anyOn && !isOn(id) ? 0.35 : 1 });

  return (
    <FigureFrame
      title="Inside the ATmega328P: CPU, memories and peripherals"
      kind="animation"
      hint="Press Play (or Next) to follow one instruction, and hover any block to see what it does."
      caption="A microcontroller is a CPU plus memory plus peripherals on one chip. Instructions come from flash over their own program bus, while data and every peripheral share one 8-bit data bus, so the next instruction can be fetched while this one runs."
      illustrative="Simplified, in the style of the datasheet's Figure 7-1 block diagram; block sizes and placement are not to scale."
      description={`Block diagram. Program side: flash program memory (32 KB), program counter, instruction register, instruction decoder, joined by the program bus. CPU: 32 × 8 general-purpose registers, ALU, status register. Data side: SRAM (2 KB) and EEPROM (1 KB). On the 8-bit data bus: interrupt unit, ports B, C and D, watchdog timer, analog comparator, timers 0, 1 and 2, ADC, USART, SPI and TWI (I²C). Current step: ${STEPS[stepper.step].caption}`}
      controls={<StepControls stepper={stepper} count={STEPS.length} caption={STEPS[stepper.step].caption} />}
    >
      <ExplorableDoc ex={ex} items={items} intro={intro} scrollMin={560} minDrawing={500} panelWidth={240}>
        <svg className="fk-svg" viewBox="0 0 720 416" role="group" aria-label="ATmega328P block diagram">
          {/* program bus: flash -> instruction register */}
          <Hot id="progbus">
            {() => (
              <g>
                <line x1="95" y1="88" x2="95" y2="112" {...busStroke('progbus', PROG)} />
                <line x1="95" y1="88" x2="95" y2="112" stroke="transparent" strokeWidth="20" />
                <text x="104" y="104" fontSize="10.5" fontWeight="800" fill={PROG}>
                  program bus
                </text>
              </g>
            )}
          </Hot>
          {/* PC address back to flash, decoder control lines, datapath wiring */}
          <path d="M20,223 L10,223 L10,59 L20,59" fill="none" stroke={ui.ink2} strokeWidth="1.5" markerEnd="" />
          <path d="M170,175 L210,175 L210,146 L250,146" fill="none" stroke={ui.ink2} strokeWidth="1.5" strokeDasharray="4 3" />
          <text x="176" y="170" fontSize="9.5" fill={ui.ink2}>
            control
          </text>
          <path d="M285,92 L285,126 M340,92 L340,126 M312,166 L312,186 M375,146 L412,146 L412,61 L400,61" fill="none" stroke={ui.ink} strokeWidth="2" />
          {/* data bus: folded into two rows */}
          <Hot id="databus">
            {() => (
              <g>
                <path d="M412,61 L430,61 L430,258 M198,258 L705,258 M198,258 L198,342 L705,342" fill="none" {...busStroke('databus', DATA)} strokeLinejoin="round" />
                <path d="M198,258 L705,258 M198,342 L705,342" fill="none" stroke="transparent" strokeWidth="18" />
                <text x="452" y="250" fontSize="10.5" fontWeight="800" fill={DATA}>
                  8-bit data bus
                </text>
              </g>
            )}
          </Hot>
          {/* stubs from blocks to the data bus */}
          <g stroke={DATA} strokeWidth="3" opacity={anyOn && !isOn('databus') ? 0.35 : 1}>
            <line x1="507" y1="208" x2="507" y2="258" />
            <line x1="642" y1="208" x2="642" y2="258" />
            {BLOCKS.filter((b) => b[7] === 'per').map(([id, x, y, w]) => (
              <line key={id} x1={x + w / 2} y1={y < 340 ? 258 : 342} x2={x + w / 2} y2={y} />
            ))}
          </g>
          {BLOCKS.map(([id, x, y, w, h, label, sub, group]) => (
            <Hot key={id} id={id}>
              {() => {
                const on = isOn(id);
                const fill = group === 'prog' ? '#e3ebf8' : group === 'cpu' ? '#f6e7cf' : group === 'mem' ? '#e3f1e8' : '#fffaf0';
                return (
                  <g opacity={anyOn && !on ? 0.45 : 1} style={{ transition: 'opacity 200ms' }}>
                    <rect x={x} y={y} width={w} height={h} rx="6" fill={fill} stroke={on ? ui.accent : ui.ink} strokeWidth={on ? 3 : 1.5} />
                    <text x={x + w / 2} y={y + h / 2 + (sub ? -2 : 4)} textAnchor="middle" fontSize={w < 80 ? 11 : 12} fontWeight="800" fill={ui.ink}>
                      {label}
                    </text>
                    {sub && (
                      <text x={x + w / 2} y={y + h / 2 + 13} textAnchor="middle" fontSize="11" fill={ui.ink2}>
                        {sub}
                      </text>
                    )}
                  </g>
                );
              }}
            </Hot>
          ))}
        </svg>
      </ExplorableDoc>
    </FigureFrame>
  );
}
