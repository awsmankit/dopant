// Figures for "Signals, frequency and the oscilloscope" that are not in the shared signals/ folder.
// Data and maths live in scopeLessonsModel.js (tested in scopeLessonsModel.test.js); the scope screen,
// trace and cursor pieces are reused from ../signals/Scope.jsx.
export const figures = {
  'scope-controls-trigger': {
    chapter: 'signals-and-oscilloscope',
    title: 'The scope draws volts against time',
    load: () => import('./ScopeControls.jsx'),
  },
  'probe-ground-lead': {
    chapter: 'signals-and-oscilloscope',
    title: 'A long ground lead makes a clean edge ring',
    load: () => import('./ProbeGroundLead.jsx'),
  },
  'scope-screenshot-reading': {
    chapter: 'signals-and-oscilloscope',
    title: 'Read a scope screen',
    load: () => import('./ScopeScreenshot.jsx'),
  },
};
