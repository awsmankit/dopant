// One AMD Vega 10 graphics card, modelled at true scale: the board, the package on it, the die in the
// package and a patch of the transistors on the die. Every number is in millimetres (nanometres for
// the transistors) and is cited here, or marked ILLUSTRATIVE where no public figure exists.
//
// Sources
// [HC29]  M. Mantor, "AMD Radeon Next Generation GPU Architecture 'Vega10'", Hot Chips 29 (2017), slide
//         "Vega 10": die 19 mm × 25.6 mm, 486 mm², 12.5 billion transistors, 14 nm FinFET, two HBM2
//         stacks, package 47.5 mm × 47.5 mm, 3.42 mm z-height.
// [HC28]  K. Tran (SK hynix), "The Era of High Bandwidth Memory", Hot Chips 28 tutorial (2016): HBM2
//         KGSD footprint 7.75 mm × 11.87 mm, body height 0.72 mm (also AnandTech on JESD235A, Jan 2016).
// [FE]    AMD Radeon Vega Frontier Edition specifications (as listed in ServeTheHome's review): board length
//         10.5 in (267 mm), dual slot, 2 × PCIe 8-pin, 3 × DisplayPort 1.4 + 1 × HDMI 2.0.
// [TH17]  I. Wallossek, Tom's Hardware, "AMD Radeon RX Vega 64: Board Layout & Components" (Aug 2017):
//         RX Vega 64 and Frontier Edition share one board; 6+1-phase IR35217 controller, each GPU phase
//         doubled to 12 regulator circuits; encapsulated ferrite chokes (190 nH) on the front; one coil
//         at each 8-pin connector; no large capacitors. Guru3D's review: IR3598 doublers on the back,
//         HBM2 on the lower side of the GPU, a load-LED cluster ("GPU Tach") on the top edge.
// [GN17]  GamersNexus, "AMD Vega: Frontier Edition Tear-Down, Die Size & Mounting Spacing" (2017):
//         cooler mounting holes 64 mm × 64 mm, square, centre to centre.
// [CEM]   PCI Express Card Electromechanical Specification: full-height card 111.15 mm from the bottom
//         of the edge contacts, board 1.57 mm thick, ×16 edge with 82 contacts per side at 1.00 mm
//         pitch split 11 + 71 by the key.
// [PHOTO] Fritzchens Fritz, Vega 10 package photo (CC0, Wikimedia Commons; our
//         src/landing/assets/zoom-package-vega10.webp), measured with the HBM2 stacks' 11.87 mm as the
//         ruler: interposer, gaps and the capacitor rings around it. About ±0.5 mm.
// [WC18]  D. Schor, WikiChip Fuse, "VLSI 2018: GlobalFoundries 12nm Leading-Performance, 12LP" (July
//         2018): GlobalFoundries 14LPP (licensed from Samsung's 14 nm) fin pitch 48 nm, poly (gate)
//         pitch 84 nm for the high-performance cells (78 nm for the high-density cell), metal-2 pitch
//         64 nm, 9-track cell 576 nm tall. Vega 10 is made on GlobalFoundries 14LPP.
// [WP14]  Wikipedia, "14 nm process", comparison table (Samsung 14LPE/14LPP column): fin width 8 nm,
//         fin height about 38 nm.
// Everything not listed (part positions on the board, component sizes, thickness splits) is
// ILLUSTRATIVE: placed after review photos of the reference board, not measured.

// ---------------------------------------------------------------- board ([FE], [CEM], [TH17], [GN17])
export const BOARD = {
  length: 267, // [FE]
  height: 111.15, // [CEM] full-height card, from the bottom of the edge contacts
  thick: 1.57, // [CEM]
  bodyBottom: 8, // ILLUSTRATIVE: the board edge beside the connector tab
};

// Board coordinates: u along the card from the bracket end (0) to the tail (267); v up from the bottom
// of the edge contacts (0) to the top edge (111.15). World: x = u - 133.5, z = 55.575 - v, y up from
// the board's top surface.
export const uvToWorld = (u, v) => [u - BOARD.length / 2, 55.575 - v];

// PCIe ×16 edge: contacts 1–11, the key, contacts 12–82 [CEM]. Where the tab starts is ILLUSTRATIVE.
export const PCIE = {
  start: 43.3,
  pitch: 1.0,
  first: 11,
  second: 71,
  key: 1.9,
  contactW: 0.7,
  contactL: 6.2, // ILLUSTRATIVE contact length
};
PCIE.keyAt = PCIE.start + 1.15 + PCIE.first * PCIE.pitch; // left edge of the key
PCIE.end = PCIE.keyAt + PCIE.key + PCIE.second * PCIE.pitch + 1.15;

