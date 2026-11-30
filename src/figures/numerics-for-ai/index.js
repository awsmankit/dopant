// Figures for "Number formats and quantization" that are not in the shared ai/ folder (the chapter also
// reuses format-bit-layouts, representable-values-number-line and mac-unit-by-format from there).
// Data and maths live in numericsModel.js (tested in numericsModel.test.js); bit-level encode and decode
// come from ../ai/formatsModel.js.
export const figures = {
  'fp8-code-chart': {
    chapter: 'numerics-for-ai',
    title: 'Two ways to spend one byte',
    load: () => import('./Fp8CodeChart.jsx'),
  },
  'narrow-sum-stall': {
    chapter: 'numerics-for-ai',
    title: 'A narrow sum stops growing',
    load: () => import('./SumStall.jsx'),
  },
  'int8-scale-zero-point': {
    chapter: 'numerics-for-ai',
    title: 'Scale and zero point',
    load: () => import('./Int8ScaleZero.jsx'),
  },
  'outlier-block-scaling': {
    chapter: 'numerics-for-ai',
    title: 'One outlier, one scale',
    load: () => import('./OutlierBlocks.jsx'),
  },
};
