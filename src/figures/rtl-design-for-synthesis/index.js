// Figures for "RTL design that synthesizes well". Behaviour and the Yosys numbers live in
// rtlModel.js (tested in rtlModel.test.js). Code panels and circuit parts are imported, unchanged,
// from the Verilog chapter's and the logic part's figure kits.
export const figures = {
  'case-latch-cells': {
    chapter: 'rtl-design-for-synthesis',
    title: 'A case that misses a value builds latches',
    load: () => import('./CaseLatch.jsx'),
  },
  'shift-register-assignments': {
    chapter: 'rtl-design-for-synthesis',
    title: 'Same three lines, one to three flip-flops',
    load: () => import('./ShiftAssign.jsx'),
  },
  'fsm-encoding-cells': {
    chapter: 'rtl-design-for-synthesis',
    title: 'You name the states; the tool picks the bits',
    load: () => import('./FsmEncoding.jsx'),
  },
  'dot-product-lanes': {
    chapter: 'rtl-design-for-synthesis',
    title: 'One parameter from shared to unrolled',
    load: () => import('./DotLanes.jsx'),
  },
  'pipeline-balance': {
    chapter: 'rtl-design-for-synthesis',
    title: 'Where to put a pipeline register',
    load: () => import('./PipelineBalance.jsx'),
  },
  'reset-synchronizer-timing': {
    chapter: 'rtl-design-for-synthesis',
    title: 'Reset asserts at once, releases on the clock',
    load: () => import('./ResetSync.jsx'),
  },
  'cdc-bus-crossing': {
    chapter: 'rtl-design-for-synthesis',
    title: 'A bus crossing clocks, two ways',
    load: () => import('./BusCrossing.jsx'),
  },
};
