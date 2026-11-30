// Figures for "Memory cells: registers, SRAM, DRAM and ROM".
// Data and maths live in memoryModel.js (tested in memoryModel.test.js).
export const figures = {
  'memory-power-off': {
    chapter: 'memory-sram-dram',
    title: 'Which memories forget when the power goes',
    load: () => import('./MemoryPowerOff.jsx'),
  },
  'memory-array-structure': {
    chapter: 'memory-sram-dram',
    title: 'An address picks a row and a column',
    load: () => import('./MemoryArray.jsx'),
  },
  'sram-6t-cell': {
    chapter: 'memory-sram-dram',
    title: 'The six-transistor SRAM cell',
    load: () => import('./Sram6t.jsx'),
  },
  'dram-leak-refresh': {
    chapter: 'memory-sram-dram',
    title: 'A DRAM cell leaks until it is refreshed',
    load: () => import('./DramLeak.jsx'),
  },
  'dram-cell-read': {
    chapter: 'memory-sram-dram',
    title: 'Reading a DRAM cell drains it',
    load: () => import('./DramRead.jsx'),
  },
  'ddr4-access-timeline': {
    chapter: 'memory-sram-dram',
    title: 'Row hit, miss and conflict in DDR4',
    load: () => import('./Ddr4Access.jsx'),
  },
};
