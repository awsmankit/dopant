// Data and maths for "Power for projects". Every figure reads its numbers from here, and
// powerProjectsModel.test.js checks them against hand-worked values.
//
// Sources (all listed in the chapter's front matter):
// - Molicel INR-18650-P28A product data sheet v1.3: capacity, voltages, the discharge curves at three
//   currents and the 2.8 A CC-CV charge curve. The curves below were traced from the sheet's plots
//   (about ±0.02 V and ±30 mAh), every 100 mAh or at the times listed.
// - Espressif ESP32 Series Datasheet v5.3, tables 4-2 (power modes) and 5-4 (RF current).
// - Diodes Inc. AP2112 datasheet (DS39724 Rev. 2-2): dropout, quiescent current, θJA, input limits.
// - TI LM1117 datasheet: 5 mA typical quiescent current (taught in the regulators chapter).
// - Energizer E91 (AA alkaline) and NH15-2500 (AA NiMH) datasheets; PKCELL LP-803860 LiPo
//   specification (sold by Adafruit as product 2011).
// - ESP-IDF Kconfig: default brownout level 2.43 V ± 0.05 V on the ESP32.

// ---------- Lesson 1: a real discharge curve ----------

/** Molicel P28A (2800 mAh typical, 3.6 V nominal, 4.2 V charge, 2.5 V discharge cut-off), 23 °C. */
export const P28A = { name: 'Molicel P28A 18650', mAh: 2800, nominal: 3.6, full: 4.2, cutoff: 2.5, whRated: 10.3 };

const Q = (n) => Array.from({ length: n }, (_, i) => i * 100);
const pts = (vs, end) => [...Q(vs.length).map((q, i) => [q, vs[i]]), [end, 2.5]];

export const DISCHARGE = [
  {
    id: 'low',
    amps: 0.56,
    label: '0.56 A',
    pts: pts(
      [4.18, 4.12, 4.08, 4.05, 4.01, 3.97, 3.93, 3.9, 3.87, 3.84, 3.8, 3.77, 3.73, 3.7, 3.67, 3.65, 3.62, 3.6, 3.58, 3.55,
        3.52, 3.48, 3.45, 3.42, 3.36, 3.28, 3.16, 3.02, 2.76],
      2850,
    ),
  },
  {
    id: 'mid',
    amps: 2.8,
    label: '2.8 A',
    pts: pts(
      [4.12, 4.06, 4.02, 3.98, 3.94, 3.9, 3.86, 3.83, 3.8, 3.77, 3.74, 3.7, 3.67, 3.64, 3.61, 3.58, 3.55, 3.53, 3.51, 3.48,
        3.45, 3.42, 3.39, 3.35, 3.29, 3.2, 3.04, 2.73],
      2733,
    ),
  },
  {
    id: 'high',
    amps: 10,
    label: '10 A',
    pts: pts(
      [3.97, 3.88, 3.85, 3.82, 3.79, 3.75, 3.71, 3.68, 3.65, 3.62, 3.59, 3.56, 3.53, 3.49, 3.46, 3.43, 3.41, 3.38, 3.36, 3.33,
        3.3, 3.27, 3.24, 3.2, 3.14, 3.06, 2.91, 2.63],
      2727,
    ),
  },
];

/** Voltage on a curve at a given charge drawn (mAh), by straight lines between traced points. */
export function voltageAt(curve, mAh) {
  const p = curve.pts;
  if (mAh <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (mAh <= p[i][0]) {
      const [q0, v0] = p[i - 1];
      const [q1, v1] = p[i];
      return v0 + ((mAh - q0) / (q1 - q0)) * (v1 - v0);
    }
  }
  return p[p.length - 1][1];
}

/**
 * How much of the cell a circuit gets if it stops working below `vMin`: the charge drawn when the
 * curve first falls to vMin, the energy delivered up to then (Wh = ∫ V dQ), and the runtime at the
 * curve's current.
 */
export function usable(curve, vMin) {
  const p = curve.pts;
  let mAh = p[p.length - 1][0];
  let mWh = 0;
  for (let i = 1; i < p.length; i++) {
    const [q0, v0] = p[i - 1];
    const [q1, v1] = p[i];
    if (v1 < vMin) {
      const qx = v0 <= vMin ? q0 : q0 + ((v0 - vMin) / (v0 - v1)) * (q1 - q0);
      mWh += ((v0 + vMin) / 2) * (qx - q0);
      mAh = qx;
      break;
    }
    mWh += ((v0 + v1) / 2) * (q1 - q0);
  }
  return { mAh, wh: mWh / 1000, share: mAh / P28A.mAh, hours: mAh / 1000 / curve.amps };
}

// ---------- Lesson 2: a power budget ----------

