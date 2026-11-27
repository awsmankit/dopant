export const figures = {
  'mosfet-cross-section': {
    chapter: 'transistors-bjt-mosfet',
    title: 'Inside an n-channel MOSFET',
    load: () => import('./MosfetCrossSection.jsx'),
  },
  'backside-power-cross-section': {
    chapter: 'transistor-scaling-devices',
    title: 'Backside power delivery',
    load: () => import('./BacksidePowerCrossSection.jsx'),
  },
  'metal-stack-cross-section': {
    chapter: 'physical-design-reading-layouts',
    title: 'The SKY130 metal stack',
    load: () => import('./MetalStackCrossSection.jsx'),
  },
  'rayleigh-interactive': {
    chapter: 'manufacturing-lithography',
    title: 'The Rayleigh resolution limit',
    load: () => import('./RayleighInteractive.jsx'),
  },
  'transistor-structures-3d': {
    chapter: 'transistor-scaling-devices',
    title: 'Planar, FinFET and nanosheet transistors',
    load: () => import('./TransistorStructures3D.jsx'),
  },
  'floorplan-annotated': {
    chapter: 'physical-design-reading-layouts',
    title: 'Annotated floorplan of a block',
    load: () => import('./FloorplanAnnotated.jsx'),
  },
  'klayout-cell-zoom': {
    chapter: 'physical-design-reading-layouts',
    title: 'Inside the SKY130 inv_1 cell',
    load: () => import('./KlayoutCellZoom.jsx'),
  },
  'damascene-sequence': {
    chapter: 'manufacturing-lithography',
    title: 'Building a copper wire by damascene',
    load: () => import('./DamasceneSequence.jsx'),
  },
  'fin-nanosheet-cross-sections': {
    chapter: 'transistor-scaling-devices',
    title: 'Reading FinFET and nanosheet cross-sections',
    load: () => import('./FinNanosheetCrossSections.jsx'),
  },
  'clock-tree-htree': {
    chapter: 'physical-design-reading-layouts',
    title: 'A balanced H-tree clock network',
    load: () => import('./ClockTreeHTree.jsx'),
  },
  'nldm-interpolation': {
    chapter: 'synthesis-standard-cells',
    title: 'Interpolating a Liberty delay table',
    load: () => import('./NldmInterpolation.jsx'),
  },
};
