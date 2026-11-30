// Figures for "Binary, arithmetic and number formats" that are not in the shared logic/ folder (the
// ripple adder, the float bit layouts and the float number line live there). Data and maths live in
// arithModel.js (tested in arithModel.test.js); wheel.jsx draws the shared two's-complement wheel.
export const figures = {
  'one-bit-adder': {
    chapter: 'binary-arithmetic-number-formats',
    title: 'Adding two bits, then three',
    load: () => import('./OneBitAdder.jsx'),
  },
  'twos-complement-wheel': {
    chapter: 'binary-arithmetic-number-formats',
    title: 'Negative numbers on a wheel',
    load: () => import('./TwosWheel.jsx'),
  },
  'overflow-wheel': {
    chapter: 'binary-arithmetic-number-formats',
    title: 'Overflow: the sum falls off the wheel',
    load: () => import('./OverflowWheel.jsx'),
  },
  'multiplier-partial-products': {
    chapter: 'binary-arithmetic-number-formats',
    title: 'A multiplier is a square of AND gates',
    load: () => import('./MultiplierGrid.jsx'),
  },
};
