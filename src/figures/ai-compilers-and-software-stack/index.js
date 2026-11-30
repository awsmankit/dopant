// Figures for "The software stack: from PyTorch to kernels". Data and maths live in compilerModel.js
// (tested in compilerModel.test.js).
export const figures = {
  'compiler-stack-layers': {
    chapter: 'ai-compilers-and-software-stack',
    title: 'From one line of PyTorch to the chip',
    load: () => import('./StackLayers.jsx'),
  },
  'graph-capture-breaks': {
    chapter: 'ai-compilers-and-software-stack',
    title: 'Graph capture, and what a graph break costs',
    load: () => import('./GraphCapture.jsx'),
  },
  'fusion-traffic': {
    chapter: 'ai-compilers-and-software-stack',
    title: 'Fusion removes trips to memory',
    load: () => import('./FusionTraffic.jsx'),
  },
  'hlo-reading-annotated': {
    chapter: 'ai-compilers-and-software-stack',
    title: 'One function, lowered step by step',
    load: () => import('./LoweringSteps.jsx'),
  },
  'tiled-matmul-loop-nest': {
    chapter: 'ai-compilers-and-software-stack',
    title: 'Pick a tile: less traffic, more on-chip memory',
    load: () => import('./TileSize.jsx'),
  },
  'profiler-timeline': {
    chapter: 'ai-compilers-and-software-stack',
    title: 'Kernel launches on a timeline',
    load: () => import('./LaunchTimeline.jsx'),
  },
  'new-chip-software-coverage': {
    chapter: 'ai-compilers-and-software-stack',
    title: 'A new chip runs only what its software covers',
    load: () => import('./NewChipCoverage.jsx'),
  },
};
