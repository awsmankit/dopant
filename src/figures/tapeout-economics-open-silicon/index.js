// Figures for "Tape-out, cost and open-source silicon". Data and maths live in tapeoutModel.js
// (tested in tapeoutModel.test.js); prices and programme details were read on 30 November 2026.
export const figures = {
  'tapeout-timeline': {
    chapter: 'tapeout-economics-open-silicon',
    title: 'Tape-out, the one-way door',
    load: () => import('./TapeoutTimeline.jsx'),
  },
  'nre-or-unit-cost': {
    chapter: 'tapeout-economics-open-silicon',
    title: 'Paid once, or paid per chip?',
    load: () => import('./CostSort.jsx'),
  },
  'tapeout-breakeven-plot': {
    chapter: 'tapeout-economics-open-silicon',
    title: 'When does a chip pay back its NRE?',
    load: () => import('./BreakEven.jsx'),
  },
  'shuttle-tile-share': {
    chapter: 'tapeout-economics-open-silicon',
    title: 'Your tiles on a shared chip',
    load: () => import('./TileShare.jsx'),
  },
  'shuttle-price-ladder': {
    chapter: 'tapeout-economics-open-silicon',
    title: 'What a small design costs, by route',
    load: () => import('./PriceLadder.jsx'),
  },
  'open-flow-pipeline': {
    chapter: 'tapeout-economics-open-silicon',
    title: 'The open-source flow, step by step',
    load: () => import('./OpenFlow.jsx'),
  },
  'first-chip-path': {
    chapter: 'tapeout-economics-open-silicon',
    title: 'Your first chip, stop by stop',
    load: () => import('./FirstChipPath.jsx'),
  },
};
