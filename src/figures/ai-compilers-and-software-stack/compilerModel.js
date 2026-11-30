// Data and maths for "The software stack: from PyTorch to kernels". Pure, so it is unit-tested in
// compilerModel.test.js against the numbers worked by hand in the chapter
// (src/content/ai-compilers-and-software-stack.md, whose sources are listed there).

import { NUMBERS } from '../../data/numbers.js';

export const H100_BW = NUMBERS['h100.memBandwidth'].value * 1e12; // bytes per second (datasheet, SXM)
export const H100_FP16 = NUMBERS['h100.fp16TensorDense'].value * 1e12; // FLOP per second, dense
export const RIDGE = H100_FP16 / H100_BW; // FLOP per byte where the roofline bends

// ---------- 1. The stack ----------
// One op, y = gelu(x @ W + b), followed down the layers. `form` is what the op looks like there.
export const STACK_GROUPS = {
  framework: { label: 'Framework', color: '#2e1f14' },
  compiler: { label: 'Compiler', color: '#2457b5' },
  kernels: { label: 'Kernels', color: '#2a6b43' },
  runtime: { label: 'Runtime', color: '#8e1f6b' },
  hardware: { label: 'Hardware', color: '#d9621f' },
};

export const STACK = [
  {
    id: 'model',
    name: 'Model code',
    tools: 'PyTorch, JAX',
    group: 'framework',
    form: 'y = F.gelu(x @ W + b)',
    decides: 'Which tensor operations the model is made of.',
  },
  {
    id: 'capture',
    name: 'Graph capture',
    tools: 'torch.compile (TorchDynamo), jax.jit',
    group: 'compiler',
    form: 'matmul → add → gelu  (an FX graph)',
    decides: 'Which Python lines become one graph the compiler can see whole.',
  },
  {
    id: 'graph',
    name: 'Graph optimisation',
    tools: 'TorchInductor, XLA (HLO, StableHLO), ONNX for exchange',
    group: 'compiler',
    form: '[matmul + add + gelu]  one fused node',
    decides: 'Which operations fuse into one kernel, the memory layout of each tensor, and buffer reuse.',
  },
  {
    id: 'loops',
    name: 'Loop and tile code',
    tools: 'Inductor loop IR, MLIR Linalg, TVM schedules',
    group: 'compiler',
    form: 'for each 128 × 128 tile of y: load, multiply, add',
    decides: 'Tile sizes, loop order, and which memory each tile lives in.',
  },
  {
    id: 'kernel',
    name: 'Kernels and libraries',
    tools: 'Triton, CUDA C++, CUTLASS; cuBLAS, cuDNN',
    group: 'kernels',
    form: 'acc += tl.dot(a, b)   or a cuBLAS call',
    decides: 'The code of each kernel: generated, hand-written, or taken from a vendor library.',
  },
  {
    id: 'machine',
    name: 'Machine code',
    tools: 'LLVM, PTX',
    group: 'kernels',
    form: 'PTX, then the GPU’s own instructions',
    decides: 'The instructions and registers each thread uses.',
  },
  {
    id: 'runtime',
    name: 'Runtime',
    tools: 'CUDA streams, events, CUDA graphs',
    group: 'runtime',
    form: 'launch kernel on stream 0',
    decides: 'When each kernel starts and in what order; where tensors are allocated.',
  },
  {
    id: 'driver',
    name: 'Driver',
    tools: 'GPU driver',
    group: 'runtime',
    form: 'commands in the chip’s queue',
    decides: 'The commands the chip receives, and the memory it is given.',
  },
  {
    id: 'chip',
    name: 'Chip',
    tools: 'cores, matrix units, on-chip memory, HBM',
    group: 'hardware',
    form: 'threads on the cores; tiles in on-chip memory',
    decides: 'Nothing: it runs exactly what it was given.',
  },
];

// ---------- 2. Graph capture and graph breaks ----------
// A small MLP block. mm = matrix multiply, ew = elementwise. A "break" after op i inserts a line Dynamo
// cannot trace (the PyTorch docs list print() and data-dependent if-statements).
export const BLOCK_OPS = [
  { code: 'h = x @ W1', kind: 'mm' },
  { code: 'h = h + b1', kind: 'ew' },
  { code: 'h = F.gelu(h)', kind: 'ew' },
  { code: 'h = h @ W2', kind: 'mm' },
  { code: 'h = h + b2', kind: 'ew' },
  { code: 'y = h + x', kind: 'ew' },
];

