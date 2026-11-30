// Where every modelled part sits on each board, in millimetres from the board's top-left corner as the
// 2D artwork shows it (x right, y down; kit/boards/index.js uses the same frame). Pure data and maths:
// tested in layouts.test.js, drawn by Board3D.jsx.
//
// A placement: { t: type, at: [x, y] centre of its footprint, rot: degrees clockwise as seen from above,
// pick: the figure part it belongs to, ...type options }. Connectors face local -x before turning, so
// rot 0 opens to the left edge, -90 to the bottom edge, 90 to the top edge and 180 to the right edge.
//
// Sources: Arduino Uno R3 positions from the Fritzing artwork and Arduino's UNO-TH_Rev3e.brd (headers on
// the 0.1 in grid, the famous 0.16 in gap between D7 and D8); ESP32-DevKitC V4 from Espressif's dimension
// drawing and top-view photo (as traced in esp32-devkitc-v4.svg); Pico from the Pico datasheet (51 x 21 x
// 1.0 mm, holes 11.4 x 47 mm apart, 2.1 mm drill, pins 17.78 mm apart) and Raspberry Pi's Fritzing part;
// Raspberry Pi 4 and 5 from Raspberry Pi Ltd's mechanical drawings (connector centres, heights, 58 x 49 mm
// M2.5 holes, 3 mm corner radius) and kit/boards/index.js.
import { DIMS } from './dims.js';

const P = 2.54;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

const piHoles = [[3.5, 3.5], [61.5, 3.5], [3.5, 52.5], [61.5, 52.5]].map(([x, y]) => ({ x, y, d: 2.7, ring: 6.0 }));

// The four Pi 4 / Pi 5 parts that every Raspberry Pi model shares.
const PI_HEADER = { t: 'header', n: 20, rows: 2, at: [32.5, 3.5], pick: 'header', pin1: 'bottom-left' };

