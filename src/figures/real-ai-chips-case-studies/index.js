// Figures for "Case studies: how real AI chips are built". Data and maths live in chipsModel.js and
// diagramData.js (tested in chipsModel.test.js).
export const figures = {
  'chip-design-bets-table': {
    chapter: 'real-ai-chips-case-studies',
    title: 'Four chips, four bets',
    load: () => import('./ChipBetTable.jsx'),
  },
  'four-chip-block-diagrams': {
    chapter: 'real-ai-chips-case-studies',
    title: 'Where each chip keeps its memory',
    load: () => import('./BlockDiagrams.jsx'),
  },
  'spec-to-roofline-worksheet': {
    chapter: 'real-ai-chips-case-studies',
    title: 'From spec sheet to roofline: the H100',
    load: () => import('./SpecWorksheet.jsx'),
  },
  'four-chip-roofline': {
    chapter: 'real-ai-chips-case-studies',
    title: 'Four ridge points on one roofline',
    load: () => import('./FourChipRoofline.jsx'),
  },
  'marketing-ratio-check': {
    chapter: 'real-ai-chips-case-studies',
    title: 'Translate a marketing ratio',
    load: () => import('./RatioCheck.jsx'),
  },
};
