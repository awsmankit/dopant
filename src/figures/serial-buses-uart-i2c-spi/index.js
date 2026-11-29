// Figures for "How chips talk: UART, I²C and SPI" that are not in the shared signals/ folder.
// Data and maths live in serialModel.js (tested in serialModel.test.js). The chapter also reuses
// uart-frame-timing, i2c-write-read-timing, spi-mode0-timing and i2c-pullup-rise-plot from ../signals/.
export const figures = {
  'serial-bus-board-map': {
    chapter: 'serial-buses-uart-i2c-spi',
    title: 'Three buses on one board',
    load: () => import('./BusBoardMap.jsx'),
  },
  'uart-baud-mismatch': {
    chapter: 'serial-buses-uart-i2c-spi',
    title: 'Both ends must agree on the baud rate',
    load: () => import('./UartBaudMismatch.jsx'),
  },
  'i2c-bus-who-answers': {
    chapter: 'serial-buses-uart-i2c-spi',
    title: 'Two shared wires, and only one device answers',
    load: () => import('./I2cWhoAnswers.jsx'),
  },
};
