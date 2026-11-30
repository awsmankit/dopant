// Figures for "Designing an AI accelerator: from workload to architecture".
// Data and maths live in sizingModel.js (tested in sizingModel.test.js).
export const figures = {
  'workload-per-token': {
    chapter: 'designing-an-ai-accelerator',
    title: 'One token: how many bytes, how many operations',
    load: () => import('./WorkloadPerToken.jsx'),
  },
  'decode-bandwidth-bound': {
    chapter: 'designing-an-ai-accelerator',
    title: 'Memory bandwidth sets the decode speed',
    load: () => import('./DecodeBandwidth.jsx'),
  },
  'array-size-prefill': {
    chapter: 'designing-an-ai-accelerator',
    title: 'Prefill sets the array size',
    load: () => import('./ArraySize.jsx'),
  },
  'sizing-roofline': {
    chapter: 'designing-an-ai-accelerator',
    title: 'The ridge point sizes the on-chip memory',
    load: () => import('./SizingRoofline.jsx'),
  },
  'sizing-energy-breakdown': {
    chapter: 'designing-an-ai-accelerator',
    title: 'Where the decode power goes',
    load: () => import('./EnergyBreakdown.jsx'),
  },
  'sizing-worksheet': {
    chapter: 'designing-an-ai-accelerator',
    title: 'The sizing worksheet',
    load: () => import('./SizingWorksheet.jsx'),
  },
  'dse-tool-landscape': {
    chapter: 'designing-an-ai-accelerator',
    title: 'Exploration tools, from fast to detailed',
    load: () => import('./ToolLandscape.jsx'),
  },
};
