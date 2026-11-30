// Figures for "Physical design: floorplan, place, route, and reading layouts".
// Data and maths live in pdModel.js (tested in pdModel.test.js). The chapter also reuses
// floorplan-annotated, clock-tree-htree, metal-stack-cross-section and klayout-cell-zoom from silicon3d/.
export const figures = {
  'pd-flow-stages': {
    chapter: 'physical-design-reading-layouts',
    title: 'Five stages turn a netlist into shapes',
    load: () => import('./PdStages.jsx'),
  },
  'congestion-heatmap': {
    chapter: 'physical-design-reading-layouts',
    title: 'Where the big blocks go decides the wires',
    load: () => import('./MacroFloorplan.jsx'),
  },
  'drc-lvs-check': {
    chapter: 'physical-design-reading-layouts',
    title: 'DRC checks the shapes; LVS checks the circuit',
    load: () => import('./DrcLvsCheck.jsx'),
  },
};
