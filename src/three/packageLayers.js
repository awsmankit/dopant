// A representative flip-chip BGA package, bottom to top.
// This is a teaching model, not a specific product: shapes are simplified and proportions are
// exaggerated so every layer can be seen. All claims here are qualitative on purpose; any number
// added later must come from src/course/facts.js with a source.

export const LAYERS = [
  {
    id: 'balls',
    name: 'Solder balls',
    role: 'Connect the package to the circuit board',
    detail:
      'A grid of small solder spheres on the underside, called a ball grid array (BGA). During assembly the whole package is heated in an oven, the balls melt and fuse to pads on the board, and every ball becomes one electrical connection: power, ground or a signal. Modern lead-free solder is mostly tin.',
    index: 0,
  },
  {
    id: 'substrate',
    name: 'Package substrate',
    role: 'Fans the tiny chip connections out to the board',
    detail:
      'A small multi-layer circuit board made of organic resin laminate, with copper wiring on every layer. The die has thousands of connections packed very close together, far too fine for a normal board. The substrate spreads them out, layer by layer, to the wider spacing of the solder balls below.',
    index: 1,
  },
  {
    id: 'bumps',
    name: 'Die bumps and underfill',
    role: 'Join the die to the substrate',
    detail:
      'Hundreds to thousands of tiny solder bumps connect the die to the substrate. The die is mounted upside down, bumps first. That method is called flip-chip. The gap around the bumps is filled with a hardened epoxy (underfill). Silicon and the substrate expand by different amounts when they heat up, and underfill spreads that stress so the bumps do not crack.',
    index: 2,
  },
  {
    id: 'die',
    name: 'Silicon die',
    role: 'The chip itself: all the transistors',
    detail:
      'A small square cut from a silicon wafer. The transistors and their wiring are built on one face, in a layer far thinner than the die itself. In a flip-chip package that face points down toward the substrate, so the side you see from above is plain silicon. Tilt the view from underneath in the exploded state to see the circuitry side (a simplified, illustrative floorplan here).',
    index: 3,
  },
  {
    id: 'tim',
    name: 'Thermal interface material',
    role: 'Carries heat from the die into the lid',
    detail:
      'Two metal surfaces that look flat are rough at a microscopic scale, and the gaps between them are filled with air, which conducts heat badly. A thin layer of thermal paste, gel or soft metal solder fills the gaps so heat can flow out of the die into the lid.',
    index: 4,
  },
  {
    id: 'lid',
    name: 'Heat spreader (lid)',
    role: 'Spreads heat and protects the die',
    detail:
      'A metal lid, commonly copper with a plated finish. It spreads the heat from the small die over a larger area, shields the fragile silicon and gives the cooler a flat surface to press on. Not every package has one: some chips leave the die bare and put the cooler directly on it.',
    index: 5,
  },
];

export const GAP = 0.72; // vertical separation per layer index when fully exploded
