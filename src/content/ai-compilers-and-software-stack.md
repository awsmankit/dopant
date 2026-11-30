---
title: "The software stack: from PyTorch to kernels"
summary: How a model written in PyTorch or JAX becomes graph IR, fused and tiled kernels and runtime calls, why tiling and fusion are the central compiler problem, and what an accelerator must expose to be programmable.
level: advanced
minutes: 25
format: lessons
prerequisites: [ai-workloads-on-hardware, gpu-architecture, roofline-bottleneck-analysis]
needs:
  - a kernel, one function the GPU runs over many threads at once | gpu-architecture
  - shared memory and registers inside one streaming multiprocessor | gpu-architecture
  - attention as QKᵀ, softmax, then a multiply by V | ai-workloads-on-hardware
  - FLOP per byte and the ridge point of a roofline | roofline-bottleneck-analysis
  - HBM, the stacked memory beside an AI chip | memory-systems-for-ai
reviewed: 2026-11-30
sources:
  - Ansel et al., PyTorch 2, faster machine learning through dynamic Python bytecode transformation and graph compilation (ASPLOS 2024) | https://docs.pytorch.org/assets/pytorch2-2.pdf
  - PyTorch documentation, torch.compile (version 2.15) | https://docs.pytorch.org/docs/2.15/generated/torch.compile.html
  - PyTorch documentation, Common graph breaks (version 2.14) | https://docs.pytorch.org/docs/2.14/user_guide/torch_compiler/compile/programming_model.common_graph_breaks.html
  - PyTorch documentation, torch.profiler (version 2.15) | https://docs.pytorch.org/docs/2.15/profiler.html
  - OpenXLA, XLA architecture | https://openxla.org/xla/architecture
  - OpenXLA, StableHLO | https://openxla.org/stablehlo
  - OpenXLA, XLA shapes and layout | https://openxla.org/xla/shapes
  - Lattner et al., MLIR, a compiler infrastructure for the end of Moore's law (2020) | https://arxiv.org/abs/2002.11054
  - MLIR documentation, the Linalg dialect | https://mlir.llvm.org/docs/Dialects/Linalg/
  - Chen et al., TVM, an automated end-to-end optimizing compiler for deep learning (OSDI 2018) | https://arxiv.org/abs/1802.04799
  - Tillet, Kung, Cox, Triton, an intermediate language and compiler for tiled neural network computations (MAPL 2019) | https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf
  - Triton tutorial, fused softmax | https://triton-lang.org/main/getting-started/tutorials/02-fused-softmax.html
  - Triton tutorial, matrix multiplication | https://triton-lang.org/main/getting-started/tutorials/03-matrix-multiplication.html
  - NVIDIA CUTLASS repository README | https://github.com/NVIDIA/cutlass
  - NVIDIA cuBLAS documentation | https://docs.nvidia.com/cuda/cublas/index.html
  - NVIDIA cuDNN documentation | https://docs.nvidia.com/deeplearning/cudnn/latest/
  - NVIDIA CUDA programming guide, asynchronous execution | https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/asynchronous-execution.html
  - NVIDIA CUDA programming guide, CUDA graphs | https://docs.nvidia.com/cuda/cuda-programming-guide/04-special-topics/cuda-graphs.html
  - NVIDIA Hopper tuning guide (registers and shared memory per SM) | https://docs.nvidia.com/cuda/hopper-tuning-guide/index.html
  - NVIDIA H100 Tensor Core GPU datasheet (July 2023; copy hosted by a reseller) | https://openzeka.com/wp-content/uploads/2023/12/h100-datasheet-1.pdf
  - ONNX documentation, concepts | https://onnx.ai/onnx/intro/concepts.html
  - Dao et al., FlashAttention, fast and memory-efficient exact attention with IO-awareness (2022) | https://arxiv.org/abs/2205.14135
  - Jouppi et al., In-datacenter performance analysis of a tensor processing unit (ISCA 2017) | https://arxiv.org/abs/1704.04760
---

## Why this matters

