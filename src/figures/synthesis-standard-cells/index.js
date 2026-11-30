// Figures for the synthesis-standard-cells chapter. Data and maths live in synthModel.js (tested in
// synthModel.test.js). The NLDM interpolation figure is reused from ../silicon3d/.
export const figures = {
  'netlist-schematic': {
    chapter: 'synthesis-standard-cells',
    title: 'From code to cells: three stages of synthesis',
    load: () => import('./SynthesisStages.jsx'),
  },
  'cell-row-layout': {
    chapter: 'synthesis-standard-cells',
    title: 'Standard cells in two rows',
    load: () => import('./CellRow.jsx'),
  },
  'drive-strength-netlist': {
    chapter: 'synthesis-standard-cells',
    title: 'Pick a drive strength',
    load: () => import('./DriveStrength.jsx'),
  },
  'sdc-budget': {
    chapter: 'synthesis-standard-cells',
    title: 'Constraints become a budget',
    load: () => import('./SdcBudget.jsx'),
  },
  'synthesis-area-delay': {
    chapter: 'synthesis-standard-cells',
    title: 'Tighter target, bigger netlist',
    load: () => import('./SynthTradeoff.jsx'),
  },
};
