// Number formats and the CMOS inverter transfer curve.
export const figures = {
  'fp-bit-layouts': {
    chapter: 'binary-arithmetic-number-formats',
    title: 'One number, three floating-point layouts',
    load: () => import('./FpBitLayouts.jsx'),
  },
  'inverter-vtc': {
    chapter: 'cmos-logic-gates',
    title: "The inverter's transfer curve",
    load: () => import('./InverterVtc.jsx'),
  },
  'float-number-line': {
    chapter: 'binary-arithmetic-number-formats',
    title: 'Floating-point values get sparser as numbers grow',
    load: () => import('./FloatNumberLine.jsx'),
  },
};
