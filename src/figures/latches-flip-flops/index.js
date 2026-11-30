// Figures for "Latches, flip-flops and registers" that are not in the shared logic/ folder (sr-latch-nor,
// dff-timing-window and metastability-resolution live there). Data and maths live in seqModel.js
// (tested in seqModel.test.js).
export const figures = {
  'd-latch-gated': {
    chapter: 'latches-flip-flops',
    title: 'A D latch: a window that is open while EN = 1',
    load: () => import('./DLatchGated.jsx'),
  },
  'latch-vs-flipflop': {
    chapter: 'latches-flip-flops',
    title: 'Latch against flip-flop, on the same clock and data',
    load: () => import('./LatchVsFlipFlop.jsx'),
  },
  'synchroniser-two-flops': {
    chapter: 'latches-flip-flops',
    title: 'Two flip-flops in a row: a synchroniser',
    load: () => import('./TwoFlopSync.jsx'),
  },
  'register-4bit': {
    chapter: 'latches-flip-flops',
    title: 'A register: four flip-flops on one clock wire',
    load: () => import('./Register4Bit.jsx'),
  },
};
