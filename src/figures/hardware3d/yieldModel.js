// Die yield, dies per wafer and cost per good die, from the "Design for test, yield and binning"
// chapter. Areas are in mm², defect density D0 in defects per cm² (the chapter's units), wafer diameter
// in mm.

const cm2 = (areaMm2) => areaMm2 / 100;

/** Expected defects per die, λ = A × D0. */
export const lambda = (areaMm2, d0PerCm2) => cm2(areaMm2) * d0PerCm2;

export function poisson(areaMm2, d0) {
  return Math.exp(-lambda(areaMm2, d0));
}

export function murphy(areaMm2, d0) {
  const l = lambda(areaMm2, d0);
  if (l === 0) return 1;
  const f = (1 - Math.exp(-l)) / l;
  return f * f;
}

export function seeds(areaMm2, d0) {
  return 1 / (1 + lambda(areaMm2, d0));
}

export function negativeBinomial(areaMm2, d0, alpha = 5) {
  return (1 + lambda(areaMm2, d0) / alpha) ** -alpha;
}

export const MODELS = [
  { id: 'poisson', name: 'Poisson', fn: poisson },
  { id: 'murphy', name: 'Murphy', fn: murphy },
  { id: 'negbin', name: 'Neg. binomial (α = 5)', fn: (a, d) => negativeBinomial(a, d, 5) },
  { id: 'seeds', name: 'Seeds', fn: seeds },
];

/** Whole dies per wafer, DPW = π(d/2)²/A − π·d/√(2A) (edge-loss approximation, no scribe lanes). */
export function diesPerWafer(areaMm2, waferMm = 300) {
  return (Math.PI * (waferMm / 2) ** 2) / areaMm2 - (Math.PI * waferMm) / Math.sqrt(2 * areaMm2);
}

export function goodDiesPerWafer(areaMm2, d0, waferMm = 300, model = poisson) {
  return diesPerWafer(areaMm2, waferMm) * model(areaMm2, d0);
}

/** Cost of a good die relative to a reference die (a wafer costs the same whatever is printed on it). */
export function relativeCost(areaMm2, d0, refMm2 = 100, waferMm = 300) {
  return goodDiesPerWafer(refMm2, d0, waferMm) / goodDiesPerWafer(areaMm2, d0, waferMm);
}

/** Wafer area spent per good die, A / Y (the chapter's "1,837 mm²" for an 814 mm² die). */
export function siliconPerGoodDie(areaMm2, d0, model = poisson) {
  return areaMm2 / model(areaMm2, d0);
}

// ---------- Chiplets: one big die against n smaller ones (advanced-packaging chapter) ----------

/**
 * Splits `totalMm2` of design into `n` chiplets, each grown by `overhead` (0.05 = 5 %) for die-to-die
 * interfaces (no overhead when n = 1). `testConf` is the chance a die that passed test is truly good,
 * `attachYield` the chance one attach step succeeds; each die in the package needs one of each.
 */
export function chipletCase({ totalMm2, d0, n, overhead = 0, testConf = 1, attachYield = 1 }) {
  const dieArea = n === 1 ? totalMm2 : (totalMm2 / n) * (1 + overhead);
  const dieYield = poisson(dieArea, d0);
  const perGoodSet = (n * dieArea) / dieYield;
  const packageYield = testConf ** n * attachYield ** n;
  return {
    n,
    dieArea,
    dieYield,
    siliconArea: n * dieArea,
    perGoodSet,
    packageYield,
    perGoodPackage: perGoodSet / packageYield,
  };
}

export function compareSplit(opts) {
  const mono = chipletCase({ ...opts, n: 1 });
  const split = chipletCase(opts);
  return { mono, split, ratio: split.perGoodPackage / mono.perGoodPackage, setRatio: split.perGoodSet / mono.perGoodSet };
}