/**
 * Splits the block into graphs and kernels.
 * Rule (a simplification): inside one graph, neighbouring elementwise ops fuse into one kernel and each
 * matrix multiply is its own kernel. In eager mode every op is its own kernel.
 * @param {Set<number>} breaks gap indices i (a break between op i and op i + 1)
 * @param {boolean} eager
 */
export function captureBlock(breaks, eager = false, ops = BLOCK_OPS) {
  const graphs = [];
  let cur = [];
  ops.forEach((op, i) => {
    cur.push(i);
    if (breaks.has(i) || i === ops.length - 1) {
      graphs.push(cur);
      cur = [];
    }
  });
  const kernels = [];
  if (eager) ops.forEach((_, i) => kernels.push([i]));
  else {
    for (const g of graphs) {
      let run = null;
      for (const i of g) {
        if (ops[i].kind === 'mm') {
          run = null;
          kernels.push([i]);
        } else if (run) run.push(i);
        else {
          run = [i];
          kernels.push(run);
        }
      }
    }
  }
  return {
    graphs: eager ? [] : graphs,
    kernels,
    // Every kernel but the last writes its result to memory and the next kernel reads it back.
    roundTrips: kernels.length - 1,
    breaks: eager ? 0 : breaks.size,
  };
}

// ---------- 3. Fusion ----------
// A chain of ops. `ext` = bytes the op reads from memory that no earlier op produced (weights, inputs);
// `out` = bytes of its result. An unfused boundary writes the result and the next op reads it back.
const BF16 = 2;
const N_MLP = 8192;
const SEQ = 4096;
const HEAD = 128;

export const FUSION_EXAMPLES = {
  mlp: {
    label: 'Matmul, bias, GELU',
    note: `x and W are ${N_MLP.toLocaleString('en-GB')} × ${N_MLP.toLocaleString('en-GB')}, bf16`,
    ops: [
      { name: 'x @ W', ext: 2 * N_MLP * N_MLP * BF16, extLabel: 'x, W', out: N_MLP * N_MLP * BF16, outLabel: 'y' },
      { name: '+ b', ext: N_MLP * BF16, extLabel: 'b', out: N_MLP * N_MLP * BF16, outLabel: 'y2' },
      { name: 'GELU', ext: 0, out: N_MLP * N_MLP * BF16, outLabel: 'y3' },
    ],
  },
  attention: {
    label: 'Attention, one head',
    note: `${SEQ.toLocaleString('en-GB')} tokens, head size ${HEAD}, fp16`,
    ops: [
      { name: 'Q Kᵀ', ext: 2 * SEQ * HEAD * BF16, extLabel: 'Q, K', out: SEQ * SEQ * BF16, outLabel: 'S' },
      { name: 'softmax', ext: 0, out: SEQ * SEQ * BF16, outLabel: 'P' },
      { name: '· V', ext: SEQ * HEAD * BF16, extLabel: 'V', out: SEQ * HEAD * BF16, outLabel: 'O' },
    ],
  },
};

/** Bytes moved to and from memory, given which boundaries are fused (fused[i]: op i joined to op i + 1). */
export function chainTraffic(ops, fused) {
  let bytes = 0;
  const trips = [];
  ops.forEach((op, i) => {
    bytes += op.ext;
    if (op.ext) trips.push({ kind: 'read', op: i, bytes: op.ext, label: op.extLabel });
    const last = i === ops.length - 1;
    if (last) {
      bytes += op.out;
      trips.push({ kind: 'write', op: i, bytes: op.out, label: op.outLabel });
    } else if (!fused[i]) {
      bytes += 2 * op.out;
      trips.push({ kind: 'write', op: i, bytes: op.out, label: op.outLabel });
      trips.push({ kind: 'read', op: i + 1, bytes: op.out, label: op.outLabel });
    }
  });
  const kernels = 1 + fused.filter((f) => !f).length;
  return { bytes, trips, kernels, timeUs: (bytes / H100_BW) * 1e6 };
}

/** Attention arithmetic: 4·N²·d FLOP per head (two matrix multiplies of 2·N²·d each). */
export const attentionFlop = (n = SEQ, d = HEAD) => 4 * n * n * d;

