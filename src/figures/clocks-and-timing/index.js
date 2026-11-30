// Figures for "Clocks and timing" that are not in the shared logic/ folder (timing-path-explorer and
// async-fifo-gray live there). Data and maths live in timingModel.js (tested in timingModel.test.js).
export const figures = {
  'register-path-budget': {
    chapter: 'clocks-and-timing',
    title: 'The clock edge is a deadline',
    load: () => import('./RegisterPathBudget.jsx'),
  },
  'critical-path-slack': {
    chapter: 'clocks-and-timing',
    title: 'Slack, and the path that sets the clock',
    load: () => import('./PathSlack.jsx'),
  },
  'hold-race': {
    chapter: 'clocks-and-timing',
    title: 'Hold: the new data must not arrive too early',
    load: () => import('./HoldRace.jsx'),
  },
  'pipeline-split': {
    chapter: 'clocks-and-timing',
    title: 'Pipelining: cut a long path with registers',
    load: () => import('./PipelineSplit.jsx'),
  },
  'cdc-synchroniser-waves': {
    chapter: 'clocks-and-timing',
    title: 'A two-flip-flop synchroniser',
    load: () => import('./TwoFlopSynchroniser.jsx'),
  },
};
