// Figures for the transistors chapter (src/content/transistors-bjt-mosfet.md). The reused figures
// (bjt-output-characteristics, cmos-inverter, mosfet-cross-section) live in their own folders.
// Maths in switchModel.js (tested in switchModel.test.js).
export const figures = {
  'bjt-switch-schematic': {
    chapter: 'transistors-bjt-mosfet',
    title: 'Size the base resistor for a forced gain of 10',
    load: () => import('./BjtSwitchSchematic.jsx'),
  },
  'mosfet-gate-drive': {
    chapter: 'transistors-bjt-mosfet',
    title: 'Threshold is not on: what the datasheet promises',
    load: () => import('./MosfetGateDrive.jsx'),
  },
  'gate-charge-time': {
    chapter: 'transistors-bjt-mosfet',
    title: 'The gate needs charge, not current',
    load: () => import('./GateChargeTime.jsx'),
  },
  'low-high-side-switching': {
    chapter: 'transistors-bjt-mosfet',
    title: 'Low side, high side, and the flyback diode',
    load: () => import('./LowHighSide.jsx'),
  },
  'switching-energy': {
    chapter: 'transistors-bjt-mosfet',
    title: 'Every switch costs C V²',
    load: () => import('./SwitchingEnergy.jsx'),
  },
};
