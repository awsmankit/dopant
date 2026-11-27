// ATmega328P, 28-pin SPDIP (package 28P3), from DS40002061B Figure 1-1, with the Arduino Uno pin
// numbers from the core's pins_arduino.h as the microcontrollers chapter tabulates them.
// Pins 1-14 run down the left side from the notch, 15-28 up the right side.

const P = (n, name, alt, arduino, kind = 'io') => ({ n, name, alt, arduino, kind, port: /^P[BCD]\d$/.test(name) ? name[1] : null, bit: /^P[BCD]\d$/.test(name) ? Number(name[2]) : null });

export const PINS = [
  P(1, 'PC6', ['RESET', 'PCINT14'], null, 'reset'),
  P(2, 'PD0', ['RXD', 'PCINT16'], 'D0'),
  P(3, 'PD1', ['TXD', 'PCINT17'], 'D1'),
  P(4, 'PD2', ['INT0', 'PCINT18'], 'D2'),
  P(5, 'PD3', ['INT1', 'OC2B', 'PCINT19'], 'D3'),
  P(6, 'PD4', ['XCK', 'T0', 'PCINT20'], 'D4'),
  P(7, 'VCC', [], null, 'power'),
  P(8, 'GND', [], null, 'ground'),
  P(9, 'PB6', ['XTAL1', 'TOSC1', 'PCINT6'], null, 'clock'),
  P(10, 'PB7', ['XTAL2', 'TOSC2', 'PCINT7'], null, 'clock'),
  P(11, 'PD5', ['OC0B', 'T1', 'PCINT21'], 'D5'),
  P(12, 'PD6', ['OC0A', 'AIN0', 'PCINT22'], 'D6'),
  P(13, 'PD7', ['AIN1', 'PCINT23'], 'D7'),
  P(14, 'PB0', ['ICP1', 'CLKO', 'PCINT0'], 'D8'),
  P(15, 'PB1', ['OC1A', 'PCINT1'], 'D9'),
  P(16, 'PB2', ['SS', 'OC1B', 'PCINT2'], 'D10'),
  P(17, 'PB3', ['MOSI', 'OC2A', 'PCINT3'], 'D11'),
  P(18, 'PB4', ['MISO', 'PCINT4'], 'D12'),
  P(19, 'PB5', ['SCK', 'PCINT5'], 'D13'),
  P(20, 'AVCC', [], null, 'power'),
  P(21, 'AREF', [], null, 'ref'),
  P(22, 'GND', [], null, 'ground'),
  P(23, 'PC0', ['ADC0', 'PCINT8'], 'A0'),
  P(24, 'PC1', ['ADC1', 'PCINT9'], 'A1'),
  P(25, 'PC2', ['ADC2', 'PCINT10'], 'A2'),
  P(26, 'PC3', ['ADC3', 'PCINT11'], 'A3'),
  P(27, 'PC4', ['ADC4', 'SDA', 'PCINT12'], 'A4'),
  P(28, 'PC5', ['ADC5', 'SCL', 'PCINT13'], 'A5'),
];

export const pinByNumber = (n) => PINS[n - 1];
export const pinByArduino = (a) => PINS.find((p) => p.arduino === a) ?? null;
export const pinByPort = (port, bit) => PINS.find((p) => p.port === port && p.bit === bit) ?? null;

/** Position of a DIP pin: side 'L' (pins 1-14, top to bottom) or 'R' (15-28, bottom to top), row 0-13 from the top. */
export function dipPosition(n) {
  return n <= 14 ? { side: 'L', row: n - 1 } : { side: 'R', row: 28 - n };
}

// The Uno's PWM pins, from the chapter: analogWrite works on 3, 5, 6, 9, 10, 11.
export const PWM = ['D3', 'D5', 'D6', 'D9', 'D10', 'D11'];

/** Function groups for the filter chips, defined by alternate-function names or kinds. */
export const GROUPS = {
  uart: { label: 'Serial (UART)', test: (p) => p.alt.includes('RXD') || p.alt.includes('TXD') },
  spi: { label: 'SPI', test: (p) => ['SS', 'MOSI', 'MISO', 'SCK'].some((f) => p.alt.includes(f)) },
  i2c: { label: 'I²C (TWI)', test: (p) => p.alt.includes('SDA') || p.alt.includes('SCL') },
  pwm: { label: 'PWM', test: (p) => PWM.includes(p.arduino) },
  adc: { label: 'Analog in', test: (p) => p.alt.some((f) => /^ADC\d$/.test(f)) },
  int: { label: 'INT0/INT1', test: (p) => p.alt.includes('INT0') || p.alt.includes('INT1') },
  power: { label: 'Power, clock, reset', test: (p) => p.kind !== 'io' },
};

export const groupPins = (g) => PINS.filter(GROUPS[g].test).map((p) => p.n);

// Register summary rows used in the reading-hardware-drawings chapter.
export const REGISTERS = {
  DDRB: { io: 0x04, bits: 'DDB', job: 'Data direction: 1 = output, 0 = input' },
  PORTB: { io: 0x05, bits: 'PORTB', job: 'Output level, or the pull-up for an input' },
};
export const IO_OFFSET = 0x20;
export const dataAddress = (io) => io + IO_OFFSET;
export const maskOf = (bits) => bits.reduce((m, b) => m | (1 << b), 0);
export const hex2 = (v) => `0x${v.toString(16).toUpperCase().padStart(2, '0')}`;
export const bin8 = (v) => {
  const s = v.toString(2).padStart(8, '0');
  return `${s.slice(0, 4)} ${s.slice(4)}`;
};
