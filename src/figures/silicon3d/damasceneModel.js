// Model for the damascene-sequence figure: the cross-section of one copper damascene layer as a
// function of the step (0..3, the chapter's four panels) and the progress p (0..1) of that step's main
// action. Coordinates are drawing units with y pointing down, not nanometres (the drawing is schematic).
export const G = {
  width: 600,
  belowTop: 230, // top of the layer below
  dielTop: 130, // top of the finished dielectric (thickness 100)
  trenchX0: 245,
  trenchX1: 355,
  trenchDepth: 70,
  overburden: 26, // copper plated above the dielectric surface before CMP
  resist: 18,
  cap: 9,
};

export const STEPS = [
  { id: 'deposit', label: 'Deposit and pattern', action: 'Drag the dielectric surface up to deposit the film.', done: 'A low-k dielectric covers the layer below, and photoresist is patterned with an opening where the wire will go.' },
  { id: 'etch', label: 'Etch the trench', action: 'Drag the trench floor down to etch the groove.', done: 'The trench is etched into the dielectric through the resist opening, and the resist is stripped.' },
  { id: 'fill', label: 'Line and fill', action: 'Drag the copper surface up to electroplate.', done: 'A thin barrier liner coats the trench (copper would otherwise diffuse into the dielectric), and electroplated copper overfills it and covers the whole surface.' },
  { id: 'polish', label: 'Polish (CMP)', action: 'Drag the polishing pad down to remove the excess copper.', done: 'CMP polishes the excess away: copper is left only in the trench, flush with the dielectric, and a thin cap layer is deposited on top.' },
];

const clamp01 = (p) => Math.min(1, Math.max(0, p));

export function profile(step, progress) {
  const p = clamp01(progress);
  const trenchBottom = G.dielTop + G.trenchDepth;
  const copperFull = G.dielTop - G.overburden;
  const s = {
    dielTop: G.dielTop,
    resist: false,
    trenchDepth: 0,
    barrier: false,
    barrierTop: false, // the liner also covers the field (top surface) until CMP removes it
    copperTop: null, // y of the copper surface, null when there is no copper
    padY: null, // y of the polishing pad's lower face during CMP
    cap: false,
  };
  if (step === 0) {
    s.dielTop = G.belowTop - p * (G.belowTop - G.dielTop);
    s.resist = p >= 1;
    return s;
  }
  if (step === 1) {
    s.trenchDepth = p * G.trenchDepth;
    s.resist = p < 1;
    return s;
  }
  s.trenchDepth = G.trenchDepth;
  s.barrier = true;
  s.barrierTop = true;
  if (step === 2) {
    s.copperTop = p > 0 ? trenchBottom - p * (trenchBottom - copperFull) : null;
    return s;
  }
  // step 3: CMP
  s.padY = copperFull + p * (G.dielTop - copperFull);
  s.copperTop = s.padY;
  s.barrierTop = p < 1;
  s.cap = p >= 1;
  return s;
}

/** The value a drag sets: progress of the current step from the y of the dragged handle. */
export function progressFromY(step, y) {
  const trenchBottom = G.dielTop + G.trenchDepth;
  const copperFull = G.dielTop - G.overburden;
  if (step === 0) return clamp01((G.belowTop - y) / (G.belowTop - G.dielTop));
  if (step === 1) return clamp01((y - G.dielTop) / G.trenchDepth);
  if (step === 2) return clamp01((trenchBottom - y) / (trenchBottom - copperFull));
  return clamp01((y - copperFull) / (G.dielTop - copperFull));
}

/** Where the drag handle sits for the current step. */
export function handleY(step, progress) {
  const s = profile(step, progress);
  if (step === 0) return s.dielTop;
  if (step === 1) return G.dielTop + s.trenchDepth;
  if (step === 2) return s.copperTop ?? G.dielTop + G.trenchDepth;
  return s.padY;
}

/** Is there copper outside the trench (on the field)? */
export const copperOnField = (s) => s.copperTop !== null && s.copperTop < G.dielTop;
