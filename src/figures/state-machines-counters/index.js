// Figures for "Counters and state machines" that are not in the shared logic/ folder (the traffic
// light, the 1011 detector diagrams and the LFSR live there). Data and maths live in smcModel.js
// (tested in smcModel.test.js).
export const figures = {
  'counter-register-adder': {
    chapter: 'state-machines-counters',
    title: 'A counter is a register plus an adder',
    load: () => import('./CounterRegisterAdder.jsx'),
  },
  'fsm-block-diagram': {
    chapter: 'state-machines-counters',
    title: 'Every state machine has three parts',
    load: () => import('./FsmBlockDiagram.jsx'),
  },
  'state-encoding-flip-flops': {
    chapter: 'state-machines-counters',
    title: 'k flip-flops hold up to 2ᵏ states',
    load: () => import('./EncodingFlipFlops.jsx'),
  },
};