export const BUDGET = {
  iRx: 100, // mA, ESP32 receiving / listening on Wi-Fi (datasheet: 95 to 100 mA)
  iTx: 240, // mA, ESP32 transmitting 802.11b at +19.5 dBm (datasheet's highest Wi-Fi figure)
  iSleep: 0.01, // mA, ESP32 deep sleep with the RTC timer running (10 µA)
  battery: 2000, // mAh, the PKCELL LP-803860 LiPo (nominal)
  regulators: {
    ap2112: { name: 'AP2112 LDO', iq: 0.055 }, // 55 µA typical
    lm1117: { name: 'LM1117 LDO', iq: 5 }, // 5 mA typical
  },
};

/**
 * Average current over one wake-up cycle of `period` seconds: awake listening for tRx, sending for tTx,
 * asleep for the rest, plus the regulator's own current all the time. Average = Σ(Iᵢ × tᵢ) / T.
 */
export function budget({ period, tRx, tTx, reg = 'ap2112', battery = BUDGET.battery }) {
  const tSleep = Math.max(0, period - tRx - tTx);
  const iq = BUDGET.regulators[reg].iq;
  const parts = [
    { id: 'rx', label: 'Wi-Fi on, listening', mA: BUDGET.iRx, t: tRx },
    { id: 'tx', label: 'Wi-Fi sending', mA: BUDGET.iTx, t: tTx },
    { id: 'sleep', label: 'Deep sleep', mA: BUDGET.iSleep, t: tSleep },
    { id: 'reg', label: `${BUDGET.regulators[reg].name}, always on`, mA: iq, t: period },
  ].map((p) => ({ ...p, mAs: p.mA * p.t }));
  const total = parts.reduce((s, p) => s + p.mAs, 0);
  const avg = total / period;
  for (const p of parts) p.share = p.mAs / total;
  const hours = battery / avg;
  return { parts, avg, hours, days: hours / 24, tSleep };
}

// ---------- Lesson 3: cells in series ----------

export const CELLS = {
  alkaline: {
    name: 'AA alkaline',
    part: 'Energizer E91',
    nominal: 1.5,
    full: null,
    empty: 0.8, // the datasheet's capacity test runs to 0.8 V
    mAh: 2950, // about 2,950 mAh at 25 mA, read from the datasheet chart; about 1,550 mAh at 500 mA
    mAhNote: 'at 25 mA; about 1,550 at 500 mA',
    maxA: null,
    rechargeable: false,
  },
  nimh: {
    name: 'AA NiMH',
    part: 'Energizer NH15-2500',
    nominal: 1.2,
    full: null,
    empty: 1.0,
    mAh: 2500,
    mAhNote: 'at 500 mA (0.2C) to 1.0 V',
    maxA: null,
    rechargeable: true,
  },
  lipo: {
    name: 'LiPo pouch',
    part: 'PKCELL LP-803860',
    nominal: 3.7,
    full: 4.2,
    empty: 3.0,
    mAh: 2000,
    mAhNote: 'nominal, 1,900 minimum',
    maxA: 2, // maximum continuous discharge 1C
    rechargeable: true,
  },
  liion: {
    name: '18650 Li-ion',
    part: 'Molicel P28A',
    nominal: 3.6,
    full: 4.2,
    empty: 2.5,
    mAh: 2800,
    mAhNote: 'typical, 2,700 minimum',
    maxA: 35, // maximum discharge current
    rechargeable: true,
  },
};

/** n identical cells in series: voltages add, capacity in mAh stays the same, energy adds. */
export function stack(type, n) {
  const c = CELLS[type];
  return {
    n,
    nominal: n * c.nominal,
    full: c.full == null ? null : n * c.full,
    empty: n * c.empty,
    mAh: c.mAh,
    wh: (n * c.nominal * c.mAh) / 1000,
    maxA: c.maxA,
    cRate: c.maxA == null ? null : c.maxA / (c.mAh / 1000),
  };
}

// ---------- Lesson 4: CC/CV charging (traced from the P28A data sheet, 2.8 A charge) ----------

export const CHARGE = {
  iSet: 2.8, // A, constant-current phase (1C for this cell)
  vSet: 4.2, // V, constant-voltage phase
  iStop: 0.05, // A, the charger stops below 50 mA
  // [hours, cell volts, amps, % of capacity]
  pts: [
    [0, 3.15, 2.8, 0],
    [0.05, 3.45, 2.8, 5],
    [0.1, 3.51, 2.8, 10],
    [0.2, 3.6, 2.8, 20],
    [0.3, 3.67, 2.8, 30],
    [0.4, 3.74, 2.8, 41],
    [0.5, 3.82, 2.8, 51],
    [0.6, 3.9, 2.8, 61],
    [0.7, 3.99, 2.8, 71.5],
    [0.8, 4.09, 2.8, 82],
    [0.85, 4.15, 2.8, 87],
    [0.89, 4.2, 2.8, 91],
    [0.9, 4.2, 2.41, 92],
    [0.92, 4.2, 1.91, 93.5],
    [0.95, 4.2, 1.32, 95.3],
    [1.0, 4.2, 0.75, 97.2],
    [1.05, 4.2, 0.43, 98.3],
    [1.1, 4.2, 0.25, 98.9],
    [1.15, 4.2, 0.16, 99.2],
    [1.2, 4.2, 0.1, 99.6],
    [1.25, 4.2, 0.069, 99.8],
    [1.3, 4.2, 0.046, 100],
  ],
};