// ---------- 4. Lowering, step by step (real JAX output quoted in the chapter) ----------
// f(x, w, b) = relu(x @ w + b), x 128 × 256, w 256 × 512, b 512, float32; JAX 0.12.1 on a CPU.
export const LOWERING = [
  {
    id: 'python',
    name: 'Python',
    caption: 'The function as you wrote it: three operations on whole tensors.',
    nodes: [
      { id: 'dot', label: 'x @ w', line: 'jax.nn.relu(x @ w + b)' },
      { id: 'add', label: '+ b', line: 'jax.nn.relu(x @ w + b)' },
      { id: 'relu', label: 'relu', line: 'jax.nn.relu(x @ w + b)' },
    ],
    groups: [],
  },
  {
    id: 'jaxpr',
    name: 'jaxpr',
    caption: 'jax.jit traces the function into a jaxpr: every step, with its shape. The bias is broadcast to the output shape before the add.',
    nodes: [
      { id: 'dot', label: 'dot_general', line: 'd:f32[128,512] = dot_general a b' },
      { id: 'bc', label: 'broadcast_in_dim', line: 'e:f32[1,512] = broadcast_in_dim c' },
      { id: 'add', label: 'add', line: 'f:f32[128,512] = add d e' },
      { id: 'relu', label: 'max (relu)', line: 'g:f32[128,512] = (relu: max f 0.0)' },
    ],
    groups: [],
  },
  {
    id: 'stablehlo',
    name: 'StableHLO',
    caption: 'Lowered to StableHLO, the portable operation set XLA reads. Still one operation per line, and relu is a call.',
    nodes: [
      { id: 'dot', label: 'stablehlo.dot_general', line: '%0 = stablehlo.dot_general %arg0, %arg1 …' },
      { id: 'bc1', label: 'broadcast_in_dim', line: '%1 = stablehlo.broadcast_in_dim %arg2, dims = [1]' },
      { id: 'bc2', label: 'broadcast_in_dim', line: '%2 = stablehlo.broadcast_in_dim %1, dims = [0, 1]' },
      { id: 'add', label: 'stablehlo.add', line: '%3 = stablehlo.add %0, %2' },
      { id: 'relu', label: 'call @relu', line: '%4 = call @relu(%3)' },
    ],
    groups: [],
  },
  {
    id: 'hlo',
    name: 'Optimised HLO',
    caption: 'After XLA’s passes: two fusions, so two kernels. The bias add and relu became one loop; the matmul result (128 × 512 float32, 262 kB) still goes through memory between them.',
    nodes: [
      { id: 'dot', label: 'dot', line: 'ROOT %dot_general.0 = f32[128,512]{1,0} dot(%param_0, %param_1)' },
      { id: 'bc', label: 'broadcast', line: '%add.1 = f32[128,512]{1,0} broadcast(%param_1.4), dimensions={1}' },
      { id: 'add', label: 'add', line: '%add.0 = f32[128,512]{1,0} add(%param_0.2, %add.1)' },
      { id: 'relu', label: 'maximum', line: 'ROOT %max.4 = f32[128,512]{1,0} maximum(%add.0, %max.5)' },
    ],
    groups: [
      { from: 0, to: 0, label: 'fusion, kind=kCustom', name: '%ynn_fusion' },
      { from: 1, to: 3, label: 'fusion, kind=kLoop', name: '%broadcast_maximum_fusion' },
    ],
  },
];

export const HLO_INTERMEDIATE_BYTES = 128 * 512 * 4; // 262,144 B

// ---------- 5. Tiling ----------
/**
 * A tiled matrix multiply C (M × N) = A (M × K) · B (K × N) with square output tiles T × T.
 * Each A element is loaded N / T times and each B element M / T times; C is stored once.
 */
export function tileTraffic({ m, n, k, t, inBytes, outBytes }) {
  const loads = (m * k * n) / t + (k * n * m) / t; // elements
  const bytes = loads * inBytes + m * n * outBytes;
  const flop = 2 * m * n * k;
  return { loads, bytes, flop, intensity: flop / bytes };
}

/** The 4,096³ fp16 multiply of the chapter, fp32 accumulators held on chip. */
export function bigTile(t) {
  const r = tileTraffic({ m: 4096, n: 4096, k: 4096, t, inBytes: 2, outBytes: 2 });
  return { ...r, accBytes: t * t * 4 };
}

export const TILES = [16, 32, 64, 128, 256, 512, 1024];

