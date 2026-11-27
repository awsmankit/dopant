// Standard preferred-value series (IEC 60063) and helpers for dragging a part's value along a log
// track. Pure functions: the schematic components call these, and the tests pin them down.

export const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
export const E24 = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5,
  8.2, 9.1,
];

const clean = (v) => Number(v.toPrecision(6));

/** Every series value between min and max (inclusive), ascending. */
export function seriesValues(min, max, series = E12) {
  const out = [];
  for (let e = Math.floor(Math.log10(min)) - 1; e <= Math.ceil(Math.log10(max)); e++) {
    for (const m of series) {
      const v = clean(m * 10 ** e);
      if (v >= min * (1 - 1e-9) && v <= max * (1 + 1e-9)) out.push(v);
    }
  }
  return out;
}

/** The series value nearest to `value` on a log scale, kept within [min, max]. */
export function snapToSeries(value, min, max, series = E12) {
  const list = seriesValues(min, max, series);
  let best = list[0];
  for (const v of list) if (Math.abs(Math.log(v / value)) < Math.abs(Math.log(best / value))) best = v;
  return best;
}

/** The next (dir = +1) or previous (dir = -1) series value; `decade` jumps by ten times instead. */
export function stepSeries(value, dir, min, max, series = E12, decade = false) {
  if (decade) return snapToSeries(Math.min(max, Math.max(min, value * 10 ** dir)), min, max, series);
  const list = seriesValues(min, max, series);
  const i = list.indexOf(snapToSeries(value, min, max, series));
  return list[Math.min(list.length - 1, Math.max(0, i + dir))];
}

/** Position 0..1 of a value on a log track from min to max. */
export function logFraction(value, min, max) {
  return Math.log(value / min) / Math.log(max / min);
}

/** Inverse of logFraction (t is clamped to 0..1). */
export function fromLogFraction(t, min, max) {
  const c = Math.min(1, Math.max(0, t));
  return min * (max / min) ** c;
}
