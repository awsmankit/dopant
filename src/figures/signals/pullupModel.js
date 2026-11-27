// Model for i2c-pullup-rise-plot (NXP UM10204 Rev. 7.0, Section 7.1 and Tables 10 and 11): an open-drain
// line released by its driver charges the bus capacitance Cb through the pull-up Rp,
// V(t) = VDD (1 - exp(-t / RpCb)). The rise time is measured from 0.3 VDD to 0.7 VDD:
// t = RpCb ln(0.7/0.3) = 0.8473 RpCb.

export const VDD = 5;
export const RISE_K = Math.log(0.7 / 0.3); // 0.8473
export const MODES = {
  standard: { name: 'Standard-mode', fscl: 100e3, trMax: 1000e-9 },
  fast: { name: 'Fast-mode', fscl: 400e3, trMax: 300e-9 },
};
export const VOL_MAX = 0.4;
export const IOL = 3e-3;

export const voltage = (t, rp, cb, vdd = VDD) => (t <= 0 ? 0 : vdd * (1 - Math.exp(-t / (rp * cb))));
export const crossTime = (frac, rp, cb) => -rp * cb * Math.log(1 - frac);
export const riseTime = (rp, cb) => RISE_K * rp * cb;
export const rpMax = (trMax, cb) => trMax / (RISE_K * cb);
export const rpMin = (vdd = VDD, vol = VOL_MAX, iol = IOL) => (vdd - vol) / iol;
export const sinkCurrent = (rp, vdd = VDD, vol = VOL_MAX) => (vdd - vol) / rp;
