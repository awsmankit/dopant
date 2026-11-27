// 3D scenes of packages, memory stacks and boards.
export const figures = {
  'package-cross-section': {
    chapter: 'advanced-packaging-chiplets',
    title: 'Inside a 2.5D package: dies and HBM on a silicon interposer',
    load: () => import('./PackageCrossSection.jsx'),
  },
  'hbm-stack-structure': {
    chapter: 'memory-systems-for-ai',
    title: 'How an HBM stack gets its width',
    load: () => import('./HbmStackStructure.jsx'),
  },
  'pcb-4layer-stackup': {
    chapter: 'pcb-design-and-reading',
    title: 'A 4-layer board, peeled apart',
    load: () => import('./Pcb4LayerStackup.jsx'),
  },
  'package-gallery': {
    chapter: 'reading-datasheets',
    title: 'Package types side by side, at the same scale',
    load: () => import('./PackageGallery.jsx'),
  },
};
