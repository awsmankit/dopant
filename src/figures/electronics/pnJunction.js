// Abrupt PN junction, depletion approximation (diodes chapter). The chapter's example junction:
// symmetric doping of 1e15 cm^-3 on both sides, built-in potential about 0.59 V.
//   W = sqrt( 2 εs (Vbi - V) / q × (1/Na + 1/Nd) )
// Valid for reverse bias and modest forward bias; as V approaches Vbi the approximation breaks
// down, so the figure stops at +0.5 V.
import { idealCurrent, FIT } from './diodeIV.js';

export const JUNCTION = { na: 1e15, nd: 1e15, vbi: 0.59 }; // cm^-3, cm^-3, V
export const BIAS_RANGE = { min: -5, max: 0.5 };
const Q = 1.602e-19; // C
const EPS_SI = 11.7 * 8.854e-14; // F/cm

/** Depletion width in micrometres at applied voltage v (positive = forward bias). */
export function depletionWidthUm(v, { na, nd, vbi } = JUNCTION) {
  const w = Math.sqrt(((2 * EPS_SI * Math.max(vbi - v, 0)) / Q) * (1 / na + 1 / nd)); // cm
  return w * 1e4;
}

/** Barrier height the carriers must climb: Vbi - V. */
export const barrierVolts = (v, { vbi } = JUNCTION) => vbi - v;

/**
 * Current a 1N4148 (the chapter's fitted model) would carry at this voltage. Reverse bias gives the
 * ideal saturation current, -Is; a real part leaks more (datasheet: up to 25 nA at 20 V, 25 °C).
 */
export function exampleCurrent(v) {
  return idealCurrent(v);
}

export const SATURATION_CURRENT = FIT.is;
