// Figures for "AI on small devices: running a model on a Pi or a microcontroller".
// Data and maths live in edgeAiModel.js (tested in edgeAiModel.test.js).
export const figures = {
  'edge-or-cloud': {
    chapter: 'ai-on-small-devices',
    title: 'Where should the model run?',
    load: () => import('./EdgeOrCloud.jsx'),
  },
  'model-fit-bars': {
    chapter: 'ai-on-small-devices',
    title: 'Will the model fit?',
    load: () => import('./ModelFit.jsx'),
  },
  'int8-number-line': {
    chapter: 'ai-on-small-devices',
    title: 'Storing weights as int8',
    load: () => import('./Int8Line.jsx'),
  },
  'dense-mac-grid': {
    chapter: 'ai-on-small-devices',
    title: 'A dense layer: one MAC per weight',
    load: () => import('./DenseGrid.jsx'),
  },
  'conv-mac-window': {
    chapter: 'ai-on-small-devices',
    title: 'A convolution: few weights, many MACs',
    load: () => import('./ConvWindow.jsx'),
  },
  'mac-latency-bars': {
    chapter: 'ai-on-small-devices',
    title: 'From MACs to milliseconds',
    load: () => import('./LatencyBars.jsx'),
  },
  'deploy-paths': {
    chapter: 'ai-on-small-devices',
    title: 'One model, four kinds of target',
    load: () => import('./DeployPaths.jsx'),
  },
};