A chip's peak speed is reachable only through software. The compiler decides whether data stays on chip, how many kernels launch and how each one is cut up. A new AI chip without a compiler runs almost nothing, however fast its silicon.

## What you will be able to do

- Name each layer from a PyTorch line down to the chip, and a tool at each.
- Count the bytes that fusion and tiling save, and say when that matters.
- Explain why a new chip needs a compiler before anyone can use it.

## From one line of PyTorch to the chip

A line of PyTorch passes through about nine layers before the chip runs it. The **compiler** layers turn tensor operations into **kernels**, the functions the chip runs; the lower layers launch them.

```figure
id: compiler-stack-layers
kind: interactive
what: A vertical stack of nine layers grouped by colour into framework, compiler, kernels, runtime and hardware - model code, graph capture, graph optimisation, loop and tile code, kernels and libraries, machine code, runtime, driver, chip. A pill reading y = gelu(x @ W + b) rides beside the selected layer. Clicking a layer, or sending the op down, shows what the op looks like at that layer, the real tools that work there (torch.compile, TorchDynamo, XLA, MLIR Linalg, Triton, cuBLAS, cuDNN, CUDA graphs) and what that layer decides.
teaches: The same computation exists in many forms, and each layer makes decisions that the layer above cannot see.
```

<details class="more"><summary>More detail: what each layer holds, and the tools there</summary>

| Layer | What it holds | Examples |
|---|---|---|
| Framework program | Python code that calls tensor operators | PyTorch, JAX |
| Graph capture | A graph of tensor operators, extracted from the program | TorchDynamo produces an FX graph (PyTorch 2 paper, 2024); `jax.jit` traces to a jaxpr |
| Graph IR | A whole-program operator graph with shapes and types | FX graph; StableHLO and HLO (OpenXLA); ONNX as an interchange format |
| Graph optimisation | Fusion, constant folding, layout choice, memory planning, decomposition | XLA's passes; AOTAutograd and TorchInductor in PyTorch |
| Loop or tile IR | Loop nests over tensors, with tile sizes and memory spaces | TorchInductor's loop-level IR; MLIR dialects such as Linalg; TVM's schedules |
| Kernel code | Code for one fused kernel | Triton (GPUs), C++/OpenMP (CPUs), CUDA C++, LLVM-based code generation |
| Libraries | Pre-built kernels for common operators | cuBLAS, cuDNN, CUTLASS |
| Runtime | Launching, ordering and synchronising work | CUDA streams, events and graphs |
| Driver and hardware | The command interface and instruction set | Chip-specific |

**XLA** (Accelerated Linear Algebra) "takes model graphs from ML frameworks defined in StableHLO", runs target-independent passes (common subexpression elimination, fusion, buffer analysis), then a backend's own fusions and library calls, and uses LLVM to emit native code for CPUs and GPUs (OpenXLA architecture page). **StableHLO** is "an operation set for high-level operations (HLO) in machine learning (ML) models" and "a portability layer between different ML frameworks and ML compilers".

**MLIR** (Multi-Level Intermediate Representation; Lattner et al., 2020) is not one IR but a toolkit for defining many, called **dialects**. Its Linalg dialect has named ops such as `linalg.matmul` and a general `linalg.generic`, built so that tiling and tiled producer-consumer fusion can be applied to them. **ONNX** "aims at providing a common language any machine learning framework can use to describe its models"; its main role is exchange and deployment. **TVM** (Chen et al., 2018) compiles a model graph for many kinds of hardware with a learned cost model.

**Libraries:** cuBLAS is "an implementation of BLAS (Basic Linear Algebra Subprograms) on top of the NVIDIA CUDA runtime"; cuDNN "provides optimized operations for training and inference on NVIDIA GPUs"; CUTLASS is an open-source "collection of abstractions for implementing high-performance matrix-matrix multiplication (GEMM)". **CUDA** is NVIDIA's GPU programming platform.

