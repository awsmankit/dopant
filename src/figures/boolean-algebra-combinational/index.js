// Figures for "Boolean algebra and combinational building blocks". The maths lives in boolModel.js
// (tested in boolModel.test.js). The chapter also reuses three figures registered in ../logic/:
// kmap-bcd-ge5, static-hazard-timing and mux-decoder-blocks.
export const figures = {
  'and-or-not-table': {
    chapter: 'boolean-algebra-combinational',
    title: 'AND, OR and NOT',
    load: () => import('./AndOrNotTable.jsx'),
  },
  'boolean-law-check': {
    chapter: 'boolean-algebra-combinational',
    title: 'Check a law on every row',
    load: () => import('./LawCheck.jsx'),
  },
  'de-morgan-bubble-push': {
    chapter: 'boolean-algebra-combinational',
    title: 'De Morgan: push the bubble',
    load: () => import('./BubblePush.jsx'),
  },
  'truth-table-to-sop': {
    chapter: 'boolean-algebra-combinational',
    title: 'From a truth table to a formula',
    load: () => import('./TruthTableSop.jsx'),
  },
  'kmap-gray-neighbours': {
    chapter: 'boolean-algebra-combinational',
    title: 'Neighbours differ in one input',
    load: () => import('./KmapGrayNeighbours.jsx'),
  },
};
