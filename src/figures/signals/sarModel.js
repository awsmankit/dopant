// Model for sar-step-through: an ideal N-bit successive-approximation conversion (binary search), as in
// the chapter's table for Vin = 2.93 V, VREF = 5 V. The ideal code is floor(Vin × 2^N / VREF); a trial
// code is kept when its DAC voltage is at or below the held input.

export const VREF = 5;
export const BITS = 10;

export const lsb = (vref = VREF, bits = BITS) => vref / 2 ** bits;
export const codeToVolts = (code, vref = VREF, bits = BITS) => (code * vref) / 2 ** bits;
export const idealCode = (vin, vref = VREF, bits = BITS) =>
  Math.max(0, Math.min(2 ** bits - 1, Math.floor((vin * 2 ** bits) / vref + 1e-9)));

/**
 * The comparisons, MSB first. Each step: { bit, trialCode, trialV, keep, before: [lo, hi] (volts, the
 * range the answer could still be in before this comparison), after: [lo, hi], code (after the step) }.
 */
export function sarSteps(vin, vref = VREF, bits = BITS) {
  const target = (vin * 2 ** bits) / vref;
  const steps = [];
  let code = 0;
  for (let bit = bits - 1; bit >= 0; bit--) {
    const trialCode = code | (1 << bit);
    const keep = trialCode <= target + 1e-9;
    const before = [codeToVolts(code, vref, bits), codeToVolts(code + 2 ** (bit + 1), vref, bits)];
    if (keep) code = trialCode;
    const after = [codeToVolts(code, vref, bits), codeToVolts(code + 2 ** bit, vref, bits)];
    steps.push({ bit, trialCode, trialV: codeToVolts(trialCode, vref, bits), keep, before, after, code });
  }
  return steps;
}

export const bin = (code, bits = BITS) => code.toString(2).padStart(bits, '0');
