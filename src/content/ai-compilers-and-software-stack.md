---
title: "The software stack: from PyTorch to kernels"
summary: How a model written in PyTorch or JAX becomes graph IR, fused and tiled kernels and runtime calls, why tiling and fusion are the central compiler problem, and what an accelerator must expose to be programmable.
level: advanced
minutes: 60
prerequisites: [ai-workloads-on-hardware, gpu-architecture, roofline-bottleneck-analysis]
reviewed: 2026-11-27
sources:
  - Ansel et al., PyTorch 2, faster machine learning through dynamic Python bytecode transformation and graph compilation (ASPLOS 2024) | https://docs.pytorch.org/assets/pytorch2-2.pdf
  - PyTorch documentation, torch.compile (version 2.15) | https://docs.pytorch.org/docs/2.15/generated/torch.compile.html
  - PyTorch documentation, torch.profiler (version 2.15) | https://docs.pytorch.org/docs/2.15/profiler.html
  - OpenXLA, XLA architecture | https://openxla.org/xla/architecture
  - OpenXLA, StableHLO | https://openxla.org/stablehlo
  - OpenXLA, XLA shapes and layout | https://openxla.org/xla/shapes
  - Lattner et al., MLIR, a compiler infrastructure for the end of Moore's law (2020) | https://arxiv.org/abs/2002.11054
  - MLIR documentation, the Linalg dialect | https://mlir.llvm.org/docs/Dialects/Linalg/
  - Chen et al., TVM, an automated end-to-end optimizing compiler for deep learning (OSDI 2018) | https://arxiv.org/abs/1802.04799
  - Tillet, Kung, Cox, Triton, an intermediate language and compiler for tiled neural network computations (MAPL 2019) | https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf
  - Triton tutorial, matrix multiplication | https://triton-lang.org/main/getting-started/tutorials/03-matrix-multiplication.html
  - NVIDIA CUTLASS repository README | https://github.com/NVIDIA/cutlass
  - NVIDIA cuBLAS documentation | https://docs.nvidia.com/cuda/cublas/index.html
  - NVIDIA CUDA programming guide, asynchronous execution | https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/asynchronous-execution.html
  - NVIDIA CUDA programming guide, CUDA graphs | https://docs.nvidia.com/cuda/cuda-programming-guide/04-special-topics/cuda-graphs.html
  - ONNX documentation, concepts | https://onnx.ai/onnx/intro/concepts.html
  - Dao et al., FlashAttention, fast and memory-efficient exact attention with IO-awareness (2022) | https://arxiv.org/abs/2205.14135
  - Jouppi et al., In-datacenter performance analysis of a tensor processing unit (ISCA 2017) | https://arxiv.org/abs/1704.04760
---

## Why this matters

An accelerator's peak numbers are available only to software that can reach them. A matrix engine with 1,000 TFLOPS of peak is worth 100 TFLOPS if the compiler leaves operands in slow memory, launches many small kernels, or cannot tile for the on-chip memory. The compiler and runtime decide what fraction of peak users see, and the history of AI hardware has several chips whose silicon was competitive and whose software was not.

For a chip designer the software stack is the chip's user. The compiler is the main consumer of the instruction set, the memory hierarchy and the command interface, so decisions such as whether on-chip memory is a cache or a scratchpad, whether a tile matrix-multiply is one instruction, or whether timing is deterministic show up as compiler complexity or compiler simplicity. This chapter shows the pipeline from a PyTorch or JAX program to kernels, derives why tiling and fusion matter with computed numbers, and lists what a chip must expose to be compilable. It uses real tool output captured for this chapter, and says which tool behaviours were checked and how.

## What you will be able to do

- Name each layer from Python code to the hardware command stream, the representation each layer works on, and the tool that implements it today.
- Explain eager execution, graph capture, guards and graph breaks, and what `torch.compile` and `jax.jit` do differently.
- Compute the memory-traffic saving of operator fusion and of tiling, and place the result on a roofline.
- Read a small piece of StableHLO or optimised HLO, and say which operations were fused.
- Read a profiler table and a kernel timeline, and tell launch-bound from bandwidth-bound from compute-bound.
- Explain FlashAttention as a compiler-shaped, hardware-aware algorithm, and list what an accelerator must provide to be programmable.

## Core ideas

### The stack, layer by layer

A model passes through representations, each lower and closer to hardware. The table lists them with the tools whose existence and role were checked against their own documentation or papers (see the verification list at the end).

