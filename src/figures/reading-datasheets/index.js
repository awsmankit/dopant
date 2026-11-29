// Figures for the "Reading datasheets" lessons. The chapter also reuses figures registered elsewhere
// (reading/: datasheet-anatomy, resistor-colour-code, part-number-decode, thermal-chain;
// hardware3d/: package-gallery). Data and maths live in datasheetModel.js (tested).
export const figures = {
  'spec-grades-ruler': {
    chapter: 'reading-datasheets',
    title: 'Limits, conditions and promises',
    load: () => import('./SpecGrades.jsx'),
  },
  'led-conditions': {
    chapter: 'reading-datasheets',
    title: 'Every number comes with its conditions',
    load: () => import('./LedConditions.jsx'),
  },
  'led-derating-graph': {
    chapter: 'reading-datasheets',
    title: "Reading a limit off the LED's derating graph",
    load: () => import('./LedDerating.jsx'),
  },
  'led-heat': {
    chapter: 'reading-datasheets',
    title: "How hot does the LED's chip get?",
    load: () => import('./LedHeat.jsx'),
  },
};
