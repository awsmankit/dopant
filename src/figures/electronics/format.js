// Read-out formatting shared by the electronics figures (units with a space, as the course writes them).
const sig = (v, d = 3) => String(Number(v.toPrecision(d)));

export function ohms(r) {
  if (r >= 1e6) return `${sig(r / 1e6)} MΩ`;
  if (r >= 1e3) return `${sig(r / 1e3)} kΩ`;
  return `${sig(r)} Ω`;
}

/** Currents from 0.1 mA up print in mA (0.48 mA, as the chapters write it); smaller ones in µA. */
export function amps(i) {
  const a = Math.abs(i);
  if (a >= 1) return `${sig(i)} A`;
  if (a >= 1e-4) return `${sig(i * 1e3)} mA`;
  if (a >= 1e-7) return `${sig(i * 1e6)} µA`;
  return '0 A';
}

export function volts(v, digits = 2) {
  return `${v.toFixed(digits)} V`;
}

export function watts(p) {
  const a = Math.abs(p);
  if (a >= 1) return `${sig(p)} W`;
  if (a >= 1e-3) return `${sig(p * 1e3)} mW`;
  return `${sig(p * 1e6)} µW`;
}

export function farads(c) {
  if (c >= 1e-6) return `${sig(c * 1e6)} µF`;
  if (c >= 1e-9) return `${sig(c * 1e9)} nF`;
  return `${sig(c * 1e12)} pF`;
}

export function seconds(t) {
  const a = Math.abs(t);
  if (a >= 1) return `${sig(t)} s`;
  if (a >= 1e-3) return `${sig(t * 1e3)} ms`;
  if (a >= 1e-6) return `${sig(t * 1e6)} µs`;
  return `${sig(t * 1e9)} ns`;
}
