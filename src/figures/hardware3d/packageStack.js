// Parts of a representative 2.5D package (chiplets and HBM on a silicon interposer), bottom to top, for
// the package-cross-section figure. A teaching model, not any product. Pitch numbers are the advanced
// packaging chapter's and come from pitchModel.js, so the figure and the chapter's density table agree.
import { LEVELS, pitchLabel, densityLabel } from './pitchModel.js';

const level = (id) => LEVELS.find((l) => l.id === id);

// `index` is the explode position (0 stays on the table). Parts with the same index move together.
export const PARTS = [
  {
    id: 'balls',
    index: 0,
    name: 'Solder balls (BGA)',
    short: 'Solder balls',
    role: 'Join the package to the circuit board',
    detail:
      'A grid of solder balls on the underside, about a millimetre apart. Each ball is one power, ground or signal connection to the board.',
    level: 'balls',
  },
  {
    id: 'substrate',
    index: 1,
    name: 'Package substrate',
    short: 'Substrate',
    role: 'Spread the connections out to board pitch',
    detail:
      'A small multi-layer board of resin and copper. It fans the fine connections of the interposer out to the coarse ball grid, and brings power in through many parallel paths.',
  },
  {
    id: 'c4',
    index: 2,
    name: 'C4 bumps and underfill',
    short: 'C4 bumps',
    role: 'Join the interposer to the substrate',
    detail:
      'Solder bumps join the interposer to the substrate. Epoxy underfill around them spreads the stress when silicon and substrate expand by different amounts as they heat.',
    level: 'c4',
  },
  {
    id: 'interposer',
    index: 3,
    name: 'Silicon interposer',
    short: 'Interposer',
    role: 'Fine wiring between the dies',
    detail:
      'A slab of silicon with fine wiring layers on top and copper-filled holes through it (through-silicon vias, TSVs). The fine wiring carries the thousand-plus wires between processor and memory; the TSVs carry power and signals down to the substrate.',
  },
  {
    id: 'micro',
    index: 4,
    name: 'Micro-bumps and underfill',
    short: 'Micro-bumps',
    role: 'Join each die to the interposer',
    detail: 'Tiny bumps join every die to the interposer. A finer pitch fits more connections under the same die.',
    level: 'micro',
  },
  {
    id: 'logic',
    index: 5,
    name: 'Processor die',
    short: 'Processor',
    role: 'The compute chip',
    detail:
      'Mounted face down (flip-chip), so its transistors and wiring face the micro-bumps and its plain silicon back faces the lid.',
  },
  {
    id: 'hbm',
    index: 5,
    name: 'HBM stacks',
    short: 'HBM stacks',
    role: 'Wide memory beside the processor',
    detail:
      'Each stack is 8 DRAM dies on a base logic die, joined by TSVs and micro-bumps. One stack has 1,024 data wires (2,048 for HBM4), far more than a board could route, which is why it sits on the interposer.',
  },
  {
    id: 'tim',
    index: 6,
    name: 'Thermal interface material',
    short: 'TIM',
    role: 'Let heat cross into the lid',
    detail:
      'A thin layer that fills the microscopic gaps between the die tops and the lid, which would otherwise be air, a poor conductor of heat.',
  },
  {
    id: 'lid',
    index: 7,
    name: 'Lid (heat spreader)',
    short: 'Lid',
    role: 'Spread heat and protect the dies',
    detail: 'A metal lid that spreads heat from the dies to the cooler above and protects the silicon.',
  },
];

export const TOP_INDEX = Math.max(...PARTS.map((p) => p.index));

/** Pitch and density read-outs for a part that is a connection level, else null. */
export function connectionInfo(partId) {
  const part = PARTS.find((p) => p.id === partId);
  if (!part?.level) return null;
  const l = level(part.level);
  return { pitch: pitchLabel(l), density: densityLabel(l) };
}

// The three connection levels, coarse (bottom) to fine (top), for the pitch ladder.
export const LADDER = ['balls', 'c4', 'micro'].map((id) => {
  const l = level(id);
  return { id, name: { balls: 'Board balls', c4: 'C4 bumps', micro: 'Micro-bumps' }[id], pitch: pitchLabel(l), density: densityLabel(l) };
});

// The three paths every layer must serve, as the chapter's figure spec lists them.
export const PATHS = {
  signal: {
    label: 'Signal',
    text: 'Signal: processor to micro-bumps, sideways through the interposer wiring, up through micro-bumps into the HBM base die. It never leaves the interposer.',
  },
  power: {
    label: 'Power',
    text: 'Power: from the board through a solder ball, across the substrate, through a C4 bump, up a TSV in the interposer and a micro-bump into the processor.',
  },
  heat: {
    label: 'Heat',
    text: 'Heat: from the dies up through the thermal interface material into the lid, and on to the cooler.',
  },
};
