// Figures for "Power for projects: batteries, LiPo safety and a power budget".
// Data and maths live in powerProjectsModel.js (tested in powerProjectsModel.test.js).
export const figures = {
  'cell-discharge-curves': {
    chapter: 'power-for-projects',
    title: 'How much of the battery do you really get?',
    load: () => import('./CellDischarge.jsx'),
  },
  'power-budget-timeline': {
    chapter: 'power-for-projects',
    title: 'A power budget for a Wi-Fi sensor',
    load: () => import('./PowerBudget.jsx'),
  },
  'cells-in-series': {
    chapter: 'power-for-projects',
    title: 'Cells in series add their voltages',
    load: () => import('./CellsInSeries.jsx'),
  },
  'cc-cv-charge-curve': {
    chapter: 'power-for-projects',
    title: 'How a lithium charger fills a cell',
    load: () => import('./CcCvCharge.jsx'),
  },
  'lipo-safe-window': {
    chapter: 'power-for-projects',
    title: 'The safe window of a LiPo cell',
    load: () => import('./LipoWindow.jsx'),
  },
  'ldo-from-battery': {
    chapter: 'power-for-projects',
    title: 'A linear regulator after a battery',
    load: () => import('./LdoFromBattery.jsx'),
  },
  'motor-brownout-rail': {
    chapter: 'power-for-projects',
    title: 'Why a motor resets your board',
    load: () => import('./MotorBrownout.jsx'),
  },
};
