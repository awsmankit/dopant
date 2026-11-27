// Every hard number shown to learners lives here with its source.
// kind: 'datasheet' (copied from a primary source), 'physics' (law or textbook result),
//       'assumption' (a modelling choice we made — say so in the UI).

export const SOURCES = {
  wp7113id: {
    title: 'Kingbright WP7113ID datasheet (5 mm high-efficiency red LED), rev V.14A, 2026',
    url: 'https://www.kingbrightusa.com/images/catalog/SPEC/WP7113ID.pdf',
  },
  iec60062: {
    title: 'IEC 60062: marking codes for resistors and capacitors',
  },
};

export const FACTS = {
  ledVf: { value: '1.9 V typical, 2.3 V max, at 10 mA', kind: 'datasheet', source: 'wp7113id' },
  ledMaxCurrent: { value: '30 mA DC', kind: 'datasheet', source: 'wp7113id' },
  ledMaxPower: { value: '75 mW', kind: 'datasheet', source: 'wp7113id' },
  ledMaxReverse: { value: '5 V', kind: 'datasheet', source: 'wp7113id' },
  ledVfTempco: { value: '−1.9 mV/°C', kind: 'datasheet', source: 'wp7113id' },
  ledModel: {
    value: 'Shockley diode, ideality 2, 6 Ω series resistance, fitted to 1.9 V at 10 mA',
    kind: 'assumption',
  },
  ledDestroy: {
    value: 'above 100 mA continuous the simulated LED fails open',
    kind: 'assumption',
  },
  resistorRating: { value: '0.25 W (common 1/4 W through-hole part)', kind: 'assumption' },
  resistorBurn: { value: 'above 1 W (4× rating) the simulated resistor burns open', kind: 'assumption' },
  idealSupply: {
    value: 'supplies are ideal: real batteries sag under load because of internal resistance',
    kind: 'assumption',
  },
  colorCode: { value: '4-band code: digit, digit, multiplier, tolerance', kind: 'physics', source: 'iec60062' },
};
