// Figures for "A field guide to reading hardware drawings and documents". The chapter also reuses three
// figures from ../reading/ (reading-method-annotated, document-map, pinout-register-read).
// Data and maths live in drawingsModel.js (tested in drawingsModel.test.js).
export const figures = {
  'active-low-pin': {
    chapter: 'reading-hardware-drawings',
    title: 'Asserted can mean 0 V',
    load: () => import('./ActiveLowPin.jsx'),
  },
  'schematic-labels': {
    chapter: 'reading-hardware-drawings',
    title: 'Names connect, letters identify',
    load: () => import('./SchematicLabels.jsx'),
  },
  'unit-letters-compare': {
    chapter: 'reading-hardware-drawings',
    title: 'One letter, a factor of a thousand',
    load: () => import('./UnitSizes.jsx'),
  },
  'tpu-peak-vs-measured': {
    chapter: 'reading-hardware-drawings',
    title: 'The headline against the measurements',
    load: () => import('./TpuPeakVsMeasured.jsx'),
  },
};
