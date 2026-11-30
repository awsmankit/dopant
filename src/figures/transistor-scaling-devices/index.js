// Figures for "Transistors at scale: planar, FinFET and gate-all-around". The chapter also reuses three
// figures from src/figures/silicon3d/ (transistor-structures-3d, fin-nanosheet-cross-sections,
// backside-power-cross-section). Data and maths live in scalingModel.js (tested in scalingModel.test.js).
export const figures = {
  'dennard-power-density': {
    chapter: 'transistor-scaling-devices',
    title: 'Dennard scaling, and what happened when it stopped',
    load: () => import('./DennardPowerDensity.jsx'),
  },
  'subthreshold-leakage': {
    chapter: 'transistor-scaling-devices',
    title: 'Lower the threshold, and the off-current climbs',
    load: () => import('./SubthresholdLeakage.jsx'),
  },
  'gate-control-length': {
    chapter: 'transistor-scaling-devices',
    title: 'Shrink the gate: who controls the channel?',
    load: () => import('./GateControlLength.jsx'),
  },
  'node-label-vs-pitch': {
    chapter: 'transistor-scaling-devices',
    title: 'A node name is a label, not a length',
    load: () => import('./NodeLabelVsPitch.jsx'),
  },
  'sram-logic-scaling': {
    chapter: 'transistor-scaling-devices',
    title: 'Logic shrinks, SRAM barely does',
    load: () => import('./SramLogicScaling.jsx'),
  },
};
