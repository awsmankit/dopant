// Figures for the capacitors, inductors and RC timing chapter (rc-charge-plot lives in electronics/).
// The maths lives in capModel.js (tested in capModel.test.js).
export const figures = {
  'capacitor-current-slope': {
    chapter: 'capacitors-inductors-rc',
    title: "A capacitor's current follows the slope of its voltage",
    load: () => import('./CapacitorCurrentSlope.jsx'),
  },
  'rc-filter-bode': {
    chapter: 'capacitors-inductors-rc',
    title: 'An RC pair as a filter',
    load: () => import('./RcFilterBode.jsx'),
  },
  'rl-current-step': {
    chapter: 'capacitors-inductors-rc',
    title: 'An inductor will not let its current jump',
    load: () => import('./RlCurrentStep.jsx'),
  },
  'real-capacitor-model': {
    chapter: 'capacitors-inductors-rc',
    title: 'A real capacitor turns into an inductor',
    load: () => import('./RealCapacitorImpedance.jsx'),
  },
  'debounce-waveform': {
    chapter: 'capacitors-inductors-rc',
    title: 'Debouncing a push-button with RC',
    load: () => import('./DebounceWaveform.jsx'),
  },
};
