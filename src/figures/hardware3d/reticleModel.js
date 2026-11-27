// The reticle (exposure-field) limit, from the manufacturing-lithography chapter. All sizes in mm.
export const FIELD = { w: 26, h: 33 }; // ASML maximum exposure field, 0.33 NA EUV and immersion
export const REDUCTION = 4;
export const MASK = { w: FIELD.w * REDUCTION, h: FIELD.h * REDUCTION }; // 104 x 132 mm on the reticle
export const HIGH_NA_FIELD = { w: 26, h: 16.5 }; // anamorphic 4x by 8x, same mask
export const MASK_PLATE_MM = 152; // standard 6-inch mask
export const GH100_MM2 = 814; // NVIDIA's full GH100 die

export const area = ({ w, h }) => w * h;

/** Exposures needed to print a w x h die, stitching whole fields in each direction. */
export function exposures(die, field) {
  return Math.ceil(die.w / field.w - 1e-9) * Math.ceil(die.h / field.h - 1e-9);
}

export const fits = (die, field) => exposures(die, field) === 1;

/** Fraction of a field's area that a die uses. */
export const fieldShare = (die, field = FIELD) => area(die) / area(field);

/** A die with the field's aspect ratio and the given area. */
export function dieWithFieldAspect(areaMm2, field = FIELD) {
  const k = Math.sqrt(areaMm2 / area(field));
  return { w: field.w * k, h: field.h * k };
}

/** Whole fields of a given size that fit on a wafer of diameter d, on a grid centred on the wafer. */
export function fieldGrid(field = FIELD, waferMm = 300) {
  const r = waferMm / 2;
  const out = [];
  const nx = Math.ceil(r / field.w) + 1;
  const ny = Math.ceil(r / field.h) + 1;
  for (let i = -nx; i < nx; i++) {
    for (let j = -ny; j < ny; j++) {
      const x0 = i * field.w;
      const y0 = j * field.h;
      const far = Math.hypot(Math.max(Math.abs(x0), Math.abs(x0 + field.w)), Math.max(Math.abs(y0), Math.abs(y0 + field.h)));
      out.push({ x0, y0, whole: far <= r });
    }
  }
  return out.filter((f) => {
    // keep any field that overlaps the wafer
    const cx = Math.max(f.x0, Math.min(0, f.x0 + field.w));
    const cy = Math.max(f.y0, Math.min(0, f.y0 + field.h));
    return Math.hypot(cx, cy) < r;
  });
}
