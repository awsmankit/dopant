// Figures for "Amplifiers, op-amps and analog basics". The maths lives in opampModel.js (tested in
// opampModel.test.js); shared drawing pieces in opampParts.jsx.
export const figures = {
  'opamp-open-loop': {
    chapter: 'op-amps-analog-basics',
    title: 'An op-amp on its own: huge gain, tiny window',
    load: () => import('./OpenLoopTransfer.jsx'),
  },
  'opamp-noninverting-waveform': {
    chapter: 'op-amps-analog-basics',
    title: 'Feedback sets the gain',
    load: () => import('./NonInvertingWaveform.jsx'),
  },
  'opamp-core-circuits': {
    chapter: 'op-amps-analog-basics',
    title: 'Five circuits, two rules',
    load: () => import('./CoreCircuits.jsx'),
  },
  'schmitt-trigger-hysteresis': {
    chapter: 'op-amps-analog-basics',
    title: 'Hysteresis stops the chatter',
    load: () => import('./SchmittHysteresis.jsx'),
  },
  'opamp-gain-bandwidth': {
    chapter: 'op-amps-analog-basics',
    title: 'More gain, less bandwidth',
    load: () => import('./GainBandwidth.jsx'),
  },
  'opamp-datasheet-compare': {
    chapter: 'op-amps-analog-basics',
    title: 'Will this op-amp do the job?',
    load: () => import('./DatasheetCompare.jsx'),
  },
  'sensor-front-end': {
    chapter: 'op-amps-analog-basics',
    title: 'A sensor front end, from millivolts to an ADC',
    load: () => import('./SensorFrontEnd.jsx'),
  },
};