**Kernel languages:** Triton is "centered around the concept of tile, i.e., statically shaped multi-dimensional sub-arrays" (Tillet et al., 2019), and TorchInductor "translates PyTorch programs into OpenAI's Triton for GPUs and C++/OpenMP for CPUs" (PyTorch 2 paper). On NVIDIA GPUs the kernel becomes **PTX**, a virtual instruction set the driver translates to the GPU's own instructions.

</details>

## Graph capture: see many operations at once

In **eager** mode PyTorch runs each line as it comes, so nothing merges. `torch.compile` first captures the lines into a **graph**. A line it cannot follow, such as `print`, causes a **graph break**: the graph is cut.

```figure
id: graph-capture-breaks
kind: interactive
what: A six-line MLP block in Python (x @ W1, + b1, GELU, @ W2, + b2, residual + x) beside the graphs and kernels it becomes. Clicking the slot between two lines inserts or removes a print(h) line, which cuts the graph there. A switch turns compilation off (eager). Readouts count graphs, kernels and tensors that pass through memory between kernels.
teaches: Graph capture lets the compiler fuse neighbouring operations, and a graph break can split a fused kernel and add a trip to memory.
```

<details class="more"><summary>More detail: TorchDynamo, guards, the options of torch.compile, and JAX</summary>

**TorchDynamo** hooks Python's frame evaluation and rewrites bytecode "to extract sequences of PyTorch operations into an FX graph" (PyTorch 2 paper). At a graph break the graph so far is compiled, the unsupported code runs in ordinary Python, and a new graph starts after it. The PyTorch documentation lists the common causes: data-dependent control flow (an `if` on a tensor's value), direct data access such as `.item()`, and printing or logging. Dynamo also installs **guards**, checks on shapes, types and global state that must hold for a compiled graph to be reused; when one fails, the code recompiles. AOTAutograd then builds the forward and backward graphs, and TorchInductor, the default backend, generates the kernels.

Documented defaults in PyTorch 2.15 (read on its documentation page, not run on a GPU here):

- `fullgraph=False`: the compiler finds compilable regions and tolerates breaks. `fullgraph=True` raises an error at a break.
- `dynamic=None`: it detects changing shapes and recompiles a more dynamic kernel. `dynamic=False` always specialises.
- `backend="inductor"` is the default.
- `mode="reduce-overhead"` "reduces the overhead of python with CUDA graphs, useful for small batches"; `mode="max-autotune"` "leverages Triton or template based matrix multiplications on supported devices".

```python
import torch

model = torch.nn.Sequential(
    torch.nn.Linear(4096, 16384),
    torch.nn.GELU(),
    torch.nn.Linear(16384, 4096),
)
compiled = torch.compile(model, fullgraph=True)  # raises an error at any graph break
x = torch.randn(8, 4096)
y = compiled(x)  # the first call compiles; later calls with the same shapes reuse the code
```

The documentation's fix for a data-dependent `if` is `torch.cond`, which keeps both branches inside the graph.

**JAX** takes a stricter route. `jax.jit` traces a pure function with abstract values into a **jaxpr** and lowers it to StableHLO for XLA. There is no bytecode hooking, and control flow that depends on values must use JAX's own control-flow operators. The trade is a stricter programming model for a predictable whole-program graph.

</details>

## Fusion: fewer trips to memory

Unfused, each operation writes its result to **HBM** (high-bandwidth memory, beside the chip) and the next reads it back. **Fusion** merges operations into one kernel, so the tensor in between stays on chip.

```figure
id: fusion-traffic
kind: interactive
what: A chain of three operations above a strip labelled HBM, with an arrow for every tensor read or written and its size. The joints between operations are clicked to fuse or split them. Two examples - matmul, bias add and GELU on 8,192 × 8,192 bf16 tensors (939.5 MB unfused, 402.7 MB fused, 537 MB saved), and one head of attention with 4,096 tokens (138.4 MB unfused, 4.19 MB fully fused, as in FlashAttention). Readouts give the bytes, the kernels and the time at the H100's 3.35 TB/s.
teaches: Fusion removes write-then-read round trips through memory, and its value is the bytes saved divided by memory bandwidth.
```

