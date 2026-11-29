// Figures for "Printed circuit boards: reading and designing them". The data and maths live in
// pcbModel.js (tested in pcbModel.test.js); BoardArt.jsx draws the shared example board.
// The chapter also reuses two figures from hardware3d/: pcb-4layer-stackup and footprint-anatomy.
export const figures = {
  'pcb-layer-viewer': {
    chapter: 'pcb-design-and-reading',
    title: 'Read a board one layer at a time',
    load: () => import('./LayerViewer.jsx'),
  },
  'schematic-to-board-flow': {
    chapter: 'pcb-design-and-reading',
    title: 'From schematic to fabricated board',
    load: () => import('./DesignFlow.jsx'),
  },
  'drc-clearance-route': {
    chapter: 'pcb-design-and-reading',
    title: 'Route a trace, and let the design-rule check judge it',
    load: () => import('./DrcRoute.jsx'),
  },
  'trace-current-plot': {
    chapter: 'pcb-design-and-reading',
    title: 'Wider traces carry more current',
    load: () => import('./TraceCurrent.jsx'),
  },
  'return-path-plane': {
    chapter: 'pcb-design-and-reading',
    title: 'The return current runs under the trace',
    load: () => import('./ReturnPath.jsx'),
  },
};
