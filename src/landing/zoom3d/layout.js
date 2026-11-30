// Where the parts sit. Board positions (u, v in mm, see vega10.js) are ILLUSTRATIVE, arranged as on
// photos of the RX Vega 64 / Frontier Edition reference board: the power stage in two columns to the
// right of the package [TH17], the 8-pin connectors and load LEDs on the top edge at the tail [FE],
// outputs at the bracket. Package capacitor rings are measured from the CC0 package photo [PHOTO].
import { PKG_AT, BOARD, PCIE8 } from './vega10.js';

let parts = null;
export function boardParts() {
  if (parts) return parts;
  const { u: pu, v: pv } = PKG_AT;
  const chokes = [];
  const fets = [];
  for (let i = 0; i < 6; i++) {
    const v = 32 + i * 11.6;
    chokes.push({ u: 142, v, phase: 'gpu' }, { u: 154, v, phase: 'gpu' });
    fets.push({ u: 131.5, v: v - 2.8 }, { u: 131.5, v: v + 2.8 }, { u: 164.5, v: v - 2.8 }, { u: 164.5, v: v + 2.8 });
  }
  chokes.push({ u: 134, v: 18, phase: 'hbm' }); // the HBM2 supply's phase
  fets.push({ u: 123.5, v: 15.2 }, { u: 123.5, v: 20.8 });

  const polycaps = [];
  for (let i = 0; i < 8; i++) polycaps.push({ u: 172.5, v: 29 + i * 9.4, rot: true });
  for (let i = 0; i < 6; i++) polycaps.push({ u: 70 + i * 9.2, v: 100.5, rot: false });
  for (let i = 0; i < 4; i++) polycaps.push({ u: 50, v: 45 + i * 10, rot: true });

  // Ceramic capacitors: 0402 (1.0 × 0.5 mm) rows hugging the package, 0603 (1.6 × 0.8 mm) beside the
  // power stage and a scatter elsewhere.
  const mlcc = [];
  const small = { w: 1.0, d: 0.5, h: 0.5 };
  const mid = { w: 1.6, d: 0.8, h: 0.8 };
  const half = 23.75;
  for (let u = pu - 20; u <= pu + 20; u += 1.6) {
    mlcc.push({ u, v: pv + half + 2.6, rot: true, ...small }, { u, v: pv - half - 2.6, rot: true, ...small });
  }
  for (let v = pv - 20; v <= pv + 20; v += 1.6) {
    mlcc.push({ u: pu - half - 2.6, v, rot: false, ...small }, { u: pu + half + 2.6, v, rot: false, ...small });
  }
  for (let i = 0; i < 6; i++) {
    const v = 32 + i * 11.6;
    mlcc.push({ u: 148, v: v - 2, rot: true, ...mid }, { u: 148, v: v + 2, rot: true, ...mid });
  }
  // neat rows round the controller, along the 12 V input and by the outputs, as on real boards
  for (let i = 0; i < 8; i++) {
    mlcc.push({ u: 176 + i * 1.8, v: 53, rot: true, ...small }, { u: 176 + i * 1.8, v: 67, rot: true, ...small });
  }
  for (let i = 0; i < 6; i++) mlcc.push({ u: 192, v: 55 + i * 2, rot: false, ...mid });
  for (let i = 0; i < 16; i++) mlcc.push({ u: 226 + i * 2.2, v: 95.5, rot: true, ...mid });
  for (let i = 0; i < 10; i++) mlcc.push({ u: 22 + (i % 2) * 2.4, v: 33 + Math.floor(i / 2) * 2, rot: false, ...small });
  for (let i = 0; i < 10; i++) mlcc.push({ u: 22 + (i % 2) * 2.4, v: 77 + Math.floor(i / 2) * 2, rot: false, ...small });
  for (let i = 0; i < 6; i++) mlcc.push({ u: 46, v: 88 + i * 2, rot: false, ...small });

  const pcie8 = [236.5, 257].map((u) => ({ u, v: BOARD.height - PCIE8.d / 2 + 1 }));
  parts = {
    chokes,
    fets,
    polycaps,
    mlcc,
    pcie8,
    coils: pcie8.map((p) => ({ u: p.u, v: 90 })),
    // [u, v, w, d, h]: the voltage controller (IR35217, QFN), BIOS flash chips, small regulators.
    ics: [
      [182, 60, 6, 6, 0.9],
      [40, 98, 4.9, 3.9, 1.5],
      [40, 90, 4.9, 3.9, 1.5],
      [186, 46, 3, 3, 0.9],
      [191, 72, 3, 3, 0.9],
      [118, 12, 3, 3, 0.9],
    ],
    leds: Array.from({ length: 8 }, (_, i) => ({ u: 199.5 + i * 2, v: 108.6 })),
    // Outputs at the bracket: HDMI then three DisplayPorts (v centre, width along v, height).
    ports: [
      { kind: 'hdmi', v: 24, w: 15.2, h: 5.9, y0: 0 },
      { kind: 'dp', v: 46, w: 17.8, h: 5.5, y0: 0 },
      { kind: 'dp', v: 68, w: 17.8, h: 5.5, y0: 0 },
      { kind: 'dp', v: 90, w: 17.8, h: 5.5, y0: 0 },
    ],
  };
  return parts;
}

let caps = null;
/** Decoupling capacitors on the substrate, in package mm (x right, z towards the HBM2 side). */
export function pkgCaps() {
  if (caps) return caps;
  const big = { w: 1.6, d: 0.85, h: 0.6 };
  const small = { w: 1.1, d: 0.55, h: 0.45 };
  const line = (n, from, to, at) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1)).map(at);
  caps = [
    ...line(15, -14.7, 15.2, (x) => ({ x, z: -17.0, rot: false, ...big })),
    ...line(9, -14.2, 4.2, (z) => ({ x: -17.0, z, rot: true, ...big })),
    ...line(12, 5.6, 16.6, (z) => ({ x: -17.0, z, rot: false, ...small })),
    ...line(8, -14.7, 2.4, (z) => ({ x: 16.8, z, rot: true, ...big })),
    ...line(14, 3.6, 17.5, (z) => ({ x: 16.8, z, rot: false, ...small })),
    ...line(22, -15.2, 15.9, (x) => ({ x, z: 17.0, rot: true, ...small })),
  ];
  return caps;
}
