// Figures for "Measuring performance: CPI, Amdahl and profiling".
// Data and maths live in perfModel.js (tested in perfModel.test.js).
export const figures = {
  'perf-equation-breakdown': {
    chapter: 'performance-analysis',
    title: 'Time is three numbers multiplied',
    load: () => import('./IronLaw.jsx'),
  },
  'cpi-instruction-mix': {
    chapter: 'performance-analysis',
    title: 'CPI is an average over the instruction mix',
    load: () => import('./InstructionMix.jsx'),
  },
  'amdahl-offload-bars': {
    chapter: 'performance-analysis',
    title: 'Offload to an accelerator: the part you leave behind sets the limit',
    load: () => import('./AmdahlOffload.jsx'),
  },
  'amdahl-gustafson-plot': {
    chapter: 'performance-analysis',
    title: 'Amdahl versus Gustafson: the same serial part, two answers',
    load: () => import('./AmdahlGustafsonPlot.jsx'),
  },
  'wall-vs-cpu-time': {
    chapter: 'performance-analysis',
    title: 'Wall-clock time and CPU time',
    load: () => import('./WallVsCpu.jsx'),
  },
  'run-time-spread': {
    chapter: 'performance-analysis',
    title: 'Warm up, repeat, report the spread',
    load: () => import('./RunSpread.jsx'),
  },
  'flame-graph-reading': {
    chapter: 'performance-analysis',
    title: 'A flame graph shows where to spend effort',
    load: () => import('./ProfileHotspot.jsx'),
  },
};
