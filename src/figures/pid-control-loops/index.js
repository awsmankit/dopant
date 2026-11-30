// Figures for "Control loops: how PID keeps things steady". The maths lives in pidModel.js (tested in
// pidModel.test.js); shared plot pieces in pidParts.jsx.
export const figures = {
  'pid-open-closed-loop': {
    chapter: 'pid-control-loops',
    title: 'Open loop against closed loop',
    load: () => import('./OpenClosed.jsx'),
  },
  'pid-p-only': {
    chapter: 'pid-control-loops',
    title: 'P only: push in proportion to the error',
    load: () => import('./PControl.jsx'),
  },
  'pid-integral-area': {
    chapter: 'pid-control-loops',
    title: 'I: add up the error, and the gap closes',
    load: () => import('./IntegralArea.jsx'),
  },
  'pid-windup': {
    chapter: 'pid-control-loops',
    title: 'Integral windup, and the clamp',
    load: () => import('./Windup.jsx'),
  },
  'pid-derivative-noise': {
    chapter: 'pid-control-loops',
    title: 'D: brake before you arrive, but not on noise',
    load: () => import('./Derivative.jsx'),
  },
  'pid-loop-code': {
    chapter: 'pid-control-loops',
    title: 'One pass of the loop, every 500 ms',
    load: () => import('./LoopCode.jsx'),
  },
  'pid-tuning': {
    chapter: 'pid-control-loops',
    title: 'Tune it by hand: P and D first, I last',
    load: () => import('./Tuning.jsx'),
  },
};
