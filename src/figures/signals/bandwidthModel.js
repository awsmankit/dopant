// Model for scope-bandwidth-edge. A scope of bandwidth B has a rise time of about 0.35 / B (Keysight;
// chapter "Fast edges contain high frequencies"). Treating both the signal's edge and the scope's
// response as Gaussian, the displayed edge is again Gaussian and its 10-90 % rise time is
// sqrt(t_signal² + t_scope²), the formula the chapter's table uses.
import { erf, GAUSS_RISE_PER_SIGMA } from './scopeModel.js';

export const SCOPES_MHZ = [100, 350, 875];
export const V_HIGH = 3.3;
export const scopeRise = (bwHz) => 0.35 / bwHz;
export const displayedRise = (tTrue, bwHz) => Math.hypot(tTrue, scopeRise(bwHz));
export const errorPercent = (tTrue, bwHz) => (displayedRise(tTrue, bwHz) / tTrue - 1) * 100;

/** Voltage of a 0 to V_HIGH Gaussian edge with 10-90 % rise time tr whose 50 % point is at t50. */
export function edgeAt(t, tr, t50 = 5e-9) {
  const sigma = tr / GAUSS_RISE_PER_SIGMA;
  return (V_HIGH / 2) * (1 + erf((t - t50) / (sigma * Math.SQRT2)));
}

/** 10 % and 90 % crossing times of that edge. */
export const crossings1090 = (tr, t50 = 5e-9) => [t50 - tr / 2, t50 + tr / 2];
