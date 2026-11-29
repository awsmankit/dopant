// Figures for "Programming from zero: your first Arduino sketch". Data and small simulators live in
// programModel.js (tested in programModel.test.js).
export const figures = {
  'program-line-order': {
    chapter: 'programming-from-zero',
    title: 'The same four lines, in a different order',
    load: () => import('./LineOrder.jsx'),
  },
  'ide-upload-steps': {
    chapter: 'programming-from-zero',
    title: 'Plug in, Verify, Upload',
    load: () => import('./IdeUpload.jsx'),
  },
  'blink-word-by-word': {
    chapter: 'programming-from-zero',
    title: 'Blink, word by word',
    load: () => import('./BlinkWords.jsx'),
  },
  'variable-boxes-step': {
    chapter: 'programming-from-zero',
    title: 'Variables are named boxes',
    load: () => import('./VariableBoxes.jsx'),
  },
  'if-else-button': {
    chapter: 'programming-from-zero',
    title: 'If the button is pressed, light the LED',
    load: () => import('./IfElseButton.jsx'),
  },
  'serial-monitor-sim': {
    chapter: 'programming-from-zero',
    title: 'Seeing inside with the Serial Monitor',
    load: () => import('./SerialMonitor.jsx'),
  },
  'byte-switch-row': {
    chapter: 'programming-from-zero',
    title: 'A byte is a row of eight switches',
    load: () => import('./ByteSwitches.jsx'),
  },
};
