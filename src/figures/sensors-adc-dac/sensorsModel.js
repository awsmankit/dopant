// Maths for the "Sensors and the analog world" figures. Every number comes from the chapter
// (src/content/sensors-adc-dac.md) and its sources; sensorsModel.test.js checks them by hand.

// The Uno's ADC: 10 bits against the 5 V default reference (ATmega328P datasheet, section 24).
export const VREF = 5;
export const BITS = 10;
export const CODES = 2 ** BITS; // 1024
export const LSB = VREF / CODES; // 4.883 mV

/**
 * Ideal ADC code: Vin × 1024 / VREF rounded to the nearest whole number and kept in 0..1023. The
 * datasheet puts the ideal first transition at 0.5 LSB, which is what makes the error ±0.5 LSB.
 */
export function adcCode(vin, vref = VREF, bits = BITS) {
  const n = 2 ** bits;
  return Math.min(n - 1, Math.max(0, Math.round((vin * n) / vref)));
}

// ---------------------------------------------------------------------------------------------
// Thermistor in a divider: 5 V, fixed 10 kΩ on top, Vishay NTCLE100E3 10 kΩ NTC to ground.

export const R_FIXED = 10_000;
export const R25 = 10_000;
export const T25 = 298.15; // 25 °C in kelvin
export const BETA = 3977; // B25/85 from the datasheet, kelvin

/** Datasheet table points quoted in the chapter (°C, Ω). */
export const NTC_TABLE = [
  [0, 32_554],
  [15, 15_698],
  [20, 12_488],
  [25, 10_000],
  [50, 3605],
  [85, 1070],
  [100, 677.3],
];

const K = 273.15;

/** Thermistor resistance from the beta equation: R = R25 × exp[B (1/T − 1/T25)]. */
export const ntcRBeta = (tC) => R25 * Math.exp(BETA * (1 / (tC + K) - 1 / T25));

/**
 * The thermistor itself: the datasheet table, with ln R interpolated linearly in 1/T between the
 * quoted points (the form the beta equation has, so the curve passes through every table value).
 */
export function ntcR(tC) {
  const t = Math.min(100, Math.max(0, tC));
  let i = 0;
  while (i < NTC_TABLE.length - 2 && t > NTC_TABLE[i + 1][0]) i++;
  const [t0, r0] = NTC_TABLE[i];
  const [t1, r1] = NTC_TABLE[i + 1];
  const f = (1 / (t + K) - 1 / (t0 + K)) / (1 / (t1 + K) - 1 / (t0 + K));
  return Math.exp(Math.log(r0) + f * (Math.log(r1) - Math.log(r0)));
}

/** Temperature (°C) from resistance, the beta equation turned round: 1/T = 1/T25 + ln(R/R25)/B. */
export const ntcT = (r) => 1 / (1 / T25 + Math.log(r / R25) / BETA) - K;

/** Divider output with the thermistor at the bottom. */
export const dividerV = (rNtc, vs = VREF, rFixed = R_FIXED) => (vs * rNtc) / (rFixed + rNtc);

/** Resistance the software works out from a code (the reference cancels): R = Rfixed × code / (1024 − code). */
export const rFromCode = (code, rFixed = R_FIXED) => (rFixed * code) / (CODES - code);

/** Thévenin resistance the ADC pin sees: Rfixed in parallel with the thermistor. */
export const sourceR = (rNtc, rFixed = R_FIXED) => (rFixed * rNtc) / (rFixed + rNtc);

/** The whole chain at one temperature: sensor → divider → ADC → software. */
export function thermistorChain(tC) {
  const r = ntcR(tC);
  const v = dividerV(r);
  const code = adcCode(v);
  const rBack = code > 0 && code < CODES - 1 ? rFromCode(code) : NaN;
  const tBack = Number.isFinite(rBack) ? ntcT(rBack) : NaN;
  // kelvin per count here: one LSB divided by the divider's slope dV/dT (central difference)
  const a = Math.max(0, tC - 0.01);
  const b = Math.min(100, tC + 0.01);
  const slope = (dividerV(ntcR(b)) - dividerV(ntcR(a))) / (b - a); // V per kelvin (negative)
  return { tC, r, v, code, rBack, tBack, slope, kPerCount: LSB / Math.abs(slope), rSource: sourceR(r) };
}

// ---------------------------------------------------------------------------------------------
// Scaling a thermocouple into the ADC's range (TI SBAA274A: type K gives −6.458 mV to 54.886 mV over
// −270 °C to 1370 °C, and 39.48 µV/°C at 0 °C). Here the cold junction is at 0 °C, so a hot end from
// 0 °C to 1370 °C gives 0 to 54.886 mV.

export const TC_SPAN = 54.886e-3; // volts at 1370 °C, cold junction at 0 °C
export const TC_SENS = 39.48e-6; // volts per kelvin at 0 °C
export const GAIN_OPTIONS = [1, 2, 5, 10, 20, 50, 91, 200, 500, 1000];

/** What an amplifier of this gain does to the full thermocouple span at the ADC. */
export function scaleFit(gain, span = TC_SPAN) {
  const top = gain * span; // volts at the top of the range
  const edge = VREF - LSB / 2; // top edge of code 1023's step; above it the error passes half an LSB
  const clipped = top > edge;
  const codesUsed = adcCode(top) + 1;
  const fill = Math.min(1, top / VREF);
  const clipAt = edge / gain; // sensor voltage above which every reading is a wrong 1023
  const kPerCount = LSB / (gain * TC_SENS); // estimate, at the 0 °C slope
  return { gain, top, clipped, codesUsed, fill, clipAt, kPerCount };
}

/** The gain that makes the full span just reach the top code. */
export const bestGain = (span = TC_SPAN) => (VREF - LSB / 2) / span;

// ---------------------------------------------------------------------------------------------
// Source impedance and the 14 pF sampling capacitor (datasheet input model). The capacitor must
// charge within about 1.5 ADC clocks at 125 kHz = 12 µs. Internal series resistance is ignored.

export const C_SH = 14e-12;
export const T_SAMPLE = 12e-6;
export const C_PIN = 100e-9; // the optional capacitor at the pin

export const tau = (rSource, c = C_SH) => rSource * c;

/** Fraction of a step still unsettled after time t. */
export const unsettled = (rSource, t = T_SAMPLE) => Math.exp(-t / tau(rSource));

/** Error in LSB left after time t for a full-scale (5 V) step from the previous channel. */
export const settleErrorLsb = (rSource, t = T_SAMPLE) => unsettled(rSource, t) * CODES;

/** With a capacitor at the pin, the sampling capacitor takes its charge from it: the worst step is a share. */
export const chargeShareV = (cPin = C_PIN, step = VREF) => (C_SH / (cPin + C_SH)) * step;
export const chargeShareLsb = (cPin = C_PIN) => chargeShareV(cPin) / LSB;

/** Voltage on the sampling capacitor t seconds after it connects, charging from 0 V towards vin. */
export const capV = (rSource, t, vin = VREF) => vin * (1 - Math.exp(-t / tau(rSource)));
