// Figures for "Raspberry Pi: a Linux computer you can wire up".
// Data and maths live in piModel.js (tested in piModel.test.js).
export const figures = {
  'pi-board-explorer': {
    chapter: 'raspberry-pi-linux',
    title: 'A whole computer on one board',
    load: () => import('./PiBoardExplorer.jsx'),
  },
  'pi-headless-setup': {
    chapter: 'raspberry-pi-linux',
    title: 'From a blank card to a login, and back to off',
    load: () => import('./PiHeadlessSetup.jsx'),
  },
  'pi-gpio-header': {
    chapter: 'raspberry-pi-linux',
    title: 'The 40-pin header, pin by pin',
    load: () => import('./PiGpioHeader.jsx'),
  },
  'pi-led-button-wiring': {
    chapter: 'raspberry-pi-linux',
    title: 'An LED, a button and five lines of Python',
    load: () => import('./PiLedButton.jsx'),
  },
  'pi-timing-jitter': {
    chapter: 'raspberry-pi-linux',
    title: 'Timer edges against Linux edges',
    load: () => import('./PiTimingJitter.jsx'),
  },
  'pi-job-split': {
    chapter: 'raspberry-pi-linux',
    title: 'Which board gets which job',
    load: () => import('./PiJobSplit.jsx'),
  },
};
