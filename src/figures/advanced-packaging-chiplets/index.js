// Figures for "Advanced packaging and chiplets" that are not in the shared hardware3d/ folder (which holds
// the 3D package, the pitch-density plot and the chiplet yield calculator this chapter also uses).
// Data and maths live in packagingModel.js (tested in packagingModel.test.js).
export const figures = {
  'die-joining-styles': {
    chapter: 'advanced-packaging-chiplets',
    title: 'Side by side or stacked',
    load: () => import('./DieJoiningStyles.jsx'),
  },
  'ucie-shoreline': {
    chapter: 'advanced-packaging-chiplets',
    title: 'Bandwidth per millimetre of die edge',
    load: () => import('./UcieShoreline.jsx'),
  },
  'known-good-die': {
    chapter: 'advanced-packaging-chiplets',
    title: 'Test every die before it goes in',
    load: () => import('./KnownGoodDie.jsx'),
  },
  'cte-mismatch': {
    chapter: 'advanced-packaging-chiplets',
    title: 'Heat makes the substrate outgrow the silicon',
    load: () => import('./CteMismatch.jsx'),
  },
};
