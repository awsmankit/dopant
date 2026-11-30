// Figures for "Analog and mixed-signal blocks". The maths lives in amsModel.js (tested in
// amsModel.test.js). The NRZ-against-PAM4 eye is reused from src/figures/signals/.
export const figures = {
  'analog-die-map': {
    chapter: 'analog-mixed-signal-blocks',
    title: 'Where the analog blocks sit on a digital die',
    load: () => import('./DieMap.jsx'),
  },
  'pll-block-diagram': {
    chapter: 'analog-mixed-signal-blocks',
    title: 'A PLL locks the VCO to N × the reference',
    load: () => import('./PllLock.jsx'),
  },
  'adc-jitter-limit': {
    chapter: 'analog-mixed-signal-blocks',
    title: 'Clock jitter limits what an ADC can resolve',
    load: () => import('./JitterSnr.jsx'),
  },
  'serdes-link-diagram': {
    chapter: 'analog-mixed-signal-blocks',
    title: 'Equalisers undo the smear; the CDR picks the moment',
    load: () => import('./SerdesEq.jsx'),
  },
  'bandgap-ptat-ctat': {
    chapter: 'analog-mixed-signal-blocks',
    title: 'A bandgap reference: two slopes that cancel',
    load: () => import('./BandgapFlat.jsx'),
  },
  'esd-io-cell': {
    chapter: 'analog-mixed-signal-blocks',
    title: 'An I/O cell steers a static spark around the core',
    load: () => import('./EsdZap.jsx'),
  },
  'mismatch-vs-area': {
    chapter: 'analog-mixed-signal-blocks',
    title: 'Matching costs area: a Monte Carlo of a transistor pair',
    load: () => import('./MismatchMc.jsx'),
  },
};
