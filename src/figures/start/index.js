// Figures for the "Start here" part: the big picture of how AI chips are made.
// Data and maths live in startModel.js (tested in startModel.test.js).
export const figures = {
  'chip-zoom': {
    chapter: 'big-picture',
    title: 'Zoom into a chip',
    load: () => import('./ChipZoom.jsx'),
  },
  'stack-diagram': {
    chapter: 'big-picture',
    title: 'One op, ten layers',
    load: () => import('./StackDiagram.jsx'),
  },
  'chip-lifecycle-timeline': {
    chapter: 'big-picture',
    title: 'A chip project, and its one-way door',
    load: () => import('./ChipLifecycle.jsx'),
  },
  'roles-overlap': {
    chapter: 'big-picture',
    title: 'Who builds a chip, and where you already fit',
    load: () => import('./RolesOverlap.jsx'),
  },
  'industry-structure-diagram': {
    chapter: 'big-picture',
    title: 'Who makes what',
    load: () => import('./IndustryFlow.jsx'),
  },
  'op-intensity-batch': {
    chapter: 'big-picture',
    title: 'The same op wants different hardware',
    load: () => import('./OpIntensity.jsx'),
  },
  'nre-breakeven-plot': {
    chapter: 'big-picture',
    title: 'When a custom chip pays for itself',
    load: () => import('./NreBreakeven.jsx'),
  },
};
