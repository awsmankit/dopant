// Figures for "Modern CPUs: superscalar, out-of-order, branch prediction, SIMD".
// Data and maths live in microModel.js, branchModel.js and oooModel.js (each with a node:test file).
// branchModel, oooModel and BranchPredictorFsm started as unreviewed drafts; they were checked line by
// line, their numbers re-worked by hand, and extended here.
export const figures = {
  'superscalar-issue-width': {
    chapter: 'modern-cpu-microarchitecture',
    title: 'A wider core only helps when there is independent work',
    load: () => import('./IssueWidth.jsx'),
  },
  'branch-predictor-fsm': {
    chapter: 'modern-cpu-microarchitecture',
    title: 'A two-bit counter shrugs off one surprise',
    load: () => import('./BranchPredictorFsm.jsx'),
  },
  'mispredict-cost': {
    chapter: 'modern-cpu-microarchitecture',
    title: 'A few wrong guesses cost a wide core half its speed',
    load: () => import('./MispredictCost.jsx'),
  },
  'ooo-pipeline-structures': {
    chapter: 'modern-cpu-microarchitecture',
    title: 'Run out of order, commit in order',
    load: () => import('./OooTimeline.jsx'),
  },
  'register-renaming': {
    chapter: 'modern-cpu-microarchitecture',
    title: 'Renaming removes waits that only share a name',
    load: () => import('./RegisterRenaming.jsx'),
  },
  'simd-vector-lanes': {
    chapter: 'modern-cpu-microarchitecture',
    title: 'One instruction adds several numbers at once',
    load: () => import('./SimdLanes.jsx'),
  },
};
