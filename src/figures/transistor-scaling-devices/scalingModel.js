// Data and maths for the transistor-scaling-devices figures. Every number is either from a source named
// beside it or marked as an illustrative choice. Tested in scalingModel.test.js.

// ---- Dennard scaling (Dennard et al., IEEE JSSC 1974, Table I) ----------------------------------------
// One generation shrinks every length by 1/κ. κ = √2 halves the area of a circuit (0.7× in each direction).
export const KAPPA = Math.SQRT2;
export const MAX_GEN = 6;

/**
 * Relative values at generation n (generation 0 = 1 for everything). Dennard's rules hold until
 * `stopGen`; after it the supply voltage stays where it was. Two clock choices after the stop:
 *   - `powerDensity`: the clock is held (what processor makers did in the early 2000s, Horowitz 2014);
 *   - `powerDensityFastClock`: the clock keeps rising by κ per generation, as Dennard scaling allowed.
 * Dynamic power only (C·V²·f); leakage would make the after-stop numbers worse.
 */
export function dennardAt(n, stopGen = MAX_GEN) {
  const scaledV = Math.min(n, stopGen); // generations in which the voltage still fell
  const transistors = 2 ** n; // per unit area: area per circuit falls as 1/κ²
  const area = KAPPA ** (-2 * n);
  const cap = KAPPA ** -n;
  const voltage = KAPPA ** -scaledV;
  const clockHeld = KAPPA ** scaledV;
  const clockRising = KAPPA ** n;
  const power = (f) => cap * voltage ** 2 * f;
  const powerDensity = power(clockHeld) / area;
  const powerDensityFastClock = power(clockRising) / area;
  return {
    n,
    transistors,
    voltage,
    clock: clockHeld,
    powerDensity,
    powerDensityFastClock,
    // share of the transistors you can switch at the held clock without exceeding generation 0's power density
    usable: Math.min(1, 1 / powerDensity),
  };
}

// ---- Subthreshold leakage ------------------------------------------------------------------------------
const K_OVER_Q = 8.617333262e-5; // Boltzmann constant ÷ electron charge, V/K

/** Ideal subthreshold swing, volts per tenfold change of current: S = ln(10)·kT/q. */
export const idealSwing = (kelvin) => Math.LN10 * K_OVER_Q * kelvin;

/** How many times more off-current when the threshold voltage drops by dVt volts (swing S in V/decade). */
export const leakageRatio = (dVt, swing) => 10 ** (dVt / swing);

/**
 * Drain current relative to its value at threshold, I(Vt) = 1. Below threshold it falls tenfold per
 * swing S (the physics); above threshold it grows roughly as the square of (Vg − Vt). The smooth join
 * is an EKV-style interpolation used only to draw the curve.
 */
export function drainCurrent(vg, vt, swing) {
  const y = 10 ** ((vg - vt) / (2 * swing));
  return (Math.log1p(y) / Math.LN2) ** 2;
}

/** Off-current (gate at 0 V) relative to the current at threshold. */
export const offCurrent = (vt, swing) => drainCurrent(0, vt, swing);

// ---- Gate control: the natural length (Colinge 2008, Table 2; after Yan, Ourmazd and Lee 1992) -------
// λ = √(εsi / (n·εox) · tsi · tox), n = equivalent number of gates. A transistor is free of short-channel
// effects when its gate length is more than 5 to 10 λ.
export const EPS_RATIO = 11.7 / 3.9; // relative permittivity of silicon ÷ silicon dioxide = 3
export const BODY = { tsi: 6, tox: 1 }; // nm: illustrative body thickness and oxide thickness (equivalent SiO2)

// Body thickness: the fin width (6 nm) and sheet thickness (5 nm) are the chapter's invented example
// sizes; the planar device is drawn as a 6 nm thin-body device, which flatters it (a bulk planar
// transistor controls a thicker layer of silicon, so its λ is larger).
export const DEVICES = [
  { id: 'planar', name: 'Planar', gates: 1, tsi: 6 },
  { id: 'finfet', name: 'FinFET', gates: 3, tsi: 6 },
  { id: 'gaa', name: 'Nanosheet', gates: 4, tsi: 5 },
];

