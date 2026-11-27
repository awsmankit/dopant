// AI hardware figures: systolic arrays, rooflines, workloads, number formats, GPUs and memory systems.
export const figures = {
  'systolic-2x2-trace': {
    chapter: 'systolic-arrays-dataflow',
    title: 'A 2 × 2 systolic array, cycle by cycle',
    load: () => import('./Systolic2x2Trace.jsx'),
  },
  'roofline-anatomy': {
    chapter: 'roofline-bottleneck-analysis',
    title: 'The roofline: two limits make one roof',
    load: () => import('./RooflineAnatomy.jsx'),
  },
  'roofline-a100-precisions': {
    chapter: 'roofline-bottleneck-analysis',
    title: 'A100: one memory roof, four compute roofs',
    load: () => import('./RooflineA100Precisions.jsx'),
  },
  'decode-throughput-vs-batch': {
    chapter: 'roofline-bottleneck-analysis',
    title: 'Decode throughput against batch size',
    load: () => import('./DecodeThroughputVsBatch.jsx'),
  },
  'systolic-3x3-utilisation': {
    chapter: 'systolic-arrays-dataflow',
    title: 'Fill and drain: why a 3 × 3 array idles',
    load: () => import('./Systolic3x3Utilisation.jsx'),
  },
  'format-bit-layouts': {
    chapter: 'numerics-for-ai',
    title: 'How each format spends its bits',
    load: () => import('./FormatBitLayouts.jsx'),
  },
  'representable-values-number-line': {
    chapter: 'numerics-for-ai',
    title: 'Where the representable values sit',
    load: () => import('./RepresentableValuesNumberLine.jsx'),
  },
  'tiled-matmul-steps': {
    chapter: 'gpu-architecture',
    title: 'Tiled matrix multiply in shared memory',
    load: () => import('./TiledMatmulSteps.jsx'),
  },
  'dataflow-comparison': {
    chapter: 'systolic-arrays-dataflow',
    title: 'Three dataflows for the same matrix multiply',
    load: () => import('./DataflowComparison.jsx'),
  },
  'linear-layer-intensity-vs-tokens': {
    chapter: 'ai-workloads-on-hardware',
    title: "A linear layer's intensity is set by its token count",
    load: () => import('./LinearLayerIntensityVsTokens.jsx'),
  },
  'accelerator-memory-hierarchy': {
    chapter: 'memory-systems-for-ai',
    title: 'The memory hierarchy of an A100-class accelerator',
    load: () => import('./AcceleratorMemoryHierarchy.jsx'),
  },
  'warp-divergence-timeline': {
    chapter: 'gpu-architecture',
    title: 'Divergence: a warp runs each branch path in turn',
    load: () => import('./WarpDivergenceTimeline.jsx'),
  },
  'coalescing-and-banks': {
    chapter: 'gpu-architecture',
    title: 'Address patterns: coalescing and bank conflicts',
    load: () => import('./CoalescingAndBanks.jsx'),
  },
  'tiling-600-on-256': {
    chapter: 'systolic-arrays-dataflow',
    title: 'Tile quantisation: when a bigger array loses',
    load: () => import('./Tiling600On256.jsx'),
  },
  'roofline-kernel-placement': {
    chapter: 'roofline-bottleneck-analysis',
    title: 'Where real workloads sit on the A100 roofline',
    load: () => import('./RooflineKernelPlacement.jsx'),
  },
  'decode-memory-bound-by-chip': {
    chapter: 'memory-systems-for-ai',
    title: 'Decode speed is bandwidth divided by weight bytes',
    load: () => import('./DecodeMemoryBoundByChip.jsx'),
  },
  'bandwidth-width-rate-chart': {
    chapter: 'memory-systems-for-ai',
    title: 'Bandwidth is width times rate',
    load: () => import('./BandwidthWidthRateChart.jsx'),
  },
  'gpu-thread-hierarchy': {
    chapter: 'gpu-architecture',
    title: 'Grid, blocks, warps and SMs',
    load: () => import('./GpuThreadHierarchy.jsx'),
  },
  'a100-sm-diagram': {
    chapter: 'gpu-architecture',
    title: 'Inside one A100 streaming multiprocessor',
    load: () => import('./A100SmDiagram.jsx'),
  },
  'attention-dataflow': {
    chapter: 'ai-workloads-on-hardware',
    title: 'Attention: where the quadratic cost sits',
    load: () => import('./AttentionDataflow.jsx'),
  },
  'mac-unit-by-format': {
    chapter: 'numerics-for-ai',
    title: 'What a narrower format does to a MAC unit',
    load: () => import('./MacUnitByFormat.jsx'),
  },
  'tpu-matrix-unit-block': {
    chapter: 'systolic-arrays-dataflow',
    title: "The first TPU's matrix unit and how it is fed",
    load: () => import('./TpuMatrixUnitBlock.jsx'),
  },
};
