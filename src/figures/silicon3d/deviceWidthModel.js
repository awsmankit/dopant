// Effective channel width of planar, FinFET and nanosheet (gate-all-around) transistors, using the
// chapter's arithmetic and its illustrative dimensions (invented values, not any foundry's).

export const FIN = { h: 40, w: 6, count: 3 }; // nm: fin height above the isolation oxide, fin width
export const SHEET = { w: 20, t: 5, count: 3 }; // nm: sheet width and thickness, sheets per stack
export const TARGET_WIDTH = 170; // nm: the chapter's example transistor that needs 170 nm of width

/** Sides of the channel the gate touches. */
export const GATE_SIDES = { planar: 1, finfet: 3, gaa: 4 };

/** One fin is gated on its top and both sides: Weff ≈ 2H + W. */
export const finWeff = (h = FIN.h, w = FIN.w) => 2 * h + w;

/** Whole fins needed to reach a target width (you cannot buy 1.3 fins). */
export const finsNeeded = (target = TARGET_WIDTH, perFin = finWeff()) => Math.max(1, Math.ceil(target / perFin - 1e-9));

/** Width actually delivered by n fins. */
export const finsWidth = (n, perFin = finWeff()) => n * perFin;

/** A sheet is gated on all four sides: Weff = 2·width + 2·thickness per sheet. */
export const sheetWeff = (w = SHEET.w, t = SHEET.t) => 2 * w + 2 * t;
export const stackWeff = (n = SHEET.count, w = SHEET.w, t = SHEET.t) => n * sheetWeff(w, t);

/** Planar: the gate touches only the top, so the effective width is just the drawn width. */
export const planarWeff = (drawn) => drawn;
