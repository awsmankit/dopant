// Figures for "Power, heat and performance per watt". Data and maths live in powerModel.js (tested in
// powerModel.test.js).
export const figures = {
  'power-gating-floorplan': {
    chapter: 'power-thermals-efficiency',
    title: 'Switching power and leakage',
    load: () => import('./GatingFloorplan.jsx'),
  },
  'voltage-frequency-power-plot': {
    chapter: 'power-thermals-efficiency',
    title: 'Voltage, clock and power',
    load: () => import('./VoltageFrequency.jsx'),
  },
  'energy-per-op-ladder': {
    chapter: 'power-thermals-efficiency',
    title: 'Energy of one step, 45 nm chip (2014)',
    load: () => import('./EnergyLadder.jsx'),
  },
  'energy-per-mac-reuse': {
    chapter: 'power-thermals-efficiency',
    title: 'Reuse pays for the trip',
    load: () => import('./ReuseEnergy.jsx'),
  },
  'thermal-resistance-chain': {
    chapter: 'power-thermals-efficiency',
    title: 'The heat path, from die to coolant',
    load: () => import('./HeatPath.jsx'),
  },
  'efficiency-claim-checklist': {
    chapter: 'power-thermals-efficiency',
    title: 'One chip, five efficiency numbers',
    load: () => import('./ClaimDecoder.jsx'),
  },
};
