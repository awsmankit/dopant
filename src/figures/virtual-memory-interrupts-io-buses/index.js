// Figures for "Virtual memory, interrupts, I/O and on-chip buses".
// Data and maths live in vmModel.js, sv39Model.js, trapModel.js, ioModel.js and validReadyModel.js,
// tested in the matching *.test.js files.
const chapter = 'virtual-memory-interrupts-io-buses';

export const figures = {
  'virtual-address-pages': {
    chapter,
    title: 'Same address, different memory',
    load: () => import('./VirtualPages.jsx'),
  },
  'sv39-page-walk': {
    chapter,
    title: 'Three table reads turn a virtual address into a physical one',
    load: () => import('./Sv39PageWalk.jsx'),
  },
  'tlb-stride-hits': {
    chapter,
    title: 'Only the first read of each page pays for a walk',
    load: () => import('./TlbStride.jsx'),
  },
  'trap-timeline': {
    chapter,
    title: 'A trap runs a handler, then returns',
    load: () => import('./TrapTimeline.jsx'),
  },
  'soc-bus-topology': {
    chapter,
    title: 'The address decides who answers',
    load: () => import('./SocBus.jsx'),
  },
  'dma-offload': {
    chapter,
    title: 'DMA takes the copy off the CPU',
    load: () => import('./DmaOffload.jsx'),
  },
  'valid-ready-handshake': {
    chapter,
    title: 'A transfer is the edge where VALID and READY are both high',
    load: () => import('./ValidReadyHandshake.jsx'),
  },
};