<details class="more"><summary>More detail: the numbers, and FlashAttention</summary>

**Matmul, bias, GELU.** An 8,192 × 8,192 tensor in bf16 (2 bytes per value) is 67.1 million values, **134.2 MB**. The multiply reads x and W (268.4 MB) and writes y. Unfused, the bias add reads y and writes y2, and the GELU reads y2 and writes y3: 5 transfers of 134.2 MB, 671 MB, plus the inputs. Fused into the multiply's last step (its **epilogue**), y3 is written once. Saving: 4 × 134.2 = **537 MB**, 160 µs at {{num:h100.memBandwidth}}. The multiply itself is 2 × 8,192³ = 1,100 GFLOP, 1,111 µs even at the dense peak of {{num:h100.fp16TensorDense}}, so here fusion saves about a tenth. For chains of elementwise operations with no multiply, it saves most of the time: the Triton fused-softmax tutorial counts a plain PyTorch softmax over an M × N input as reading 5MN + 2M values and writing 3MN + 2M, against MN each way for a fused kernel, a theoretical speed-up of about 4×.

**Attention.** For one head with N = 4,096 tokens and head size d = 128 in fp16, S = QKᵀ and P = softmax(S) are N × N: 16.8 million values, 33.6 MB each. Unfused, S is written and read, then P is written and read: 134 MB, plus Q, K, V and O at 1.05 MB each, **138.4 MB**, 41 µs at 3.35 TB/s. The arithmetic is 4·N²·d = 8.6 GFLOP, 8.7 µs at peak, so the unfused chain is memory-bound. Fusing all three leaves only Q, K, V and O: **4.2 MB**, 33 times less.

Softmax needs a whole row of S before it can divide, which is what normally stops this fusion. **FlashAttention** (Dao et al., 2022) splits Q, K and V into blocks that fit in on-chip SRAM and computes the softmax incrementally across blocks, so S never reaches HBM. It keeps only the softmax statistics for the backward pass and recomputes attention there: more arithmetic, far less traffic. The paper proves Θ(N²d²M⁻¹) HBM accesses, with M the SRAM size, against Θ(Nd + N²) for standard attention, and reports up to 7.6× faster attention on GPT-2. It works only because the chip offers enough fast on-chip memory under program control: a bigger scratchpad means bigger blocks and fewer passes.

</details>

## Lowering, one step at a time

A compiler rewrites the graph through several **intermediate representations (IRs)**, each closer to the hardware. Step through real JAX output for relu(x @ w + b) and watch it become two kernels.

```figure
id: hlo-reading-annotated
kind: animation
what: The function relu(x @ w + b) drawn as a column of operation boxes, stepped through four forms captured from JAX 0.12.1 on a CPU - Python, jaxpr, StableHLO and optimised HLO. In the last step the boxes are framed by two fusions (kCustom around the dot, kLoop around broadcast, add and maximum), with the 128 × 512 float32 intermediate (262 kB) marked as the one tensor that crosses memory. Clicking a box shows its exact line of IR.
teaches: How to find the kernels in an HLO dump, and how to see which operators were fused and which tensor still travels through memory.
```

<details class="more"><summary>More detail: the full listings, and how to read an HLO dump</summary>

Produced by JAX 0.12.1 on a CPU (Apple silicon, Python 3.12) for `f(x, w, b) = jax.nn.relu(x @ w + b)` with x 128 × 256, w 256 × 512, b 512, all float32. These were captured when the chapter was first written; they could not be re-run for this revision.

The traced **jaxpr** (the ReLU, printed as a nested call, is abbreviated):

```
{ lambda ; a:f32[128,256] b:f32[256,512] c:f32[512]. let
    d:f32[128,512] = dot_general[dimension_numbers=(([1], [0]), ([], []))] a b
    e:f32[1,512] = broadcast_in_dim[broadcast_dimensions=(1,)] c
    f:f32[128,512] = add d e
    g:f32[128,512] = (relu: max f 0.0)
  in (g,) }
```

The **StableHLO** from `jax.jit(f).lower(x, w, b).as_text()`:

```
func.func public @main(%arg0: tensor<128x256xf32>, %arg1: tensor<256x512xf32>, %arg2: tensor<512xf32>) -> tensor<128x512xf32> {
  %0 = stablehlo.dot_general %arg0, %arg1, contracting_dims = [1] x [0], precision = [DEFAULT, DEFAULT] : (tensor<128x256xf32>, tensor<256x512xf32>) -> tensor<128x512xf32>
  %1 = stablehlo.broadcast_in_dim %arg2, dims = [1] : (tensor<512xf32>) -> tensor<1x512xf32>
  %2 = stablehlo.broadcast_in_dim %1, dims = [0, 1] : (tensor<1x512xf32>) -> tensor<128x512xf32>
  %3 = stablehlo.add %0, %2 : tensor<128x512xf32>
  %4 = call @relu(%3) : (tensor<128x512xf32>) -> tensor<128x512xf32>
  return %4 : tensor<128x512xf32>
}
```

The optimised **HLO** from `jax.jit(f).lower(x, w, b).compile().as_text()`, metadata removed:

```
%fused_computation (param_0: f32[128,256], param_1: f32[256,512]) -> f32[128,512] {
  %param_0 = f32[128,256]{1,0} parameter(0)
  %param_1 = f32[256,512]{1,0} parameter(1)
  ROOT %dot_general.0 = f32[128,512]{1,0} dot(%param_0, %param_1), lhs_contracting_dims={1}, rhs_contracting_dims={0}
}
%fused_computation.1 (param_0.2: f32[128,512], param_1.4: f32[512]) -> f32[128,512] {
  %param_0.2 = f32[128,512]{1,0} parameter(0)
  %param_1.4 = f32[512]{0} parameter(1)
  %add.1 = f32[128,512]{1,0} broadcast(%param_1.4), dimensions={1}
  %add.0 = f32[128,512]{1,0} add(%param_0.2, %add.1)
  %constant.2 = f32[] constant(0)
  %max.5 = f32[128,512]{1,0} broadcast(%constant.2), dimensions={}
  ROOT %max.4 = f32[128,512]{1,0} maximum(%add.0, %max.5)
}
ENTRY %main.2 (x.1: f32[128,256], w.1: f32[256,512], b.1: f32[512]) -> f32[128,512] {
  %x.1 = f32[128,256]{1,0} parameter(0)
  %w.1 = f32[256,512]{1,0} parameter(1)
  %b.1 = f32[512]{0} parameter(2)
  %ynn_fusion = f32[128,512]{1,0} fusion(%x.1, %w.1), kind=kCustom, calls=%fused_computation
  ROOT %broadcast_maximum_fusion = f32[128,512]{1,0} fusion(%ynn_fusion, %b.1), kind=kLoop, calls=%fused_computation.1
}
```

How to read it:

1. **Start at `ENTRY`,** the program's entry: three parameters, one result.
2. **Read the shapes.** `f32[128,256]{1,0}` is element type, extents and layout. The braces list dimensions from most minor to most major (XLA shapes documentation), so `{1,0}` is row-major.
3. **Find the `fusion` instructions.** Each is one kernel on this backend. The first wraps only the `dot` (`kind=kCustom`, implemented by the CPU backend itself). The second (`kind=kLoop`) holds the broadcast, the add and the `maximum` (ReLU) in one loop.
4. **Check what crosses memory.** The bias add and ReLU no longer store anything in between, but the multiply's 128 × 512 result (65,536 values, 262 kB) is written and read once. The XLA architecture page says GPU backends can add their own fusions and call optimised libraries, so a GPU may differ. Always read the optimised HLO for your target and version.

</details>

## Tiling: fit the work to on-chip memory

A matrix multiply is cut into **tiles** that sit on chip. A bigger tile reuses each loaded number more, so less traffic, but needs more on-chip memory. Choosing tiles is the compiler's central job on an accelerator.