| Layer | What it holds | Examples (verified) |
|---|---|---|
| Framework program | Python code that calls tensor operators | PyTorch, JAX |
| Graph capture | A graph of tensor operators, extracted from the program | TorchDynamo produces an FX graph (PyTorch 2 paper, 2024); `jax.jit` traces to a jaxpr |
| Graph IR | A whole-program operator graph with shapes and types | FX graph; StableHLO and HLO (OpenXLA); ONNX as an interchange format |
| Graph optimisation | Fusion, constant folding, layout choice, memory planning, decomposition | XLA's passes (CSE, fusion, buffer analysis); AOTAutograd in PyTorch |
| Loop or tile IR | Loop nests over tensors, with tile sizes and memory spaces | TorchInductor's loop-level IR; MLIR dialects such as Linalg; TVM's tensor expressions and schedules |
| Kernel code | Code for one fused kernel | Triton (to GPUs), C++/OpenMP (to CPUs), CUDA C++, LLVM-based code generation |
| Libraries | Pre-built kernels for common operators | cuBLAS (BLAS on the CUDA runtime), cuDNN, CUTLASS (GEMM building blocks) |
| Runtime | Launching, ordering and synchronising work | CUDA streams, events and graphs |
| Driver and hardware | The command interface and ISA | Chip-specific |

```figure
id: compiler-stack-layers
kind: diagram
what: A vertical stack of nine boxes from top to bottom - Python model code, graph capture (Dynamo, jax.jit tracing), graph IR (FX, jaxpr, StableHLO), graph optimisation (fusion, layout, memory planning), loop or tile IR (Inductor IR, MLIR Linalg, TVM schedule), kernel code (Triton, CUDA C++, library call), runtime (streams, CUDA graphs), driver and command queue, hardware. Each box shows the data structure it holds and, on the right, the question that layer answers (what to compute, what to fuse, how to tile, how to launch). A side arrow shows information being lost going down and performance being gained.
teaches: The same computation exists in many forms, and each layer makes decisions that the layer above cannot see.
```

### Eager execution and graph capture

In **eager** mode the framework runs each operator as the Python line executes: one call, one kernel launch, one result tensor in memory. It is easy to debug, and it prevents optimisations across operators, because the framework sees one operator at a time. The PyTorch 2 paper states it directly: fusion and scheduling "cross operator boundaries" and so need a graph.

**Graph capture** extracts a graph of operators from the program. PyTorch 2's TorchDynamo is a Python-level JIT compiler that hooks the CPython frame evaluation API and rewrites bytecode "to extract sequences of PyTorch operations into an FX graph". Where the analysis meets something it cannot trace, it emits a **graph break**: the graph is cut, the unsupported code runs in ordinary Python, and a new graph begins after it. Dynamo also installs **guards**, checks on the program's properties (tensor shapes and types, global state) that must hold for a compiled graph to be reused; when a guard fails the code recompiles. The graph then goes through AOTAutograd, which builds the forward and backward graphs, and TorchInductor, the default backend, which "translates PyTorch programs into OpenAI's Triton for GPUs and C++/OpenMP for CPUs", using a define-by-run loop-level IR.

These are the documented behaviours of `torch.compile` in PyTorch 2.15 (checked on its documentation page, not by running it on a GPU in this environment):

- `fullgraph=False` is the default: the compiler looks for compilable regions and tolerates graph breaks. `fullgraph=True` raises an error on a break.
- `dynamic=None` is the default: the compiler detects changing shapes and switches to a more dynamic kernel after a recompile. `dynamic=False` always specialises to the shapes it sees.
- The default backend is `inductor`.
- `mode="reduce-overhead"` uses CUDA graphs to cut Python overhead, which helps small batches, and "is not guaranteed to apply"; `mode="max-autotune"` uses Triton or template-based matrix multiplications and, on GPU, enables CUDA graphs.

JAX takes a different route. `jax.jit` traces a pure function with abstract values into a jaxpr and lowers it to StableHLO, which XLA compiles. There is no bytecode hooking, and Python control flow that depends on values must be expressed with JAX's own control-flow operators. The trade is a stricter programming model for a more predictable whole-program graph.

### Graph-level optimisation

**Operator fusion** merges operators into one kernel so that intermediate tensors stay in registers or on-chip memory and never visit DRAM. The OpenXLA architecture page lists fusion, common subexpression elimination and buffer analysis among XLA's target-independent passes, and notes that a backend can add target-specific fusions.

