// Model for bounce-diagram-lattice: worked example 1 of the high-speed chapter. A step source of
// V_SRC with output resistance Rs drives a lossless line of impedance Z0 and one-way delay T into an
// open receiver (ρL = +1). Waves bounce between the ends; every voltage is the sum of the waves so far.

export const V_SRC = 3.3;
export const Z0 = 50;
export const RHO_LOAD = 1;

export const launched = (rs, v = V_SRC, z0 = Z0) => (v * z0) / (rs + z0);
export const rhoSource = (rs, z0 = Z0) => (rs - z0) / (rs + z0);

/**
 * The first n travelling waves: wave k leaves one end at time kT and arrives at the other at (k+1)T.
 * Even k travel source -> receiver, odd k receiver -> source.
 */
export function waves(rs, n = 10) {
  const out = [];
  let a = launched(rs);
  for (let k = 0; k < n; k++) {
    out.push({ k, amp: a, t0: k, t1: k + 1, forward: k % 2 === 0 });
    a *= k % 2 === 0 ? RHO_LOAD : rhoSource(rs);
  }
  return out;
}

/** Receiver voltage just after each arrival at T, 3T, 5T...: incident + reflected waves summed. */
export function receiverSteps(rs, count = 5) {
  const w = waves(rs, 2 * count);
  const steps = [];
  let v = 0;
  for (let k = 0; k < 2 * count; k += 2) {
    v += w[k].amp + w[k + 1].amp; // arriving wave and its reflection leave the receiver together
    steps.push({ t: k + 1, v });
  }
  return steps;
}

/** Receiver voltage at time t (in units of T). */
export function receiverAt(rs, t, count = 12) {
  let v = 0;
  for (const s of receiverSteps(rs, count)) if (t >= s.t) v = s.v;
  return v;
}
