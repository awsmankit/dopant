// Figures for the last chapter: from AI engineer to AI chip designer.
// Data and helpers live in careerModel.js (tested in careerModel.test.js).
export const figures = {
  'chip-team-map': {
    chapter: 'career-path-ai-chip-designer',
    title: 'Eight jobs, one chip',
    load: () => import('./ChipTeamMap.jsx'),
  },
  'first-role-path': {
    chapter: 'career-path-ai-chip-designer',
    title: 'From AI engineer to a first role',
    load: () => import('./FirstRolePath.jsx'),
  },
  'portfolio-picker': {
    chapter: 'career-path-ai-chip-designer',
    title: 'Pick the project that proves the role',
    load: () => import('./PortfolioPicker.jsx'),
  },
  'open-tools-map': {
    chapter: 'career-path-ai-chip-designer',
    title: 'An open tool for every stage',
    load: () => import('./OpenToolsMap.jsx'),
  },
  'three-pass-reading': {
    chapter: 'career-path-ai-chip-designer',
    title: 'Read a chip paper like a reviewer',
    load: () => import('./ThreePassReading.jsx'),
  },
};
