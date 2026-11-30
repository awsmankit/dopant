// Plain helpers shared by the drone figures (kept out of the .jsx files so fast refresh works).

export const PROP_CW = '#2457b5';
export const PROP_CCW = '#8e1f6b';
export const spinColor = (spin) => (spin > 0 ? PROP_CCW : PROP_CW);

/** Screen position of a motor (x right, y forward) for a quad centred at (cx, cy) with arm length d. */
export const motorXY = (m, cx, cy, d) => ({ x: cx + m.x * d * 0.7071, y: cy - m.y * d * 0.7071 });

/** Enter or Space activates a focusable SVG group. */
export const onKey = (fn) => (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
};