export const LAYOUTS = {
  uno: {
    art: 'uno',
    w: 68.58,
    h: 53.34,
    thickness: 1.6,
    // Outline from the Fritzing art's board path (identical to Arduino's 2.7 x 2.1 in shape): [x, y, corner radius]
    outline: [[0, 0, 1], [64.52, 0], [66.04, 1.524], [66.04, 12.954], [68.58, 15.494], [68.58, 48.26], [66.04, 50.8], [66.04, 53.34, 1], [0, 53.34, 1]],
    holes: [[15.24, 2.54], [66.04, 17.78], [66.04, 45.72], [13.97, 50.8]].map(([x, y]) => ({ x, y, d: 3.2, ring: 0 })),
    mask: '#0e6f8c',
    parts: [
      { t: 'usbB', at: [1.55, 15.22], pick: 'usb' },
      { t: 'dcJack', at: [5.1, 45.5], pick: 'jack' },
      { t: 'sot223', at: [7.7, 35.95], rot: -90, pick: 'reg' },
      { t: 'sot23', at: [21.97, 38.1], rot: 90, leads: 5, pick: 'reg' },
      { t: 'qfn', at: [19.93, 18.7], size: [5, 5], h: 0.9, mark: ['ATMEL', 'MEGA16U2', 'MU'], pick: 'u2' },
      { t: 'tact6', at: [6.0, 3.6], cap: '#a8231f', pick: 'reset' },
      { t: 'led', size: '0805', at: [27.8, 12.05], color: '#ffb020', on: true, pick: 'led' },
      { t: 'led', size: '0805', at: [27.8, 16.75], color: '#ffb020' },
      { t: 'led', size: '0805', at: [27.8, 19.05], color: '#ffb020' },
      { t: 'led', size: '0805', at: [59.3, 16.9], color: '#3cff6a', on: true },
      { t: 'resonator', at: [41.275, 28.448], pick: 'clock' },
      { t: 'dip28', at: [46.355, 36.955], rot: 180, mark: ['ATMEGA328P-PU'], pick: 'mcu' },
      { t: 'elcap', at: [18.4, 44.2] },
      { t: 'elcap', at: [25.5, 44.2] },
      { t: 'header', female: true, n: 10, at: [0.74 * 25.4 + 4.5 * P, 2.54], pick: 'digital' },
      { t: 'header', female: true, n: 8, at: [45.72 + 3.5 * P, 2.54], pick: 'digital' },
      { t: 'header', female: true, n: 8, at: [27.94 + 3.5 * P, 50.8], pick: 'power' },
      { t: 'header', female: true, n: 6, at: [50.8 + 2.5 * P, 50.8], pick: 'analog' },
      { t: 'header', n: 3, rows: 2, at: [64.9, 25.3], rot: 90, pick: 'icsp' },
      { t: 'header', n: 3, rows: 2, at: [18.24, 7.07] },
    ],
  },

  esp32: {
    art: 'esp32',
    w: 48.26,
    h: 27.94,
    thickness: 1.6,
    radius: 0.8,
    holes: [],
    mask: '#18191b',
    parts: [
      // Pin headers soldered pointing down (the board plugs into a breadboard): only stubs show on top.
      { t: 'header', n: 19, under: true, at: [1.27 + 9 * P, 1.27], keepArt: true, pick: 'pins' },
      { t: 'header', n: 19, under: true, at: [1.27 + 9 * P, 26.67], keepArt: true, pick: 'pins' },
      { t: 'microUsb', at: [1.2, 14.0], pick: 'usb' },
      { t: 'tact4', at: [4.15, 5.85], pick: 'en' },
      { t: 'tact4', at: [4.15, 22.05], pick: 'boot' },
      { t: 'led', size: '0603', at: [12.6, 5.85], color: '#ff2a1a', on: true, pick: 'led' },
      { t: 'qfn', at: [11.75, 14.1], size: [5, 5], h: 0.85, decal: [9.25, 11.6, 5, 5], pick: 'uart' },
      { t: 'sot223', at: [19.3, 13.9], rot: 180, pick: 'reg' },
      { t: 'sot23', at: [12.4, 20.2] },
      { t: 'sot23', at: [19.7, 20.2] },
      // Module 18.0 x 25.5 mm, the antenna end 6.04 mm past the board edge (Espressif drawing).
      { t: 'module', at: [41.55, 13.95], decal: [28.8, 4.95, 25.5, 18.0], shield: [29.8, 5.6, 18.6, 16.7], pick: 'module' },
    ],
  },

  pico: {
    art: 'pico',
    w: 21,
    h: 51,
    thickness: 1.0, // Pico datasheet: 1 mm thick PCB
    radius: 0.5,
    castellated: { pitch: P, first: 1.37, n: 20, r: 0.5 },
    holes: [
      ...[[4.8, 2.0], [16.2, 2.0], [4.8, 49.0], [16.2, 49.0]].map(([x, y]) => ({ x, y, d: 2.1, ring: 0 })),
      ...range(20, (i) => ({ x: 1.61, y: 1.37 + i * P, d: 1.0, ring: 0 })),
      ...range(20, (i) => ({ x: 19.39, y: 1.37 + i * P, d: 1.0, ring: 0 })),
    ],
    mask: '#0b5a32',
    parts: [
      { t: 'microUsb', at: [10.5, 0.81], rot: 90, pick: 'usb' },
      { t: 'led', size: '0603', at: [4.85, 4.45], color: '#3cff6a', pick: 'led' },
      { t: 'bootsel', at: [7.0, 11.55], pick: 'bootsel' },
      { t: 'qfn', at: [10.5, 25.51], size: [7, 7], h: 0.9, decal: [6.98, 21.98, 7.05, 7.05], pick: 'chip' },
      { t: 'qfn', at: [6.68, 18.63], size: [2, 3], h: 0.55, leads: false },
      { t: 'qfn', at: [13.33, 10.5], size: [2.5, 2.5], h: 0.8 },
      { t: 'inductor', at: [16.45, 10.5], size: [2.0, 2.4] },
      { t: 'crystal', at: [8.13, 34.36] },
      { t: 'chip', size: '0805', at: [13.3, 8.0], kind: 'cap' },
      { t: 'chip', size: '0805', at: [13.3, 12.95], kind: 'cap' },
    ],
  },

  pi4: {
    art: 'pi4',
    w: 85,
    h: 56,
    thickness: 1.6,
    radius: 3,
    holes: piHoles,
    mask: '#1f6d35',
    recolor: { from: '#007300', to: '#1f6d35', tol: 70 },
    // The Fritzing art draws some parts away from where Raspberry Pi's drawing puts them; its drawings of
    // them are painted over and the 3D parts placed from the drawing instead.
    erase: [
      [20.62, 13.01, 15.61, 15.61], [40.85, 13.03, 10.16, 15.24], [6.17, 6.8, 10.67, 12.95], [7.52, 49.92, 8.03, 6.9],
      [24.63, 49.25, 5.08, 7.5], [39.55, 48.98, 5.08, 7.5], [1.0, 17.8, 4.0, 21.34], [45.4, 34.31, 4.4, 21.34],
      [65.79, 2.46, 21.05, 15.42], [69.46, 21.58, 16.58, 30.48], [53.2, 24.6, 9.4, 9.4], [53.7, 13.7, 6.5, 6.5],
      [7.2, 42.9, 5.1, 5.1], [58.9, 6.9, 5.2, 5.2], [50.8, 43.4, 6.8, 13],
    ],
    parts: [
      PI_HEADER,
      { t: 'header', n: 2, rows: 2, at: [61.4, 9.6] }, // PoE
      { t: 'soc', at: [29.25, 23.5], size: [15, 15], lid: [12.6, 12.6], mark: ['BROADCOM', 'BCM2711'], pick: 'soc' },
      { t: 'fbga', at: [44.8, 23.45], size: [10, 14.5], mark: ['LPDDR4'], pick: 'ram' },
      { t: 'can', at: [11.9, 13.5], size: [10.6, 12.6], pick: 'eth' },
      { t: 'qfn', at: [59.4, 31.9], size: [8, 8], h: 0.9, mark: ['VIA', 'VL805'] },
      { t: 'qfn', at: [58.3, 18.0], size: [6, 6], h: 0.9, mark: ['BROADCOM'] },
      { t: 'qfn', at: [9.75, 43.75], size: [5, 5], h: 0.9 },
      { t: 'usbC', at: [11.2, 53.43], rot: -90, pick: 'power' },
      { t: 'microHdmi', at: [26.0, 53.2], rot: -90, pick: 'hdmi' },
      { t: 'microHdmi', at: [39.5, 53.2], rot: -90, pick: 'hdmi' },
      { t: 'avJack', at: [54.0, 50.0], rot: -90 },
      { t: 'ffc15', at: [3.8, 28.0], rot: 90, pick: 'mipi' },
      { t: 'ffc15', at: [46.7, 44.4], rot: 90, pick: 'mipi' },
      { t: 'rj45', at: [77.35, 10.25], rot: 180, pick: 'eth' },
      { t: 'usbA2', at: [79.15, 29.0], rot: 180, usb3: true, pick: 'usb' },
      { t: 'usbA2', at: [79.15, 47.0], rot: 180, pick: 'usb' },
      { t: 'microSd', at: [5.0, 28.0], pick: 'sd' },
    ],
  },

  pi5: {
    art: 'pi5',
    w: 85,
    h: 56,
    thickness: 1.6,
    radius: 3,
    holes: piHoles,
    mask: '#1f6d35',
    recolor: { from: '#007300', to: '#1f6d35', tol: 70 },
    parts: [
      PI_HEADER,
      { t: 'header', n: 2, rows: 2, at: [61.5, 46.6] }, // PoE+
      { t: 'soc', at: [33.1, 33.25], size: [17, 16.9], lid: [16.2, 16.2], decal: [24.6, 24.8, 17, 16.9], pick: 'soc' },
      { t: 'fbga', at: [33.25, 17.0], size: [14.7, 10.0], mark: ['LPDDR4X'], pick: 'ram' },
      { t: 'fbga', at: [58.6, 21.0], size: [12, 12], decal: [52.6, 15.0, 12, 12], pick: 'rp1' },
      { t: 'can', at: [12.5, 13.65], size: [10.6, 13.1], pick: 'eth' },
      { t: 'qfn', at: [11.2, 40.85], size: [6, 6], h: 0.9 },
      { t: 'qfn', at: [64.3, 32.5], size: [6.1, 6.1], h: 0.9, rot: 45 },
      ...[6.65, 9.16, 13.3, 15.9].map((x) => ({ t: 'inductor', at: [x, 34.4], size: [2.0, 2.9] })),
      { t: 'usbC', at: [11.25, 53.63], rot: -90, pick: 'power' },
      { t: 'microHdmi', at: [25.8, 53.3], rot: -90, pick: 'hdmi' },
      { t: 'microHdmi', at: [39.2, 53.3], rot: -90, pick: 'hdmi' },
      { t: 'ffc22', at: [48.7, 47.55], rot: 90, pick: 'mipi' },
      { t: 'ffc22', at: [54.9, 47.55], rot: 90, pick: 'mipi' },
      { t: 'ffc22', at: [2.93, 25.95], rot: 90, l: 10.7, w: 3.45 }, // PCIe
      { t: 'sideButton', at: [1.3, 37.6], size: [3.4, 4.6], pick: 'button' },
      { t: 'jst', n: 4, at: [67.3, 12.0], rot: 90 }, // fan
      { t: 'jst', n: 3, at: [32.35, 52.0] }, // UART
      { t: 'jst', n: 2, at: [18.9, 51.3] }, // RTC battery
      { t: 'rj45', at: [77.35, 45.8], rot: 180, pick: 'eth' },
      { t: 'usbA2', at: [79.45, 9.0], rot: 180, w: 16.9, pick: 'usb' },
      { t: 'usbA2', at: [79.45, 26.9], rot: 180, w: 16.9, usb3: true, pick: 'usb' },
      { t: 'microSd', at: [5.0, 28.05], pick: 'sd' },
    ],
  },
};

