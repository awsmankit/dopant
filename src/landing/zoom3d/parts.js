// Names for the parts a learner can tap, grouped by the zoom step where they are big enough to tap.
// Numbers are from the sources in vega10.js.

export const PARTS = {
  pcb: ['Circuit board', 'The RX Vega 64 / Frontier Edition reference board, 267 mm long. Layers of copper inside carry power and signals between the parts.'],
  pcie: ['PCI Express ×16 edge', 'Gold contacts at a 1 mm pitch, 82 on each side: 16 lanes to the computer’s processor, plus power.'],
  package: ['Vega 10 package', '47.5 × 47.5 mm: the graphics processor and its two memory stacks in one part. Zoom in to open it up.'],
  choke: ['Power-stage inductors', 'Twelve circuits (six phases, doubled) turn the 12 V input into about 1 V for the GPU; each coil smooths one circuit’s current. One more feeds the memory.'],
  fet: ['Power transistors', 'Switch the 12 V input on and off hundreds of thousands of times a second; the inductors smooth the pulses into a steady low voltage.'],
  polycap: ['Polymer capacitors', 'Small reservoirs of charge that hold the supply steady when the GPU’s current jumps.'],
  mlcc: ['Ceramic capacitors', 'Tiny capacitors packed round the package to absorb the fastest current spikes.'],
  power: ['8-pin power connectors', 'Two 8-pin PCIe cables bring in the 12 V supply; the card draws up to about 300 W.'],
  coil: ['Input filter coils', 'One coil on each 8-pin input keeps switching noise off the power supply’s cables.'],
  ic: ['Controller and memory chips', 'The voltage controller that runs the power phases, and the flash chips holding the card’s firmware (BIOS).'],
  led: ['Load LEDs (GPU Tach)', 'A row of LEDs that light up one by one as the GPU gets busier.'],
  port: ['Display outputs', 'Three DisplayPort 1.4 and one HDMI 2.0.'],
  bracket: ['I/O bracket', 'The steel plate that screws the card to the case and holds the display connectors.'],
  substrate: ['Package substrate', 'A small, dense circuit board of its own: it spreads the thousands of bumps under the interposer out to solder balls the main board can take.'],
  pkgcap: ['Decoupling capacitors', 'Capacitors on the package, as close to the chip as they can get, for the fastest current demands.'],
  interposer: ['Silicon interposer', 'A slab of silicon with very fine wiring. It carries 1,024 data wires from each memory stack to the processor, far more than a circuit board could.'],
  die: ['Vega 10 die', '25.6 × 19.0 mm = 486 mm² of silicon with 12.5 billion transistors, made on a 14 nm FinFET process.'],
  hbm: ['HBM2 memory stack', '7.75 × 11.87 mm and 0.72 mm tall: memory dies stacked on a base die and wired through the silicon. Two stacks give 8 GB on the RX Vega 64.'],
  surface: ['Die surface', 'The chip etched down to its transistor layer: repeated compute blocks fill the middle, the memory interfaces sit on the edge next to the stacks.'],
  fin: ['Fin', 'A ridge of silicon 8 nm wide, standing about 38 nm above the oxide. Current flows along it, from source to drain.'],
  gate: ['Gate', 'Metal wrapped over the fins on three sides, insulated from them. Its voltage turns the transistor on or off. Gates repeat every 84 nm.'],
  epi: ['Source and drain', 'Silicon grown on the fins where the current enters and leaves the transistor.'],
  contact: ['Contact', 'A tungsten plug joining a source, drain or gate to the copper wiring layers above (removed here).'],
  oxide: ['Isolation oxide', 'Glass filling the trenches between fins, so neighbouring transistors do not touch.'],
};

/** Parts listed for keyboard users at each step (all of them can be tapped in the drawing). */
export const STEP_PARTS = [
  ['package', 'choke', 'fet', 'polycap', 'power', 'port', 'pcie', 'led', 'bracket'],
  ['die', 'hbm', 'interposer', 'substrate', 'pkgcap', 'mlcc'],
  ['surface', 'hbm', 'interposer'],
  ['gate', 'fin', 'epi', 'contact', 'oxide'],
];
