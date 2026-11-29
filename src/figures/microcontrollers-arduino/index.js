// Figures for "Microcontrollers: programming a real chip (Arduino)". Numbers and models live in
// mcuModel.js (tested in mcuModel.test.js). The block diagram and pinout of the ATmega328P are
// registered in ../reading/ and reused here.
export const figures = {
  'uno-board-explorer': {
    chapter: 'microcontrollers-arduino',
    title: 'An Arduino Uno, part by part',
    load: () => import('./UnoBoardExplorer.jsx'),
  },
  'led-pin-current': {
    chapter: 'microcontrollers-arduino',
    title: 'How much current a pin can give an LED',
    load: () => import('./LedPinCurrent.jsx'),
  },
  'button-pullup-wiring': {
    chapter: 'microcontrollers-arduino',
    title: 'Wire a button so the pin always has a level',
    load: () => import('./ButtonWiring.jsx'),
  },
  'blink-sketch-trace': {
    chapter: 'microcontrollers-arduino',
    title: 'setup() once, then loop() forever',
    load: () => import('./BlinkSketchTrace.jsx'),
  },
  'delay-vs-millis-timeline': {
    chapter: 'microcontrollers-arduino',
    title: 'delay() blocks everything; millis() keeps checking',
    load: () => import('./DelayVsMillis.jsx'),
  },
};
