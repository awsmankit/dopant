// Figures for "Memory systems for AI: SRAM, DRAM and HBM". The chapter also reuses
// bandwidth-width-rate-chart, accelerator-memory-hierarchy, decode-memory-bound-by-chip (src/figures/ai/)
// and hbm-stack-structure (src/figures/hardware3d/). Maths in memorySystemsModel.js (tested).
export const figures = {
  'memory-wall-ridge': {
    chapter: 'memory-systems-for-ai',
    title: 'The same kernel, three GPU generations',
    load: () => import('./MemoryWall.jsx'),
  },
  'dram-families-wiring': {
    chapter: 'memory-systems-for-ai',
    title: 'Four ways to wire DRAM to a processor',
    load: () => import('./DramFamilies.jsx'),
  },
  'kv-cache-batch-capacity': {
    chapter: 'memory-systems-for-ai',
    title: 'The KV cache fills the memory',
    load: () => import('./KvCacheBatch.jsx'),
  },
};
