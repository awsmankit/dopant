// Numbers and maths for the "Advanced packaging and chiplets" lesson figures. Every value comes from the
// chapter's sources (cited beside it); figures call these functions and do no arithmetic of their own.

// ---------- Reticle limit (ASML TWINSCAN NXE:3600D page: max exposure field 26 mm x 33 mm) ----------
export const RETICLE = { w: 26, h: 33 };
export const reticleArea = () => RETICLE.w * RETICLE.h; // 858 mm²

// ---------- Ways of joining two dies (lesson: side by side or stacked) ----------
// Pitch ranges in µm: micro-bumps from the UCIe 1.0 advanced-package range (Das Sharma, IEEE EPS),
// hybrid bonding from the UCIe Consortium's specifications page (UCIe-3D, 10-25 µm down to 1 µm or less;
// Intel lists Foveros Direct as Cu-to-Cu hybrid bonding). Reach is the UCIe-A channel reach (2 mm).
export const STYLES = {
  interposer: {
    name: 'Silicon interposer (2.5D)',
    short: 'Interposer',
    joint: 'micro-bumps',
    pitch: [25, 55],
    between: 'side by side, joined by wires in a silicon slab under both dies',
    gap: 'up to 2 mm of wire between the dies (UCIe advanced reach)',
  },
  bridge: {
    name: 'Embedded silicon bridge (2.5D)',
    short: 'Bridge',
    joint: 'micro-bumps',
    pitch: [25, 55],
    between: 'side by side, joined by a small piece of silicon only under their facing edges',
    gap: 'up to 2 mm of wire between the dies (UCIe advanced reach)',
  },
  stack: {
    name: 'Hybrid-bonded stack (3D)',
    short: '3D stack',
    joint: 'copper-to-copper bond pads',
    pitch: [1, 10],
    between: 'one on the other: copper pads bonded straight to copper pads, with through-silicon vias (TSVs) carrying signals down through the lower die',
    gap: 'a few micrometres: the dies touch',
  },
};

/** Connections per mm² for a square grid at pitch p (µm): 1 / p². */
export const densityPerMm2 = (pitchUm) => 1e6 / (pitchUm * pitchUm);

/** [low, high] connections per mm² for a style (coarse pitch gives the low end). */
export function styleDensity(id) {
  const [fine, coarse] = STYLES[id].pitch;
  return [densityPerMm2(coarse), densityPerMm2(fine)];
}

// ---------- UCIe shoreline (lesson: die-to-die links) ----------
// UCIe 1.0 (Das Sharma et al., IEEE Trans. CPMT 12(9), 2022, and Das Sharma, IEEE EPS article):
//  - advanced package: a module has 64 data lanes in each direction (a TX block and an RX block) and is
//    388.8 µm wide along the die edge. 0.25 pJ/bit target. The paper's 658 GB/s/mm at 16 GT/s (and the
//    key-metrics table's 1,317 at 32 GT/s) only come out if both directions are counted together.
//  - standard package: a module has 16 data lanes each way and is 1,143 µm wide; the spec's 224 GB/s/mm at
//    32 GT/s is reached with modules stacked two deep (the paper's reference channel is the stacked
//    configuration). 0.5 pJ/bit target.
export const RATES = [4, 8, 12, 16, 24, 32]; // GT/s, UCIe 1.0

export const UCIE = {
  advanced: { name: 'Advanced package', where: 'silicon interposer or bridge', unitUm: 388.8, lanesEachWay: 64, pJ: 0.25, pitch: '25 to 55 µm', reachMm: 2 },
  standard: { name: 'Standard package', where: 'organic substrate', unitUm: 1143, lanesEachWay: 32, pJ: 0.5, pitch: '100 to 130 µm', reachMm: 25 },
};

/** Bandwidth in one direction, GB/s, for one unit of edge (one module, or one stacked pair). */
export const unitGBpsEachWay = (cls, rate) => (UCIE[cls].lanesEachWay * rate) / 8;

/** Shoreline bandwidth density as the spec quotes it: both directions together, GB/s per mm of edge. */
export const shorelineBothWays = (cls, rate) => (2 * unitGBpsEachWay(cls, rate)) / (UCIE[cls].unitUm / 1000);

/** The same, one direction only. */
export const shorelineEachWay = (cls, rate) => shorelineBothWays(cls, rate) / 2;

/** A link of `units` modules (or stacked pairs). Power is with both directions running flat out. */
export function link(cls, rate, units) {
  const eachWay = units * unitGBpsEachWay(cls, rate); // GB/s
  const edgeMm = (units * UCIE[cls].unitUm) / 1000;
  const bitsPerS = 2 * eachWay * 8e9;
  return { units, edgeMm, eachWay, bothWays: 2 * eachWay, powerW: bitsPerS * UCIE[cls].pJ * 1e-12 };
}

/** Fewest units that carry `needGBps` in each direction. */
export const unitsFor = (cls, rate, needGBps) => Math.ceil(needGBps / unitGBpsEachWay(cls, rate) - 1e-9);

// The chapter's worked example: two compute chiplets exchanging 2 TB/s in each direction.
export const NEED_EACH_WAY = 2000; // GB/s

// ---------- Known good die (lesson: test before you assemble) ----------
/** Poisson die yield, area in mm², D0 in defects per cm². */
export const poissonYield = (areaMm2, d0) => Math.exp(-(areaMm2 / 100) * d0);

/**
 * Chance a finished package works. With wafer sort, each die that goes in is good with probability
 * `testConf` (the rest are test escapes); without it, with probability `dieYield`. Every die also needs
 * one attach step that succeeds with probability `attach`.
 */
export function packageYield({ n, sorted, dieYield, testConf, attach }) {
  return ((sorted ? testConf : dieYield) * attach) ** n;
}

// ---------- CTE mismatch (lesson: heat and stress) ----------
// Mackie (IEEE EPS): silicon about 3 ppm/K, organic packaging materials about 20 ppm/K or higher.
export const CTE = { silicon: 3, organic: 20 };

/** Differential expansion in µm between die and substrate, at distance L (mm) from the centre. */
export const mismatchUm = (alphaSub, alphaDie, dT, Lmm) => (alphaSub - alphaDie) * 1e-6 * dT * Lmm * 1000;

// ---------- Heat and power arithmetic used in the folds ----------
/** Temperature drop across a TIM layer: q × BLT / k, with q in W/cm², BLT in µm, k in W/m·K. */
export function timDropK(powerW, areaMm2, bltUm, k) {
  const q = powerW / (areaMm2 / 100); // W/cm²
  const thetaKcm2PerW = ((bltUm * 1e-6) / k) * 1e4; // m²·K/W to K·cm²/W
  return q * thetaKcm2PerW;
}

/** Supply current and the voltage lost in a path of `mOhm` milliohms. */
export function supplyDrop(powerW, volts, mOhm) {
  const amps = powerW / volts;
  return { amps, dropV: amps * mOhm * 1e-3 };
}