// The Pico 2 shares the Pico's outline and layout; its own art (RP2350 marking) is drawn on top.
LAYOUTS.pico2 = {
  ...LAYOUTS.pico,
  art: 'pico2',
  parts: LAYOUTS.pico.parts.map((p) => (p.pick === 'chip' ? { ...p, decal: [6.98, 21.94, 7.06, 7.06] } : p)),
};

/** A part's own box before turning: w along x, d along z, h tall, from y0 (mm above the board top). */
export function localBox(p, thickness = 1.6) {
  const D = DIMS;
  switch (p.t) {
    case 'header': {
      const w = p.n * D.header.pitch;
      const d = (p.rows ?? 1) * D.header.pitch;
      if (p.female) return { w, d, h: D.socket.body, y0: 0 };
      if (p.under) return { w, d, h: 1.4, y0: 0 };
      return { w, d, h: D.header.body + D.header.above, y0: 0 };
    }
    case 'usbB': case 'dcJack': case 'microUsb': case 'usbC': case 'microHdmi': case 'rj45': case 'avJack':
      return { w: D[p.t].w, d: D[p.t].d, h: D[p.t].h, y0: 0 };
    case 'usbA2':
      return { w: p.w ?? D.usbA2.w, d: D.usbA2.d, h: D.usbA2.h, y0: 0 };
    case 'dip28':
      return { w: D.dipSocket.l, d: D.dipSocket.w, h: D.dipSocket.h + D.dip28.standoff + D.dip28.body, y0: 0 };
    case 'qfn':
      return { w: p.size[0], d: p.size[1], h: p.h ?? D.qfn.h, y0: 0 };
    case 'sot223':
      return { w: D.sot223.l, d: D.sot223.span, h: D.sot223.h, y0: 0 };
    case 'sot23':
      return { w: D.sot23.l, d: D.sot23.span, h: D.sot23.h, y0: 0 };
    case 'module':
      return { w: D.module.l, d: D.module.w, h: D.module.h, y0: 0 };
    case 'resonator': case 'crystal':
      return { w: D[p.t].l, d: D[p.t].w, h: D[p.t].h, y0: 0 };
    case 'elcap':
      return { w: D.elcap.base, d: D.elcap.base, h: D.elcap.h, y0: 0 };
    case 'chip': {
      const [l, w, h] = D.chip[p.size];
      return { w: l, d: w, h: p.kind === 'cap' ? Math.min(w, 0.9) : h, y0: 0 };
    }
    case 'led': {
      const [l, w, h] = D.led[p.size];
      return { w: l, d: w, h, y0: 0 };
    }
    case 'tact6': case 'tact4':
      return { w: D[p.t].w, d: D[p.t].d, h: D[p.t].top, y0: 0 };
    case 'bootsel':
      return { w: D.bootsel.w, d: D.bootsel.d, h: D.bootsel.top, y0: 0 };
    case 'ffc15':
      return { w: D.ffc15.l, d: D.ffc15.w, h: D.ffc15.h, y0: 0 };
    case 'ffc22':
      return { w: p.l ?? D.ffc22.l, d: p.w ?? D.ffc22.w, h: D.ffc22.h, y0: 0 };
    case 'jst':
      return { w: (p.n - 1) * D.jstSh.pitch + 3.0, d: D.jstSh.d, h: D.jstSh.h, y0: 0 };
    case 'soc':
      return { w: p.size[0], d: p.size[1], h: D.soc.h, y0: 0 };
    case 'fbga':
      return { w: p.size[0], d: p.size[1], h: D.fbga.h, y0: 0 };
    case 'can':
      return { w: p.size[0], d: p.size[1], h: D.can.h, y0: 0 };
    case 'inductor':
      return { w: p.size[0], d: p.size[1], h: D.inductor.h, y0: 0 };
    case 'sideButton':
      return { w: p.size[0], d: p.size[1], h: D.sideButton.h, y0: 0 };
    case 'microSd':
      // On the underside: shell under the board, the card's end out past the left edge.
      return { w: 12.0, d: 11.5, h: D.microSd.shell, y0: -thickness - D.microSd.shell };
    default:
      throw new Error(`unknown part type ${p.t}`);
  }
}

