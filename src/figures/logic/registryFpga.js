// FPGA figures: the look-up table and the fabric floorplan.
export const figures = {
  'lut-as-memory': {
    chapter: 'fpga-architecture-and-flow',
    title: 'A look-up table is a 16-bit memory',
    load: () => import('./LutAsMemory.jsx'),
  },
  'fpga-fabric-diagram': {
    chapter: 'fpga-architecture-and-flow',
    title: 'Inside an FPGA: columns of blocks in a sea of wiring',
    load: () => import('./FpgaFabricDiagram.jsx'),
  },
};
