// The 4-layer board of the pcb-4layer-stackup figure, from the PCB chapter: signal, ground, power,
// signal, 1.6 mm overall, 1 oz copper outside and 0.5 oz inside. Dielectric thicknesses are not given in
// the chapter, so the figure shows none.

// Copper weight: the thickness of a layer weighing `oz` ounces per square foot.
const OZ_G = 28.35; // grams per ounce
const FT2_M2 = 0.0929; // square metres per square foot
const CU_DENSITY = 8.96; // g/cm³

/** Areal mass in g/m² of `oz` ounces per square foot. */
export const ozToGramsPerM2 = (oz) => (oz * OZ_G) / FT2_M2;

/** Copper thickness in µm for `oz` ounces per square foot. */
export function ozToMicron(oz) {
  const gPerCm2 = ozToGramsPerM2(oz) / 1e4;
  return (gPerCm2 / CU_DENSITY) * 1e4; // cm -> µm
}

/** The rounded figure sources quote (1 oz is "about 35 µm"), used for labels. */
export const nominalMicron = (oz) => oz * 35;

// Bottom (index 0) to top. kind: 'mask' | 'copper' | 'dielectric'.
export const LAYERS = [
  { id: 'mask-bot', kind: 'mask', name: 'Bottom solder mask', short: 'Mask (bottom)' },
  { id: 'l4', kind: 'copper', copper: 4, oz: 1, role: 'signal', name: 'L4 bottom copper (signal)', short: 'L4 signal' },
  { id: 'prepreg-b', kind: 'dielectric', name: 'Prepreg', short: 'Prepreg' },
  { id: 'l3', kind: 'copper', copper: 3, oz: 0.5, role: 'power plane', name: 'L3 inner copper (power plane)', short: 'L3 power' },
  { id: 'core', kind: 'dielectric', name: 'Core', short: 'Core' },
  { id: 'l2', kind: 'copper', copper: 2, oz: 0.5, role: 'ground plane', name: 'L2 inner copper (ground plane)', short: 'L2 ground' },
  { id: 'prepreg-a', kind: 'dielectric', name: 'Prepreg', short: 'Prepreg' },
  { id: 'l1', kind: 'copper', copper: 1, oz: 1, role: 'signal', name: 'L1 top copper (signal)', short: 'L1 signal' },
  { id: 'mask-top', kind: 'mask', name: 'Top solder mask and silkscreen', short: 'Mask + silk' },
].map((l, index) => ({ ...l, index }));

export const BOARD_MM = 1.6;

const DETAIL = {
  'mask-top':
    'The coating (usually green) over the copper, open only at pads, so solder cannot bridge between them. The white silkscreen legend (reference designators, outlines, pin-1 marks) is printed on top of it.',
  l1: 'The top signal layer: traces and the pads that components are soldered to.',
  'prepreg-a':
    'Uncured glass-epoxy sheet. In the hot press it melts and bonds the outer copper to the core, then hardens into the same insulator as the core.',
  l2: 'A solid copper plane, usually ground. Every signal on L1 has this plane right beneath it, which gives its return current a short, nearby path.',
  core: 'A cured slab of FR-4 (woven glass cloth in epoxy) that came from the laminate supplier with copper already on both sides: here L2 and L3.',
  l3: 'A second solid plane, here power. Planes spread power with low resistance and low inductance.',
  'prepreg-b': 'Prepreg again, bonding the bottom copper to the core.',
  l4: 'The bottom signal layer, for traces and, on many boards, components on the underside.',
  'mask-bot': 'Solder mask on the bottom side.',
};

export function layerDetail(layer) {
  const base = DETAIL[layer.id];
  if (layer.kind !== 'copper') return base;
  return `${base} Copper weight ${layer.oz} oz, about ${nominalMicron(layer.oz)} µm thick.`;
}

// Vias, by the copper layers they join (1 = top).
export const VIAS = [
  {
    id: 'via-through',
    name: 'Through via',
    from: 1,
    to: 4,
    detail:
      'Drilled through the whole board and plated with copper; here it joins a trace on L1 to a trace on L4. It passes the two planes through clearance holes, so it does not short to them. The cheapest kind of via.',
  },
  {
    id: 'via-blind',
    name: 'Blind via',
    from: 1,
    to: 2,
    detail:
      'Goes from the top layer down to L2 only (here, a pad straight to the ground plane). You can see it from the top but not from the bottom. It needs extra process steps, so it costs more than a through via.',
  },
  {
    id: 'via-buried',
    name: 'Buried via',
    from: 2,
    to: 3,
    detail:
      'Joins the two inner layers only (here, short traces routed in gaps cut in the planes). It cannot be seen from either side of the finished board, and it adds process steps and cost.',
  },
];

const copperIndex = (n) => LAYERS.find((l) => l.copper === n).index;

/** True if `via` passes through layer `layer` (a LAYERS entry), including the copper layers it joins. */
export function viaSpans(via, layer) {
  const top = copperIndex(via.from);
  const bottom = copperIndex(via.to);
  return layer.index >= bottom && layer.index <= top;
}

/** True if `via` makes an electrical connection on copper layer `layer`. */
export function viaConnects(via, layer) {
  if (layer.kind !== 'copper') return false;
  if (via.id === 'via-through') return layer.copper === 1 || layer.copper === 4;
  return layer.copper === via.from || layer.copper === via.to;
}

/** Which outside surfaces show the via: 'top', 'bottom', both or neither. */
export function viaVisibleFrom(via) {
  const out = [];
  if (via.from === 1) out.push('top');
  if (via.to === 4) out.push('bottom');
  return out;
}
