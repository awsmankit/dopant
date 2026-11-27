// Reading hardware drawings: schematics, symbols, datasheets, pinouts and block diagrams.
// Most figures share the "explorable document" in ExplorableDoc.jsx: parts explain themselves.
export const figures = {
  'led-button-schematic': {
    chapter: 'reading-schematics',
    title: 'Reading the LED and button schematic',
    load: () => import('./LedButtonSchematic.jsx'),
  },
  'junction-vs-crossing': {
    chapter: 'reading-schematics',
    title: 'A dot connects, a crossing does not',
    load: () => import('./JunctionVsCrossing.jsx'),
  },
  'subcircuit-gallery': {
    chapter: 'reading-schematics',
    title: 'Nine sub-circuits to spot on sight',
    load: () => import('./SubcircuitGallery.jsx'),
  },
  'symbol-sheet': {
    chapter: 'reading-schematics',
    title: 'Schematic symbols and their pin names',
    load: () => import('./SymbolSheet.jsx'),
  },
  'resistor-colour-code': {
    chapter: 'reading-datasheets',
    title: 'Reading a resistor colour code',
    load: () => import('./ResistorColourCode.jsx'),
  },
  'datasheet-anatomy': {
    chapter: 'reading-datasheets',
    title: 'Where everything lives in a datasheet',
    load: () => import('./DatasheetAnatomy.jsx'),
  },
  'part-number-decode': {
    chapter: 'reading-datasheets',
    title: 'Decoding part numbers field by field',
    load: () => import('./PartNumberDecode.jsx'),
  },
  'thermal-chain': {
    chapter: 'reading-datasheets',
    title: 'Heat flow as a resistor chain, and derating',
    load: () => import('./ThermalChain.jsx'),
  },
  'reading-method-annotated': {
    chapter: 'reading-hardware-drawings',
    title: 'Four steps to read any drawing',
    load: () => import('./ReadingMethodAnnotated.jsx'),
  },
  'document-map': {
    chapter: 'reading-hardware-drawings',
    title: 'Which document comes from which stage',
    load: () => import('./DocumentMap.jsx'),
  },
  'pinout-register-read': {
    chapter: 'reading-hardware-drawings',
    title: 'From a question to the right pin and bit',
    load: () => import('./PinoutRegisterRead.jsx'),
  },
  'atmega328p-pinout-uno-map': {
    chapter: 'microcontrollers-arduino',
    title: 'ATmega328P pins, port bits and Arduino pin numbers',
    load: () => import('./Atmega328pPinoutUnoMap.jsx'),
  },
  'atmega328p-block-diagram': {
    chapter: 'microcontrollers-arduino',
    title: 'Inside the ATmega328P: CPU, memories and peripherals',
    load: () => import('./Atmega328pBlockDiagram.jsx'),
  },
  'uno-schematic-annotated': {
    chapter: 'reading-schematics',
    title: 'The five-step method on the Arduino Uno schematic',
    load: () => import('./UnoSchematicAnnotated.jsx'),
  },
};
