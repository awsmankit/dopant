// Figures for two chapters: capacitors-rc-timing (capacitor basics, RC charging, debouncing) and
// capacitors-inductors-rc (filters, inductors and real capacitors). rc-charge-plot lives in electronics/.
// The maths lives in capModel.js (tested in capModel.test.js).
export const figures = {
  'capacitor-stores-charge': {
    chapter: 'capacitors-rc-timing',
    title: 'A capacitor stores charge: Q = C × V',
    load: () => import('./CapacitorStoresCharge.jsx'),
  },
  'capacitor-current-slope': {
    chapter: 'capacitors-rc-timing',
    title: "A capacitor's current follows the slope of its voltage",
    load: () => import('./CapacitorCurrentSlope.jsx'),
  },
  'rc-gap-current': {
    chapter: 'capacitors-rc-timing',
    title: 'Why charging slows down',
    load: () => import('./RcGapCurrent.jsx'),
  },
  'debounce-waveform': {
    chapter: 'capacitors-rc-timing',
    title: 'Debouncing a push-button with RC',
    load: () => import('./DebounceWaveform.jsx'),
  },
  'capacitor-impedance': {
    chapter: 'capacitors-inductors-rc',
    title: "A capacitor's impedance falls as the frequency rises",
    load: () => import('./CapacitorImpedance.jsx'),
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
};
