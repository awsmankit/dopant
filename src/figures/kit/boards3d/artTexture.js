// The board's own 2D artwork (kit/boards) as the top texture of its 3D model. The SVG is drawn into a
// canvas at up to `maxPx` pixels across, so silkscreen, traces, pads and logos come from the artwork
// (and keep its licence and credit). Then:
//   - the mask colour can be shifted to the real board's (Fritzing's pure green is too bright);
//   - the artwork's own drawings of parts that are modelled in 3D are painted over with the mask colour,
//     so a 3D part never sits on a flat picture of itself;
//   - a packed roughness / metalness map is made from the colours: gold and tin pads shine like metal,
//     silkscreen is matt, solder mask is satin (G = roughness, B = metalness, as three.js reads them).
// Small crops of the artwork ("decals", e.g. the marking on a chip or the module's shield) are drawn
// separately, at their own resolution, for the tops of 3D parts.
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { BOARD_ART } from '../boards/index.js';
import { LAYOUTS, partBox } from './layouts.js';

const images = new Map();
function loadImage(src) {
  if (!images.has(src)) {
    images.set(
      src,
      new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      }),
    );
  }
  return images.get(src);
}

const hex = (c) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Draws the artwork so that board millimetre (x, y) lands at canvas pixel ((x - x0) k, (y - y0) k). */
function drawArt(ctx, img, art, k, x0 = 0, y0 = 0) {
  const u = art.unitsPerMm;
  ctx.drawImage(img, (-art.origin[0] / u - x0) * k, (-art.origin[1] / u - y0) * k, (art.width / u) * k, (art.height / u) * k);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** The most common colour of the image data (the solder mask), from a coarse histogram. */
function dominant(data) {
  const bins = new Map();
  for (let i = 0; i < data.length; i += 4 * 7) {
    if (data[i + 3] < 250) continue;
    const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
    const b = bins.get(key) ?? [0, 0, 0, 0];
    b[0] += data[i];
    b[1] += data[i + 1];
    b[2] += data[i + 2];
    b[3] += 1;
    bins.set(key, b);
  }
  let best = [0, 0, 0, 1];
  for (const b of bins.values()) if (b[3] > best[3]) best = b;
  return [best[0] / best[3], best[1] / best[3], best[2] / best[3]].map(Math.round);
}

async function build(id, maxPx) {
  const layout = LAYOUTS[id];
  const art = BOARD_ART[layout.art];
  const img = await loadImage(art.src);
  const k = maxPx / Math.max(layout.w, layout.h);
  const top = canvas(layout.w * k, layout.h * k);
  const ctx = top.getContext('2d', { willReadFrequently: true });
  drawArt(ctx, img, art, k);

  // Pass 1: shift the mask colour, fill see-through spots (holes in the artwork) with mask colour later.
  const image = ctx.getImageData(0, 0, top.width, top.height);
  const d = image.data;
  const rc = layout.recolor;
  if (rc) {
    const from = hex(rc.from);
    const to = hex(rc.to);
    const tol2 = rc.tol * rc.tol;
    for (let i = 0; i < d.length; i += 4) {
      const dr = d[i] - from[0];
      const dg = d[i + 1] - from[1];
      const db = d[i + 2] - from[2];
      if (dr * dr + dg * dg + db * db < tol2) {
        d[i] = Math.max(0, Math.min(255, to[0] + dr));
        d[i + 1] = Math.max(0, Math.min(255, to[1] + dg));
        d[i + 2] = Math.max(0, Math.min(255, to[2] + db));
      }
    }
  }
  const mask = dominant(d);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) {
      d[i] = mask[0];
      d[i + 1] = mask[1];
      d[i + 2] = mask[2];
    }
    d[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);

  // Paint over the artwork's drawings of parts that are modelled in 3D (and listed mismatches).
  ctx.fillStyle = `rgb(${mask.join(',')})`;
  const pad = 0.25;
  for (const p of layout.parts) {
    if (p.keepArt || p.t === 'microSd') continue;
    const b = partBox(p, layout.thickness);
    ctx.fillRect((b.x0 - pad) * k, (b.y0 - pad) * k, (b.x1 - b.x0 + 2 * pad) * k, (b.y1 - b.y0 + 2 * pad) * k);
  }
  for (const [x, y, w, h] of layout.erase ?? []) ctx.fillRect(x * k, y * k, w * k, h * k);

  // Pass 2: roughness / metalness from the colours.
  const painted = ctx.getImageData(0, 0, top.width, top.height).data;
  const orm = canvas(top.width, top.height);
  const octx = orm.getContext('2d');
  const out = octx.createImageData(orm.width, orm.height);
  const o = out.data;
  for (let i = 0; i < painted.length; i += 4) {
    const r = painted[i];
    const g = painted[i + 1];
    const b = painted[i + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const sat = mx ? (mx - mn) / mx : 0;
    const lum = (r + g + b) / 3;
    let rough = 0.34;
    let metal = 0;
    const gold = r > 140 && g > 100 && b < g && r - b > 40 && (sat < 0.75 || (r > 200 && g > 160));
    if (gold) {
      rough = 0.3;
      metal = 1;
    } else if (sat < 0.1 && lum > 110 && lum < 215) {
      rough = 0.36; // tin
      metal = 0.9;
    } else if (lum > 215) {
      rough = 0.62; // silkscreen ink
    }
    o[i] = 255;
    o[i + 1] = Math.round(rough * 255);
    o[i + 2] = Math.round(metal * 255);
    o[i + 3] = 255;
  }
  octx.putImageData(out, 0, 0);

  const map = new THREE.CanvasTexture(top);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const ormMap = new THREE.CanvasTexture(orm);
  ormMap.anisotropy = 8;
  return { map, orm: ormMap, mask: `rgb(${mask.join(',')})`, img, art };
}

// Built once per board and size, shared by every mount, disposed when the last user unmounts.
const cache = new Map();

/** The board's top textures ({ map, orm, mask, img, art }), or null until the artwork has loaded. */
export function useBoardArt(id, maxPx = 2048) {
  const key = `${id}|${maxPx}`;
  const invalidate = useThree((s) => s.invalidate);
  const [value, setValue] = useState(() => cache.get(key)?.value ?? null);
  useEffect(() => {
    let entry = cache.get(key);
    if (!entry) {
      entry = { users: 0, value: null, promise: null };
      entry.promise = build(id, maxPx).then((v) => {
        entry.value = v;
        return v;
      });
      cache.set(key, entry);
    }
    entry.users += 1;
    let live = true;
    entry.promise.then((v) => {
      if (!live) return;
      setValue(v);
      invalidate();
    }).catch(() => {});
    return () => {
      live = false;
      entry.users -= 1;
      if (entry.users === 0) {
        cache.delete(key);
        entry.promise.then((v) => {
          v.map.dispose();
          v.orm.dispose();
        }).catch(() => {});
      }
    };
  }, [key, id, maxPx, invalidate]);
  return value;
}

/**
 * A crop of the artwork, [x, y, w, h] in board mm, as a texture for the top of a part; `paint(ctx, k)`
 * may draw over it (k pixels per mm, origin at the crop's corner). Not shared: dispose it with the part.
 */
export function cropTexture(boardArt, rect, paint, maxPx = 512) {
  const [x, y, w, h] = rect;
  const k = Math.min(48, maxPx / Math.max(w, h));
  const c = canvas(w * k, h * k);
  const ctx = c.getContext('2d');
  drawArt(ctx, boardArt.img, boardArt.art, k, x, y);
  paint?.(ctx, k);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * A laser- or ink-marked top for a chip: `lines` of text centred on a w x h mm face. `bg` the body
 * colour, `fg` the marking colour. Optional pin-1 dot (`dot`: true).
 */
export function markTexture(w, h, lines, { bg = '#1d1d20', fg = '#8b8b8f', dot = false, maxPx = 512, weight = 600 } = {}) {
  const k = maxPx / Math.max(w, h);
  const c = canvas(w * k, h * k);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const longest = Math.max(...lines.map((l) => l.length), 4);
  const size = Math.min((h * k) / (lines.length * 1.7 + 0.6), ((w * k) / longest) * 1.45);
  ctx.font = `${weight} ${size}px ui-monospace, Menlo, Consolas, monospace`;
  lines.forEach((l, i) => ctx.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.3));
  if (dot) {
    ctx.beginPath();
    ctx.arc(k * Math.min(w, h) * 0.14, k * Math.min(w, h) * 0.14, k * Math.min(w, h) * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
