// Figures for "Verilog and SystemVerilog: hardware as code". The data and the behaviour of every
// circuit live in hdlModel.js (tested in hdlModel.test.js); shared drawing pieces in hdlParts.jsx.
// The chapter also uses 'blocking-vs-nonblocking-waveform', registered by the logic folder.
export const figures = {
  'code-order-vs-hardware': {
    chapter: 'verilog-systemverilog-basics',
    title: 'Code runs in order, hardware runs at once',
    load: () => import('./CodeOrder.jsx'),
  },
  'verilog-module-to-hardware': {
    chapter: 'verilog-systemverilog-basics',
    title: 'A module is a box with pins',
    load: () => import('./ModuleToHardware.jsx'),
  },
  'always-blocks-to-hardware': {
    chapter: 'verilog-systemverilog-basics',
    title: 'Logic now, or at the clock edge',
    load: () => import('./AlwaysBlocks.jsx'),
  },
  'missing-else-latch': {
    chapter: 'verilog-systemverilog-basics',
    title: 'A missing else builds a latch',
    load: () => import('./MissingElse.jsx'),
  },
  'synth-vs-testbench': {
    chapter: 'verilog-systemverilog-basics',
    title: 'Design code and testbench code',
    load: () => import('./SynthVsTestbench.jsx'),
  },
};
