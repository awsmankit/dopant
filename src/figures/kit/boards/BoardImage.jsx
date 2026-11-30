// A board's artwork placed inside a figure's own SVG: at (x, y), k pixels per mm, optionally turned a
// quarter turn. (x, y) is the top-left corner of the board outline as it appears after turning; sockets
// that overhang the outline (USB, antenna) are drawn past it, as on the real board. Children are drawn
// on top in the board's own millimetres, so a figure can mark a part straight from BOARD_ART[id].parts.
//
//   const at = placeBoard(BOARD_ART.esp32, { x: 20, y: 40, k: 3, turn: -90 });
//   <BoardImage board={BOARD_ART.esp32} x={20} y={40} k={3} turn={-90} />
//   at.point(BOARD_ART.esp32.pin)  // -> where that pin is, in the figure's units (placeBoard: ./place.js)
//
// turn: 0, 90 (clockwise: the board's bottom edge ends up on the left) or -90 (its right edge on top).

import { placeBoard } from './place.js';

export default function BoardImage({ board, x, y, k, turn = 0, children, ...rest }) {
  const { transform } = placeBoard(board, { x, y, k, turn });
  const [ox, oy] = board.origin;
  const u = board.unitsPerMm;
  return (
    <g transform={transform} {...rest}>
      <image href={board.src} x={-ox / u} y={-oy / u} width={board.width / u} height={board.height / u} preserveAspectRatio="none" />
      {children}
    </g>
  );
}
