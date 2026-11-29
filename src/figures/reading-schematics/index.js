// Figures for the "Reading schematics" chapter that are not shared with other chapters.
// The chapter also reuses figures from ../reading/ (symbols, junctions, sub-circuits, the Uno sheet,
// the LED and button circuit). Data and connectivity rules live in schematicModel.js (tested).
export const figures = {
  'schematic-connectivity': {
    chapter: 'reading-schematics',
    title: 'Move a part, the circuit stays the same',
    load: () => import('./SchematicConnectivity.jsx'),
  },
  'net-labels-connect': {
    chapter: 'reading-schematics',
    title: 'Names connect, too',
    load: () => import('./NetLabelsConnect.jsx'),
  },
};
