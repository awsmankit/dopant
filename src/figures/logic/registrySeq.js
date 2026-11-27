// Registered by the logic figures group (see index.js): latches and state machines.
export const figures = {
  'sr-latch-nor': {
    chapter: 'latches-flip-flops',
    title: 'Two NOR gates in a loop remember one bit',
    load: () => import('./SrLatchNor.jsx'),
  },
  'traffic-light-fsm': {
    chapter: 'state-machines-counters',
    title: 'A traffic light is a state machine plus a counter',
    load: () => import('./TrafficLightFsm.jsx'),
  },
  'seq-detector-state-diagrams': {
    chapter: 'state-machines-counters',
    title: 'One detector, two styles: Mealy and Moore',
    load: () => import('./SeqDetectorDiagrams.jsx'),
  },
  'lfsr-4bit-schematic': {
    chapter: 'state-machines-counters',
    title: 'A 4-bit LFSR: four flip-flops and one XOR',
    load: () => import('./Lfsr4bitSchematic.jsx'),
  },
};
