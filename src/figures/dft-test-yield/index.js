// Figures for "Design for test, yield and binning". The yield-vs-area plot and the wafer bin map are
// reused from ../hardware3d/. Data and maths live in dftModel.js (tested in dftModel.test.js).
export const figures = {
  'stuck-at-fault-finder': {
    chapter: 'dft-test-yield',
    title: 'Break a wire, then find a test that catches it',
    load: () => import('./StuckAtFault.jsx'),
  },
  'scan-chain-mechanics': {
    chapter: 'dft-test-yield',
    title: 'A scan chain: shift in, capture, shift out',
    load: () => import('./ScanChain.jsx'),
  },
  'defect-level-coverage': {
    chapter: 'dft-test-yield',
    title: 'High coverage still lets bad chips through',
    load: () => import('./DefectLevel.jsx'),
  },
  'march-test-mbist': {
    chapter: 'dft-test-yield',
    title: 'Memory BIST: a march test finds a bad cell',
    load: () => import('./MarchTest.jsx'),
  },
  'boundary-scan-extest': {
    chapter: 'dft-test-yield',
    title: 'Boundary scan tests the solder joints you cannot reach',
    load: () => import('./BoundaryScan.jsx'),
  },
};
