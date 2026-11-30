// Figures for "Verification: testbenches, coverage, assertions and formal".
// Data and maths live in verifyModel.js (tested in verifyModel.test.js).
export const figures = {
  'state-space-explosion': {
    chapter: 'verification-uvm-formal',
    title: 'Every extra bit doubles the cases',
    load: () => import('./StateSpace.jsx'),
  },
  'testbench-architecture': {
    chapter: 'verification-uvm-formal',
    title: 'Drive, watch, predict, compare',
    load: () => import('./TestbenchScoreboard.jsx'),
  },
  'coverage-fill-map': {
    chapter: 'verification-uvm-formal',
    title: 'Random tests fill a coverage map, then stall',
    load: () => import('./CoverageMap.jsx'),
  },
  'coverage-report-annotated': {
    chapter: 'verification-uvm-formal',
    title: 'Read a coverage report',
    load: () => import('./CoverageReport.jsx'),
  },
  'uvm-testbench-structure': {
    chapter: 'verification-uvm-formal',
    title: 'UVM: the same testbench in standard boxes',
    load: () => import('./UvmStructure.jsx'),
  },
  'assertion-failure-waveform': {
    chapter: 'verification-uvm-formal',
    title: 'An assertion fails at the edge where the rule broke',
    load: () => import('./AssertionWave.jsx'),
  },
  'formal-counterexample-trace': {
    chapter: 'verification-uvm-formal',
    title: 'A bounded check tries every input, up to a depth',
    load: () => import('./FormalBmc.jsx'),
  },
};
