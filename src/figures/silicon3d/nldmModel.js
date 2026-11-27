// Model for the nldm-interpolation figure: the SKY130 inv_1 cell_rise table (A → Y) as printed in the
// synthesis-standard-cells chapter (four of the seven rows and columns), and bilinear interpolation as
// the chapter's worked example and OpenSTA's TableModel do it: linear in the axis values.
export const SLEW = [0.01, 0.0531329, 0.122474, 1.5]; // input slew, ns (rows)
export const LOAD = [0.0005, 0.00356533, 0.00952062, 0.181284]; // output load, pF (columns)
export const CELL_RISE = [
  [0.0203433, 0.0388749, 0.0728467, 1.0383745],
  [0.0373555, 0.0566328, 0.0903158, 1.0619717],
  [0.0547083, 0.0847049, 0.1211221, 1.0860455],
  [0.1833476, 0.2904738, 0.4311227, 1.6968695],
];
// rise_transition corner values the chapter gives for the worked example's cell only.
export const RISE_TRANSITION_CELL = { i: 1, j: 1, corners: [[0.0404175, 0.087847], [0.054273, 0.0916769]] };

export const PIN_CAP_A = 0.002302; // pF
export const WORKED = { slew: 0.08, load: 3 * PIN_CAP_A + 0.002 }; // 0.008906 pF

/** Index i of the interval axis[i]..axis[i+1] that contains v (clamped to the table). */
export function interval(axis, v) {
  for (let i = 0; i < axis.length - 2; i++) if (v < axis[i + 1]) return i;
  return axis.length - 2;
}

const lerp = (a, b, w) => a + w * (b - a);

/** Bilinear lookup with the steps the chapter shows: along the load axis in each row, then along slew. */
export function lookup(slew, load, table = CELL_RISE) {
  const i = interval(SLEW, slew);
  const j = interval(LOAD, load);
  const ws = (slew - SLEW[i]) / (SLEW[i + 1] - SLEW[i]);
  const wl = (load - LOAD[j]) / (LOAD[j + 1] - LOAD[j]);
  const c = [
    [table[i][j], table[i][j + 1]],
    [table[i + 1][j], table[i + 1][j + 1]],
  ];
  const rowLo = lerp(c[0][0], c[0][1], wl);
  const rowHi = lerp(c[1][0], c[1][1], wl);
  return { i, j, ws, wl, corners: c, rowLo, rowHi, value: lerp(rowLo, rowHi, ws) };
}

/** Output slew, available only inside the cell whose rise_transition corners the chapter prints. */
export function riseTransition(slew, load) {
  const { i, j, ws, wl } = lookup(slew, load);
  const t = RISE_TRANSITION_CELL;
  if (i !== t.i || j !== t.j) return null;
  return lerp(lerp(t.corners[0][0], t.corners[0][1], wl), lerp(t.corners[1][0], t.corners[1][1], wl), ws);
}
