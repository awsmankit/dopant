// Model for the klayout-cell-zoom figure: a layout view of the SKY130 high-density inverter inv_1.
// Exact (from the chapter): the cell outline 1.38 × 2.72 µm, the met1 rails 0.48 µm tall centred on the
// bottom (VGND) and top (VPWR) cell edges, the 0.33 × 0.24 µm li1 shape for input A, and the layer names,
// GDS numbers and display colours. Everything else (where the diffusion, gate, li1 and contacts sit) is
// an illustrative arrangement, not the real cell's geometry; shapes carry `exact: false`.
// Coordinates are layout micrometres: x to the right, y up, origin at the cell's lower-left corner.

export const CELL = { width: 1.38, height: 2.72, site: 0.46 };
export const RAIL_HEIGHT = 0.48;
export const PIN_A = { w: 0.33, h: 0.24 };

// Layers bottom to top, with the chapter table's GDS numbers and colours. `z` is the drawing order used
// for the exploded 3D view (not a physical height).
export const LAYERS = [
  { id: 'nwell', gds: '64/20', colour: 'green', fill: '#4f9a3e', z: 0, what: 'N-type well for the PMOS transistor (upper half of the cell).' },
  { id: 'diff', gds: '65/20', colour: 'bright green', fill: '#5fe05a', z: 1, what: 'Active area: where poly crosses it, a transistor forms; on either side are its source and drain.' },
  { id: 'poly', gds: '66/20', colour: 'red', fill: '#e0332b', z: 2, what: 'The gate. One poly line crosses both diffusions, so input A drives the NMOS and the PMOS together.' },
  { id: 'li1', gds: '67/20', colour: 'pale orange', fill: '#f5c08f', z: 3, what: 'Local interconnect: the input pin A, the output Y joining both drains, and the straps to the rails.' },
  { id: 'mcon', gds: '67/44', colour: 'grey', fill: '#9a9a9a', z: 4, what: 'Contacts from li1 up to met1, here tying the cell to its power rails.' },
  { id: 'met1', gds: '68/20', colour: 'blue', fill: '#3d6fd6', z: 5, what: 'First metal: the VPWR and VGND rails, 0.48 µm tall, centred on the cell edges so the next row shares them.' },
];

const r = (layer, x0, y0, x1, y1, extra = {}) => ({ layer, x0, y0, x1, y1, exact: false, ...extra });

export function shapes() {
  const { width: W, height: H } = CELL;
  const h2 = RAIL_HEIGHT / 2;
  const pinX = 0.17;
  const pinY = 1.1;
  return [
    r('nwell', -0.19, 1.31, W + 0.19, H + 0.19),
    r('diff', 0.17, 0.3, 1.21, 0.95, { name: 'NMOS' }),
    r('diff', 0.17, 1.6, 1.21, 2.42, { name: 'PMOS' }),
    r('poly', 0.6, 0.15, 0.75, 2.57),
    r('poly', 0.4, 1.06, 0.75, 1.36),
    // li1: input A (exact size), output Y, straps from the sources to the rails
    { layer: 'li1', x0: pinX, y0: pinY, x1: pinX + PIN_A.w, y1: pinY + PIN_A.h, exact: true, name: 'A' },
    r('li1', 0.93, 0.38, 1.21, 2.38, { name: 'Y' }),
    r('li1', 0.17, 0.0, 0.43, 0.82),
    r('li1', 0.17, 1.72, 0.43, H),
    r('li1', 0, -0.085, W, 0.085),
    r('li1', 0, H - 0.085, W, H + 0.085),
    // mcon: one contact per site on each rail
    ...[0, 1, 2].flatMap((i) => {
      const cx = (i + 0.5) * CELL.site;
      return [r('mcon', cx - 0.085, -0.085, cx + 0.085, 0.085), r('mcon', cx - 0.085, H - 0.085, cx + 0.085, H + 0.085)];
    }),
    // met1 rails: exact
    { layer: 'met1', x0: 0, y0: -h2, x1: W, y1: h2, exact: true, name: 'VGND' },
    { layer: 'met1', x0: 0, y0: H - h2, x1: W, y1: H + h2, exact: true, name: 'VPWR' },
  ];
}

export const sitesWide = () => CELL.width / CELL.site;
export const cellArea = () => CELL.width * CELL.height;
