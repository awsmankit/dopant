// Figures for "A working CPU in Verilog". Every value they show comes from cpuModel.js, a line-by-line
// model of the chapter's Verilog, tested in cpuModel.test.js against the hand-worked trace and against
// traces recorded from the Verilog in Icarus.
export const figures = {
  'cpu-module-hierarchy': {
    chapter: 'build-a-cpu-verilog',
    title: 'Seven modules, nested',
    load: () => import('./ModuleMap.jsx'),
  },
  'cpu-imm-gen-bits': {
    chapter: 'build-a-cpu-verilog',
    title: 'Where every immediate bit comes from',
    load: () => import('./ImmBits.jsx'),
  },
  'cpu-sum-step': {
    chapter: 'build-a-cpu-verilog',
    title: 'The sum program, one clock tick at a time',
    load: () => import('./SumStep.jsx'),
  },
  'cpu-memory-map': {
    chapter: 'build-a-cpu-verilog',
    title: 'Where a store lands',
    load: () => import('./MemoryMap.jsx'),
  },
  'cpu-sum-waveform': {
    chapter: 'build-a-cpu-verilog',
    title: 'What a correct run of the sum program looks like',
    load: () => import('./SumWaveform.jsx'),
  },
  'cpu-fetch-timing': {
    chapter: 'build-a-cpu-verilog',
    title: 'A memory that answers one clock late',
    load: () => import('./FetchTiming.jsx'),
  },
};
