// Figures for "Debugging hardware and bringing up a new board".
// Data and maths live in debugModel.js (tested in debugModel.test.js).
export const figures = {
  'signal-chain-half-split': {
    chapter: 'debugging-and-bring-up',
    title: 'Find the broken stage in three measurements',
    load: () => import('./HalfSplit.jsx'),
  },
  'bring-up-flowchart': {
    chapter: 'debugging-and-bring-up',
    title: 'Bring up a board, one rung at a time',
    load: () => import('./BringUpLadder.jsx'),
  },
  'assembly-faults-gallery': {
    chapter: 'debugging-and-bring-up',
    title: 'What the common faults look like',
    load: () => import('./FaultGallery.jsx'),
  },
  'current-limit-short': {
    chapter: 'debugging-and-bring-up',
    title: 'Why the first power-on has a current limit',
    load: () => import('./CurrentLimit.jsx'),
  },
  'power-up-scope-capture': {
    chapter: 'debugging-and-bring-up',
    title: 'Read a power-up on four channels',
    load: () => import('./PowerUpCapture.jsx'),
  },
  'debug-port-connections': {
    chapter: 'debugging-and-bring-up',
    title: "First contact: read the chip's signature over ISP",
    load: () => import('./IspFirstContact.jsx'),
  },
};
