// Where each hardware document comes from. Every 'what', 'read' and 'taught' string is copied from the
// tables in the reading-hardware-drawings chapter (the test checks it). Stage placement follows the
// chapter's figure spec; stages the spec leaves empty carry a short note instead of documents.
export const STAGES = [
  {
    id: 'requirements',
    label: 'Requirements',
    docs: [],
  },
  {
    id: 'architecture',
    label: 'Architecture',
    docs: ['Block diagram', 'Microarchitecture block diagram', 'Datapath diagram', 'Memory map', 'Clock tree'],
  },
  {
    id: 'rtl',
    label: 'RTL',
    docs: ['Register map', 'Waveform', 'State diagram', 'Timing diagram'],
  },
  {
    id: 'synthesis',
    label: 'Synthesis',
    docs: [],
  },
  {
    id: 'layout',
    label: 'Layout',
    docs: ['Floorplan', 'GDS layout'],
  },
  {
    id: 'fabrication',
    label: 'Fabrication',
    docs: ['Die photograph', 'Process cross-section'],
  },
  {
    id: 'package',
    label: 'Package',
    docs: ['Package drawing and land pattern', 'Package cross-section', 'Pinout'],
  },
  {
    id: 'board',
    label: 'Board',
    docs: ['Schematic', 'PCB layout', 'Assembly drawing', 'Gerber files', 'Bill of materials (BOM)'],
  },
  {
    id: 'system',
    label: 'System',
    docs: ['System topology diagram', 'Power tree'],
  },
];

export const STAGE_NOTE = {
  requirements: 'What the chip must do, for whom, at what cost and power. Mostly text and tables; the block diagram grows out of it.',
  synthesis:
    'Turns RTL into a gate-level netlist: the same idea as a schematic netlist, with cells instead of parts. Read its timing reports.',
};

// Documents that travel inside the datasheet, from the chip maker to the board designer.
export const DATASHEET_PARTS = [
  'Datasheet (whole)',
  'Pinout',
  'Absolute maximum ratings',
  'Electrical characteristics',
  'Timing diagram',
  'Typical application circuit',
  'Package drawing and land pattern',
];

