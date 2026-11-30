// Figures for the "Pipelining and hazards" chapter.
// Cycle-by-cycle pipeline behaviour lives in pipelineModel.js, the forwarding unit in forwardingModel.js,
// and timing and CPI arithmetic in perfModel.js; each is tested against hand-worked values.
export const figures = {
  'pipeline-throughput': {
    chapter: 'pipelining-hazards',
    title: 'Slower per instruction, faster overall',
    load: () => import('./PipelineThroughput.jsx'),
  },
  'pipeline-datapath': {
    chapter: 'pipelining-hazards',
    title: 'Five stages, with registers between them',
    load: () => import('./PipelineDatapath.jsx'),
  },
  'forwarding-paths': {
    chapter: 'pipelining-hazards',
    title: 'Forwarding paths into the ALU',
    load: () => import('./ForwardingPaths.jsx'),
  },
  'pipeline-diagram-annotated': {
    chapter: 'pipelining-hazards',
    title: 'Find the stall, then remove it',
    load: () => import('./PipelineDiagramAnnotated.jsx'),
  },
  'branch-flush': {
    chapter: 'pipelining-hazards',
    title: 'A taken branch throws away two instructions',
    load: () => import('./BranchFlush.jsx'),
  },
  'cpi-stack': {
    chapter: 'pipelining-hazards',
    title: 'Adding up the lost cycles',
    load: () => import('./CpiStack.jsx'),
  },
  'pipeline-depth': {
    chapter: 'pipelining-hazards',
    title: 'Deeper pipelines stop paying',
    load: () => import('./PipelineDepth.jsx'),
  },
};
