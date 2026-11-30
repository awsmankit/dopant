// Figures for "What neural networks ask of hardware: GEMM, convolution and attention".
// Data and maths live in workloadModel.js (tested in workloadModel.test.js). The chapter also reuses
// two figures from src/figures/ai/: linear-layer-intensity-vs-tokens and attention-dataflow.
export const figures = {
  'gemm-flops-bytes': {
    chapter: 'ai-workloads-on-hardware',
    title: 'A layer is a matrix multiply: count FLOPs and bytes',
    load: () => import('./GemmFlopsBytes.jsx'),
  },
  'training-vs-inference-memory': {
    chapter: 'ai-workloads-on-hardware',
    title: 'Training needs eight times the memory of inference',
    load: () => import('./TrainingMemory.jsx'),
  },
  'layer-ops-table-visual': {
    chapter: 'ai-workloads-on-hardware',
    title: 'One layer, three workloads: prefill and decode',
    load: () => import('./PrefillDecodeLayer.jsx'),
  },
  'kv-cache-growth': {
    chapter: 'ai-workloads-on-hardware',
    title: 'The KV cache grows with every token',
    load: () => import('./KvCacheGrowth.jsx'),
  },
  'profile-table-reading': {
    chapter: 'ai-workloads-on-hardware',
    title: 'Reading a profile table',
    load: () => import('./ProfileTable.jsx'),
  },
};
