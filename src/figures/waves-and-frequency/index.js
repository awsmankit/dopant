// Figures for "Waves and frequency". The maths lives in wavesModel.js (tested in wavesModel.test.js);
// the plain voltage-against-time graph pieces are in Plot.jsx. Two more figures in this chapter,
// waveform-gallery and square-wave-harmonics, live in ../signals/.
export const figures = {
  'dc-ac-amplitude': {
    chapter: 'waves-and-frequency',
    title: 'DC stays put, AC swings both ways',
    load: () => import('./DcAcAmplitude.jsx'),
  },
  'period-frequency': {
    chapter: 'waves-and-frequency',
    title: 'Count the cycles in one second: that is the frequency',
    load: () => import('./PeriodFrequency.jsx'),
  },
  'frequency-ladder': {
    chapter: 'waves-and-frequency',
    title: 'From mains to a chip clock: a ladder of frequencies',
    load: () => import('./FrequencyLadder.jsx'),
  },
  'sine-circle-phase': {
    chapter: 'waves-and-frequency',
    title: 'A sine wave is a point going round a circle',
    load: () => import('./SineCirclePhase.jsx'),
  },
  'duty-cycle': {
    chapter: 'waves-and-frequency',
    title: 'Duty cycle: how much of each period the wave is high',
    load: () => import('./DutyCycle.jsx'),
  },
};