/** The part's footprint on the board after turning: { x0, x1, y0, y1 } in board mm, plus { bottom, top }. */
export function partBox(p, thickness = 1.6) {
  const b = localBox(p, thickness);
  const a = (((p.rot ?? 0) % 360) + 360) % 360;
  const rad = (a * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  const hw = (b.w * c + b.d * s) / 2;
  const hd = (b.w * s + b.d * c) / 2;
  const [x, y] = p.at;
  return { x0: x - hw, x1: x + hw, y0: y - hd, y1: y + hd, bottom: b.y0, top: b.y0 + b.h };
}

/** Footprint boxes grouped by the figure part they belong to: { [pick]: [box, ...] }. */
export function pickBoxes(layout) {
  const out = {};
  for (const p of layout.parts) {
    if (!p.pick) continue;
    (out[p.pick] ??= []).push(partBox(p, layout.thickness));
  }
  return out;
}

/** The board's overall extent including overhanging parts: { x0, x1, y0, y1, top, bottom }. */
export function boardExtent(layout) {
  let e = { x0: 0, x1: layout.w, y0: 0, y1: layout.h, top: 0, bottom: -layout.thickness };
  for (const p of layout.parts) {
    const b = partBox(p, layout.thickness);
    e = { x0: Math.min(e.x0, b.x0), x1: Math.max(e.x1, b.x1), y0: Math.min(e.y0, b.y0), y1: Math.max(e.y1, b.y1), top: Math.max(e.top, b.top), bottom: Math.min(e.bottom, b.bottom) };
  }
  return e;
}

/** How far below the board's top surface its lowest point reaches (pin tails, under-mounted headers), mm. */
export function undersideDepth(layout) {
  const t = layout.thickness;
  const H = DIMS.header;
  let depth = t;
  for (const p of layout.parts) {
    if (p.t === 'header') depth = Math.max(depth, p.under ? t + H.body + H.above : t + (p.female ? 3.0 : H.tail));
    if (p.t === 'microSd') depth = Math.max(depth, t + DIMS.microSd.shell);
  }
  return depth;
}

/** Outline as points [x, y, r] (r: corner radius) for boards given as a rounded rectangle. */
export function outlinePoints(layout) {
  if (layout.outline) return layout.outline;
  const { w, h, radius: r = 0 } = layout;
  return [[0, 0, r], [w, 0, r], [w, h, r], [0, h, r]];
}
