// Figures for "Logic gates built from transistors (CMOS)". Truth tables, NAND builds, switching energy
// and delay live in gatesModel.js (tested in gatesModel.test.js). The chapter also reuses two figures
// registered in ../logic/: inverter-vtc and switch-level-gate-explorer.
export const figures = {
  'logic-gate-gallery': {
    chapter: 'cmos-logic-gates',
    title: 'Six gates, two inputs',
    load: () => import('./GateGallery.jsx'),
  },
  'nand-only-builder': {
    chapter: 'cmos-logic-gates',
    title: 'Build anything from NAND',
    load: () => import('./NandBuilder.jsx'),
  },
  'gate-switching-energy': {
    chapter: 'cmos-logic-gates',
    title: 'Holding is free, switching costs C·V²',
    load: () => import('./SwitchingEnergy.jsx'),
  },
  'gate-delay-fanout': {
    chapter: 'cmos-logic-gates',
    title: 'More load, more delay',
    load: () => import('./DelayFanout.jsx'),
  },
};
