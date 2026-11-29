// Figures for the "Reading datasheets" lessons. The chapter also reuses figures registered elsewhere
// (reading/: datasheet-anatomy, resistor-colour-code, part-number-decode, thermal-chain;
// hardware3d/: package-gallery). Data and maths live in datasheetModel.js (tested).
export const figures = {
  'spec-grades-ruler': {
    chapter: 'reading-datasheets',
    title: 'Limits, conditions and promises',
    load: () => import('./SpecGrades.jsx'),
  },
  'hfe-conditions': {
    chapter: 'reading-datasheets',
    title: 'The same gain, at five different currents',
    load: () => import('./HfeConditions.jsx'),
  },
  'speed-grade-graph': {
    chapter: 'reading-datasheets',
    title: 'Reading a limit off the speed-grade graph',
    load: () => import('./SpeedGrade.jsx'),
  },
};
