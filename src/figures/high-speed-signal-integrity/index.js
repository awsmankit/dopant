// Figures for "High-speed boards: signal integrity, impedance and power integrity". The maths lives in
// siModel.js (tested in siModel.test.js). The chapter also reuses figures from src/figures/signals/
// and src/figures/hardware3d/.
export const figures = {
  'trace-edge-vs-delay': {
    chapter: 'high-speed-signal-integrity',
    title: 'Is this trace a wire or a line?',
    load: () => import('./EdgeVsTrace.jsx'),
  },
  'load-termination-reflection': {
    chapter: 'high-speed-signal-integrity',
    title: 'The end of the line decides the echo',
    load: () => import('./LoadReflection.jsx'),
  },
};