/** The charge state at time t (hours): volts, amps, % full and the charger's phase. */
export function chargeAt(t) {
  const p = CHARGE.pts;
  const last = p[p.length - 1];
  if (t >= last[0]) return { t, v: CHARGE.vSet, i: 0, pct: 100, phase: 'done' };
  let k = 1;
  while (k < p.length - 1 && t > p[k][0]) k++;
  const [t0, v0, i0, c0] = p[k - 1];
  const [t1, v1, i1, c1] = p[k];
  const f = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
  const i = i0 + f * (i1 - i0);
  const phase = i < CHARGE.iStop ? 'done' : i >= CHARGE.iSet - 1e-9 ? 'cc' : 'cv';
  return { t, v: v0 + f * (v1 - v0), i: phase === 'done' ? 0 : i, pct: c0 + f * (c1 - c0), phase };
}

// ---------- Lesson 5: the LiPo safe window ----------

export const WINDOW = { full: 4.2, plating: 4.3, nominal: 3.7, storage: 3.82, cutoff: 3.0, discard: 2.0 };

/** Which zone a single lithium cell's voltage falls in. */
export function lipoZone(v) {
  if (v > WINDOW.plating) return 'plating';
  if (v > WINDOW.full + 1e-9) return 'over';
  if (v >= WINDOW.cutoff) return 'ok';
  if (v >= WINDOW.discard) return 'low';
  return 'dead';
}

// ---------- Lesson 6: a linear regulator from a battery ----------

/** AP2112-3.3: dropout 125 mV at 300 mA and 250 mV at 600 mA (typical), so about 0.417 Ω. */
export const AP2112 = {
  vOut: 3.3,
  rDrop: 0.25 / 0.6,
  iq: 55e-6,
  iMax: 0.6,
  vInMax: 6.0, // recommended maximum (absolute maximum 6.5 V)
  vInAbs: 6.5,
  thetaJA: 184, // °C/W, SOT-25 package, no heat sink
  tjMax: 150,
  ambient: 25,
};

export const SOURCES = {
  lipo1s: { label: '1 LiPo cell', min: 3.0, max: 4.2, start: 3.7 },
  usb: { label: 'USB 5 V', min: 5, max: 5, start: 5 },
  lipo2s: { label: '2 LiPo cells', min: 6.0, max: 8.4, start: 7.4 },
};

export function ldo(vIn, i, r = AP2112) {
  const dropout = i * r.rDrop;
  const vOut = Math.max(0, Math.min(r.vOut, vIn - dropout));
  const regulating = vIn - dropout >= r.vOut;
  const heat = (vIn - vOut) * i + vIn * r.iq;
  const tj = r.ambient + heat * r.thetaJA;
  const tooHighIn = vIn > r.vInMax;
  return { vOut, dropout, regulating, heat, tj, tooHot: tj > r.tjMax, tooHighIn, efficiency: vIn > 0 ? (vOut * i) / (vIn * (i + r.iq)) : 0 };
}

// ---------- Lesson 7: a motor start on a shared supply ----------

export const BROWNOUT = {
  vPack: 4.5, // three AA alkaline cells at 1.5 V nominal
  rPack: 0.9, // 3 × 0.3 Ω: the top of the E91's 150 to 300 mΩ fresh internal resistance
  iBoard: 0.1, // A, ESP32 listening on Wi-Fi
  iRun: 0.2, // A, assumed running current of a small motor
  tau: 0.04, // s, assumed time for the start current to fall
  tStart: 0.05, // s, when the motor switch closes on the plot
  vReset: 2.43, // V, ESP-IDF default brownout level on the ESP32
};

export function motorCurrent(t, iStall, on = true, b = BROWNOUT) {
  if (!on || t < b.tStart) return 0;
  return b.iRun + (iStall - b.iRun) * Math.exp(-(t - b.tStart) / b.tau);
}

/** The board's 3.3 V rail at time t. Shared: the motor current also flows through the pack's resistance. */
export function boardRail(t, { iStall, shared = true, on = true }, b = BROWNOUT) {
  const iMotor = shared ? motorCurrent(t, iStall, on, b) : 0;
  const vPackOut = b.vPack - (iMotor + b.iBoard) * b.rPack;
  return { vPackOut, vBoard: ldo(vPackOut, b.iBoard).vOut, iMotor: motorCurrent(t, iStall, on, b) };
}

/** The lowest the board rail reaches over a run, and whether the ESP32 would reset. */
export function brownoutRun(opts, b = BROWNOUT, tEnd = 0.4, steps = 400) {
  let vMin = Infinity;
  const trace = [];
  for (let k = 0; k <= steps; k++) {
    const t = (k / steps) * tEnd;
    const r = boardRail(t, opts, b);
    trace.push([t, r.vBoard, r.iMotor]);
    vMin = Math.min(vMin, r.vBoard);
  }
  return { trace, vMin, reset: vMin < b.vReset };
}
