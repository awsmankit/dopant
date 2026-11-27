// Model for the rayleigh-interactive figure. Formulas and numbers from the manufacturing-lithography
// chapter: R = k1·λ/NA (Mack), DOF scale = λ/NA², k1 floor 0.25 for a single exposure.
export const K1_FLOOR = 0.25;
export const K1_MAX = 0.5;
export const NA_MIN = 0.3;
export const NA_DRY_MAX = 0.93; // Mack: largest practical dry lens, sin θ ≈ 0.93
export const NA_IMMERSION_MAX = 1.35; // production immersion scanners
export const NA_EUV_MAX = 0.55; // High-NA EUV, the largest EUV NA the chapter mentions
export const WATER_N = 1.436; // Mack's value for water at 193 nm

export const SOURCES = [
  { id: 'euv', lambda: 13.5, label: 'EUV 13.5 nm' },
  { id: 'arf', lambda: 193, label: 'ArF 193 nm' },
  { id: 'krf', lambda: 248, label: '248 nm' },
];

export const PRESETS = [
  { id: 'arf-dry', label: 'ArF dry', lambda: 193, na: 0.93 },
  { id: 'arf-imm', label: 'ArF immersion', lambda: 193, na: 1.35 },
  { id: 'euv', label: 'EUV', lambda: 13.5, na: 0.33 },
  { id: 'high-na', label: 'High-NA EUV', lambda: 13.5, na: 0.55 },
];

export const halfPitch = (k1, lambda, na) => (k1 * lambda) / na;
export const minPitch = (k1, lambda, na) => 2 * halfPitch(k1, lambda, na);
export const dofScale = (lambda, na) => lambda / (na * na);
export const impliedK1 = (r, lambda, na) => (r * na) / lambda;

/** Largest NA the figure allows for a light source: EUV runs in vacuum, 193 nm can use water immersion. */
export function maxNA(lambda) {
  if (lambda < 100) return NA_EUV_MAX;
  if (lambda === 193) return NA_IMMERSION_MAX;
  return NA_DRY_MAX;
}

/** Medium between lens and wafer: NA above the dry limit needs water (NA = n·sin θ, sin θ < 1). */
export function needsImmersion(na) {
  return na > NA_DRY_MAX + 1e-9;
}

/** Exposures needed to print `targetPitch` when one exposure can print at best `singlePitch`. */
export function exposuresNeeded(targetPitch, singlePitch) {
  return Math.max(1, Math.ceil(singlePitch / targetPitch - 1e-9));
}

export function patterningName(n) {
  if (n === 1) return 'single exposure';
  if (n === 2) return 'double patterning (LELE or SADP)';
  if (n === 3) return 'triple patterning';
  if (n === 4) return 'quadruple patterning (e.g. SAQP)';
  return 'impractical, use a shorter λ';
}
