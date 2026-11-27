// The nine sub-circuits from the reading-schematics chapter's table, in the table's order.
// `looks` and `does` follow the chapter's wording; `tell` is the one feature to spot first.
export const SUBCIRCUITS = [
  {
    id: 'divider',
    name: 'Voltage divider',
    looks: 'Two resistors in series from a rail to ground, with a wire leaving from the middle.',
    does: 'Sets a lower voltage.',
    tell: 'The output wire leaves from between the two resistors.',
  },
  {
    id: 'rc',
    name: 'RC filter',
    looks: 'A resistor in series with a signal, and a capacitor from the far side of it to ground.',
    does: 'Passes slow changes and smooths fast ones.',
    tell: 'A capacitor to ground right after a series resistor.',
  },
  {
    id: 'pullup',
    name: 'Pull-up with a button',
    looks: 'One resistor from a signal to a rail (often 10 kΩ), here with a button to ground.',
    does: 'Holds the line at a defined level when nothing else drives it. Pressed, the button pulls it low.',
    tell: 'A single resistor from the signal up to the supply rail.',
  },
  {
    id: 'decoupling',
    name: 'Decoupling capacitor',
    looks: 'A capacitor, often 100 nF, from an IC supply pin to ground, drawn right beside the IC.',
    does: "Supplies the chip's brief current demands locally.",
    tell: 'A small capacitor straight across VCC and GND, next to the chip.',
  },
  {
    id: 'led',
    name: 'LED with series resistor',
    looks: 'An LED in series with a resistor between a pin or rail and ground.',
    does: 'The resistor limits the current.',
    tell: 'The resistor sits in line with the LED, not across it.',
  },
  {
    id: 'npn',
    name: 'Transistor switch',
    looks: 'A transistor with its output side in the load path and a resistor at its input.',
    does: 'Lets a small signal switch a larger load.',
    tell: 'The load hangs from the supply into the collector; the emitter goes to ground.',
  },
  {
    id: 'crystal',
    name: 'Crystal oscillator',
    looks: 'A crystal across two clock pins of an IC, with a small capacitor from each pin to ground.',
    does: "Sets the frequency of the chip's clock.",
    tell: 'The crystal symbol between XTAL1 and XTAL2, with a capacitor to ground on each side.',
  },
  {
    id: 'reset',
    name: 'Reset circuit',
    looks: 'A pull-up resistor on the reset pin and a push button to ground (often a capacitor too).',
    does: 'Holds the chip out of reset until the button is pressed.',
    tell: 'The same shape as a pull-up: the pin name RESET is what tells you.',
  },
  {
    id: 'level',
    name: 'Level shifter',
    looks: 'A transistor between two parts on different supplies, with a pull-up on each side.',
    does: 'Lets a 3.3 V part and a 5 V part talk.',
    tell: 'Two different rails (3V3 and 5V), one pull-up to each, and a MOSFET between them.',
  },
];

/** A fixed quiz order so every learner gets a mixed sequence without randomness in tests. */
export const QUIZ_ORDER = ['rc', 'reset', 'divider', 'level', 'decoupling', 'npn', 'pullup', 'crystal', 'led'];
