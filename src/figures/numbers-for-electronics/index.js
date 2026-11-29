// Figures for "The numbers of electronics: units, powers of ten and graphs".
// Data and maths live in numbersModel.js (tested in numbersModel.test.js).
export const figures = {
  'prefix-ladder': {
    chapter: 'numbers-for-electronics',
    title: 'The prefix ladder',
    load: () => import('./PrefixLadder.jsx'),
  },
  'units-in-formula': {
    chapter: 'numbers-for-electronics',
    title: 'Keep the units in matching pairs',
    load: () => import('./UnitsInFormula.jsx'),
  },
  'tolerance-band': {
    chapter: 'numbers-for-electronics',
    title: 'Tolerance: a percentage of the printed value',
    load: () => import('./ToleranceBand.jsx'),
  },
  'power-square': {
    chapter: 'numbers-for-electronics',
    title: 'Twice the current, four times the heat',
    load: () => import('./PowerSquare.jsx'),
  },
  'linear-log-graph': {
    chapter: 'numbers-for-electronics',
    title: 'Reading a graph, on linear and log axes',
    load: () => import('./LinearLogGraph.jsx'),
  },
  'gap-closing': {
    chapter: 'numbers-for-electronics',
    title: 'Each time constant closes 63 % of the gap',
    load: () => import('./GapClosing.jsx'),
  },
  'db-dial': {
    chapter: 'numbers-for-electronics',
    title: 'The decibel dial',
    load: () => import('./DbDial.jsx'),
  },
};
