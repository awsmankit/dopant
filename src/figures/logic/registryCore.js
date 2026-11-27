export const figures = {
  'switch-level-gate-explorer': {
    chapter: 'cmos-logic-gates',
    title: 'Inside a CMOS gate: which transistors connect the output?',
    load: () => import('./SwitchLevelGateExplorer.jsx'),
  },
  'full-adder-ripple': {
    chapter: 'binary-arithmetic-number-formats',
    title: 'Watch the carry ripple through a 4-bit adder',
    load: () => import('./FullAdderRipple.jsx'),
  },
  'dff-timing-window': {
    chapter: 'latches-flip-flops',
    title: 'The setup and hold window of a D flip-flop',
    load: () => import('./DffTimingWindow.jsx'),
  },
};