// H100 on-chip memory per SM (NVIDIA Hopper tuning guide): 64K 32-bit registers, 228 KB shared memory.
export const SM_REGISTER_BYTES = 65536 * 4;
export const SM_SHARED_BYTES = 228 * 1024;

/** The smallest square tile whose intensity reaches the ridge point. */
export function tileForRidge(ridge = RIDGE, k = 4096) {
  // intensity = 2K / (4K / T + 2)  =>  T = 4K / (2K / ridge - 2)
  return (4 * k) / ((2 * k) / ridge - 2);
}

// ---------- 6. Launches and the runtime ----------
export const LAUNCH_US = 5; // assumed CPU cost to launch one kernel (illustrative)
export const FLOOR_US = 3; // assumed shortest possible kernel (illustrative)

/** One MLP block of a batch-1 decode step: norm, up-projection, GELU, down-projection, residual add. */
export function mlpBlockKernels(h) {
  const weightBytes = h * 4 * h * BF16;
  const mv = Math.max(FLOOR_US, (weightBytes / H100_BW) * 1e6);
  return [
    { name: 'norm', us: FLOOR_US },
    { name: 'up', us: mv, bytes: weightBytes },
    { name: 'GELU', us: FLOOR_US },
    { name: 'down', us: mv, bytes: weightBytes },
    { name: 'add', us: FLOOR_US },
  ];
}

/**
 * Asynchronous launches: the CPU enqueues kernel i at (i + 1) × launch; the GPU starts it when it is
 * enqueued and the previous kernel is done. As a CUDA graph the whole sequence is one launch.
 */
export function schedule(kernels, launchUs, graph = false) {
  let gpuFree = 0;
  const gpu = kernels.map((kn, i) => {
    const ready = graph ? launchUs : (i + 1) * launchUs;
    const start = Math.max(ready, gpuFree);
    gpuFree = start + kn.us;
    return { ...kn, start, end: gpuFree };
  });
  const cpu = graph ? [{ start: 0, end: launchUs }] : kernels.map((_, i) => ({ start: i * launchUs, end: (i + 1) * launchUs }));
  const busy = kernels.reduce((s, kn) => s + kn.us, 0);
  const total = gpuFree;
  return { gpu, cpu, total, busy, idle: total - busy };
}

// ---------- 7. A new chip needs a compiler ----------
export const BLOCK_FOR_CHIP = [
  { name: 'Layer norm', kind: 'other' },
  { name: 'QKV matmul', kind: 'matmul' },
  { name: 'Rotary embedding', kind: 'other' },
  { name: 'Attention', kind: 'other' },
  { name: 'Output matmul', kind: 'matmul' },
  { name: 'Residual add', kind: 'other' },
  { name: 'Layer norm', kind: 'other' },
  { name: 'MLP up matmul', kind: 'matmul' },
  { name: 'GELU', kind: 'other' },
  { name: 'MLP down matmul', kind: 'matmul' },
  { name: 'Residual add', kind: 'other' },
];

export const CHIP_SOFTWARE = [
  { id: 'driver', name: 'Driver and runtime', does: 'Loads code onto the chip, gives it memory and launches work. Without it nothing runs there.' },
  { id: 'library', name: 'Matmul library', does: 'Hand-tuned kernels for matrix multiplies only, like a small cuBLAS.' },
  { id: 'compiler', name: 'Compiler backend', does: 'Generates a kernel for any operation in the graph, including ones invented after the chip shipped.' },
];

/**
 * Which ops run on the new chip, and how many copies cross between the chip and the host CPU. The
 * activations start and end in the chip's memory; each switch between chip and host is one copy.
 */
export function chipCoverage(have, ops = BLOCK_FOR_CHIP) {
  const onChip = ops.map((op) => Boolean(have.driver && (have.compiler || (have.library && op.kind === 'matmul'))));
  const count = onChip.filter(Boolean).length;
  if (count === 0) return { onChip, count, hostRuns: 1, transfers: 0 };
  const seq = [true, ...onChip, true];
  let transfers = 0;
  let hostRuns = 0;
  for (let i = 0; i + 1 < seq.length; i++) {
    if (seq[i] !== seq[i + 1]) transfers++;
    if (seq[i] && !seq[i + 1]) hostRuns++;
  }
  return { onChip, count, hostRuns, transfers };
}
