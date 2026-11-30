// Figures for "Systolic arrays and dataflow" that are not in the shared ai/ folder (the 2 × 2 trace,
// fill and drain, dataflows, tiling and TPU figures live there). Data and maths live in
// systolicLessonsModel.js (tested in systolicLessonsModel.test.js).
export const figures = {
  'pass-vs-fetch-energy': {
    chapter: 'systolic-arrays-dataflow',
    title: 'Fetch once, then pass it on',
    load: () => import('./PassVsFetch.jsx'),
  },
  'row-stationary-mapping': {
    chapter: 'systolic-arrays-dataflow',
    title: 'Row stationary: one filter row per PE',
    load: () => import('./RowStationary.jsx'),
  },
};
