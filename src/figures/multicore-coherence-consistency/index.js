// Figures for "Multicore: cache coherence and memory consistency".
// Data and maths live in mesiModel.js, falseSharingModel.js, litmusModel.js and multicoreModel.js, each
// tested against hand-worked values in its .test.js.
export const figures = {
  'multicore-power-tradeoff': {
    chapter: 'multicore-coherence-consistency',
    title: 'Many slower cores beat one fast core',
    load: () => import('./CorePower.jsx'),
  },
  'stale-copy-coherence': {
    chapter: 'multicore-coherence-consistency',
    title: 'Two private caches, two different answers',
    load: () => import('./StaleCopy.jsx'),
  },
  'mesi-state-diagram': {
    chapter: 'multicore-coherence-consistency',
    title: 'MESI: how reads and writes move a line between states',
    load: () => import('./MesiStateDiagram.jsx'),
  },
  'snoop-vs-directory': {
    chapter: 'multicore-coherence-consistency',
    title: 'Who hears a write: everyone, or only the sharers',
    load: () => import('./SnoopDirectory.jsx'),
  },
  'false-sharing-line': {
    chapter: 'multicore-coherence-consistency',
    title: 'False sharing: two counters, one cache line',
    load: () => import('./FalseSharingLine.jsx'),
  },
  'litmus-sb-timeline': {
    chapter: 'multicore-coherence-consistency',
    title: 'Store buffering: can both cores read 0?',
    load: () => import('./LitmusOrder.jsx'),
  },
  'litmus-mp-fences': {
    chapter: 'multicore-coherence-consistency',
    title: 'Message passing: can the flag arrive before the data?',
    load: () => import('./LitmusOrder.jsx'),
  },
};
