// Figures for the FPGA chapter's lessons. Data and maths live in fpgaModel.js (tested in
// fpgaModel.test.js). The chapter also reuses lut-as-memory and fpga-fabric-diagram from ../logic.
export const figures = {
  'lut2-gate-finder': {
    chapter: 'fpga-architecture-and-flow',
    title: 'Fill 4 bits, get a gate',
    load: () => import('./Lut2GateFinder.jsx'),
  },
  'lut-flip-flop-counter': {
    chapter: 'fpga-architecture-and-flow',
    title: 'LUTs work out the next value, flip-flops hold it',
    load: () => import('./LutFlipFlopCounter.jsx'),
  },
  'fpga-toolflow': {
    chapter: 'fpga-architecture-and-flow',
    title: 'From code to a configured chip, one small design',
    load: () => import('./FpgaToolflow.jsx'),
  },
  'fpga-utilisation-fit': {
    chapter: 'fpga-architecture-and-flow',
    title: 'Does it fit? Look at every resource',
    load: () => import('./UtilisationFit.jsx'),
  },
};
