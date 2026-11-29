// Maths for the power supplies chapter's new figures. Every number here is the chapter's own (or an
// assumed value the chapter labels as assumed); powerModel.test.js checks them against the printed values.
import { LM1117 } from '../electronics/linearRegulator.js';

// ---------------------------------------------------------------------------------------------------
// Batteries: an ideal source in series with an internal resistance. Vterminal = Vopen − I × r.
// r = 0.1 Ω is the chapter's assumed illustration value. The open-circuit range is a lithium-ion cell
// in use: about 4.2 V full down to about 3.0 V (Battery University BU-205).
export const CELL = { r: 0.1, full: 4.2, empty: 3.0, nominal: 3.7, iMax: 3 };

export function batteryTerminal({ vOpen, i, r = CELL.r }) {
  const drop = i * r;
  return { drop, vTerm: vOpen - drop, pHeat: i * i * r, pLoad: (vOpen - drop) * i };
}

// ---------------------------------------------------------------------------------------------------
// Linear against switching, for a 3.3 V output. The linear regulator is the LM1117-3.3 from the
// chapter (1.3 V maximum dropout, 5 mA typical ground current, P = (Vin − Vout) × I + Vin × IG).
// The switching regulator is a planning estimate at 90 % efficiency (SLVA477C), so its loss is
// Pload × (1/η − 1) whatever the input voltage.
export const CHOICE = { vout: LM1117.vout, dropout: LM1117.dropoutMax, ig: LM1117.ig, eta: 0.9, vinMin: 2.5, vinMax: 15 };

export function linearLoss(vin, iload, c = CHOICE) {
  if (vin < c.vout + c.dropout) return null; // cannot regulate: in dropout
  return (vin - c.vout) * iload + vin * c.ig;
}

export function switcherLoss(iload, c = CHOICE) {
  return c.vout * iload * (1 / c.eta - 1);
}

/** Which kinds of regulator can make Vout from Vin, and what each wastes. */
export function regulatorChoice(vin, iload, c = CHOICE) {
  const lin = linearLoss(vin, iload, c);
  const stepDown = vin > c.vout;
  return {
    linear: lin,
    linearTj: lin === null ? null : LM1117.ambient + lin * LM1117.packages.sot223.thetaJA,
    linearEfficiency: lin === null ? null : (c.vout * iload) / (vin * (iload + c.ig)),
    buck: stepDown ? switcherLoss(iload, c) : null,
    needsBoost: !stepDown,
    pLoad: c.vout * iload,
  };
}

// ---------------------------------------------------------------------------------------------------
// Decoupling. The chip's current steps up by dI in tRise and stays for `hold`. Without a local
// capacitor it all comes through the path inductance to the regulator: dip = L × dI / dt. A capacitor
// part of the way along that path supplies it instead; the inductance left between capacitor and pin
// grows with its distance (assumed proportional), plus the capacitor's own ESL, and the capacitor
// itself sags by dI × hold / C. Numbers are the chapter's assumed ones: 10 nH path, 20 mA in 1 ns,
// a 100 nF capacitor with 2 nH ESL.
export const DECAP = { lPath: 10e-9, esl: 2e-9, dI: 0.02, tRise: 1e-9, hold: 10e-9, c: 100e-9, vdd: 3.3 };

export function decouplingDip(fraction, d = DECAP) {
  const noCap = (d.lPath * d.dI) / d.tRise;
  if (fraction === null) return { dip: noCap, inductive: noCap, charge: 0, lLoop: d.lPath, helps: false, noCap };
  const lLoop = fraction * d.lPath + d.esl;
  if (lLoop >= d.lPath) return { dip: noCap, inductive: noCap, charge: 0, lLoop: d.lPath, helps: false, noCap };
  const inductive = (lLoop * d.dI) / d.tRise;
  const charge = (d.dI * d.hold) / d.c;
  return { dip: inductive + charge, inductive, charge, lLoop, helps: true, noCap };
}

export const STEP_AT_NS = 2;

/**
 * Voltage at the chip's pin over time (ns in, volts out) for a result of decouplingDip. L × dI/dt acts
 * only while the current is rising (a notch as wide as the rise); the capacitor's own sag grows while it
 * supplies the current and recovers once the regulator catches up. Resistance and ringing are ignored.
 */
export function pinVoltage(tNs, r, d = DECAP) {
  const t0 = STEP_AT_NS;
  const rise = d.tRise * 1e9;
  const hold = d.hold * 1e9;
  const sag = (t) => r.charge * Math.min(1, (t - t0) / (rise + hold));
  if (tNs < t0) return d.vdd;
  if (tNs < t0 + rise) return d.vdd - r.inductive - sag(tNs);
  if (tNs < t0 + rise + hold) return d.vdd - sag(tNs);
  return d.vdd - r.charge * Math.exp(-(tNs - t0 - rise - hold) / 3);
}

// ---------------------------------------------------------------------------------------------------
// Power tree start-up. Each rail ramps (soft start) from `start` to `start + RAMP`, then raises its
// power-good (PG). With PG wired to the next regulator's enable (EN), each rail waits for the one before.
// Without it every enable is tied to the input, so all rails ramp together. Time is in arbitrary units.
export const RAILS = [
  { id: 'v5', label: '5 V', volts: 5, kind: 'buck', from: 'in' },
  { id: 'v33', label: '3.3 V', volts: 3.3, kind: 'buck', from: 'v5' },
  { id: 'v18', label: '1.8 V', volts: 1.8, kind: 'LDO', from: 'v5' },
];
export const T_IN = 0.06; // when the 12 V input appears
export const RAMP = 0.2;
const GAP = 0.06; // PG delay before the next enable

export function railSchedule(chained) {
  let t = T_IN;
  return RAILS.map((r) => {
    const start = t;
    const end = start + RAMP;
    if (chained) t = end + GAP;
    return { ...r, start, end };
  });
}

export function railState(rail, t) {
  const f = Math.min(1, Math.max(0, (t - rail.start) / (rail.end - rail.start)));
  return { v: rail.volts * f, enabled: t >= rail.start, good: t >= rail.end };
}

// ---------------------------------------------------------------------------------------------------
// Feeding an accelerator: the same power carried at a voltage V through a path of resistance R.
// I = P / V, loss = I² R, drop = I R.
export function delivery({ power, volts, r }) {
  const current = power / volts;
  const loss = current * current * r;
  const drop = current * r;
  return { current, loss, drop, lossShare: loss / power, dropShare: drop / volts };
}
