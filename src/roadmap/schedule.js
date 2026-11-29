// Turns study hours into a timeline. Pure, so it is unit-tested (schedule.test.js).
//
// Main stages run one after another at `hoursPerWeek`. An optional branch starts when stage
// `branch.from` starts and takes `branch.share` of the weekly hours while it runs; the main stages slow
// down by the same share. Once the main stages are done, any branch work left gets the full hours.
// Every hour is always spent, so the finish time is always totalHours / hoursPerWeek.

export const WEEKS_PER_MONTH = 52 / 12;

/**
 * @param {{ stages: {id: string, hours: number}[], hoursPerWeek: number,
 *           branch?: {id: string, hours: number, from: string, share: number} | null }} input
 * @returns {{ rows: {id: string, start: number, end: number, branch?: boolean}[], totalWeeks: number, totalHours: number }}
 *   start and end are in weeks from the start.
 */
export function buildSchedule({ stages, hoursPerWeek, branch = null }) {
  if (!(hoursPerWeek > 0)) throw new Error('hoursPerWeek must be positive');
  const rows = [];
  let t = 0;
  let branchLeft = branch ? branch.hours : 0;
  let branchStart = null;
  let branchEnd = null;
  const fromIndex = branch ? stages.findIndex((s) => s.id === branch.from) : -1;

  stages.forEach((stage, i) => {
    if (branch && i === fromIndex) branchStart = t;
    const start = t;
    let left = stage.hours;
    while (left > 0) {
      const branchActive = branchStart !== null && branchLeft > 0;
      if (!branchActive) {
        t += left / hoursPerWeek;
        break;
      }
      const mainRate = hoursPerWeek * (1 - branch.share);
      const branchRate = hoursPerWeek * branch.share;
      const mainTime = left / mainRate;
      const branchTime = branchLeft / branchRate;
      if (mainTime <= branchTime) {
        t += mainTime;
        branchLeft -= mainTime * branchRate;
        left = 0;
        if (branchLeft <= 1e-9) {
          // Stage and branch finished in the same instant.
          branchLeft = 0;
          branchEnd = t;
        }
      } else {
        t += branchTime;
        left -= branchTime * mainRate;
        branchLeft = 0;
        branchEnd = t;
      }
    }
    rows.push({ id: stage.id, start, end: t });
  });

  if (branch) {
    // The branch's start stage was skipped: it simply runs after the main stages.
    if (branchStart === null) branchStart = t;
    if (branchLeft > 0) {
      t += branchLeft / hoursPerWeek;
      branchEnd = t;
    }
    rows.push({ id: branch.id, start: branchStart, end: branchEnd, branch: true });
  }

  const totalHours = stages.reduce((sum, s) => sum + s.hours, 0) + (branch ? branch.hours : 0);
  return { rows, totalWeeks: t, totalHours };
}

/** Hours per week needed to finish `totalHours` in `weeks`, clamped and rounded to half hours. */
export function hoursForWeeks(totalHours, weeks, min = 4, max = 40) {
  const raw = totalHours / Math.max(weeks, 1e-6);
  return Math.min(max, Math.max(min, Math.round(raw * 2) / 2));
}

/** The calendar month a number of weeks from `start` lands in, e.g. "Mar 2028". */
export function monthLabel(start, weeks) {
  const d = new Date(start.getTime() + weeks * 7 * 24 * 3600 * 1000);
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

/** "about 9 months", "about 1.5 years". */
export function durationLabel(weeks) {
  const months = weeks / WEEKS_PER_MONTH;
  if (months < 1.5) return `about ${Math.max(1, Math.round(weeks))} weeks`;
  if (months < 20) return `about ${Math.round(months)} months`;
  return `about ${(Math.round((months / 12) * 2) / 2).toString()} years`;
}
