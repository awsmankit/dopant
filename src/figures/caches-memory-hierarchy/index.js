// Figures for "Caches and the memory hierarchy". Address splitting lives in cacheModel.js, the small
// lookup simulator with LRU and the three kinds of miss in cacheSim.js, tiling in tiledModel.js, and the
// latency, write-policy and AMAT numbers in cacheLessonsModel.js (each with a .test.js).
export const figures = {
  'memory-hierarchy-latency': {
    chapter: 'caches-memory-hierarchy',
    title: 'Memory gets slower in steps',
    load: () => import('./LatencyStaircase.jsx'),
  },
  'cache-address-breakdown': {
    chapter: 'caches-memory-hierarchy',
    title: 'Split an address into tag, index and offset',
    load: () => import('./AddressSplit.jsx'),
  },
  'set-associative-cache-block-diagram': {
    chapter: 'caches-memory-hierarchy',
    title: 'A 4-way set-associative cache lookup',
    load: () => import('./CacheLookup.jsx'),
  },
  'cache-miss-kinds': {
    chapter: 'caches-memory-hierarchy',
    title: 'Three kinds of miss',
    load: () => import('./MissKinds.jsx'),
  },
  'write-policy-traffic': {
    chapter: 'caches-memory-hierarchy',
    title: 'Write-through or write-back',
    load: () => import('./WritePolicy.jsx'),
  },
  'amat-levels': {
    chapter: 'caches-memory-hierarchy',
    title: 'Average memory access time',
    load: () => import('./AmatFlow.jsx'),
  },
  'tiled-matmul-reuse': {
    chapter: 'caches-memory-hierarchy',
    title: 'Tiling a matrix multiply: reuse against on-chip capacity',
    load: () => import('./TiledMatmulReuse.jsx'),
  },
};
