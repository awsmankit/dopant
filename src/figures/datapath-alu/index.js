// Figures for "The datapath and the ALU". Data and maths live in datapathModel.js (tested in
// datapathModel.test.js); dpParts.jsx holds the shared drawing pieces.
export const figures = {
  'pc-fetch-loop': {
    chapter: 'datapath-alu',
    title: 'The fetch loop',
    load: () => import('./PcFetchLoop.jsx'),
  },
  'register-file-ports': {
    chapter: 'datapath-alu',
    title: 'Two reads and one write',
    load: () => import('./RegisterFilePorts.jsx'),
  },
  'alu-block-schematic': {
    chapter: 'datapath-alu',
    title: 'One adder adds, subtracts and compares',
    load: () => import('./AluBlock.jsx'),
  },
  'control-signal-table': {
    chapter: 'datapath-alu',
    title: 'The control unit is a lookup table',
    load: () => import('./ControlTable.jsx'),
  },
  'single-cycle-datapath': {
    chapter: 'datapath-alu',
    title: 'One datapath, four instructions',
    load: () => import('./SingleCycleDatapath.jsx'),
  },
  'single-cycle-critical-path': {
    chapter: 'datapath-alu',
    title: 'The slowest instruction sets the clock',
    load: () => import('./CriticalPath.jsx'),
  },
};