```figure
id: tiled-matmul-loop-nest
kind: interactive
what: A 4,096 × 4,096 × 4,096 fp16 matrix multiply drawn as A on the left, B on top and C below right. One output tile of C is shaded, with the row panel of A and column panel of B it needs. Dragging the tile's corner sets its side from 16 to 1,024. Two bars compare the tile's FLOP per byte with the H100 ridge point (about 295) and its fp32 accumulator size with one SM's 256 KB register file.
teaches: An output tile is a unit of reuse: doubling its side halves the memory traffic, but it must fit in on-chip memory, so no tile on its own reaches the ridge point.
```

<details class="more"><summary>More detail: the formula, measured counts, the code, and autotuning</summary>

For C = A × B with A of M × K, B of K × N and output tiles of Tm × Tn held on chip, each A element is loaded N/Tn times and each B element M/Tm times. This plain Python and NumPy version counts the elements it moves:

```python
import numpy as np

def tiled_matmul(A, B, Tm, Tn, Tk):
    M, K = A.shape
    _, N = B.shape
    C = np.zeros((M, N), dtype=np.float32)
    loads = 0                       # elements moved from memory into tile buffers
    for i in range(0, M, Tm):
        for j in range(0, N, Tn):
            acc = np.zeros((Tm, Tn), dtype=np.float32)   # stays on chip
            for k in range(0, K, Tk):
                a = A[i:i+Tm, k:k+Tk]                    # load an A tile
                b = B[k:k+Tk, j:j+Tn]                    # load a B tile
                loads += a.size + b.size
                acc += a @ b
            C[i:i+Tm, j:j+Tn] = acc                      # one store per output tile
    return C, loads
```

Run on 256 × 256 × 256 fp32 matrices with Tk = 32 (results checked against `A @ B`):

| Tile Tm = Tn | Elements loaded | Loads + stores in bytes (fp32) | FLOP per byte |
|---|---|---|---|
| 16 | 2,097,152 | 8,650,752 | 3.9 |
| 32 | 1,048,576 | 4,456,448 | 7.5 |
| 64 | 524,288 | 2,359,296 | 14.2 |
| 128 | 262,144 | 1,310,720 | 25.6 |

For the 4,096³ fp16 multiply (137.4 GFLOP): tile 64 moves 4.33 GB (31.8 FLOP per byte), 128 moves 2.18 GB (63), 128 × 256 moves 1.64 GB (84), 256 moves 1.11 GB (124). Reading A and B once and writing C is 100.7 MB (1,365 FLOP per byte). The H100's ridge point is {{num:h100.fp16TensorDense}} ÷ {{num:h100.memBandwidth}} ≈ 295 FLOP per byte, which a square tile reaches only at about 640 on a side: 1.6 MB of fp32 accumulators. One H100 SM has 64K 32-bit registers (256 KB) and up to 228 KB of shared memory (Hopper tuning guide), so real kernels also rely on reuse in the L2 cache.

**Autotuning.** With Tm and Tn from {32, 64, 128, 256}, Tk from {16, 32, 64}, 2, 4 or 8 warps and 2 to 5 pipeline stages, one shape has 4 × 4 × 3 × 3 × 4 = 576 configurations, and the best depends on shape, precision and chip. TVM searches with a learned cost model; the Triton matrix-multiplication tutorial autotunes block sizes and orders programs for L2 reuse; `mode="max-autotune"` makes `torch.compile` choose among Triton and template matrix multiplications. TVM's paper also separates what to compute from the **schedule**: loop transformations that do not change the result.

</details>

## The runtime launches the kernels

The CPU queues each kernel through the **runtime**, and the GPU runs them in order. Long kernels hide the launch cost; short ones leave the GPU waiting. A **CUDA graph** launches the whole sequence at once.

