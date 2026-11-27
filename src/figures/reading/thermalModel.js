// 2N3904 thermal numbers from the onsemi datasheet as quoted in the reading-datasheets chapter.
export const R_JA = 200; // °C/W, junction to ambient
export const R_JC = 83.3; // °C/W, junction to case
export const TJ_MAX = 150; // °C
export const P_RATED = 0.625; // W at TA = 25 °C
export const DERATE = 0.005; // W/°C above 25 °C (= 1 / R_JA)

/** The case-to-air part of the path in a simple series model: what is left of RθJA after RθJC. */
export const R_CA = Number((R_JA - R_JC).toFixed(1));

export const junctionTemp = (ta, p) => ta + R_JA * p;
export const caseTemp = (ta, p) => junctionTemp(ta, p) - R_JC * p;

/** Allowed power from the derating line: flat at 625 mW up to 25 °C, then falling 5 mW/°C to 0 at 150 °C. */
export function allowedPower(ta) {
  if (ta <= 25) return P_RATED;
  return Math.max(0, P_RATED - DERATE * (ta - 25));
}