The saving is computable. Take the output of a matrix multiplication, a tensor Y of 8,192 × 8,192 BF16 values (2 bytes), which is 67.1 million elements and **134.2 MB**, followed by a bias add and a GELU. Unfused, the multiplication writes Y (1 transfer of 134.2 MB), the bias add reads Y and writes Y2 (2), and the GELU reads Y2 and writes Y3 (2): 5 transfers, **671 MB**. Fused into the matrix multiply's epilogue, the final tensor is written once: **134 MB**. The saving is 4 × 134.2 = 537 MB. At an assumed 3,000 GB/s of HBM bandwidth that is 179 µs. The multiplication itself, with K = 8,192, does 2 × 8,192³ = 1,100 GFLOP, which at 50 % of an assumed 1,000 TFLOPS takes 2,199 µs, so here the fusion saves 8 % of the layer time. For elementwise chains with no matrix multiply, the saving is the whole cost: three chained elementwise operators move 6 tensors unfused and 2 fused, 3 times less traffic.

Other graph-level work: **constant folding** (evaluating operators whose inputs are all known at compile time), **layout selection** (choosing the memory order of each tensor so that operators and library kernels avoid transposes), **algebraic simplification** and **decomposition** (lowering high-level operators to a smaller set of primitives, which AOTAutograd does). **Memory planning** assigns buffers to tensors using their lifetimes: in a chain A → B → C → D of 100 MB tensors where each is used only by the next, naive allocation needs 400 MB, and reusing the buffer of A for C (A is dead once B exists) needs only 200 MB. For training, AOTAutograd can choose what to save for the backward pass with a min-cut, and rematerialise activations that are cheap to recompute (PyTorch 2 paper).

```figure
id: fusion-traffic
kind: diagram
what: Two columns showing the same bias-add and GELU after a matrix multiply on an 8192x8192 BF16 tensor (134.2 MB). Left, unfused - three kernels in a row with arrows to and from an HBM block, five tensor-sized arrows labelled 134.2 MB each, total 671 MB. Right, fused - the matmul kernel with an epilogue box (bias, GELU) before the single write, one arrow of 134.2 MB. A bar at the bottom shows 671 MB against 134 MB and the 537 MB saved.
teaches: Fusion removes round trips to DRAM, and its value is the bytes saved divided by memory bandwidth.
```

### Intermediate representations

An **IR** is a data structure for programs that a compiler transforms. Several matter for AI.

- **FX graph** (PyTorch): a Python-level operator graph produced by Dynamo and consumed by backends.
- **jaxpr** (JAX): the traced form of a function.
- **HLO and StableHLO:** XLA's operator set. StableHLO is described by OpenXLA as "an operation set for high-level operations (HLO) in machine learning (ML) models" and "a portability layer between different ML frameworks and ML compilers".
- **MLIR** (Lattner et al., 2020): not one IR but infrastructure for defining many, through "dialects". It standardises SSA-based IR structures, a declarative system for defining dialects, and common compiler infrastructure. Examples checked in its documentation: the Linalg dialect, whose structured ops (named ops such as `linalg.matmul`, and a general `linalg.generic`) describe loop nests so that transformations such as tiling and fusion can be applied, and the GPU dialect for "launching GPU kernels".
- **ONNX:** a common language for describing machine-learning models across frameworks. The ONNX documentation says it "aims at providing a common language any machine learning framework can use to describe its models", and a model is an ONNX graph of operators, input, output, nodes and initialisers. Its main role is deployment and interchange.
- **TVM** (Chen et al., 2018): a compiler that takes a model graph and generates code for diverse hardware, with graph-level optimisations, a tensor-expression language and a learned cost model for tuning operator implementations.

What separates IR levels is what they let you say. A graph IR says "multiply these two matrices", a loop IR says "for each tile, load, multiply, accumulate", and a hardware-level IR says which memory each tile lives in.

### Tiling, scheduling and autotuning: the central problem

Once operators are fused, the central problem for an accelerator compiler is to map each loop nest onto the machine: which loops are parallel across cores, which are tiled to fit on-chip memory, and in what order data moves. TVM's paper separates the description of what to compute from the schedule, built by applying basic transformations ("schedule primitives") that preserve the program's logical equivalence.

Tiling is where the roofline model turns into a compiler decision. For C = A × B with matrices M × K and K × N and output tiles of Tm × Tn held on chip, each A element is loaded N/Tn times and each B element M/Tm times. This runs: here is a plain Python and NumPy tiled matrix multiply that counts the elements it moves between "memory" and the "on-chip" tile buffers.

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