```figure
id: profiler-timeline
kind: interactive
what: A profiler-style timeline with a CPU lane of launch markers above a GPU lane of kernel bars (norm, up-projection, GELU, down-projection, residual add) for one MLP block of a batch-1 decode step. The end of the first launch marker is dragged to set the launch cost (1 to 20 µs; 5 µs to start). Buttons switch between a big block (hidden size 8,192, 160 µs matrix-vector kernels) and a small one (1,024, every kernel at an assumed 3 µs floor), and between one-by-one launches and one CUDA graph. Idle GPU time is shaded red and counted.
teaches: Launches are asynchronous, so they only cost time when kernels are shorter than a launch; CUDA graphs and fusion remove that cost.
```

<details class="more"><summary>More detail: streams, CUDA graphs, and reading a profiler table</summary>

CUDA's documentation describes kernel launches as asynchronous (the call "returns immediately"), **streams** as in-order queues, **events** as markers that create dependencies between streams or with the CPU, and **CUDA graphs** as "a series of operations such as kernel launches, data movement, etc., connected by dependencies", defined once and launched many times, with launch costs reduced "because much of the setup is done in advance".

The drawing's numbers are built from the roofline, not measured. Hidden size h = 8,192 and inner size 4h: each projection's weights are 8,192 × 32,768 × 2 B = 537 MB, 160 µs at 3.35 TB/s. A matrix-vector product does 1 FLOP per byte, far below the ridge point, so its time is bytes over bandwidth. The 5 µs launch and 3 µs minimum kernel are assumptions. As another illustration, a decode step of 80 layers with 12 short kernels each would make 960 launches, 4.8 ms of launch time at 5 µs.

**Reading a `torch.profiler` table** (it records CPU and CUDA activity and exports Chrome-format traces): sort by device time; for the top kernels compute bytes and FLOP and place them on the roofline; compare achieved bandwidth with the peak (a 250 µs kernel moving 537 MB reaches 2.1 TB/s, 64 % of 3.35 TB/s); then look for gaps and many tiny kernels on the timeline.

</details>

## A new chip needs a compiler first

Users bring PyTorch models, not kernels. With only hand-written matrix-multiply kernels, a new chip runs part of a model and the rest falls back to the host CPU. A compiler backend covers every operation.

```figure
id: new-chip-software-coverage
kind: interactive
what: A transformer block as a row of eleven operation tiles (layer norm, QKV matmul, rotary embedding, attention, output matmul, residual add, layer norm, MLP up matmul, GELU, MLP down matmul, residual add) above a new chip and its host CPU. Three software pieces are clicked on or off - driver and runtime, matmul library, compiler backend. Tiles that run on the chip turn green; the rest drop to the host, with a copy arrow each time the work crosses between chip and host. Readouts count operations on the chip and copies.
teaches: Without a driver nothing runs, a kernel library covers only the operations someone hand-wrote, and only a compiler covers whole models.
```

<details class="more"><summary>More detail: what a chip must expose to be compilable</summary>

A chip is compilable when the compiler can predict its behaviour and name its resources:

- **Software-managed memory** (scratchpads, or caches with controllable tiles) and asynchronous copy engines, so the compiler can schedule data movement. The first TPU's on-chip memory is software-managed.
- **Few, large primitives** (a tile matrix-multiply instruction, fixed-length vector units) with documented latency and throughput.
- **Predictable timing,** so communication and compute can overlap by plan. The TPU paper cites a "deterministic execution model" as a better match for response-time limits.
- **A documented interface** (instruction set or command queue), a way to express changing shapes, and tools: debugger, profiler, simulator.
- **Framework compatibility.** The TPU paper credits TensorFlow for making it "easy to port them to the TPU at high-performance rather than them having to be rewritten".

The cost of hand-writing and tuning kernels grows with the number of operators and models; the hardware's peak does not help until code reaches it. A chip needs a library path for the heaviest operators and a compiler path for everything else.

</details>

## Common mistakes

- **Expecting one graph.** Nothing fuses across a graph break; `fullgraph=True` finds them.
- **Timing the first call.** It includes compiling.
- **Fusing without counting bytes.** A big matrix multiply gains little; chains of small elementwise operations gain most.
- **Picking the biggest tile.** It must fit on chip.
- **Blaming the GPU for gaps.** Short kernels wait on launches.
- **Judging a chip by its peak.** An operation with no kernel runs on the host.

