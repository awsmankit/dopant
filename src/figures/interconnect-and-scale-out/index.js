// Figures for "Chip-to-chip links and scaling out".
// Data and maths live in interconnectModel.js (tested in interconnectModel.test.js).
export const figures = {
  'link-bandwidth-ladder': {
    chapter: 'interconnect-and-scale-out',
    title: 'A link is lanes times rate',
    load: () => import('./LinkLanes.jsx'),
  },
  'scale-up-vs-scale-out': {
    chapter: 'interconnect-and-scale-out',
    title: 'Scale up inside the box, scale out between boxes',
    load: () => import('./ScaleUpOut.jsx'),
  },
  'topology-bisection-cuts': {
    chapter: 'interconnect-and-scale-out',
    title: 'Topologies: hops, links and the middle cut',
    load: () => import('./Topology.jsx'),
  },
  'ring-allreduce-steps': {
    chapter: 'interconnect-and-scale-out',
    title: 'Ring all-reduce, one chunk at a time',
    load: () => import('./RingAllReduce.jsx'),
  },
  'allreduce-time-vs-size': {
    chapter: 'interconnect-and-scale-out',
    title: 'What an all-reduce costs',
    load: () => import('./AllReduceTime.jsx'),
  },
  'parallelism-placement': {
    chapter: 'interconnect-and-scale-out',
    title: 'Split the model: data, tensor, pipeline',
    load: () => import('./Parallelism.jsx'),
  },
};
