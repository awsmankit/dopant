// Figures for "Manufacturing: wafers, lithography and process steps". The maths lives in lithoModel.js
// (tested in lithoModel.test.js). The chapter also reuses rayleigh-interactive and damascene-sequence
// (src/figures/silicon3d/) and reticle-field-limit (src/figures/hardware3d/).
export const figures = {
  'fab-process-loop': {
    chapter: 'manufacturing-lithography',
    title: 'Build one layer: the fab loop',
    load: () => import('./FabProcessLoop.jsx'),
  },
  'multi-patterning-split': {
    chapter: 'manufacturing-lithography',
    title: 'Split a dense pattern across masks',
    load: () => import('./MultiPatterningSplit.jsx'),
  },
  'opc-line-end': {
    chapter: 'manufacturing-lithography',
    title: 'Optical proximity correction',
    load: () => import('./OpcLineEnd.jsx'),
  },
};