## Check yourself

<details><summary>1. A 4,096 × 11,008 bf16 tensor goes through scale, add and SiLU as three separate elementwise kernels. Roughly how many bytes move unfused, and fused into one kernel?</summary>

The tensor is 4,096 × 11,008 = 45.1 million values, 90.2 MB. Each unfused kernel reads one tensor and writes one (ignoring the add's second operand): 3 × 2 × 90.2 = 541 MB. Fused, it is read once and written once: 180 MB, three times less. At 3.35 TB/s that is about 161 µs against 54 µs.
</details>

<details><summary>2. Why does a bigger tile cut memory traffic, and what stops you making it as big as you like?</summary>

Every number loaded into a tile is reused across the whole tile, so doubling the tile side halves how often each input is loaded from memory. The tile, and its accumulators, must fit in on-chip memory (registers and shared memory), which is small: a 256 × 256 fp32 accumulator alone fills an H100 SM's 256 KB register file.
</details>

<details><summary>3. A profiler timeline shows 3 µs kernels with 2 µs of idle GPU between them. Is the GPU too slow? What would you try?</summary>

No: the GPU is waiting for the CPU to launch the next kernel, because each kernel is shorter than a launch. Fuse the small kernels so there are fewer, longer ones, or record the sequence as a CUDA graph (in PyTorch, `mode="reduce-overhead"`) so it is launched once.
</details>

<details><summary>4. A start-up's new chip has a fast driver and a superb matrix-multiply library, and no compiler. Why do customers still find it slow on their models?</summary>

Their models also contain norms, activations, attention and new operations. With no kernel for those, they run on the host CPU, and the activations are copied to the host and back around each one. Only a compiler backend can generate kernels for every operation in the graph.
</details>

<details><summary>Challenge (uses More detail): 5. A graph break sits in the middle of a transformer block. What is lost, and how do you find the break?</summary>

Fusion, layout and memory planning cannot cross it, so the tensor at the cut goes to memory and back, and Python runs in between. `torch.compile(..., fullgraph=True)` raises an error at the break instead of silently splitting the graph. The usual fix is to remove the unsupported construct (a `print`, an `.item()`, an `if` on a tensor's value), move it outside the compiled region, or use `torch.cond`.
</details>

<details><summary>Challenge (uses More detail): 6. For 4,096-token attention with d = 128 in fp16, is the unfused kernel chain compute- or memory-bound on an H100, and what does full fusion change?</summary>

Unfused it moves 138.4 MB: 41 µs at 3.35 TB/s, against 8.6 GFLOP of arithmetic, 8.7 µs at the 989.5 TFLOPS dense peak. Memory-bound by almost 5×. Fully fused (FlashAttention) it moves 4.2 MB, 1.3 µs, so the arithmetic becomes the limit.
</details>

<details><summary>Challenge (uses More detail): 7. In the optimised HLO, why is the matrix multiply a separate fusion from the bias and ReLU, and what might a GPU backend do instead?</summary>

On this CPU backend the `dot` became a `kCustom` fusion and the bias and ReLU an elementwise `kLoop` fusion, so the 262 kB result crosses memory between them. A GPU backend can add its own fusions and call a matrix-multiply library, possibly with the bias and activation fused into its epilogue. Only the optimised HLO of that version tells you.
</details>

## Go deeper

**Try it.** Install JAX (a CPU is enough), print `jax.make_jaxpr(f)(...)`, `jax.jit(f).lower(...).as_text()` and `.compile().as_text()` for a small function, then add a softmax and see what fuses.

**Write a kernel.** Work through the Triton fused-softmax and matrix-multiplication tutorials; with a GPU, compare against cuBLAS in the profiler.

**Read.** The PyTorch 2 paper (Ansel et al., 2024), the MLIR paper (Lattner et al., 2020), the TVM paper (Chen et al., 2018), the Triton paper (Tillet, Kung and Cox, 2019) and FlashAttention (Dao et al., 2022).

**Next:** case studies of real AI chips and their software stacks.
