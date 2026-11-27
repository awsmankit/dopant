// Geometry for the via-stub-and-return-path figure. Illustrative: a 1.6 mm, 6-layer board (1.6 mm is the
// PCB chapter's common thickness) with the copper layers evenly spaced, and a slot in a ground plane.
// Lengths in millimetres.

export const BOARD = 1.6;
export const STACK = [
  { id: 'L1', role: 'signal', name: 'Layer 1, signal (top)' },
  { id: 'L2', role: 'ground', name: 'Layer 2, ground plane' },
  { id: 'L3', role: 'signal', name: 'Layer 3, signal (stripline)' },
  { id: 'L4', role: 'ground', name: 'Layer 4, ground plane' },
  { id: 'L5', role: 'power', name: 'Layer 5, power plane' },
  { id: 'L6', role: 'signal', name: 'Layer 6, signal (bottom)' },
];

/** Depth of copper layer i (0 = top) below the top surface, layers evenly spaced. */
export const layerDepth = (i, board = BOARD, n = STACK.length) => (i * board) / (n - 1);

/** The drill must stop short of the layer the signal leaves on; this much barrel always remains. */
export const MIN_STUB = 0.1;

/**
 * Via stub below the exit layer: the plated barrel the signal does not use. `drill` is the back-drill
 * depth from the bottom surface (0 = no back-drill); it is limited so it never reaches the exit layer.
 */
export function stub(exitIndex, drill = 0, board = BOARD) {
  const full = board - layerDepth(exitIndex, board);
  const maxDrill = Math.max(0, full - MIN_STUB);
  const d = Math.min(Math.max(0, drill), maxDrill);
  return { full, maxDrill, drill: d, remaining: full - d };
}

/**
 * Return current under a trace that crosses a slot in its reference plane (top view). The slot is a
 * vertical rectangle x0..x1 wide and y0..y1 long; the trace runs horizontally at height y. Under the
 * trace the return current follows it, except where the slot cuts the plane: there it must run along
 * the slot to the nearer end and back. Returns the extra length and the area between path and trace.
 */
export function slotDetour(y, slot) {
  const { x0, x1, y0, y1 } = slot;
  if (y <= y0 || y >= y1) return { crosses: false, extra: 0, area: 0, endY: y, path: null };
  const toTop = y - y0;
  const toBottom = y1 - y;
  const endY = toTop <= toBottom ? y0 : y1;
  const d = Math.abs(y - endY);
  const width = x1 - x0;
  // Path: along the trace to the slot edge, along the edge to the end, across, back up to the trace.
  return {
    crosses: true,
    extra: 2 * d,
    area: d * width,
    endY,
    path: [
      [x0, y],
      [x0, endY],
      [x1, endY],
      [x1, y],
    ],
  };
}
