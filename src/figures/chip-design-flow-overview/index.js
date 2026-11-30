// Figures for "The chip design flow, from RTL to GDSII".
// Data and maths live in flowModel.js (tested in flowModel.test.js).
export const figures = {
  'asic-flow-diagram': {
    chapter: 'chip-design-flow-overview',
    title: 'The ASIC flow, step by step',
    load: () => import('./AsicFlow.jsx'),
  },
  'file-format-chain': {
    chapter: 'chip-design-flow-overview',
    title: 'Every hand-off is a file',
    load: () => import('./FileChain.jsx'),
  },
  'flow-failure-loops': {
    chapter: 'chip-design-flow-overview',
    title: 'What goes wrong where',
    load: () => import('./FailureLoops.jsx'),
  },
  'late-bug-cost': {
    chapter: 'chip-design-flow-overview',
    title: 'A bug costs more the later it is found',
    load: () => import('./LateBug.jsx'),
  },
  'fpga-vs-asic-flow': {
    chapter: 'chip-design-flow-overview',
    title: 'FPGA flow and ASIC flow',
    load: () => import('./FpgaVsAsic.jsx'),
  },
  'asic-project-outcomes': {
    chapter: 'chip-design-flow-overview',
    title: 'Where the time and the money go',
    load: () => import('./ProjectOutcomes.jsx'),
  },
  'run-directory-annotated': {
    chapter: 'chip-design-flow-overview',
    title: 'Reading a run of an open flow',
    load: () => import('./RunDirectory.jsx'),
  },
};
