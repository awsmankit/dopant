// Figures for "Choosing a board: Arduino, ESP32, Raspberry Pi Pico, Raspberry Pi".
// Data and maths live in boardModel.js (tested in boardModel.test.js).
export const figures = {
  'mcu-vs-sbc-power': {
    chapter: 'choosing-a-board',
    title: 'Pull the plug: a microcontroller against a Linux computer',
    load: () => import('./PowerPlug.jsx'),
  },
  'board-lineup-to-scale': {
    chapter: 'choosing-a-board',
    title: 'Four boards to scale',
    load: () => import('./BoardLineup.jsx'),
  },
  'logic-level-divider': {
    chapter: 'choosing-a-board',
    title: 'A 5 V output into a 3.3 V input',
    load: () => import('./LogicLevelBridge.jsx'),
  },
  'pin-current-limits': {
    chapter: 'choosing-a-board',
    title: 'What a pin can supply',
    load: () => import('./PinCurrent.jsx'),
  },
  'board-requirements-picker': {
    chapter: 'choosing-a-board',
    title: 'Pick the needs, the boards answer',
    load: () => import('./BoardPicker.jsx'),
  },
};
