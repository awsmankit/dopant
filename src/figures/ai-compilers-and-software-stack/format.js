// Number formatting for this chapter's drawings.

/** Bytes as kB, MB or GB (decimal units, as the chapter uses). */
export function fmtBytes(b) {
  if (b >= 1e9) return `${(b / 1e9).toFixed(2)} GB`;
  if (b >= 1e8) return `${(b / 1e6).toFixed(0)} MB`;
  if (b >= 1e6) return `${(b / 1e6).toFixed(b >= 1e7 ? 1 : 2)} MB`;
  return `${(b / 1e3).toFixed(0)} kB`;
}

export function fmtUs(us) {
  if (us >= 100) return `${us.toFixed(0)} µs`;
  if (us >= 10) return `${us.toFixed(1)} µs`;
  return `${us.toFixed(us >= 1 ? 1 : 2)} µs`;
}

/** Binary sizes for on-chip memory (KB = 1,024 bytes, as NVIDIA's tuning guide uses). */
export function fmtKiB(b) {
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(b >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
  return `${(b / 1024).toFixed(b < 10 * 1024 ? 1 : 0)} KB`;
}
