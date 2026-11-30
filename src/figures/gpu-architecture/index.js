// Figures for the gpu-architecture chapter that are not in the shared AI folder (src/figures/ai/).
// Data and maths live in gpuArchModel.js (tested in gpuArchModel.test.js).
export const figures = {
  'cpu-vs-gpu-throughput': {
    chapter: 'gpu-architecture',
    title: 'A few fast cores or thousands of slow lanes',
    load: () => import('./CpuVsGpu.jsx'),
  },
  'warp-latency-hiding': {
    chapter: 'gpu-architecture',
    title: 'More warps fill the waiting time',
    load: () => import('./WarpLatencyHiding.jsx'),
  },
  'tensor-core-race': {
    chapter: 'gpu-architecture',
    title: 'A tensor core multiplies whole tiles',
    load: () => import('./TensorCoreRace.jsx'),
  },
};