// The package's centre on the board: ILLUSTRATIVE, after photos of the reference board.
export const PKG_AT = { u: 92, v: 63 };
export const HOLE_SPACING = 64; // [GN17]

// Power stage: 12 GPU circuits (6 phases doubled) and the HBM2 phase [TH17]. Sizes ILLUSTRATIVE.
export const CHOKE = { w: 9, d: 9, h: 4.8 };
export const DIRECTFET = { w: 6.35, d: 5.05, h: 0.65 }; // International Rectifier DirectFET "MX" can outline
export const POLYCAP = { w: 7.3, d: 4.3, h: 1.9 }; // EIA 7343 polymer capacitor case
export const PCIE8 = { w: 18.8, d: 13, h: 12.6 }; // 2 × 4 Mini-Fit Jr-style header at 4.2 mm pitch

// --------------------------------------------------------------- package ([HC29], [HC28], [PHOTO])
// Package coordinates: x right, z towards the board's PCIe edge (the HBM2 side), y up from the board.
export const PKG = {
  size: 47.5, // [HC29]
  zHeight: 3.42, // [HC29], board to the top of the die
  // ILLUSTRATIVE split of the 3.42 mm: balls, substrate, C4 bumps, interposer, microbumps, die.
  ball: 0.45,
  substrate: 2.04,
  c4: 0.08,
  interposer: 0.1,
  micro: 0.03,
};
PKG.subTop = PKG.ball + PKG.substrate;
PKG.intTop = PKG.subTop + PKG.c4 + PKG.interposer;
PKG.chipBottom = PKG.intTop + PKG.micro;

export const DIE = { w: 25.6, d: 19.0, area: 486, transistors: 12.5e9 }; // [HC29]
DIE.h = PKG.zHeight - PKG.chipBottom; // 0.72 mm: level with the HBM2 stacks
export const HBM = { w: 11.87, d: 7.75, h: 0.72 }; // [HC28], long side along the die's edge [PHOTO]
export const INTERPOSER = { w: 27.2, d: 28.8 }; // [PHOTO]
const MARGIN_TOP = (INTERPOSER.d - (DIE.d + 0.4 + HBM.d)) / 2;
// Centres in package coordinates [PHOTO]: the die at the top, 0.4 mm gap, the two stacks side by side.
export const DIE_AT = { x: 0, z: -INTERPOSER.d / 2 + MARGIN_TOP + DIE.d / 2 };
export const HBM_AT = [-1, 1].map((s) => ({ x: s * (HBM.w / 2 + 0.3), z: DIE_AT.z + DIE.d / 2 + 0.4 + HBM.d / 2 }));

// --------------------------------------------------------------- transistors ([WC18], [WP14])
export const FIN = { pitch: 48, w: 8, h: 38 }; // nm
export const GATE = { pitch: 84, len: 20, h: 45 }; // nm; length and height above the fin top ILLUSTRATIVE
export const ROW = 576; // nm, 9 tracks × 64 nm [WC18]
export const ACTIVE_SLOTS = [2, 3, 4, 7, 8, 9]; // fin slots in use per row: 3 n-type, 3 p-type (ILLUSTRATIVE)

// The spot on the die we zoom into, as a fraction of the die photo (from its top-left corner): a
// compute-unit block.
export const SPOT_UV = [0.3, 0.386];

// ---------------------------------------------------------------- world positions (float64, mm)
const [pkgX, pkgZ] = uvToWorld(PKG_AT.u, PKG_AT.v);
export const ORIGINS = {
  board: [0, 0, 0],
  package: [pkgX, 0, pkgZ],
  die: [pkgX + DIE_AT.x, PKG.zHeight, pkgZ + DIE_AT.z],
};
ORIGINS.spot = [
  ORIGINS.die[0] + (SPOT_UV[0] - 0.5) * DIE.w,
  PKG.zHeight,
  ORIGINS.die[2] + (SPOT_UV[1] - 0.5) * DIE.d,
];

/** Deterministic hash in [0, 1) of two integers; the same function runs in the die-surface shader. */
export function hash2(a, b) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * The layout of the transistor layer around the spot, in nm (x along the die, z down the die), as
 * the die-surface shader draws it: rows ROW tall, gates every GATE.pitch, active fins in
 * ACTIVE_SLOTS, a diffusion break (fins cut, dummy gate) where breakAt(row, gate) is true and a
 * trench contact between gates where contactAt(...) is true.
 */
export const layout = {
  breakAt: (row, gate) => hash2(row * 7 + 3, gate) < 0.17,
  contactAt: (row, gap, half) => hash2(row * 13 + half * 5 + 11, gap) < 0.62,
  gateContactAt: (row, gate) => hash2(row * 17 + 1, gate) < 0.22,
};
