export const figures = {
  'footprint-anatomy': {
    chapter: 'pcb-design-and-reading',
    title: 'Inside a footprint: more than copper pads',
    load: () => import('./FootprintAnatomy.jsx'),
  },
  'microstrip-stripline-cross-section': {
    chapter: 'high-speed-signal-integrity',
    title: 'Trace geometry sets the impedance',
    load: () => import('./MicrostripStripline.jsx'),
  },
  'via-stub-and-return-path': {
    chapter: 'high-speed-signal-integrity',
    title: 'Via stubs and return paths',
    load: () => import('./ViaStubReturnPath.jsx'),
  },
};
