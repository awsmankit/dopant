// Signals over time: oscilloscopes, ADCs, serial protocols and high-speed links.
// Shared pieces: Scope.jsx (oscilloscope-style display) and scopeModel.js.
export const figures = {
  'square-wave-harmonics': {
    chapter: 'signals-and-oscilloscope',
    title: 'Build a square wave from sine waves',
    load: () => import('./SquareWaveHarmonics.jsx'),
  },
  'uart-frame-timing': {
    chapter: 'serial-buses-uart-i2c-spi',
    title: 'One UART byte on the wire',
    load: () => import('./UartFrameTiming.jsx'),
  },
  'sar-step-through': {
    chapter: 'sensors-adc-dac',
    title: 'Successive approximation is a binary search',
    load: () => import('./SarStepThrough.jsx'),
  },
  'aliasing-waveform': {
    chapter: 'sensors-adc-dac',
    title: 'A fast signal sampled too slowly turns into a slow one',
    load: () => import('./AliasingWaveform.jsx'),
  },
  'adc-transfer-staircase': {
    chapter: 'sensors-adc-dac',
    title: 'An ADC turns a voltage into a staircase of codes',
    load: () => import('./AdcTransferStaircase.jsx'),
  },
  'i2c-write-read-timing': {
    chapter: 'serial-buses-uart-i2c-spi',
    title: 'Reading a temperature over I2C, edge by edge',
    load: () => import('./I2cWriteReadTiming.jsx'),
  },
  'spi-mode0-timing': {
    chapter: 'serial-buses-uart-i2c-spi',
    title: 'One SPI byte each way at once',
    load: () => import('./SpiMode0Timing.jsx'),
  },
  'scope-bandwidth-edge': {
    chapter: 'signals-and-oscilloscope',
    title: 'A slow scope makes a fast edge look slow',
    load: () => import('./ScopeBandwidthEdge.jsx'),
  },
  'logic-levels-noise-margin': {
    chapter: 'signals-and-oscilloscope',
    title: 'Logic levels are voltage ranges, and noise margin is the gap',
    load: () => import('./LogicLevelsNoiseMargin.jsx'),
  },
  'eye-diagram-annotated': {
    chapter: 'high-speed-signal-integrity',
    title: 'Reading an eye diagram, and watching loss close it',
    load: () => import('./EyeDiagramAnnotated.jsx'),
  },
  'bounce-diagram-lattice': {
    chapter: 'high-speed-signal-integrity',
    title: 'Reflections bounce until they die out',
    load: () => import('./BounceDiagramLattice.jsx'),
  },
  'i2c-pullup-rise-plot': {
    chapter: 'serial-buses-uart-i2c-spi',
    title: 'The pull-up resistor sets how fast I2C lines rise',
    load: () => import('./I2cPullupRisePlot.jsx'),
  },
  'pwm-rc-dac-waveform': {
    chapter: 'sensors-adc-dac',
    title: 'A PWM pin plus an RC filter makes a slow, rippling DAC',
    load: () => import('./PwmRcDacWaveform.jsx'),
  },
  'nrz-vs-pam4-eye': {
    chapter: 'analog-mixed-signal-blocks',
    title: 'NRZ against PAM4 at 56 Gb/s',
    load: () => import('./NrzVsPam4Eye.jsx'),
  },
  'waveform-gallery': {
    chapter: 'signals-and-oscilloscope',
    title: 'Five waveforms and what each measurement means',
    load: () => import('./WaveformGallery.jsx'),
  },
  'pdn-impedance-profile': {
    chapter: 'high-speed-signal-integrity',
    title: 'The PDN impedance, and where board capacitors run out',
    load: () => import('./PdnImpedanceProfile.jsx'),
  },
};