export const naturalLength = (gates, tsi = BODY.tsi, tox = BODY.tox) => Math.sqrt((EPS_RATIO / gates) * tsi * tox);

/** 'good' at 10 λ or more, 'marginal' from 5 λ to 10 λ, 'lost' below 5 λ. */
export function gateControl(length, gates, tsi = BODY.tsi, tox = BODY.tox) {
  const lambda = naturalLength(gates, tsi, tox);
  const ratio = length / lambda;
  return { lambda, ratio, state: ratio >= 10 ? 'good' : ratio >= 5 ? 'marginal' : 'lost' };
}

// ---- IRDS 2022 roadmap rows (projections for a representative logic technology, not any one product) --
// Table ES3 (Executive Summary): G = contacted gate pitch, M = tightest metal pitch, label, gate length,
// M0 half pitch, Vdd, digital block area scaling. Table MM-10 (More Moore): SRAM bit-cell area.
export const ROADMAP = [
  { year: 2021, label: '5', g: 51, m: 29, lg: 17, m0Half: 15, vdd: 0.75, blockArea: 1.0, device: 'FinFET', sram: null },
  { year: 2022, label: '3', g: 48, m: 24, lg: 16, m0Half: 12, vdd: 0.7, blockArea: 1.0, device: 'FinFET', sram: 0.0184 },
  { year: 2025, label: '2', g: 45, m: 20, lg: 14, m0Half: 10, vdd: 0.65, blockArea: 0.74, device: 'Nanosheet', sram: 0.0187 },
  { year: 2028, label: '1.5', g: 42, m: 16, lg: 12, m0Half: 8, vdd: 0.65, blockArea: 0.55, device: 'Nanosheet', sram: 0.0121 },
];

export const roadmapRow = (year) => ROADMAP.find((r) => r.year === year);

/** Percentage change from a to b, rounded. */
export const pctChange = (a, b) => Math.round(((b - a) / a) * 100);

// ---- SRAM against logic -----------------------------------------------------------------------------------
// Measured high-density 6T bit cells, from the papers themselves:
//   TSMC 7 nm, IEDM 2016 (Wu et al.), 0.027 µm²; TSMC 5 nm, IEDM 2019 (Yeap et al.), 0.021 µm²;
//   TSMC N2 and Intel 18A, ISSCC 2025 (reported by IEEE Spectrum, 26 Feb 2025), 0.021 µm².
export const MEASURED_CELLS = [
  { name: 'TSMC 7 nm', year: 2016, area: 0.027, src: 'IEDM 2016' },
  { name: 'TSMC 5 nm', year: 2019, area: 0.021, src: 'IEDM 2019' },
  { name: 'TSMC N2', year: 2025, area: 0.021, src: 'ISSCC 2025' },
];

/** Bit-cell area alone for a memory of `bytes`, in mm² (no decoders, sense amplifiers or redundancy). */
export const bitCellArea = (bytes, cellUm2) => (bytes * 8 * cellUm2) / 1e6;

export const MIB = 2 ** 20;

/**
 * One fixed design (the same logic and the same SRAM bits) carried forward along the IRDS roadmap from
 * 2022. `sramShare` is the illustrative share of the 2022 die that is SRAM. Logic shrinks with the
 * digital block area row; SRAM with the bit-cell area row.
 */
export function sramVsLogic(year, sramShare = 0.5) {
  const base = roadmapRow(2022);
  const r = roadmapRow(year);
  const logicScale = r.blockArea / base.blockArea;
  const sramScale = r.sram / base.sram;
  const logic = (1 - sramShare) * logicScale;
  const sram = sramShare * sramScale;
  const total = logic + sram;
  return {
    year,
    logicScale,
    sramScale,
    logic,
    sram,
    total,
    sramShare: sram / total,
    computePerArea: 1 / logicScale, // logic (for example, multiply-accumulate units) per mm², relative to 2022
    sramPerArea: 1 / sramScale, // SRAM bits per mm², relative to 2022
  };
}
