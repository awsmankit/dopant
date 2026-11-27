// Combinational-logic and Verilog figures (registered by the logic group; see index.js).
export const figures = {
  'kmap-bcd-ge5': {
    chapter: 'boolean-algebra-combinational',
    title: 'Group the 1s on a Karnaugh map',
    load: () => import('./KmapBcdGe5.jsx'),
  },
  'static-hazard-timing': {
    chapter: 'boolean-algebra-combinational',
    title: 'A constant output that still glitches',
    load: () => import('./StaticHazardTiming.jsx'),
  },
  'mux-decoder-blocks': {
    chapter: 'boolean-algebra-combinational',
    title: 'Four building blocks, gate by gate',
    load: () => import('./MuxDecoderBlocks.jsx'),
  },
  'blocking-vs-nonblocking-waveform': {
    chapter: 'verilog-systemverilog-basics',
    title: 'Blocking versus nonblocking: the same three lines, two circuits',
    load: () => import('./BlockingVsNonblocking.jsx'),
  },
};