This code was run (Python 3.12, NumPy) on 256 × 256 × 256 FP32 matrices with Tk = 32 and checked the result against `A @ B` for each tile size, and checked the loads against M·K·(N/Tn) + K·N·(M/Tm). The measured results:

| Tile Tm = Tn | Elements loaded | Loads + stores in bytes (FP32) | FLOP per byte |
|---|---|---|---|
| 16 | 2,097,152 | 8,650,752 | 3.9 |
| 32 | 1,048,576 | 4,456,448 | 7.5 |
| 64 | 524,288 | 2,359,296 | 14.2 |
| 128 | 262,144 | 1,310,720 | 25.6 |

Doubling the tile halves the loads, so intensity grows with the tile side, roughly as T/2 FLOP per byte for FP16 (T/4 for FP32 operands). Scaled to a 4,096 × 4,096 × 4,096 FP16 multiplication (137.4 GFLOP), the same formula gives: tile 64 × 64: 4.33 GB and 31.8 FLOP/B; 128 × 128: 2.18 GB and 63 FLOP/B; 128 × 256: 1.64 GB and 84 FLOP/B; 256 × 256: 1.11 GB and 124 FLOP/B, against the ideal minimum (read A and B once, write C) of 100.7 MB and 1,365 FLOP/B. On a chip with 1,000 TFLOPS and 3,000 GB/s (the H100 whitepaper's preliminary figures) the ridge point is 333 FLOP/B, so tiling from HBM alone would need tiles over 600 on a side. Real kernels reach that through reuse across tiles in L2 cache, and on-chip memory is the limit: a 128 × 128 FP32 accumulator tile is 64 KiB, and a 128 × 256 tile 128 KiB, a large share of a streaming multiprocessor's register file.

The search space is large. If a GEMM kernel has Tm and Tn from {32, 64, 128, 256}, Tk from {16, 32, 64}, 2, 4 or 8 warps and 2 to 5 pipeline stages, there are 4 × 4 × 3 × 3 × 4 = 576 configurations for one shape, and the best one depends on shape, precision and chip. **Autotuning** searches that space by measurement or by a model. TVM uses a machine-learning cost model that "adapts and improves as we collect more data from a hardware back-end"; the Triton tutorial for matrix multiplication lists autotuning over block sizes and compilation settings among its topics, together with block-level matrix multiplication, multi-dimensional pointer arithmetic and an L2-cache-friendly program ordering; and `torch.compile(mode="max-autotune")` selects among Triton and template-based matrix multiplications.

```figure
id: tiled-matmul-loop-nest
kind: diagram
what: A 2D picture of a matrix multiply. A (M by K) on the left, B (K by N) on top, C (M by N) at the lower right. One output tile of C (Tm by Tn) is shaded; the matching row panel of A and column panel of B are shaded too, with a smaller Tk-wide slab highlighted that moves along K (arrow). Beside it, the three nested loops i, j, k with the accumulator tile drawn as staying on chip and A and B tiles streaming in. A small table shows tile 16, 32, 64, 128 with measured loads 2,097,152 / 1,048,576 / 524,288 / 262,144.
teaches: A tile of the output is a unit of reuse, and doubling the tile side halves the memory traffic.
```

### Kernel languages and libraries

At the bottom of the compiler, code must exist for each fused kernel. The options form a spectrum from control to productivity.

- **CUDA C++:** explicit threads, blocks and shared memory. The CUDA programming guide describes kernel launches as asynchronous (the call "returns immediately") and streams as in-order queues.
- **Vendor libraries:** cuBLAS is "an implementation of BLAS (Basic Linear Algebra Subprograms) on top of the NVIDIA CUDA runtime", with cuBLASLt as a lighter API for general matrix multiplication with flexible layouts, types and algorithm selection. cuDNN provides deep-learning operators, notably convolution (the TVM paper compares against it).
- **CUTLASS:** an open-source "collection of abstractions for implementing high-performance matrix-matrix multiplication (GEMM)" that exposes tiling, data types and other policies at each level of the parallel hierarchy, with CuTe (layouts of threads and data in C++ templates) and, in version 4, Python interfaces for writing kernels.
- **Triton:** a language and compiler "centered around the concept of tile, i.e., statically shaped multi-dimensional sub-arrays" (Tillet et al., 2019), with a C-based language and an LLVM-based IR. In the matrix-multiplication tutorial each output tile is computed by its own program instance. Triton is the code-generation target of TorchInductor on GPU.

A chip needs at least a library path (for a handful of heavy operators) and a compiler path (for everything else). Which one covers a given model decides how fast a new model runs on a new chip.

### Runtime: launches, streams and graphs

The runtime orders work. CUDA's documentation describes **streams** as in-order, **events** as markers inserted into a stream that create dependencies between streams or with the CPU, and **CUDA graphs** as "a series of operations such as kernel launches, data movement, etc., connected by dependencies", defined once and launched many times, with launch costs reduced "because much of the setup is done in advance".

Launch overhead matters when kernels are short. As an illustration with an assumed 5 µs per launch (not a measured figure): a decode step with 12 kernels per layer and 80 layers is 960 launches, 4.8 ms of launch time, which caps the step at 208 per second regardless of the GPU's speed unless launches overlap with execution or are replaced by one graph launch. This is the reasoning behind `reduce-overhead` mode and why single-token inference loops are launch-bound before they are bandwidth-bound.

### Co-design: what an accelerator must expose

A chip is compilable when the compiler can predict its behaviour and name its resources. In practice:

- **Explicit, software-managed memory** (scratchpads, or caches with controllable tiles) and asynchronous copy engines, so the compiler can schedule data movement. The first TPU paper's on-chip memory is software-managed, and the TPU v4 paper stresses the importance of a compiler that efficiently leverages the features of the underlying domain-specific architecture.
- **Few, large primitives** (a tile matrix multiply instruction, a vector unit with fixed lengths) with documented latency and throughput.
- **Deterministic or predictable timing,** so that the compiler can overlap communication and compute statically. The TPU v1 paper cites a "deterministic execution model" as a better match for response-time limits than time-varying optimisations.
- **A documented interface** (ISA or command queue), a way to express dynamic shapes, and tools: debugger, profiler, simulator.
- **Compatibility with the framework,** so that models need not be rewritten. The TPU v1 paper's own account of its success includes that applications were written in TensorFlow, "which made it easy to port them to the TPU at high-performance rather than them having to be rewritten".

A chip without a good compiler fails for a structural reason: the cost of writing and tuning kernels by hand grows with the number of operators and models, while hardware peak does not help unless the code reaches it.

### FlashAttention: a hardware-aware algorithm

Standard attention computes S = QKᵀ (N × N), P = softmax(S) and O = PV. Executed as separate kernels, it writes S to memory, reads it for the softmax, writes P, and reads it again for PV. For sequence length N = 4,096 and an FP16 matrix per head, S has 4,096² = 16.8 million elements, and the four transfers move 4 × 16.8 M × 2 B = **134 MB per head**. The attention itself does 4·N²·d = 4 × 4,096² × 128 = 8.6 GFLOP per head (d = 128). At 3,000 GB/s the traffic takes 44.7 µs and at 1,000 TFLOPS the arithmetic takes 8.6 µs (21.5 µs at 40 % of peak), so the kernel chain is memory-bound by 2× or more even with an efficient matrix engine. The intermediate matrices are the problem, not the arithmetic.

FlashAttention (Dao et al., 2022) restructures the computation. It splits the inputs into blocks, loads them into on-chip SRAM, and performs the softmax reduction incrementally across blocks ("tiling"), so the N × N matrix is never written to HBM. It stores only the softmax normalisation statistics for the backward pass, and recomputes attention on chip there, which costs extra FLOPs but saves far more traffic. The paper proves that it needs Θ(N²d²M⁻¹) HBM accesses, where d is the head dimension and M the SRAM size, against Θ(Nd + N²) for standard attention, and shows a lower bound: no exact attention algorithm can asymptotically beat this for all SRAM sizes. It reports speedups of up to 7.6× on the attention computation of GPT-2 and up to 9× fewer HBM accesses in its Figure 2. In the same units as the example above, the ideal fused traffic for one head is just Q, K, V and O: 4 × 4,096 × 128 × 2 B = 4.2 MB, 32× less than the 134 MB.

The lesson for chip design is double. FlashAttention only works if the chip offers enough fast on-chip memory and explicit control of it: a bigger scratchpad lets bigger blocks, which means fewer passes. And the algorithm shows that the best kernels are co-designed with the memory hierarchy, so hardware that exposes its hierarchy invites such algorithms and hardware that hides it does not.

```figure
id: flashattention-dataflow
kind: diagram
what: Two panels. Left, standard attention - Q, K in HBM feed a matmul writing S (N by N, 4,096 squared = 16.8 M elements) back to HBM, softmax reads S and writes P to HBM, then a matmul reads P and V and writes O; four arrows to the N-by-N tensors labelled 33.6 MB each (FP16), total 134 MB per head. Right, FlashAttention - blocks of Q, K, V are loaded into an on-chip SRAM box, the matmul, running softmax and second matmul happen inside it, and only O is written to HBM; arrows labelled Q, K, V, O at 1.05 MB each, total 4.2 MB.
teaches: The N-by-N intermediate never has to leave the chip, and that single decision changes the traffic by 32 times.
```

## Worked examples

### 1. Reading what was fused (real compiler output)

The following was produced by JAX 0.12.1 on a CPU (Apple silicon, Python 3.12), for `f(x, w, b) = jax.nn.relu(x @ w + b)` with `x` of shape 128 × 256, `w` of shape 256 × 512 and `b` of shape 512, all float32. The tool and version matter because the optimised form is backend-specific.

The traced **jaxpr**:

```
{ lambda ; a:f32[128,256] b:f32[256,512] c:f32[512]. let
    d:f32[128,512] = dot_general[dimension_numbers=(([1], [0]), ([], []))] a b
    e:f32[1,512] = broadcast_in_dim[broadcast_dimensions=(1,)] c
    f:f32[128,512] = add d e
    g:f32[128,512] = (relu: max f 0.0)
  in (g,) }
```

(The tool prints the ReLU as a nested call; it is abbreviated here.) The **StableHLO** from `jax.jit(f).lower(x, w, b).as_text()`:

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

The optimised **HLO** from `jax.jit(f).lower(x, w, b).compile().as_text()`, with metadata removed:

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

How to read it, in order:

1. **Start at `ENTRY`,** the program's entry. It has three parameters and returns one tensor; everything else is a callee.
2. **Read the shapes.** `f32[128,256]{1,0}` is an element type, a shape and a layout. The braces list dimensions from most minor to most major (per the XLA shapes documentation), so `{1,0}` makes dimension 1 the one that varies fastest: row-major.
3. **Find the `fusion` instructions.** Each is one kernel (or one library call) on this backend. There are two. The first wraps only the `dot`, with `kind=kCustom`, a fusion that the CPU backend implements itself. The second, `kind=kLoop`, contains the broadcast of `b`, the add and the `maximum` (ReLU) in one loop.
4. **Check what moved.** In the StableHLO there were four separate operators after the dot (two broadcasts, an add, a call to relu). In the optimised form the bias add and the ReLU are one loop: the intermediate `x @ w + b` is never stored. The matrix multiply and its epilogue were not fused on this backend, so the 128 × 512 intermediate (65,536 elements, 262 kB in float32) is still written and read once. On other backends and versions that may differ, which is why you read the optimised HLO for your target.
5. **Spot the leftovers.** Two `broadcast_in_dim` operators in StableHLO became one `broadcast` inside the loop; fusing these is the kind of simplification the graph optimiser does without being asked.

```figure
id: hlo-reading-annotated
kind: diagram
what: The optimised HLO listing from the chapter set on the left with colour-coded callouts and the same computation drawn as a dataflow graph on the right. Callouts - ENTRY marks the program; each shape f32[128,512]{1,0} is split into type, extents and layout; the two fusion instructions are drawn as two boxes (a dot box with kind=kCustom, a loop box with broadcast, add, maximum with kind=kLoop) with the 128x512 intermediate drawn as the single tensor passing between them, annotated 262 kB.
teaches: How to find the kernels in an HLO dump, read tensor shapes and layouts, and see which operators were fused and which tensor still travels through memory.
```

### 2. Reading a profiler table and timeline

The table below is **constructed from the roofline model, not measured**. It is what the PyTorch profiler (`torch.profiler`, which collects CPU and CUDA activities and exports Chrome-format traces) would be expected to show for one MLP block of a decode step: hidden size h = 8,192, inner size 4h = 32,768, batch 1, FP16 weights, on a chip with 3,000 GB/s and 1,000 TFLOPS, with an assumed 3 µs minimum duration for any kernel.

| Kernel | Bytes moved | Predicted duration | Share |
|---|---|---|---|
| norm | small | 3 µs (floor) | 0.8 % |
| matrix-vector up-projection (h × 4h) | 537 MB of weights | 179 µs | 48.8 % |
| GELU | 131 kB | 3 µs (floor) | 0.8 % |
| matrix-vector down-projection (4h × h) | 537 MB of weights | 179 µs | 48.8 % |
| residual add | small | 3 µs (floor) | 0.8 % |
| Block total | | 367 µs | 100 % |

Check the arithmetic: weights are 8,192 × 32,768 × 2 B = 537 MB, and 537 MB / 3,000 GB/s = 179 µs. A matrix-vector product does 2 FLOP per 2-byte weight, 1 FLOP/B, 333 times below the ridge, so its time is bytes over bandwidth, not FLOPs over peak (0.54 µs). Reading it: first sort by total device time and look at the top rows (here the two matrix-vector kernels, about 98 % together), then compare achieved bandwidth with the chip's peak. If a measured kernel takes 250 µs for 537 MB, it reaches 2.1 TB/s, or 72 % of 3 TB/s, and the gap is the thing to investigate. On the timeline, kernels appear as bars on a GPU stream row, and the CPU row above shows operator ranges and launch calls. Gaps between GPU bars mean the CPU did not enqueue the next kernel in time. With an assumed 5 µs gap per kernel, five kernels lose 25 µs, 6.8 % of this block, and a CUDA graph removes most of it. Short kernels at their floor (here 2.5 % of the time) are candidates for fusion, as in the first example.

```figure
id: profiler-timeline
kind: timing
what: A timeline with two lanes. The upper lane is the CPU thread showing operator ranges (norm, linear, gelu, linear, add) and thin launch markers. The lower lane is the GPU stream with bars of widths proportional to 3, 179, 3, 179 and 3 microseconds, with 5-microsecond idle gaps between them shaded red. A second timeline underneath shows the same block replayed as one CUDA graph - the gaps are gone and the CPU lane has a single launch marker. A scale bar shows 100 microseconds.
teaches: How to read a kernel timeline for idle gaps and short kernels, and how fusion and CUDA graphs change it.
```

## How to read an IR snippet and a profiler trace: a procedure

- **For an IR dump:** find the entry; list the parameters and result; read every shape and layout; find the unit of execution (fusion, function, kernel launch); count how many such units there are and which tensors cross between them; compare against the framework-level graph to see what disappeared.
- **For a profiler trace:** sort by device time; compute bytes and FLOPs for the top kernels and place them on the roofline; look for gaps and for many tiny kernels; separate host time from device time.

## What was verified, and how

| Item | How it was checked |
|---|---|
| TorchDynamo, FX graph, AOTAutograd, TorchInductor, guards, graph breaks | Read in the PyTorch 2 paper (ASPLOS 2024) |
| `torch.compile` options and defaults (`fullgraph`, `dynamic`, `backend`, `mode`) | Read in the PyTorch 2.15 documentation; not run on a GPU here |
| `torch.profiler` activities, `export_chrome_trace`, key averages | Read in the PyTorch 2.15 documentation |
| XLA, StableHLO, HLO layout notation | Read in OpenXLA documentation; jaxpr, StableHLO and optimised HLO captured by running JAX 0.12.1 on a CPU |
| MLIR, Linalg, GPU dialect | Read in the MLIR paper and documentation |
| TVM, Triton, CUTLASS, cuBLAS, ONNX | Read in each project's own paper or documentation |
| CUDA streams, events, graphs | Read in the NVIDIA CUDA programming guide |
| FlashAttention complexity results | Read in the paper; traffic figures recomputed here |
| Tiled matrix multiply | Code run with NumPy; load counts match the formula |

Version-specific behaviour (default modes, fusion decisions, available dialects) changes between releases, so check the documentation of the version you use.

## Common mistakes

- **Assuming `torch.compile` always yields one graph.** Graph breaks split it, and each break forfeits fusion across the boundary. Use `fullgraph=True` while developing to find them.
- **Benchmarking compiled code including compile time.** The first call compiles; recompiles occur when guards fail, for example with changing shapes.
- **Fusing without counting bytes.** Fusion matters when intermediates are large relative to the compute; for compute-bound operators its benefit is small.
- **Treating tile size as a free choice.** It is bounded by on-chip memory, and the best size depends on shape, precision and chip.
- **Reading an IR dump of the wrong backend.** The same program fuses differently on CPU and GPU, and in different versions.
- **Blaming the GPU for launch-bound code.** Many short kernels and CPU-side overhead show as gaps in the timeline.
- **Believing peak numbers imply kernels exist.** A feature without compiler or library support is invisible to users.

## Check yourself

<details><summary>1. A 4,096 × 11,008 BF16 activation tensor goes through scale, add and SiLU as three separate elementwise kernels. How many bytes move unfused and fused?</summary>

The tensor has 4,096 × 11,008 = 45.1 million elements, 90.2 MB in BF16. Each unfused kernel reads one tensor and writes one (the second operand of the add is ignored here), so 3 × 2 × 90.2 = 541 MB. Fused into one kernel, it reads once and writes once: 180 MB. A 3× saving; at 3,000 GB/s, 180 µs against 60 µs.
</details>

<details><summary>2. Why does doubling the tile side halve the global-memory loads of a tiled matrix multiply?</summary>

A is loaded N/Tn times and B M/Tm times, so the loads are M·K·N/Tn + K·N·M/Tm. Doubling Tn and Tm halves both terms. The measured counts for 256 × 256 × 256 were 2,097,152, 1,048,576, 524,288 and 262,144 for tiles 16, 32, 64 and 128. The limit is that the accumulator and input tiles must fit in registers or shared memory.
</details>

<details><summary>3. For 4,096-token attention with d = 128 and FP16, how much traffic does the unfused kernel chain add per head over an ideal fused kernel, and is it compute- or memory-bound on a 1,000 TFLOPS, 3,000 GB/s chip?</summary>

Unfused traffic: four passes over S and P at 16.8 M elements × 2 B = 33.6 MB each, so 134 MB. Ideal fused traffic: Q, K, V and O at 4,096 × 128 × 2 B = 1.05 MB each, so 4.2 MB. The unfused chain moves 32× more. Arithmetic is 4 × 4,096² × 128 = 8.6 GFLOP, 8.6 µs at peak; the traffic takes 44.7 µs, so the unfused chain is memory-bound (about 5× over the peak compute time).
</details>

<details><summary>4. A graph break in the middle of a transformer block splits it into two graphs. What is lost, and how would you find the break?</summary>

Fusion, layout and memory planning cannot cross the break, so the tensor at the boundary is written to memory and read back, and Python runs between the graphs. With `fullgraph=True` the compiler raises an error at the break instead of silently splitting the graph, which is how you find it. The fix is usually to remove the unsupported Python construct or move it outside the compiled region.
</details>

<details><summary>5. In the HLO listing above, why is `ynn_fusion` separate from the loop fusion, and what would a GPU backend likely do differently?</summary>

On the CPU backend the `dot` was compiled as a `kCustom` fusion and the bias and ReLU as an elementwise `kLoop` fusion, so the 128 × 512 intermediate crosses memory between them. The OpenXLA architecture page says GPU backends can perform target-specific fusions and match operations to optimised library calls, so a GPU could instead call a GEMM library, possibly with a fused epilogue. The only way to know for a given version is to dump its optimised HLO.
</details>

<details><summary>6. Launch overhead is assumed to be 5 µs per kernel. For which kernel durations does the GPU sit idle, and how does a CUDA graph help?</summary>

If a kernel runs for less than the time the CPU needs to enqueue the next one (5 µs here), the GPU waits. For kernels longer than 5 µs, launches overlap with execution and are hidden. A CUDA graph records the whole sequence once and relaunches it with one call, so the per-kernel launch cost is paid in advance, which is what removes the gaps for short kernels.
</details>

## Go deeper

**Do it yourself.** Install JAX (CPU is enough), write a small function, and print `jax.make_jaxpr(f)(...)`, `jax.jit(f).lower(...).as_text()` and `.compile().as_text()` as in the worked example. Change the function (add a second matrix multiply, a softmax) and see what fuses. Then run the tiled matrix multiply from this chapter with your own tile sizes, and plot loads against tile size.

**Write a kernel.** Work through the Triton matrix-multiplication tutorial and read how it uses block-level programs, pointer arithmetic, grouped ordering for L2 reuse and autotuning. If you have a GPU, compare against cuBLAS and read the profiler timeline for each.

**Read next.** The PyTorch 2 paper (Ansel et al., ASPLOS 2024) for graph capture; the MLIR paper (Lattner et al.) for compiler infrastructure; the TVM paper (Chen et al., OSDI 2018) for scheduling and learned cost models; the Triton paper (Tillet, Kung and Cox, 2019); the FlashAttention paper (Dao et al., 2022) for an IO-complexity argument. For the compiler problem in textbook form, *Compilers: Principles, Techniques, and Tools* by Aho, Lam, Sethi and Ullman covers the foundations.

**Where this goes next.** The case-studies chapter shows how real chips pair hardware with software stacks, and the accelerator-design chapter uses this chapter's tiling and traffic arithmetic when it sizes on-chip memory and asks what the compiler will need.
