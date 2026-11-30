// Figures for "The roofline model and finding the bottleneck". The chapter also reuses four figures
// from src/figures/ai/ (roofline-anatomy, roofline-a100-precisions, roofline-kernel-placement,
// decode-throughput-vs-batch). Maths lives in rooflineLessonsModel.js (tested in its .test.js).
export const figures = {
  'ridge-point-by-generation': {
    chapter: 'roofline-bottleneck-analysis',
    title: 'The ridge point moves right each generation',
    load: () => import('./RidgeByGeneration.jsx'),
  },
  'tpu-v1-roofline': {
    chapter: 'roofline-bottleneck-analysis',
    title: 'The first TPU against its roofline',
    load: () => import('./TpuRoofline.jsx'),
  },
  'hierarchical-roofline': {
    chapter: 'roofline-bottleneck-analysis',
    title: 'Below the roof: ceilings and on-chip memory',
    load: () => import('./HierarchicalRoofline.jsx'),
  },
};
