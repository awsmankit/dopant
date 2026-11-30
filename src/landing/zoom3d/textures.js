// Textures for the Vega 10 zoom, all drawn in code (no downloads besides the CC0 die photo). Each
// drawing works in the part's own millimetres, so the coarse board texture and the sharper patch
// around the package come from the same code and line up exactly. Trace routing, silkscreen text and
// markings are ILLUSTRATIVE: plausible, not copied from the real board.
import * as THREE from 'three';
import { BOARD, PCIE, PKG_AT, HOLE_SPACING, CHOKE, DIRECTFET, POLYCAP, PCIE8, PKG, INTERPOSER } from './vega10.js';
import { boardParts, pkgCaps } from './layout.js';

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function canvasTexture(w, h, draw, { srgb = true, repeat = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Text drawn upright in a context whose y axis points up (board coordinates). */
function label(ctx, text, x, y, size, { align = 'center', rotate = 0, color = '#d9d6cc', weight = 600 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, -1);
  ctx.rotate(rotate);
  ctx.font = `${weight} ${size}px "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// ------------------------------------------------------------------------------- the board
// Solder mask colours: the reference board's black mask, a shade lighter over copper.
const MASK = '#1c211e';
const MASK_CU = '#252b27';
const TRACE = '#303833';
const SILK = '#d6d3c8';
const TIN = '#b8bbbe';

/**
 * Draws the board's top face, in board millimetres (u right, v up), into a canvas showing the window
 * [u0, u0 + w] × [v0, v0 + h] at k pixels per millimetre.
 */
function drawBoard(ctx, k, u0, v0, w, h) {
  ctx.setTransform(k, 0, 0, -k, -u0 * k, (v0 + h) * k);
  const rnd = seeded(41);
  const { u: pu, v: pv } = PKG_AT;
  const half = PKG.size / 2;

  ctx.fillStyle = MASK;
  ctx.fillRect(-5, -5, BOARD.length + 10, BOARD.height + 10);

  // Copper pours under the mask: the GPU core supply from the power stage into the package, the
  // 12 V input along the top, ground elsewhere.
  ctx.fillStyle = MASK_CU;
  ctx.beginPath();
  ctx.moveTo(pu + half + 2, pv - 34);
  ctx.lineTo(178, pv - 34);
  ctx.lineTo(178, pv + 40);
  ctx.lineTo(pu + half + 2, pv + 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(170, 92, 97, 16);
  ctx.fillRect(4, 14, 34, 90);
  ctx.globalAlpha = 0.55;
  ctx.fillRect(186, 12, 76, 74);
  ctx.globalAlpha = 1;

  // PCIe lanes: 16 differential pairs from the edge contacts up to the package.
  ctx.strokeStyle = TRACE;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.14;
  for (let i = 0; i < 32; i++) {
    const x0 = PCIE.keyAt + 4 + i * 2.05;
    const x1 = pu - 15 + i * 0.95;
    for (const d of [0, 0.32]) {
      ctx.beginPath();
      ctx.moveTo(x0 + d, 6.5);
      ctx.lineTo(x0 + d, 11 + (i % 4));
      ctx.lineTo(x1 + d, 11 + (i % 4) + Math.abs(x0 - x1));
      ctx.lineTo(x1 + d, pv - half + 1);
      ctx.stroke();
    }
  }
  // Display lanes from the package to the outputs at the bracket.
  for (let i = 0; i < 28; i++) {
    const y0 = pv - 18 + i * 1.3;
    const y1 = 22 + i * 2.9;
    for (const d of [0, 0.3]) {
      ctx.beginPath();
      ctx.moveTo(pu - half - 1, y0 + d);
      ctx.lineTo(pu - half - 8 - (i % 5), y0 + d);
      ctx.lineTo(pu - half - 8 - (i % 5) - Math.abs(y0 - y1), y1 + d);
      ctx.lineTo(18, y1 + d);
      ctx.stroke();
    }
  }
  // Bundles of parallel signal traces with 45° bends: controller to the power stages, the BIOS and
  // fan lines, the LED drivers.
  ctx.lineWidth = 0.16;
  const bundle = (x, y, n, pts, gap = 0.55) => {
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y + i * gap);
      let cx = x;
      let cy = y + i * gap;
      for (const [dx, dy] of pts) {
        cx += dx;
        cy += dy;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  };
  bundle(176, 58, 12, [[-6, 0], [-4, 4], [-2, 0]]);
  bundle(186, 62, 8, [[10, 0], [6, 6], [0, 18]]);
  bundle(196, 86, 6, [[8, 0], [4, 4], [6, 0]]);
  bundle(44, 95, 6, [[12, 0], [5, -5], [8, 0]]);
  bundle(200, 40, 10, [[30, 0], [5, 5], [20, 0]]);
  bundle(205, 20, 6, [[25, 0], [6, 6], [10, 0]]);
  bundle(150, 104, 5, [[30, 0], [3, -3], [12, 0]]);

  // Via fields: around the package (power and ground into the BGA) and in the pours.
  ctx.fillStyle = '#2b2b25';
  const via = (x, y, r = 0.22) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // a gridded via ring round the package's footprint
  for (let x = -half - 8; x <= half + 8; x += 1.27) {
    for (let y = -half - 8; y <= half + 8; y += 1.27) {
      const ring = Math.max(Math.abs(x), Math.abs(y));
      if (ring > half + 1.5 && rnd() < 0.55) via(pu + x, pv + y);
    }
  }
  for (let x = 124; x < 176; x += 2.6) for (let y = pv - 30; y < pv + 37; y += 2.6) if (rnd() < 0.35) via(x, y, 0.25);

  const parts = boardParts();
  // Pads (tin) a little larger than the parts that sit on them.
  ctx.fillStyle = TIN;
  for (const c of parts.chokes) {
    ctx.fillRect(c.u - CHOKE.w / 2 + 0.6, c.v - CHOKE.d / 2 - 0.6, CHOKE.w - 1.2, 2.2);
    ctx.fillRect(c.u - CHOKE.w / 2 + 0.6, c.v + CHOKE.d / 2 - 1.6, CHOKE.w - 1.2, 2.2);
  }
  for (const f of parts.fets) ctx.fillRect(f.u - DIRECTFET.w / 2 - 0.3, f.v - DIRECTFET.d / 2 - 0.3, DIRECTFET.w + 0.6, DIRECTFET.d + 0.6);
  for (const c of parts.polycaps) {
    const [cw, cd] = c.rot ? [POLYCAP.d, POLYCAP.w] : [POLYCAP.w, POLYCAP.d];
    ctx.fillRect(c.u - cw / 2 - 0.5, c.v - cd / 2 - 0.3, cw + 1, cd + 0.6);
  }
  for (const m of parts.mlcc) {
    const [cw, cd] = m.rot ? [m.d, m.w] : [m.w, m.d];
    ctx.fillRect(m.u - cw / 2 - 0.15, m.v - cd / 2 - 0.1, cw + 0.3, cd + 0.2);
  }
  // Empty pads (parts not fitted on this board), common on reference designs: a few neat rows.
  for (let i = 0; i < 10; i++) {
    ctx.fillRect(232 + i * 2, 76, 0.5, 0.5);
    ctx.fillRect(232 + i * 2, 77.1, 0.5, 0.5);
    ctx.fillRect(206 + i * 1.6, 60, 0.5, 0.5);
    ctx.fillRect(206 + i * 1.6, 61.1, 0.5, 0.5);
  }
  // BGA land pattern of the package (visible only at its edge).
  for (let x = -22.5; x <= 22.5; x += 1) {
    for (const y of [-22.5, 22.5]) {
      via(pu + x, pv + y, 0.3);
      via(pu + y, pv + x, 0.3);
    }
  }

  // Silkscreen: part outlines and reference designators.
  ctx.strokeStyle = SILK;
  ctx.lineWidth = 0.2;
  ctx.strokeRect(pu - half - 1.2, pv - half - 1.2, PKG.size + 2.4, PKG.size + 2.4);
  ctx.beginPath();
  ctx.moveTo(pu - half - 1.2, pv + half - 4);
  ctx.lineTo(pu - half + 3, pv + half + 1.2);
  ctx.stroke();
  label(ctx, 'U1', pu - half - 3.5, pv + half - 1, 2.2);
  parts.chokes.forEach((c, i) => {
    ctx.strokeRect(c.u - CHOKE.w / 2 - 0.5, c.v - CHOKE.d / 2 - 0.5, CHOKE.w + 1, CHOKE.d + 1);
    label(ctx, `L${i + 1}`, c.u + CHOKE.w / 2 + 2.2, c.v, 1.5);
  });
  parts.fets.forEach((f, i) => {
    if (i % 2 === 0) label(ctx, `Q${i + 1}`, f.u, f.v - DIRECTFET.d / 2 - 1.3, 1.2);
  });
  parts.polycaps.forEach((c, i) => {
    const [cw, cd] = c.rot ? [POLYCAP.d, POLYCAP.w] : [POLYCAP.w, POLYCAP.d];
    ctx.strokeRect(c.u - cw / 2 - 0.7, c.v - cd / 2 - 0.5, cw + 1.4, cd + 1);
    ctx.fillStyle = SILK;
    ctx.fillRect(c.u - cw / 2 - 0.7, c.v - cd / 2 - 0.5, c.rot ? cw + 1.4 : 0.6, c.rot ? 0.6 : cd + 1);
    if (i % 3 === 0) label(ctx, `C${210 + i}`, c.u, c.v + (c.rot ? POLYCAP.w : POLYCAP.d) / 2 + 1.6, 1.2);
  });
  for (const p of parts.pcie8) {
    ctx.strokeRect(p.u - PCIE8.w / 2 - 0.5, p.v - PCIE8.d / 2, PCIE8.w + 1, PCIE8.d);
  }
  label(ctx, '12V', parts.pcie8[0].u - 13.5, 104, 2);
  label(ctx, 'J1', parts.pcie8[0].u, parts.pcie8[0].v - PCIE8.d / 2 - 2, 1.6);
  label(ctx, 'J2', parts.pcie8[1].u, parts.pcie8[1].v - PCIE8.d / 2 - 2, 1.6);
  label(ctx, 'GPU TACH', 207, 103, 1.6);
  label(ctx, 'BIOS', 191, 103.5, 1.4);
  label(ctx, 'FAN', 216, 85.5, 1.4);
  label(ctx, 'PCIE X16', (PCIE.keyAt + PCIE.end) / 2, 13, 2.2);
  label(ctx, '+', PCIE.start + 3, 14, 2);
  // Board name and date code, illustrative.
  label(ctx, 'VEGA10 REF', 222, 29, 3.2, { weight: 700 });
  label(ctx, 'REV 1.0', 222, 24.5, 1.8);
  // QR-like production label.
  ctx.fillStyle = '#e9e7df';
  ctx.fillRect(246, 18, 12, 6);
  ctx.fillStyle = '#20201c';
  for (let i = 0; i < 40; i++) ctx.fillRect(247 + (i % 10) * 1, 19 + Math.floor(i / 10) * 1.1, rnd() < 0.5 ? 0.6 : 0.3, 0.8);

  // Mounting holes: plated rings with keep-out circles; the four round the package hold the cooler.
  const hole = (x, y, r) => {
    ctx.fillStyle = '#c8b27a';
    ctx.beginPath();
    ctx.arc(x, y, r + 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#050505';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = SILK;
    ctx.lineWidth = 0.2;
    ctx.beginPath();
    ctx.arc(x, y, r + 2.6, 0, Math.PI * 2);
    ctx.stroke();
  };
  const hs = HOLE_SPACING / 2;
  for (const [dx, dy] of [[-hs, -hs], [hs, -hs], [-hs, hs], [hs, hs]]) hole(pu + dx, pv + dy, 1.35);
  for (const [x, y] of [[198, 16], [262, 16], [262, 70], [196, 96], [24, 104], [24, 12]]) hole(x, y, 1.6);
}

/** The whole board at about 7.7 px/mm, mapped over the board's own (u, v) UVs. */
export function boardTexture() {
  const k = 2048 / BOARD.length;
  const t = canvasTexture(2048, Math.round(BOARD.height * k), (ctx) => drawBoard(ctx, k, 0, 0, BOARD.length, BOARD.height));
  t.repeat.set(1 / BOARD.length, 1 / BOARD.height);
  return t;
}

/** The sharper patch round the package, 12 px/mm, for the close-up steps. */
export const DETAIL = { u0: 40, v0: 9, w: 104, h: BOARD.height - 9 };
export function boardDetailTexture() {
  const k = 12;
  return canvasTexture(Math.round(DETAIL.w * k), Math.round(DETAIL.h * k), (ctx) => drawBoard(ctx, k, DETAIL.u0, DETAIL.v0, DETAIL.w, DETAIL.h));
}

// ------------------------------------------------------------------------------- the package
/** Package substrate top, 47.5 mm square, after the CC0 photo: teal-blue mask, fan-out traces, pads. */
export function substrateTexture() {
  const n = 1536;
  const k = n / PKG.size;
  return canvasTexture(n, n, (ctx) => {
    ctx.setTransform(k, 0, 0, k, (PKG.size / 2) * k, (PKG.size / 2) * k); // origin at the centre, mm, z down
    const rnd = seeded(7);
    ctx.fillStyle = '#2a6475';
    ctx.fillRect(-30, -30, 60, 60);
    // slightly lighter mask over the inner planes
    ctx.fillStyle = '#2e6b7c';
    ctx.fillRect(-19.5, -19.5, 39, 39);
    // fan-out traces, visible through the mask (lower left in the photo)
    ctx.strokeStyle = '#3d8fa0';
    ctx.lineWidth = 0.06;
    for (let i = 0; i < 46; i++) {
      const y0 = 6 + i * 0.32;
      ctx.beginPath();
      ctx.moveTo(-INTERPOSER.w / 2 - 1.5, y0);
      ctx.lineTo(-INTERPOSER.w / 2 - 3 - i * 0.12, y0);
      ctx.lineTo(-INTERPOSER.w / 2 - 3 - i * 0.12 - (21 - y0) * 0.7, 21 + i * 0.05);
      ctx.lineTo(-22.5, 21 + i * 0.05);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 260; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 18 + rnd() * 4.5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x * 1.08, y * 1.08);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // capacitor pads
    ctx.fillStyle = '#c9c3b5';
    for (const c of pkgCaps()) {
      const [w, d] = c.rot ? [c.d, c.w] : [c.w, c.d];
      ctx.fillRect(c.x - w / 2 - 0.08, c.z - d / 2 - 0.08, w + 0.16, d + 0.16);
    }
    // underfill stain round the interposer
    ctx.fillStyle = 'rgba(30, 60, 66, 0.55)';
    const r = 1.6;
    const iw = INTERPOSER.w / 2 + r;
    const id = INTERPOSER.d / 2 + r;
    ctx.beginPath();
    ctx.roundRect(-iw, -id, iw * 2, id * 2, 2.2);
    ctx.fill();
    // white markings, fiducials, data-matrix code
    ctx.fillStyle = '#e6efe9';
    ctx.font = '600 0.9px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('32078', 0, 20.7);
    ctx.fillText('D', 18.5, 20.7);
    for (const [x, y] of [[20.4, -21], [-21.3, 21.4], [20.6, 20.2]]) {
      ctx.beginPath();
      ctx.arc(x, y, 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(-23.75, -23.75, 1.2, 0.25); // pin-1 chamfer mark
    ctx.fillStyle = '#d6e0dc';
    for (let i = 0; i < 100; i++) if (rnd() < 0.5) ctx.fillRect(16.6 + (i % 10) * 0.11, -17.6 + Math.floor(i / 10) * 0.11, 0.11, 0.11);
    ctx.fillStyle = 'rgba(200, 220, 215, 0.6)';
    ctx.font = '500 0.55px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('A0E1 00', 19.5, 22.7);
  });
}

/** HBM2 stack top: back-ground silicon with fine grinding arcs and a laser-marked code (illustrative). */
export function hbmTexture() {
  return canvasTexture(768, 502, (ctx, w, h) => {
    ctx.fillStyle = '#b8bcc6';
    ctx.fillRect(0, 0, w, h);
    const rnd = seeded(5);
    ctx.lineWidth = 1;
    for (let i = 0; i < 700; i++) {
      const v = 165 + Math.round(rnd() * 60);
      ctx.strokeStyle = `rgba(${v},${v + 2},${v + 10},0.35)`;
      const cx = -w * 0.6;
      const cy = h * 1.6;
      const r = Math.hypot(w * 0.6, h * 1.6) * (0.55 + rnd() * 0.85);
      ctx.beginPath();
      ctx.arc(cx, cy, r, -1.2, -0.1);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(70, 74, 90, 0.55)';
    ctx.font = '500 26px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('6PA0D7GA3550', 40, h - 70);
    for (let i = 0; i < 144; i++) if (rnd() < 0.5) ctx.fillRect(w - 110 + (i % 12) * 4, h - 98 + Math.floor(i / 12) * 4, 4, 4);
  });
}

/** Ends of the connectors: the 2 × 4 sockets of a PCIe 8-pin, the D-shaped DisplayPort, HDMI. */
export function socketTexture(kind) {
  return canvasTexture(256, 160, (ctx, w, h) => {
    ctx.fillStyle = kind === 'pcie8' ? '#1c1c1d' : '#a9adb1';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#050505';
    if (kind === 'pcie8') {
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const x = 22 + c * 56;
          const y = 22 + r * 62;
          ctx.beginPath();
          if ((r + c) % 2) ctx.roundRect(x, y, 44, 46, 10);
          else ctx.rect(x, y, 44, 46);
          ctx.fill();
        }
      }
    } else {
      const inset = 20;
      ctx.beginPath();
      if (kind === 'dp') {
        ctx.moveTo(inset, inset);
        ctx.lineTo(w - inset, inset);
        ctx.lineTo(w - inset, h - inset - 30);
        ctx.lineTo(w - inset - 30, h - inset);
        ctx.lineTo(inset, h - inset);
      } else {
        ctx.moveTo(inset, inset);
        ctx.lineTo(w - inset, inset);
        ctx.lineTo(w - inset, h - inset - 34);
        ctx.lineTo(w - inset - 30, h - inset);
        ctx.lineTo(inset + 30, h - inset);
        ctx.lineTo(inset, h - inset - 34);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a2b2d'; // the tongue with contacts
      ctx.fillRect(inset + 26, h / 2 - 10, w - 2 * inset - 52, 22);
      ctx.fillStyle = '#c9a256';
      for (let i = 0; i < 10; i++) ctx.fillRect(inset + 32 + i * ((w - 2 * inset - 64) / 10), h / 2 - 8, 6, 6);
    }
  });
}

/**
 * The steel I/O bracket, as an alpha map (white = metal) in bracket millimetres: v along the bracket,
 * y up from the board. Cut-outs for the four outputs and a vent grille over the upper slot.
 */
export const BRACKET = { v0: -4, v1: 114, y0: -3.2, y1: 37 };
export function bracketAlpha(ports) {
  const k = 8;
  const W = Math.round((BRACKET.v1 - BRACKET.v0) * k);
  const H = Math.round((BRACKET.y1 - BRACKET.y0) * k);
  return canvasTexture(
    W,
    H,
    (ctx) => {
      ctx.setTransform(k, 0, 0, -k, -BRACKET.v0 * k, BRACKET.y1 * k);
      ctx.fillStyle = '#fff';
      ctx.fillRect(BRACKET.v0, BRACKET.y0, BRACKET.v1 - BRACKET.v0, BRACKET.y1 - BRACKET.y0);
      ctx.fillStyle = '#000';
      for (const p of ports) {
        ctx.beginPath();
        ctx.roundRect(p.v - p.w / 2 - 0.4, p.y0 - 0.4, p.w + 0.8, p.h + 0.8, 0.6);
        ctx.fill();
      }
      // vent: rows of rounded slots over the upper slot
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 13; i++) {
          const v = 6 + i * 7.6 + (row % 2) * 3.8;
          if (v > 104) continue;
          ctx.beginPath();
          ctx.roundRect(v, 21.5 + row * 4.6, 5.4, 3, 1.5);
          ctx.fill();
        }
      }
    },
    { srgb: false },
  );
}

/** Top of a power-stage choke: dark ferrite with a white printed value code (illustrative). */
export function chokeTopTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#4a4b4d';
    ctx.fillRect(0, 0, w, h);
    const rnd = seeded(3);
    for (let i = 0; i < 900; i++) {
      const v = 60 + Math.round(rnd() * 30);
      ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
      ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    ctx.fillStyle = '#e8e8e2';
    ctx.font = '700 30px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('R19', w / 2, h / 2);
  });
}

/** Top of a polymer capacitor: black moulded body with a polarity bar and a value code. */
export function polycapTopTexture() {
  return canvasTexture(146, 86, (ctx, w, h) => {
    ctx.fillStyle = '#1b1b1d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6e6c66';
    ctx.fillRect(0, 0, 18, h);
    ctx.fillStyle = '#b9b6ac';
    ctx.font = '600 24px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('470', w / 2 + 8, h / 2 - 12);
    ctx.font = '600 18px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('2.5V', w / 2 + 8, h / 2 + 14);
  });
}
