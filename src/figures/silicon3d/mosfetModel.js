// Model for the mosfet-cross-section figure: an n-channel enhancement-mode MOSFET described by the
// square-law equations the chapter quotes (cutoff, triode, saturation). The device parameters are
// illustrative, chosen to make the behaviour easy to see; the chapter gives no integrated-device values.
export const MOSFET = {
  vth: 1.0, // threshold voltage, V (illustrative)
  vds: 0.5, // fixed drain-source voltage, V (illustrative, small: the device acts as a switch)
  k: 2e-3, // µCox·W/L, A/V² (illustrative)
  vgsMax: 5,
};

export const clampVgs = (v, d = MOSFET) => Math.min(d.vgsMax, Math.max(0, v));

/** Region of operation, using the chapter's conditions. */
export function region(vgs, { vth, vds } = MOSFET) {
  if (vgs <= vth) return 'cutoff';
  return vds < vgs - vth ? 'triode' : 'saturation';
}

/** Drain current from the square-law model (A). Cutoff gives 0: the model ignores sub-threshold leakage. */
export function drainCurrent(vgs, d = MOSFET) {
  const { vth, vds, k } = d;
  const vov = vgs - vth;
  if (vov <= 0) return 0;
  if (vds < vov) return k * (vov * vds - (vds * vds) / 2);
  return (k / 2) * vov * vov;
}

/** Drain-source resistance seen at the fixed VDS (Ω); Infinity when off. */
export function channelResistance(vgs, d = MOSFET) {
  const id = drainCurrent(vgs, d);
  return id > 0 ? d.vds / id : Infinity;
}

/**
 * Inversion charge under the gate, relative to its value at VGS = vgsMax. Above threshold the electron
 * sheet charge grows in proportion to the overdrive, Qinv ≈ Cox·(VGS − Vth); below threshold it is ~0.
 */
export function channelCharge(vgs, { vth, vgsMax } = MOSFET) {
  return Math.max(0, vgs - vth) / (vgsMax - vth);
}

/**
 * Depth of the depletion region (holes pushed away from the surface), relative to its maximum. It grows
 * roughly as the square root of the gate voltage until threshold, then stops growing: extra gate charge
 * is answered by electrons in the channel instead.
 */
export function depletionDepth(vgs, { vth } = MOSFET) {
  return Math.sqrt(Math.min(Math.max(vgs, 0), vth) / vth);
}

export function describeState(vgs, d = MOSFET) {
  const r = region(vgs, d);
  if (vgs < 0.05) return 'Off: no field, no channel';
  if (r === 'cutoff') return 'Off: holes pushed away, no channel yet';
  if (r === 'saturation') return 'Channel just formed (pinched at the drain end)';
  return 'On: electron channel joins source to drain';
}
