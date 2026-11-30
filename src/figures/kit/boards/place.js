// Geometry for drawing a board's artwork inside a figure; see BoardImage.jsx.

/** Size of the board outline on screen, after turning. */
export function boardSize(board, k, turn = 0) {
  const { w, h } = board.size;
  return turn ? { w: h * k, h: w * k } : { w: w * k, h: h * k };
}

/** Largest scale (px per mm) at which the turned board outline fits a w × h box. */
export function fitScale(board, w, h, turn = 0) {
  const s = boardSize(board, 1, turn);
  return Math.min(w / s.w, h / s.h);
}

/** The transform for a board placed at (x, y), and a function that maps board millimetres to the figure. */
export function placeBoard(board, { x, y, k, turn = 0 }) {
  const { w, h } = board.size;
  let transform;
  let point;
  if (turn === -90) {
    transform = `translate(${x} ${y + w * k}) rotate(-90) scale(${k})`;
    point = (p) => ({ x: x + p.y * k, y: y + (w - p.x) * k });
  } else if (turn === 90) {
    transform = `translate(${x + h * k} ${y}) rotate(90) scale(${k})`;
    point = (p) => ({ x: x + (h - p.y) * k, y: y + p.x * k });
  } else {
    transform = `translate(${x} ${y}) scale(${k})`;
    point = (p) => ({ x: x + p.x * k, y: y + p.y * k });
  }
  /** A box in board mm ({x, y, w, h}) as a box in the figure. */
  const rect = (r) => {
    const a = point(r);
    const b = point({ x: r.x + r.w, y: r.y + r.h });
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
  };
  return { transform, point, rect, ...boardSize(board, k, turn) };
}
