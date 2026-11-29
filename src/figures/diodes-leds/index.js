// Figures for the diodes-and-LEDs chapter that are not in the electronics folder (which holds
// pn-junction-bias, diode-iv-curve and led-resistor-sweep). Data and maths live in diodesModel.js
// (tested in diodesModel.test.js).
export const figures = {
  'led-colour-vf': {
    chapter: 'diodes-leds',
    title: 'The colour sets the forward voltage',
    load: () => import('./LedColourVf.jsx'),
  },
  'diode-symbols-markings': {
    chapter: 'diodes-leds',
    title: 'Six diodes: the symbol, and which end is the cathode',
    load: () => import('./DiodeSymbols.jsx'),
  },
  'bridge-rectifier': {
    chapter: 'diodes-leds',
    title: 'A bridge turns both halves of the wave the same way up',
    load: () => import('./BridgeRectifier.jsx'),
  },
  'pin-clamp-diodes': {
    chapter: 'diodes-leds',
    title: 'Clamp diodes guard every chip pin',
    load: () => import('./PinClamp.jsx'),
  },
};
