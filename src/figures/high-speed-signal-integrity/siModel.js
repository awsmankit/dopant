// Model for the high-speed signal integrity lessons: when a trace is a transmission line, and what a
// load resistor at the end of a line reflects. Numbers come from the chapter:
//   - delay per length in a stripline is √εr / c, with εr = 4.04 (Isola 370HR at 2 GHz) and
//     c = 299.8 mm/ns, which is 6.70 ps/mm or 170 ps per inch;
//   - the rule of thumb treats a trace as a line once its one-way delay passes 1/6 to 1/2 of the rise time;
//   - Γ = (ZL − Z0) / (ZL + Z0), and a 3.3 V driver with 50 Ω total source resistance launches 1.65 V
//     into a 50 Ω line.

export const C_MM_PER_PS = 299.8 / 1000; // speed of light, mm per ps
export const ER_STRIPLINE = 4.04;
export const MM_PER_IN = 25.4;

/** Delay per millimetre of a trace fully surrounded by a dielectric of relative permittivity er, ps/mm. */
export const psPerMm = (er = ER_STRIPLINE) => Math.sqrt(er) / C_MM_PER_PS;
/** The same per inch: about 170 ps/in for εr = 4.04. */
export const PS_PER_IN = psPerMm() * MM_PER_IN;

/** One-way delay of a trace `inches` long, ps. */
export const traceDelay = (inches) => inches * PS_PER_IN;
/** How long a rising edge is on the board: the distance it travels during its own rise time, inches. */
export const edgeLength = (trPs) => trPs / PS_PER_IN;
/** Bandwidth of an edge, from BW ≈ 0.35 / tr (10–90 % rise time, first-order system). GHz for tr in ps. */
export const edgeBandwidthGHz = (trPs) => 0.35 / (trPs / 1000);

/** The rule-of-thumb thresholds: one-way delay as a fraction of the rise time. */
export const WIRE_BELOW = 1 / 6;
export const LINE_ABOVE = 1 / 2;

/**
 * Voltage along a matched line (as a fraction of the swing) at the moment the driver finishes its
 * linear edge (t = tr): the edge has travelled one edge length, so V(x) = 1 − x / edgeLength.
 */
export const voltageAlong = (xIn, trPs) => Math.min(1, Math.max(0, 1 - xIn / edgeLength(trPs)));

/**
 * The largest difference between the two ends of a matched trace at one instant, as a fraction of the
 * swing: min(1, delay / tr) for a linear edge.
 */
export const endsDiffer = (inches, trPs) => Math.min(1, traceDelay(inches) / trPs);

/** 'wire' below 1/6 of the rise time, 'grey' up to 1/2, 'line' beyond. */
export function verdict(inches, trPs) {
  const r = traceDelay(inches) / trPs;
  return r < WIRE_BELOW ? 'wire' : r <= LINE_ABOVE ? 'grey' : 'line';
}

/** Longest trace (inches) for a given delay fraction of the rise time. */
export const lengthForFraction = (trPs, fraction) => (trPs * fraction) / PS_PER_IN;

// ---- reflections at a load

export const V_SRC = 3.3;
export const Z0 = 50;
export const RS = 50; // a matched source: whatever comes back is absorbed

/** Reflection coefficient Γ = (ZL − Z0) / (ZL + Z0). ZL = Infinity is an open circuit (Γ = +1). */
export function gamma(zl, z0 = Z0) {
  if (zl === Infinity) return 1;
  return (zl - z0) / (zl + z0);
}

/** The impedance that gives a reflection coefficient g: Z = Z0 (1 + Γ) / (1 − Γ) (TDR primer). */
export function zFromGamma(g, z0 = Z0) {
  if (g >= 1) return Infinity;
  return (z0 * (1 + g)) / (1 - g);
}

/** Wave launched into the line by a source V with resistance rs: a divider, V × Z0 / (Rs + Z0). */
export const launched = (v = V_SRC, rs = RS, z0 = Z0) => (v * z0) / (rs + z0);

/**
 * Waves at a load zl, for the matched 50 Ω source. Times in units of the one-way delay T.
 * The source end sees the launched wave until 2T, then the launched plus the reflected wave (what a
 * time-domain reflectometer shows); the load sees incident + reflected from T on.
 */
export function loadReflection(zl) {
  const g = gamma(zl);
  const incident = launched();
  const reflected = g * incident;
  const final = incident + reflected;
  return {
    gamma: g,
    incident,
    reflected,
    final,
    source: [[0, incident], [2, final]], // [time from which it holds, voltage]
    load: [[0, 0], [1, final]],
    current: zl === Infinity ? 0 : final / zl, // steady current through the load resistor, A
  };
}

/** Round a resistance to 2 significant figures, keeping 0 (short) and Infinity (open). */
export function roundOhms(r) {
  if (r === Infinity || r === 0) return r;
  return Number(r.toPrecision(2));
}
