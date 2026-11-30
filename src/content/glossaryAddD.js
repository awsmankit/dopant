// Abbreviations a beginner meets in the first three parts (Start here, Electronics, Boards) that the
// rendered-page audit still flagged after the first glossary pass. Same entry shape as glossary.js.
export const GLOSSARY_ADD_D = [
  { term: 'PN junction', match: ['PN'], taught: 'diodes-leds', def: 'Where p-type and n-type silicon meet. Current flows through it one way only, and that one-way valve is what a diode is.' },
  { term: 'SOIC and QFP', match: ['SOIC', 'QFP', 'SPDIP'], taught: 'reading-datasheets', def: 'Chip package shapes: SOIC is a small flat package with legs on two sides, QFP has legs on all four sides, SPDIP is a narrow through-hole DIP.' },
  { term: 'Board surface finish', match: ['HASL', 'ENIG', 'OSP'], taught: 'pcb-design-and-reading', def: 'Finishes on a board’s bare copper pads: HASL is a solder coat, ENIG a thin gold layer over nickel, OSP a thin organic film that stops the copper rusting.' },
  { term: 'EMI and EMC', match: ['EMI', 'EMC'], taught: 'high-speed-signal-integrity', def: 'EMI is unwanted electrical noise a circuit gives off or picks up. EMC is a design that copes with it: it neither disturbs others nor is disturbed.' },
  { term: 'ICSP', match: ['ICSP'], taught: 'microcontrollers-arduino', def: 'In-circuit serial programming: a small header that lets a programmer write code straight into a microcontroller, without the USB bootloader.' },
  { term: 'SPI clock polarity and phase', match: ['CPOL', 'CPHA'], taught: 'serial-buses-uart-i2c-spi', def: 'Two SPI settings: which level the clock rests at, and on which clock edge data is read. Both chips must use the same pair.' },
  { term: 'SPI data pins', match: ['COPI', 'CIPO', 'SDI', 'SDO'], taught: 'serial-buses-uart-i2c-spi', def: 'COPI is controller out, peripheral in (the older name is MOSI); CIPO is the reverse (MISO). SDI and SDO are the same lines named from one chip’s side.' },
  { term: 'Schematic part labels', match: ['SW', 'TP'], taught: 'reading-schematics', def: 'On schematics SW is a switch and TP a test point, a pad where you can touch a probe. Each part gets a letter and number, such as R1 or C2.' },
  { term: 'Samples per second', match: ['GS', 'MS'], taught: 'signals-and-oscilloscope', def: 'GS/s is a billion samples a second and MS/s a million: how often an oscilloscope or converter measures its input.' },
  { term: 'ISR', match: ['ISR'], taught: 'microcontrollers-arduino', def: 'Interrupt service routine: the function that runs automatically, pausing your sketch, when a pin change or timer raises an interrupt.' },
  { term: 'USART', match: ['USART', 'UBRR'], taught: 'microcontrollers-arduino', def: 'The serial hardware inside the ATmega328P that sends and receives bytes one bit at a time. The Arduino Serial functions use it.' },
  { term: 'AREF', match: ['AREF'], taught: 'sensors-adc-dac', def: 'Analog reference: the pin that sets the voltage the analog-to-digital converter treats as full scale. By default it is the 5 V supply.' },
  { term: 'Pin registers DDR, PORT and PIN', match: ['DDRB', 'DDRD', 'DDRx', 'DDB', 'PORTB', 'PORTD', 'PORTx', 'PINB', 'PINx'], taught: 'microcontrollers-arduino', def: 'Three registers per group of pins: DDR sets each pin as input or output, PORT sets its output level, and PIN reads the level now on it.' },
  { term: 'Chip select', match: ['SS', 'CS'], taught: 'serial-buses-uart-i2c-spi', def: 'The SPI pin that picks which chip is being talked to: pulled low to select it. Also written SS, for slave select, the older name.' },
];
