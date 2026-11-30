// Plain helpers shared by this chapter's figures (kept out of .jsx so fast refresh works).

/** Click and Enter/Space handlers for an SVG element that acts as a button. */
export function act(fn) {
  return {
    onClick: fn,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    },
  };
}

/** An orthogonal wire from (x1, y1) to (x2, y2), turning at x = mid. */
export function route(x1, y1, x2, y2, mid = (x1 + x2) / 2) {
  return `M${x1},${y1} H${mid} V${y2} H${x2}`;
}

export const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

export const fmtNum = (v, d = 1) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