export const DOCS = {
  'Block diagram': {
    stage: 'architecture',
    what: 'Major functions as boxes and the paths between them. Everyone, from marketing to design',
    read: 'Find the input and output boxes, follow the arrows, note which boxes are memory',
    taught: "This chapter; each part's chapters use one",
  },
  'Microarchitecture block diagram': {
    stage: 'architecture',
    what: 'The units, pipeline stages, buses (often with widths) and memories inside a processor or accelerator. Architects and RTL designers',
    read: 'Find the memory, the compute units and the bus between them, then read the widths',
    taught: 'Modern CPUs: superscalar, out-of-order, branch prediction, SIMD; GPUs: thousands of threads, one instruction',
  },
  'Datapath diagram': {
    stage: 'architecture',
    what: 'The registers, multiplexers, ALU and control lines of a processor, as wires and buses',
    read: 'Find the program counter, follow an instruction through, note which control lines select each multiplexer',
    taught: 'The datapath and the ALU',
  },
  'Memory map': {
    stage: 'architecture',
    what: 'Which address range holds RAM, ROM and each peripheral. Firmware and driver engineers',
    read: 'Read the base address and size of each region, and look for gaps',
    taught: 'Virtual memory, interrupts, I/O and on-chip buses',
  },
  'Clock tree': {
    stage: 'architecture',
    what: 'The oscillator or PLL, the dividers and the blocks each clock feeds',
    read: 'Find the source and the frequency at each branch',
    taught: 'Clocks and timing: setup, hold and the critical path',
  },
  'Register map': {
    stage: 'rtl',
    what: 'The address, name and bit fields of every control and status register',
    read: 'Find the register by name, then the bit by position and its reset value',
    taught: 'Virtual memory, interrupts, I/O and on-chip buses',
  },
  Waveform: {
    stage: 'rtl',
    what: 'Signal values over time, from a simulator or an instrument',
    read: 'Find the clock, then read each signal at each clock edge',
    taught: 'Simulation, testbenches and reading waveforms',
  },
  'State diagram': {
    stage: 'rtl',
    what: 'States as circles and transitions as arrows labelled with their conditions. Control logic designers',
    read: 'Find the reset state, then follow arrows for one input sequence',
    taught: 'Counters and state machines',
  },
  'Timing diagram': {
    stage: 'rtl',
    what: 'When each signal changes relative to others, with minimum and maximum times',
    read: 'Find the reference edge, then read each time as a distance from it',
    taught: 'Clocks and timing: setup, hold and the critical path',
  },
  Floorplan: {
    stage: 'layout',
    what: 'Where each major block of a chip goes, with areas. Physical designers and architects',
    read: 'Find the biggest blocks, the memories and the I/O ring',
    taught: 'Physical design: floorplan, place, route, and reading layouts',
  },
  'GDS layout': {
    stage: 'layout',
    what: 'The final geometry of every layer, in a file the foundry reads. Wikipedia describes GDSII as the de facto industry standard for exchanging layout data, and says the deadline for IC designers is still called tape-out because of its magnetic-tape past',
    read: 'Open in a viewer, then zoom from the whole die to a single cell',
    taught: 'The chip design flow, from RTL to GDSII',
  },
  'Die photograph': {
    stage: 'fabrication',
    what: "A picture of the finished chip's metal layers, showing the block layout",
    read: 'Compare it with a published floorplan and find the repeated array (memory)',
    taught: 'Physical design: floorplan, place, route, and reading layouts',
  },
  'Process cross-section': {
    stage: 'fabrication',
    what: 'A side view of the layers, from transistors up through the metal stack',
    read: 'Find the transistors at the bottom, then the metal layers growing thicker upwards',
    taught: 'Transistors at scale: planar, FinFET and gate-all-around',
  },
  'Package drawing and land pattern': {
    stage: 'package',
    what: "The package's dimensions, and the copper pattern a board must have for it",
    read: 'Check pitch, pad size and pin 1 marking against your board',
    taught: 'Printed circuit boards: reading and designing them',
  },
  'Package cross-section': {
    stage: 'package',
    what: 'A side view of die, substrate, interposer and solder balls',
    read: 'Find the die, the path to the board and the path for heat',
    taught: 'Advanced packaging and chiplets',
  },
  Pinout: {
    stage: 'package',
    what: 'Which pin has which function, and where pin 1 is',
    read: 'Find pin 1, count around the package',
    taught: 'Reading datasheets and part markings',
  },
  Schematic: {
    stage: 'board',
    what: 'The electrical connections of a circuit, with parts, values and net names. Designers, debuggers, anyone repairing a board',
    read: 'Find power and ground, then inputs and outputs, then the main IC',
    taught: 'Reading schematics',
  },
  'PCB layout': {
    stage: 'board',
    what: 'The copper, vias, pads and outlines of each layer of a board. Layout and debugging engineers',
    read: 'Find the connectors, the main chip and the power section, then follow one trace',
    taught: 'Printed circuit boards: reading and designing them',
  },
  'Assembly drawing': {
    stage: 'board',
    what: 'Where each part sits on the board, with its reference designator and orientation. Assemblers, test engineers',
    read: 'Find a designator from the schematic, then the part on the board',
    taught: 'Printed circuit boards: reading and designing them',
  },
  'Gerber files': {
    stage: 'board',
    what: 'The manufacturing data of a board: one image per layer. Ucamco calls Gerber "the de facto standard" and says the files represent copper layers, solder mask, legend, and drill and route data. Board fabricators',
    read: 'Open in a viewer, switch layers on and off, and check the outline',
    taught: 'Printed circuit boards: reading and designing them',
  },
  'Bill of materials (BOM)': {
    stage: 'board',
    what: 'The list of parts: designators, values, part numbers, quantities. Buyers and assemblers',
    read: 'Find the part number for a designator',
    taught: 'Printed circuit boards: reading and designing them',
  },
  'System topology diagram': {
    stage: 'system',
    what: 'Chips, nodes and links in a server or cluster, with bandwidths. Systems architects',
    read: 'Find the biggest unit (chip, board, rack), then the links between units and their speeds',
    taught: 'Chip-to-chip links and scaling out',
  },
  'Power tree': {
    stage: 'system',
    what: 'Source, converters, rails and the loads on each, with voltages and currents. Power and board engineers',
    read: "Start at the input, follow each converter to its rail, add the loads and compare to the converter's rating",
    taught: 'Power supplies, regulators and decoupling',
  },
  'Datasheet (whole)': {
    stage: 'datasheet',
    what: "A part's pinout, limits, characteristics, timing and application advice. Everyone who uses the part",
    read: 'Features list, pinout, absolute maximum ratings, recommended conditions',
    taught: 'Reading datasheets and part markings',
  },
  'Absolute maximum ratings': {
    stage: 'datasheet',
    what: 'Stress limits that must never be exceeded',
    read: 'Compare your worst case to each row',
    taught: 'Reading datasheets and part markings',
  },
  'Electrical characteristics': {
    stage: 'datasheet',
    what: 'Guaranteed minimum, typical and maximum values, with their test conditions',
    read: 'Read the conditions column before the numbers',
    taught: 'Reading datasheets and part markings',
  },
  'Typical application circuit': {
    stage: 'datasheet',
    what: 'A recommended circuit around the part',
    read: "Find the part's pins, and note the support components",
    taught: 'Reading datasheets and part markings',
  },
};

/** Stages done by the chip maker, and by the user of the chip. */
export const MAKER_STAGES = ['requirements', 'architecture', 'rtl', 'synthesis', 'layout', 'fabrication', 'package'];
export const USER_STAGES = ['board', 'system'];
