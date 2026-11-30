// Figures for "Instruction sets and assembly (RISC-V)". Encodings, decoding and the traces come from
// riscvModel.js (tested in riscvModel.test.js against hand-worked words and the compiler's listings).
export const figures = {
  'riscv-register-file-abi': {
    chapter: 'instruction-sets-riscv',
    title: 'Thirty-two registers, and x0 is always zero',
    load: () => import('./RegisterFile.jsx'),
  },
  'riscv-instruction-formats': {
    chapter: 'instruction-sets-riscv',
    title: 'Six formats, same register places',
    load: () => import('./FormatChart.jsx'),
  },
  'riscv-instruction-encoder': {
    chapter: 'instruction-sets-riscv',
    title: 'Encode and decode an instruction',
    load: () => import('./Encoder.jsx'),
  },
  'riscv-immediate-assembly': {
    chapter: 'instruction-sets-riscv',
    title: 'Where the immediate bits live',
    load: () => import('./ImmediateBits.jsx'),
  },
  'riscv-sum-array-trace': {
    chapter: 'instruction-sets-riscv',
    title: 'Run the compiler’s loop',
    load: () => import('./SumArrayTrace.jsx'),
  },
  'riscv-stack-frame-call': {
    chapter: 'instruction-sets-riscv',
    title: 'A call, a frame, a return',
    load: () => import('./StackCall.jsx'),
  },
  'riscv-opcode-map-lookup': {
    chapter: 'instruction-sets-riscv',
    title: 'The opcode map, and the room left for you',
    load: () => import('./OpcodeMap.jsx'),
  },
};
