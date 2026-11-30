// Real breadboard-level parts for 2D figures: breadboard artwork from the Fritzing parts library
// (CC-BY-SA 3.0, see docs/asset-credits.md), optimised with svgo. Each entry gives the artwork's viewBox
// size, its scale (`perInch`: artwork units per inch, so parts drawn together keep their true sizes) and
// where its pins sit, in artwork units from the top-left corner. Draw them with <PartArt> (Part.jsx).
import breadboardHalf from './breadboard-half.svg?url';
import led5mmRed from './led-5mm-red.svg?url';
import pushbutton from './pushbutton.svg?url';
import pushbuttonPressed from './pushbutton-pressed.svg?url';
import slideSwitchLeft from './slide-switch-left.svg?url';
import slideSwitchRight from './slide-switch-right.svg?url';
import battery9v from './battery-9v.svg?url';
import battery4xAA from './battery-4xaa.svg?url';
import ttGearMotor from './tt-gear-motor.svg?url';
import tb6612fng from './tb6612fng-breakout.svg?url';
import servo9gTop from './servo-9g-top.svg?url';
import resistorRaw from './resistor.svg?raw';

export const PART_CREDIT = 'Part artwork: Fritzing project, CC-BY-SA 3.0.';

const BB_ROWS = { Z: 9, Y: 18, J: 45, I: 54, H: 63, G: 72, F: 81, E: 108, D: 117, C: 126, B: 135, A: 144, X: 171, W: 180 };
// Power-rail holes come in groups of five, offset from the numbered columns.
const BB_RAIL_X = [17, 26, 35, 44, 53, 71, 80, 89, 98, 107, 125, 134, 143, 152, 161, 179, 188, 197, 206, 215, 233, 242, 251, 260, 269];

export const PARTS = {
  // 30-column half breadboard, 0.1 in pitch (9 units). Rows J–F and E–A are the two halves (each column
  // of five is one strip); rails: Z (−) and Y (+) along the top, X (−) and W (+) along the bottom.
  breadboardHalf: { src: breadboardHalf, width: 292.41, height: 189, perInch: 90, rows: BB_ROWS, railX: BB_RAIL_X, pitch: 9 },
  // 5 mm red LED seen from the side; the bent leg is the anode. Legs leave the art at its bottom edge.
  led5mmRed: { src: led5mmRed, width: 21.467, height: 40.565, perInch: 100, pins: { cathode: [6.287, 40.565], anode: [16.29, 40.565] }, dome: [9.84, 13] },
  // 6 mm tactile push button, from above; legs 0.2 in apart across, 0.3 in apart down.
  pushbutton: { src: pushbutton, srcPressed: pushbuttonPressed, width: 24.518, height: 33.002, perInch: 100, pins: [[22.106, 1.5], [22.106, 31.5], [2.106, 1.5], [2.106, 31.5]], cap: [12.26, 16.5] },
  // SPDT slide switch from the side; the middle pin is common. `srcLeft`: slider joins left and middle.
  slideSwitch: { srcLeft: slideSwitchLeft, srcRight: slideSwitchRight, width: 36.998, height: 37.592, perInch: 100, pins: [[7.293, 36.76], [17.292, 36.76], [27.29, 36.76]] },
  // 9 V PP3 battery with its snap; the leads leave the snap at the right edge.
  battery9v: { src: battery9v, width: 95.269, height: 151.872, perInch: 72, pins: { plus: [95.269, 10.47], minus: [95.269, 17.65] } },
  // Closed 4 × AA holder with an on/off switch, from above; the box is `box` and the leads run off to the
  // top right.
  battery4xAA: { src: battery4xAA, width: 288, height: 270, box: [0, 45, 239.4, 225] },
  // "TT" yellow gear motor from above: the motor can on the left, the output shaft (light grey) across.
  ttGearMotor: { src: ttGearMotor, width: 2687.011, height: 1294.646, perInch: 1000, pins: [[121, 289], [121, 989]], shaft: [2156.8, 647.3] },
  // SparkFun TB6612FNG breakout, from above: 2 × 8 pins at 0.1 in.
  tb6612fng: { src: tb6612fng, width: 57.6, height: 57.6, perInch: 72 },
  // Dagu 9 g micro servo from above, output shaft at `shaft`.
  servo9gTop: { src: servo9gTop, width: 153, height: 45, perInch: 90, shaft: [76.5, 22.544] },
};

/** Centre of a breadboard hole, in the breadboard artwork's units. Rails take an index into railX. */
export function breadboardHole(col, row) {
  const bb = PARTS.breadboardHalf;
  const y = bb.rows[row];
  if (row === 'W' || row === 'X' || row === 'Y' || row === 'Z') return [bb.railX[col], y];
  return [13.65 + bb.pitch * (col - 1), y];
}

/**
 * The resistor artwork with its bands painted for a value: `bands` is four hex colours (first digit,
 * second digit, multiplier, tolerance), e.g. from colorBands() in src/sim/resistors.js. Returns a data URL.
 */
export function resistorSrc(bands, { burnt = false } = {}) {
  let svg = resistorRaw;
  const paint = (id, hex) => {
    svg = svg.replace(new RegExp(`(id="${id}"[^>]*?fill=")[^"]*"|(fill=")[^"]*("[^>]*?id="${id}")`), (m, a, b, c) => (a ? `${a}${hex}"` : `${b}${hex}${c}`));
  };
  if (burnt) {
    paint('body', '#3b2a20');
    ['band1', 'band2', 'band3', 'band4'].forEach((id) => paint(id, '#2a1d16'));
  } else {
    bands.forEach((hex, i) => paint(`band${i + 1}`, hex));
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/<!--[\s\S]*?-->/g, ''))}`;
}

export const RESISTOR = { width: 42.917, height: 9.71, perInch: 100, pins: [[1.455, 5.045], [41.462, 5.045]], body: [8.56, 33.52] };
