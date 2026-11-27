// Registered by the logic figures group (see index.js): clocks, timing paths, metastability, CDC.
export const figures = {
  'timing-path-explorer': {
    chapter: 'clocks-and-timing',
    title: 'Explore a timing path: setup slack, hold slack and skew',
    load: () => import('./TimingPathExplorer.jsx'),
  },
  'async-fifo-gray': {
    chapter: 'clocks-and-timing',
    title: 'Asynchronous FIFO: only Gray-coded pointers cross the clock boundary',
    load: () => import('./AsyncFifoGray.jsx'),
  },
  'metastability-resolution': {
    chapter: 'latches-flip-flops',
    title: 'Metastability resolves exponentially, and MTBF grows exponentially',
    load: () => import('./MetastabilityResolution.jsx'),
  },
};
