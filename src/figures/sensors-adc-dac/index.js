// Figures for "Sensors and the analog world: ADCs and DACs". The maths lives in sensorsModel.js
// (tested in sensorsModel.test.js). The staircase, SAR, aliasing and PWM figures live in signals/.
export const figures = {
  'thermistor-divider-schematic': {
    chapter: 'sensors-adc-dac',
    title: 'From temperature to a number, and back',
    load: () => import('./ThermistorChain.jsx'),
  },
  'sensor-scale-to-adc-range': {
    chapter: 'sensors-adc-dac',
    title: "Stretch the sensor's range over the ADC's range",
    load: () => import('./ScaleToRange.jsx'),
  },
  'adc-source-impedance-settling': {
    chapter: 'sensors-adc-dac',
    title: "The source has 12 µs to fill the ADC's capacitor",
    load: () => import('./SourceSettling.jsx'),
  },
};
