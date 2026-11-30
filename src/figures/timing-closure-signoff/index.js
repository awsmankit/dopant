// Figures for "Timing closure, power integrity and signoff".
// Data and maths live in signoffModel.js (tested in signoffModel.test.js).
export const figures = {
  'sta-graph-arrival': {
    chapter: 'timing-closure-signoff',
    title: 'Static timing: one pass covers every path',
    load: () => import('./StaGraph.jsx'),
  },
  'slack-timeline': {
    chapter: 'timing-closure-signoff',
    title: 'Setup and hold slack on one path',
    load: () => import('./SlackTimeline.jsx'),
  },
  'ocv-common-path': {
    chapter: 'timing-closure-signoff',
    title: 'Corners, variation and the shared clock trunk',
    load: () => import('./OcvCommonPath.jsx'),
  },
  'timing-report-annotated': {
    chapter: 'timing-closure-signoff',
    title: 'Read a timing report line by line',
    load: () => import('./TimingReport.jsx'),
  },
  'closure-loop': {
    chapter: 'timing-closure-signoff',
    title: 'Closing timing: one fix for setup, another for hold',
    load: () => import('./ClosureLoop.jsx'),
  },
  'ir-drop-em': {
    chapter: 'timing-closure-signoff',
    title: 'Power integrity: voltage drop and wire wear-out',
    load: () => import('./IrDropEm.jsx'),
  },
  'signoff-checklist': {
    chapter: 'timing-closure-signoff',
    title: 'The signoff checklist',
    load: () => import('./SignoffChecklist.jsx'),
  },
};
