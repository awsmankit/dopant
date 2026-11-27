// Model for adc-transfer-staircase: an ideal N-bit ADC, code = floor(Vin × 2^N / VREF) (chapter: "An
// input of 2.0 V falls in the range for code 3 (1.875 V to 2.5 V)"). Quantisation error is measured
// against the voltage a code stands for: the bottom of its step (error 0 to -1 LSB) or its middle
// (error -0.5 to +0.5 LSB, the bound the chapter and datasheet quote, which a real ADC gets by placing
// its first transition at 0.5 LSB).
import { lsb, idealCode } from './sarModel.js';

export { lsb };
export const adcCode = (vin, vref, bits) => idealCode(vin, vref, bits);
export const stepRange = (code, vref, bits) => [code * lsb(vref, bits), (code + 1) * lsb(vref, bits)];

/** Voltage a code stands for: 'bottom' of its step or 'middle'. */
export const codeVoltage = (code, vref, bits, mode = 'middle') => (code + (mode === 'middle' ? 0.5 : 0)) * lsb(vref, bits);

/** Quantisation error in LSB: (voltage the code stands for − input) / LSB. */
export const errorLsb = (vin, vref, bits, mode = 'middle') =>
  (codeVoltage(adcCode(vin, vref, bits), vref, bits, mode) - vin) / lsb(vref, bits);
