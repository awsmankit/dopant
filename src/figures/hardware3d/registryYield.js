// 2D yield, cost and packaging-density figures.
export const figures = {
  'wafer-bin-map': {
    chapter: 'dft-test-yield',
    title: 'Reading a wafer bin map',
    load: () => import('./WaferBinMap.jsx'),
  },
  'yield-vs-area-plot': {
    chapter: 'dft-test-yield',
    title: 'Yield and cost against die area',
    load: () => import('./YieldVsAreaPlot.jsx'),
  },
  'bump-pitch-density': {
    chapter: 'advanced-packaging-chiplets',
    title: 'Connection density against pitch',
    load: () => import('./BumpPitchDensity.jsx'),
  },
  'chiplet-cost-interactive': {
    chapter: 'advanced-packaging-chiplets',
    title: 'One big die or several chiplets',
    load: () => import('./ChipletCostInteractive.jsx'),
  },
  'reticle-field-limit': {
    chapter: 'manufacturing-lithography',
    title: 'The reticle limit',
    load: () => import('./ReticleFieldLimit.jsx'),
  },
};
