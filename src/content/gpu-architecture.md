---
title: "GPUs: thousands of threads, one instruction"
summary: How a GPU trades single-thread speed for throughput, how the SIMT model, warps, streaming multiprocessors and tensor cores work, and how to compute peak throughput and read a GPU spec table critically.
level: advanced
minutes: 60
prerequisites: [multicore-coherence-consistency, performance-analysis]
reviewed: 2026-11-27
sources:
  - NVIDIA A100 Tensor Core GPU Architecture whitepaper (Ampere, 2020) | https://images.nvidia.com/aem-dam/en-zz/Solutions/data-center/nvidia-ampere-architecture-whitepaper.pdf
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper v1.02 (Hopper, 2022; copy hosted by LSU) | https://www.ece.lsu.edu/koppel/gp/refs/gtc22-whitepaper-hopper.pdf
  - NVIDIA CUDA Programming Guide, 1.2 Programming Model | https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html
  - NVIDIA CUDA Programming Guide, 2.3 Writing SIMT Kernels | https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/writing-cuda-kernels.html
  - NVIDIA CUDA Programming Guide, 3.2 Advanced Kernel Programming | https://docs.nvidia.com/cuda/cuda-programming-guide/03-advanced/advanced-kernel-programming.html
  - NVIDIA CUDA C++ Best Practices Guide (coalescing, occupancy) | https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html
  - AMD ROCm HIP documentation, Hardware implementation | https://rocm.docs.amd.com/projects/HIP/en/latest/understand/hardware_implementation.html
  - Nagarajan, Sorin, Hill and Wood, A Primer on Memory Consistency and Cache Coherence, 2nd edition (2020), chapter 10 | https://pages.cs.wisc.edu/~markhill/papers/primer2020_2nd_edition.pdf
---

## Why this matters

Almost every neural network is trained and served on GPUs or on accelerators built around the same ideas: many simple arithmetic lanes, enormous multithreading to hide memory latency, software-managed on-chip memory, and matrix-multiply units. To design an AI accelerator, or to judge one, you need to know what a GPU does well, what it spends its silicon on, and where its limits come from. A GPU is the baseline every new AI chip is measured against.

This chapter builds the model in the order a hardware engineer would: first the design philosophy (throughput over latency), then the execution model (threads, warps, blocks), the hardware that runs it (the streaming multiprocessor), the memory system, the tensor cores that supply most of the arithmetic, and finally how to turn a published spec sheet into a peak-throughput number and how to read that sheet critically. It continues the previous chapters directly: the out-of-order machinery of a CPU is what a GPU leaves out, the non-coherent memory model is why GPUs expose scopes, and the measurement discipline from the performance chapter is what keeps you from believing peak numbers.

## What you will be able to do

- Explain why a GPU hides latency with parallelism instead of caches and speculation.
- Map a CUDA kernel to hardware: thread, warp, block, grid, streaming multiprocessor.
- Compute occupancy from register and shared-memory use, and explain what it does and does not tell you.
- Predict the cost of divergence, uncoalesced access and shared-memory bank conflicts.
- Explain what a tensor core computes, and why it exists.
- Compute peak FLOPS from unit counts and clock, and check it against a vendor's published figure.
- Read a GPU specification table and block diagram, and name what each number hides.
- Walk through a vector-add kernel and a tiled matrix multiply and count their memory traffic.

This chapter assumes you know the CPU material from the earlier chapters and basic C. CUDA is used as the example programming model; AMD's equivalents are noted along the way.

## Core ideas

### Latency-oriented and throughput-oriented design

A CPU core is built to make one thread finish as soon as possible. The previous chapters showed its tools: deep pipelines, branch prediction, out-of-order execution and large caches, all of which spend area and energy per instruction to cut the latency of a single instruction stream. A GPU is built to make a very large number of independent threads finish as soon as possible *together*. It does not try to run any one thread fast. Instead, it keeps so many threads ready that, whenever one waits for memory, another can use the arithmetic units.

The consequence is a different split of silicon. The CPU spends transistors on control and caches; the GPU spends them on arithmetic units and register files. Compare the published numbers: the Intel Golden Cove core in the previous chapter has 12 execution ports (Intel optimization manual, January 2024). The NVIDIA A100 has 6912 FP32 arithmetic units (its whitepaper, 2020). The two figures count different things and are not a fair performance comparison, but they show the design intent. The Google TPU paper made the same argument at the extreme: dropping the latency machinery lets a chip be "relatively small and low power" while carrying a huge arithmetic array.

The price is that the GPU needs enormous amounts of parallelism, and that work must be expressed so that threads are independent (or synchronise in restricted ways). A task with one long dependent chain runs poorly on a GPU.

### The SIMT execution model

CUDA programmers write a **kernel**: a function that every thread executes. The programmer launches many threads, organised in a hierarchy that the CUDA Programming Guide defines:

- A **thread** executes the kernel once, with its own registers and its own indices.
- Threads are grouped into **thread blocks**. Threads in a block can cooperate through fast on-chip **shared memory** and synchronise with a barrier (`__syncthreads()`). A block can contain up to 1024 threads (the compute-capability 8.0 limit in the A100 whitepaper).
- Blocks form a **grid**, the set of all blocks for one kernel launch. All blocks in a grid have the same size and shape.
- Hardware executes threads in groups of 32 called **warps**. The guide: "A warp executes the kernel code in a Single-Instruction Multiple-Threads (SIMT) paradigm."

In **SIMT** (single instruction, multiple threads), the 32 threads of a warp share one instruction stream: the hardware fetches and decodes one instruction and applies it to all 32 threads, each on its own data. That sharing is the point. The cost of fetching, decoding and scheduling an instruction, the overhead the earlier chapters showed to dominate energy, is amortised over 32 operations. It resembles the SIMD vector hardware of the previous chapter, but each thread appears to the programmer as a scalar thread with its own control flow, which the hardware reconciles (see divergence below).

Two rules in the guide shape how kernels scale. First, "All threads of a thread block are executed in a single SM", where SM is the **streaming multiprocessor**, the GPU's replicated compute unit. Second, "Different thread blocks within the grid are scheduled among the available SMs and may be executed in any order", and the programming model requires that blocks can run in any order. So blocks cannot wait on each other (they could deadlock if the other block is not resident), and a program written this way runs unchanged on a GPU with 20 SMs or 132, which is how the model scales across product lines. Communication between blocks happens through global memory, atomics, or by ending the kernel and starting another.

```figure
id: gpu-thread-hierarchy
kind: diagram
what: Nested boxes showing the CUDA hierarchy and its hardware mapping. Outer box "grid" containing a 2D array of "thread blocks" (for example 4 by 3). One block is expanded to show a grid of threads grouped into warps of 32 (warp 0, warp 1, ...), with shared memory drawn as a box attached to the block. On the right, the hardware: several SMs; arrows show blocks being assigned to SMs, several blocks per SM, and all threads of one block staying on one SM. Labels give the A100 limits: 1024 threads per block, 2048 threads and 32 blocks per SM.
teaches: How the programmer's grid-block-thread hierarchy maps onto warps and SMs, and that a block never spans SMs.
```

### Inside a streaming multiprocessor

The SM is where everything happens, and its structure follows from the model. The A100 whitepaper (Ampere architecture, 2020) lists, for the A100 chip: 108 SMs; per SM, 64 FP32 CUDA cores, 64 INT32 cores, 32 FP64 cores, and 4 third-generation tensor cores; a 256 KB register file; and 192 KB of combined L1 data cache and shared memory, of which up to 164 KB can be configured as shared memory. Its compute-capability table gives the limits per SM: at most 64 warps (2048 threads), 32 thread blocks, 65,536 32-bit registers, with at most 255 registers per thread and 1024 threads per block. Those limits matter in the occupancy calculation below.

The whitepaper's SM diagram (Figure 7) shows four identical **sub-partitions**. Each has an L0 instruction cache, a warp scheduler and a dispatch unit (both labelled "32 thread/clk", meaning one warp instruction per clock), a register file of 16,384 32-bit registers (64 KB), 16 INT32 units, 16 FP32 units, 8 FP64 units, one tensor core, 8 load/store units and a special-function unit. The four partitions share the L1 instruction cache and the 192 KB L1 data cache / shared memory array. A 32-thread FP32 warp instruction on 16 lanes takes 2 cycles to cover all threads (derived from the lane count), so the SM as a whole does 64 FP32 lane-operations per clock. The **warp scheduler** each cycle picks a warp that is ready (its operands available) and issues its next instruction. Because the register file holds the state of every resident thread, switching between warps costs nothing: there is no context to save.

The register file is large: 4 × 16,384 registers × 4 bytes = 256 KB per SM, and the whitepaper's chip-wide figure of 27,648 KB is about two-thirds of the A100's 40,960 KB of L2 cache (27,648 ÷ 40,960 = 0.675). This is how the GPU can keep thousands of threads' state on chip at once.

```figure
id: a100-sm-diagram
kind: diagram
what: A block diagram of one A100 streaming multiprocessor following the whitepaper's Figure 7 structure. Top: L1 instruction cache. Four sub-partition panels in a 2 by 2 grid, each with an L0 instruction cache, a warp scheduler (32 thread/clk), a dispatch unit (32 thread/clk), a register file of 16,384 x 32-bit (64 KB), 16 INT32 units, 16 FP32 units, 8 FP64 units, one large tensor core block, 8 load/store units and one SFU. Bottom: a shared block labelled "192 KB combined L1 data cache / shared memory (up to 164 KB shared)" and four texture units. Call-outs give per-SM totals: 64 FP32, 64 INT32, 32 FP64, 4 tensor cores, 256 KB registers, 64 warps maximum.
teaches: The anatomy of an SM: four partitions sharing a data cache and shared memory, each with its own scheduler, registers and execution units.
```

### Hiding latency with many warps

A memory read from the GPU's DRAM takes hundreds of cycles; even an arithmetic result takes several cycles (the CUDA Best Practices Guide says threads must wait approximately 4 cycles before using an arithmetic result on compute capability 7.0 devices). A CPU covers these gaps with caches and out-of-order execution. A GPU covers them with other warps: the guide states that "executing other warps when one warp is paused or stalled is the only way to hide latencies and keep the hardware busy."

**Occupancy** is "the ratio of the number of active warps per multiprocessor to the maximum number of possible active warps". It is set by the resources a block needs, because a block can only be resident if the SM has room for all of it. Four limits apply on the A100 (2048 threads, 32 blocks, 65,536 registers, 164 KB shared memory per SM). Examples for blocks of 256 threads, computed with a script (ignoring the hardware's register allocation granularity, which can reduce the result slightly):

| Kernel resource use | Blocks per SM | Threads per SM | Occupancy |
|---|---|---|---|
| 32 registers per thread | min(65,536 ÷ (32 × 256) = 8, 2048 ÷ 256 = 8) = 8 | 2048 | 100 % |
| 64 registers per thread | 65,536 ÷ (64 × 256) = 4 | 1024 | 50 % |
| 128 registers per thread | 65,536 ÷ (128 × 256) = 2 | 512 | 25 % |
| 255 registers per thread | 65,536 ÷ (255 × 256) = 1 | 256 | 12.5 % |
| 32 registers and 48 KB shared memory per block | 164 KB ÷ 48 KB = 3 | 768 | 37.5 % |

This is the central design tension in GPU programming: a kernel that keeps more data in registers or shared memory runs fewer threads at once. The Best Practices Guide warns that "higher occupancy does not always equate to higher performance," but that low occupancy "always interferes with the ability to hide memory latency." Occupancy is a means, not a goal: what matters is having enough independent work in flight.

How much is enough? **Little's law** from the performance chapter answers: bytes in flight = bandwidth × latency. The A100's memory bandwidth is 1555 GB/s (whitepaper). With an assumed memory latency of 500 ns (an assumption for illustration, not a published figure), 1555 × 10<sup>9</sup> B/s × 500 × 10<sup>-9</sup> s = 777,600 bytes must be in flight at any moment to keep the memory system busy. Spread across 108 SMs that is 7,200 bytes per SM, which is 1,800 outstanding 4-byte loads per SM. The SM can hold 2048 threads. A kernel in which each thread issues a single 4-byte load at a time therefore needs nearly full occupancy to saturate memory. That, not the number of arithmetic units, is why GPUs need thousands of threads.

### Divergence

All 32 threads of a warp share one instruction at a time. When threads take different sides of a branch, the CUDA guide says "the warp executes each branch path taken, disabling threads that are not on that path", and "full efficiency is realized when all 32 threads of a warp agree on their execution path." A warp whose threads split evenly in an `if`/`else` runs both paths one after the other, each with half the lanes idle: 50 % efficiency for that code. In the worst case a 32-way divergence (a `switch` where each thread takes a different case) is 1/32 efficient. Divergence is only across threads of one warp: different warps can take different paths with no penalty, so aligning branch conditions to warp boundaries (for example branching on `threadIdx.x / 32`) is free.

Since compute capability 7.0, the guide notes that the GPU "maintains execution state per thread, including a program counter and call stack" (independent thread scheduling), so threads can diverge and reconverge at sub-warp granularity and code is no longer guaranteed lockstep. The guide warns that this "can break code that relies on implicit warp-synchronous behavior" and tells developers to use `__syncwarp()` explicitly. The efficiency rule is unchanged: a warp still issues one instruction at a time for the threads active on a path.

```figure
id: warp-divergence-timeline
kind: timing
what: A 32-lane warp drawn as a row of 32 small squares over time. Case 1: no divergence, one instruction row, all 32 lanes active. Case 2: if/else split 16/16: path A row with lanes 0 to 15 active (lanes 16 to 31 greyed), then path B row with lanes 16 to 31 active, then a reconvergence row with all active; caption "2 passes for 1 pass of work: 50 percent". Case 3: 32-way switch, 32 rows each with one active lane, caption "1/32 efficiency".
teaches: How masked execution makes divergent branches serialise within a warp, and how to count the efficiency lost.
```

### The memory hierarchy

The GPU's memories, from the programmer's view and the hardware's:

| Level | Scope | Notes (A100 whitepaper, 2020, unless noted) |
|---|---|---|
| Registers | one thread | 256 KB per SM; up to 255 per thread |
| Shared memory | one block (one SM) | Programmer-managed, up to 164 KB per SM, in the same 192 KB array as L1 |
| L1 data cache | one SM | Combined with shared memory; hardware-managed |
| L2 cache | whole GPU | 40 MB; hardware cache coherence keeps the CUDA model consistent across the GPU; split into two partitions |
| Global memory (HBM2) | whole GPU | 40 GB, 1555 GB/s |

The CUDA guide calls the DRAM attached to the GPU "global memory, because it is accessible to all SMs." The previous chapter's point shows here: the whitepaper states that hardware cache coherence maintains the CUDA programming model across the L2, while the Primer explains that early GPUs chose not to keep their L1 caches coherent, which is why GPU memory models use scopes. Shared memory is the GPU's software-managed scratchpad, which the tiling technique below uses.

**Coalescing.** The 32 threads of a warp issue their loads together, and the memory system merges them into as few transactions as possible. The CUDA Best Practices Guide describes the case for compute capability 6.0 and later: accesses coalesce into 32-byte transactions, and if thread k reads the k-th 4-byte word of an aligned array, the warp's 128 bytes are served by four 32-byte transactions. I computed the sector counts for other strides:

| Stride between consecutive threads (4-byte words) | 32-byte sectors fetched | Bytes moved for 128 useful | Efficiency |
|---|---|---|---|
| 1 (consecutive) | 4 | 128 | 100 % |
| 2 | 8 | 256 | 50 % (matches the guide's "50 % load/store efficiency") |
| 4 | 16 | 512 | 25 % |
| 32 (each thread in a different row) | 32 | 1024 | 12.5 % |

The guide's recommendation is "to maximize the ratio of bytes used to bytes transferred." In practice: arrange data so that consecutive thread indices touch consecutive addresses. A matrix stored row-major should be read with `threadIdx.x` varying along the row.

**Shared-memory bank conflicts.** Shared memory is built from 32 banks: "successive 32-bit words map to successive banks", and each bank serves 32 bits per clock. If the 32 threads of a warp touch 32 different banks, all are served in one cycle. "When multiple threads in the same warp attempt to access different elements in the same bank, a bank conflict occurs" and the accesses are serialised. Reads of the *same* word are broadcast and do not conflict. For a word-stride s access pattern the degree of conflict is the greatest common divisor gcd(s, 32): stride 1 gives 1 (none), stride 2 gives 2, stride 3 gives 1 (none, as in the guide's figure), stride 4 gives 4, stride 32 gives 32-way. The guide's remedy for a column access to a 32 × 32 array is to pad each row by one word: `smem[32][33]` makes the stride 33, and gcd(33, 32) = 1.

```figure
id: coalescing-and-banks
kind: diagram
what: Two panels. Left, global memory as a row of 32-byte sectors. A warp of 32 threads reading consecutive floats touches 4 sectors (arrows from threads 0-7 into sector 0, and so on); the same warp reading with stride 2 touches 8 sectors with half of each unused (shaded). Right, shared memory as 32 banks across; a warp accessing a [32][32] float column hits bank 0 thirty-two times (32-way conflict, serialised) while the padded [32][33] layout spreads them across all 32 banks, with the bank number printed above each element.
teaches: How address patterns decide how many memory transactions and bank cycles a warp needs.
```

### Tensor cores

A **tensor core** is a matrix-multiply-accumulate (MMA) unit: one instruction computes a small matrix product, D = A × B + C, rather than one scalar multiply-add. The A100 whitepaper explains the size: each third-generation tensor core performs 256 FP16 fused multiply-add (FMA) operations per clock, the work of an 8 × 4 × 8 mixed-precision matrix multiply per clock (8 × 4 × 8 = 256), and the four tensor cores in an SM together do 4 × 256 = 1024 FMA per clock, or 2048 floating-point operations (an FMA counts as a multiply and an add).

Why build them? The scalar path has to fetch, issue and read registers for every multiply. The whitepaper's own comparison of the A100 against the earlier V100 on a matrix multiply says the A100 "issues 8x fewer instructions and performs 2.9x fewer register file accesses" because each instruction does more work and the data is shared across the 32 threads of a warp. This is the argument of the previous chapter, taken to its conclusion: when the energy of fetching and register access dwarfs the arithmetic, make each instruction do a lot of arithmetic. The same logic leads to the systolic arrays of a later chapter. Tensor cores also accept lower-precision inputs (FP16, BF16, TF32, INT8 and others in the A100) with higher-precision accumulation, a topic for the numerics chapter.

The throughput difference is large. From the whitepaper, A100 peak FP32 on the ordinary cores is 19.5 TFLOPS and peak dense FP16 on the tensor cores is 312 TFLOPS: 312 ÷ 19.5 = 16×, matching the whitepaper's statement that tensor cores are 16x higher than standard FP32 FMA operations. Programmers do not usually write tensor-core instructions directly; libraries and compilers (a later chapter) generate them, and a warp executes the instruction cooperatively.

### CUDA mapped to hardware

| Programming construct | Hardware realisation |
|---|---|
| Thread | One lane of a warp: one scalar slot in the SIMT execution, with its own registers in the SM register file |
| Warp (32 threads) | The unit the scheduler issues; shares one instruction per issue |
| Thread block | Resident on one SM for its lifetime; shares shared memory and barrier hardware |
| Grid | All blocks of one launch, distributed over SMs in any order |
| `__shared__` variable | Space in the SM's shared memory / L1 array |
| Local variables | Registers (spilled to memory if too many) |
| Global memory | HBM (or GDDR) through L2 |
| `__syncthreads()` | A barrier across the threads of one block |
| Tensor-core operation | A warp-level matrix instruction executed on the SM's tensor cores |

### Other GPU families

The same architecture appears in other vendors' chips under different names. AMD's ROCm documentation describes the **compute unit (CU)** as "the fundamental execution block of AMD GPUs", the counterpart of NVIDIA's SM. A **wavefront** (AMD's term for a warp) has "32 (RDNA) or 64 (CDNA) threads" depending on the architecture family: the consumer line is RDNA and the data-centre line is CDNA. The documentation says a CDNA compute unit has four SIMD units, each with 16 single-precision ALUs (64 per CU), and a **local data share (LDS)**, its scratchpad, which plays the role of shared memory. The programming concepts transfer directly (HIP is close to CUDA); numbers such as wavefront size, bank count and occupancy limits differ, so any tuning needs the target's documentation. Intel and mobile GPU designs follow the same broad pattern. Figures for specific AMD parts are not given here because I did not read a primary document for them.

## Peak throughput from a spec sheet

Peak throughput is a product of counts and a clock, and you should be able to recompute any figure on a spec sheet from its parts:

**peak FLOPS = (number of units) × (operations per unit per clock) × (clock frequency)**

An FMA counts as two floating-point operations, a convention nearly all vendors use. Worked example, from the A100 whitepaper (2020); the whitepaper's table footnote says peak rates "are based on GPU Boost Clock", which is 1410 MHz.

- **FP32 on CUDA cores.** 108 SMs × 64 FP32 cores per SM = 6912 cores. Each does one FMA (2 operations) per clock. Peak = 6912 × 2 × 1.410 × 10<sup>9</sup> = **19.49 TFLOPS**. The whitepaper gives 19.5 TFLOPS. ✓
- **FP16 dense on tensor cores.** 108 SMs × 4 tensor cores = 432 tensor cores, each 256 FMA per clock. Peak = 432 × 256 × 2 × 1.410 × 10<sup>9</sup> = **311.9 TFLOPS**. The whitepaper gives 312 TFLOPS. ✓ (The whitepaper's second figure, 624 TFLOPS, is "effective" with the structured-sparsity feature, which only applies to networks pruned to a specific pattern.)
- **Memory bandwidth.** The memory interface is 5120 bits wide at a data rate of 1215 MHz DDR (double data rate: two transfers per clock). Bandwidth = (5120 ÷ 8 bytes) × 2 × 1.215 × 10<sup>9</sup> = **1555 GB/s**, as published.
- **Machine balance.** Dividing compute by bandwidth gives the arithmetic intensity at which a kernel stops being memory-bound: 19.49 × 10<sup>12</sup> ÷ 1.555 × 10<sup>12</sup> = 12.5 FLOP/byte for FP32 and 311.9 ÷ 1.555 = 200 FLOP/byte for tensor-core FP16. A kernel doing fewer operations per byte moved than these numbers is limited by memory. The roofline chapter develops this into a method.

Three things in this arithmetic are worth noting. The result depends on the clock, and real chips throttle below the boost clock when power or temperature limits bite. The tensor-core figure is 16× the FP32 figure, so a kernel that cannot use tensor cores can reach only a small part of the headline number. And every figure is a ceiling that real kernels approach only with great effort.

## Reading a GPU specification table critically

The H100 whitepaper (Hopper architecture, version 1.02, 2022) has a comparison table, Table 3, that makes a good exercise because it is honest about its own status. For the H100 SXM5 it lists 132 SMs, 128 FP32 cores per SM (16,896 per GPU), 4 tensor cores per SM (528 per GPU), 80 GB of HBM3 at 3000 GB/s, a 50 MB L2 cache, 256 KB of registers per SM, 700 W TDP, 80 billion transistors on a TSMC 4N process. Read it with these questions.

1. **Is it final?** The table's footnote says the H100 figures are "preliminary specifications ... based on current expectations and are subject to change in the shipping products", and the boost clock row says "Not Finalized". So nothing in this table can be turned into a final peak without a clock. Treat early whitepaper numbers as intentions, and use the datasheet of the shipping product.
2. **Which precision, dense or sparse?** Peak FP16 tensor is listed as "1000/2000": the second number is "effective TOPS / TFLOPS using the Sparsity feature". Peak FP32 (non-tensor) is 60 TFLOPS. Comparing a sparse tensor figure with a dense FP32 figure inflates a ratio by 2×.
3. **Do the numbers agree with each other?** A quick check with the A100 method. If the 60 TFLOPS FP32 figure came from 16,896 cores × 2 × f, the clock is f = 60 × 10<sup>12</sup> ÷ (16,896 × 2) = 1.78 GHz. The whitepaper says that per SM the H100 tensor cores deliver 2× the MMA rate of the A100 SM on equivalent data types; taking that as a per-clock statement (an assumption), it is 2 × 1024 = 2048 FMA per clock per SM; at 132 SMs the dense FP16 figure of 1000 TFLOPS then implies f = 1000 × 10<sup>12</sup> ÷ (132 × 2048 × 2) = 1.85 GHz. The two implied clocks differ by about 4 %, so the rounded table values cannot be used to recover an exact clock. That is exactly why you should not back out specifications from marketing-rounded numbers.
4. **What is the ratio?** The tensor-to-FP32 ratio is 1000 ÷ 60 = 16.7×, about the same as the A100's 16×. The balance point is 1000 TFLOPS ÷ 3000 GB/s = 333 FLOP/byte for FP16 tensor, against the A100's 200: the newer chip needs more reuse per byte to keep its arithmetic fed, a trend the roofline chapter takes up.
5. **Whose power and what scope?** TDP (thermal design power, a cooling design target) is not measured power, and a chip figure is not a system figure. Peak per watt: 312 ÷ 400 W = 0.78 TFLOPS/W for the A100, 1000 ÷ 700 W = 1.43 for the H100 (as listed, preliminary and dense), but both are ceilings at the stated TDP, not measured efficiency on a model.
6. **What is missing?** Sustained clocks under load, achievable fraction of peak, latency of any operation, and the software needed to reach it.

The same questions apply to any vendor's table. The performance chapter's rules on peak versus sustained apply here directly.

```figure
id: gpu-spec-table-reading
kind: table-visual
what: The H100 SXM5 column of the whitepaper's Table 3 reproduced as a table with each row annotated by a coloured tag: "counts" (SMs 132, FP32 cores 16,896, tensor cores 528), "derived, check the arithmetic" (peak FP32 60 TFLOPS, peak FP16 tensor 1000/2000), "preliminary" (boost clock Not Finalized, memory data rate Not Finalized), "dense vs sparse" (the slash figures), and "system, not chip" (TDP 700 W). Next to it, the worked check: A100 108 x 64 x 2 x 1.410 GHz = 19.49 TFLOPS against the published 19.5, and the two implied H100 clocks 1.78 GHz and 1.85 GHz.
teaches: How to verify a vendor figure from its parts, spot figures that are sparse, preliminary or rounded, and separate counts from derived numbers.
```

## Worked example 1: vector add

The simplest kernel adds two arrays element by element. This kernel is from the CUDA Programming Guide's example:

```cuda
__global__ void vecAdd(float* A, float* B, float* C, int vectorLength)
{
    int workIndex = threadIdx.x + blockIdx.x * blockDim.x;
    if (workIndex < vectorLength)
    {
        C[workIndex] = A[workIndex] + B[workIndex];
    }
}
```

Each thread computes its global index from its position within its block (`threadIdx.x`), its block's position in the grid (`blockIdx.x`) and the block size (`blockDim.x`), and handles one element. The bounds check lets the last block have idle threads. A host-side launch for n elements with 256 threads per block looks like this:

```cuda
int threads = 256;
int blocks = (n + threads - 1) / threads;          // round up
vecAdd<<<blocks, threads>>>(dA, dB, dC, n);        // dA, dB, dC are device pointers
```

For n = 1,000,000: blocks = ⌈1,000,000 ÷ 256⌉ = 3907; threads launched = 3907 × 256 = 1,000,192; the last block has 1,000,000 − 3906 × 256 = 64 active threads and 192 idle. Each warp's 32 threads read 32 consecutive floats of A and of B, so the loads coalesce into four 32-byte transactions each (100 % efficiency from the table above). Within a block, 256 threads = 8 warps; an A100 SM can hold 2048 ÷ 256 = 8 such blocks.

What limits it? Each element needs two 4-byte reads and one 4-byte write: 12 bytes, for one floating-point addition. The arithmetic intensity is 1 ÷ 12 = 0.083 FLOP/byte, far below the A100's FP32 balance point of 12.5 FLOP/byte. Memory sets the time: 12 × 10<sup>6</sup> bytes ÷ 1555 × 10<sup>9</sup> B/s = **7.7 µs** at best, against 10<sup>6</sup> ÷ 19.49 × 10<sup>12</sup> = 0.05 µs for the arithmetic. The kernel is memory-bound by a factor of 150, and no optimisation of the arithmetic can help. (In practice a launch of this size is also dominated by fixed launch overhead, a reminder that the model gives a lower bound, not a prediction.)

## Worked example 2: tiled matrix multiply

For C = A × B with N × N matrices (N = 4096, FP32), the arithmetic is 2N³ = 137,438,953,472 floating-point operations (about 1.37 × 10<sup>11</sup>) and each matrix is 4 × N² = 64 MiB.

**Naive kernel.** One thread computes one element C[i][j] by reading row i of A and column j of B: 2N reads of 4 bytes each. Across all N² threads the global-memory reads total 2N³ × 4 bytes = 549.8 GB if no cache helps. Arithmetic intensity: 2N³ FLOP ÷ (8N³ bytes) = 0.25 FLOP/byte. At the A100's 1555 GB/s that traffic alone would take 0.354 s. (Real GPUs have L1 and L2 caches that reduce this; the point is the order of magnitude.)

**Tiled kernel.** The standard improvement uses shared memory. A block of T × T threads computes a T × T tile of C. It loops over the K dimension in steps of T. At each step, every thread loads one element of a T × T tile of A and one of B into shared memory, the block waits at a barrier, each thread then does T multiply-adds from shared memory, and the block waits again before overwriting the tiles. Each loaded element is now used T times, so global traffic falls by a factor T:

```cuda
#define TILE 32
// C = A * B for N x N row-major matrices; assumes N is a multiple of TILE.
__global__ void matmulTiled(const float* A, const float* B, float* C, int N)
{
    __shared__ float As[TILE][TILE];
    __shared__ float Bs[TILE][TILE];

    int row = blockIdx.y * TILE + threadIdx.y;
    int col = blockIdx.x * TILE + threadIdx.x;
    float acc = 0.0f;

    for (int t = 0; t < N / TILE; ++t) {
        As[threadIdx.y][threadIdx.x] = A[row * N + t * TILE + threadIdx.x];
        Bs[threadIdx.y][threadIdx.x] = B[(t * TILE + threadIdx.y) * N + col];
        __syncthreads();                       // tiles fully loaded
        for (int k = 0; k < TILE; ++k)
            acc += As[threadIdx.y][k] * Bs[k][threadIdx.x];
        __syncthreads();                       // done reading before next load
    }
    C[row * N + col] = acc;
}
// launch: dim3 block(TILE, TILE); dim3 grid(N / TILE, N / TILE);
//         matmulTiled<<<grid, block>>>(dA, dB, dC, N);
```

Reading it as hardware would. Each block is 32 × 32 = 1024 threads (the maximum block size) = 32 warps. Within a warp `threadIdx.x` varies fastest, so the global loads of `A[row*N + ... + threadIdx.x]` and `B[... * N + col]` are consecutive addresses: coalesced. In the inner loop, `As[threadIdx.y][k]` is the same word for every thread in a warp (a broadcast, no conflict) and `Bs[k][threadIdx.x]` reads 32 consecutive words (stride 1, no conflict). Shared memory use is 2 × 32 × 32 × 4 bytes = 8 KiB per block.

With T = 32 the global reads fall to 2N³ × 4 ÷ 32 = **17.2 GB**, intensity 2N³ ÷ (8N³ ÷ 32) = T ÷ 4 = **8 FLOP/byte**, a 32× reduction. Time at A100 bandwidth for that traffic: 17.2 × 10<sup>9</sup> ÷ 1555 × 10<sup>9</sup> = 11.0 ms. The FP32 compute time is 1.374 × 10<sup>11</sup> ÷ 19.49 × 10<sup>12</sup> = 7.05 ms. The two are now comparable, with memory still slightly ahead; larger tiles (or register tiling, where each thread computes several outputs) raise intensity further. With T = 16 the traffic is 34.4 GB (22 ms), memory-bound by a factor of 3. On tensor cores the same product at peak would take 1.374 × 10<sup>11</sup> ÷ 311.9 × 10<sup>12</sup> = 0.44 ms, but to keep them fed at 200 FLOP/byte requires far more reuse than 8 FLOP/byte, which is why production kernels combine tiling at several levels (a block tile in shared memory, a warp tile in registers) and why the library kernels are much more complex than this one. This is a preview of a central theme: tiling is how software creates locality, and the roofline chapter will plot these numbers.

```figure
id: tiled-matmul-steps
kind: animation
what: A step-through of C = A x B on a small example (N = 8, TILE = 4) showing the four C tiles, with one output tile highlighted. At each step t = 0 and t = 1 the animation highlights the A tile (row block, column block t) and the B tile (row block t, column block) being copied into shared memory, a barrier marker, the multiply-accumulate of the two tiles into the accumulator, and a second barrier. A counter shows global reads per step (2 x 4 x 4 = 32 elements) against the multiply-adds those reads enable (4 x 4 x 4 = 64 per step), and a toggle switches to the naive version with its per-element read count.
teaches: How tiles are staged in shared memory, why two barriers are needed, and how each loaded element is reused T times.
```

## How to read a GPU block diagram

Vendor block diagrams of a whole GPU (the A100 whitepaper's Figure 6 for the full GA100 die, the H100's equivalent) follow a common layout. Read them from the outside in.

1. **Count the repeated units.** The die is a grid of SMs grouped into clusters (GPCs, TPCs in NVIDIA's names). The text tells you how many are enabled: the full GA100 has 128 SMs, the A100 product has 108. A product that enables fewer units than the full die is common for large chips; the later chapter on yield and binning explains why.
2. **Find the shared resources outside the SMs.** The L2 cache (40 MB on A100, in partitions), the memory controllers with their HBM stacks (five stacks in the A100, ten 512-bit controllers), and the links to other GPUs and the host (NVLink, PCIe). Everything the SMs share, and so every contention point, lives here.
3. **Follow the data path.** From an SM, a load goes to L1, then across the on-chip network to an L2 slice, then to a memory controller and an HBM stack. The memory bandwidth is limited by the narrowest of these.
4. **Open one SM.** Find the partitions, the scheduler and register file in each, the execution units (FP32, INT32, FP64, tensor), the load/store units, and the shared memory/L1 block. The per-partition counts are what you multiply by SMs and clock to get peak throughput.
5. **Note what is absent.** There is no branch predictor, no reorder buffer and no large private cache per thread. That absence is the design.

## Common mistakes

- **Treating a warp as 32 independent threads.** The hardware issues one instruction for the warp; divergent branches serialise.
- **Launching too few threads.** A kernel with fewer resident warps than the memory system needs for latency hiding leaves the GPU idle. The vector-add arithmetic needs on the order of 1800 outstanding loads per SM at the assumed latency.
- **Chasing occupancy for its own sake.** Raising occupancy by cutting registers can force spills to memory and slow the kernel.
- **Uncoalesced access.** Indexing a row-major matrix with `threadIdx.x` along columns scatters a warp's loads; throughput can fall to 12.5 % or worse.
- **Shared-memory bank conflicts.** A 32 × 32 column access is 32-way serialised; pad by one word.
- **Forgetting a barrier, or placing one in divergent code.** Without `__syncthreads()`, threads read tiles that are not fully loaded; a barrier that only some threads of a block reach is an error.
- **Assuming blocks run together or in order.** They may run in any order, and blocks cannot synchronise with each other within a kernel.
- **Quoting a peak number without the dense/sparse, precision and clock qualifiers.** The 16× gap between FP32 and tensor-core FP16 on the same chip shows how much the qualifier matters.
- **Assuming CPU memory semantics.** Do not rely on per-SM L1 caches staying coherent with each other; use the scoped synchronisation described in the previous chapter.

## Check yourself

<details><summary>1. Compute the peak FP32 throughput of a hypothetical GPU with 80 SMs, 128 FP32 cores per SM and a 1.6 GHz boost clock. What is the peak if the same chip's tensor cores do 512 FMA per clock per SM?</summary>

FP32: 80 × 128 = 10,240 cores × 2 operations per FMA × 1.6 × 10<sup>9</sup> = 32.8 TFLOPS. Tensor: 80 SMs × 512 FMA per clock × 2 × 1.6 × 10<sup>9</sup> = 131.1 TFLOPS, 4× the FP32 figure.
</details>

<details><summary>2. A kernel uses 96 registers per thread and a block size of 128 threads. On an SM with 65,536 registers and a limit of 2048 threads, how many blocks fit and what is the occupancy?</summary>

Registers per block = 96 × 128 = 12,288. Blocks by registers = 65,536 ÷ 12,288 = 5.33, rounded down to 5. By threads, 2048 ÷ 128 = 16 (not limiting), and 32 blocks per SM is not limiting. So 5 blocks × 128 = 640 threads, occupancy 640 ÷ 2048 = 31 %. (Real hardware allocates registers in granules, which can lower it slightly.)
</details>

<details><summary>3. A warp executes `if (threadIdx.x % 4 == 0) { A } else { B }` where A and B take equal time. What fraction of lane-cycles are useful? What if the condition were `threadIdx.x / 32 == 0`?</summary>

With `% 4`, every warp has lanes of both kinds (lanes 0, 4, 8, ... take A), so each warp runs both A and B with masks: two passes, each using some of the lanes, so the warp takes twice the time of a non-divergent path and, across the two passes, 32 lane-slots of useful work happen in 64 lane-slots: 50 %. With `/ 32 == 0`, the condition is the same for all 32 threads of a warp (it depends only on the warp index), so no warp diverges and efficiency is 100 %.
</details>

<details><summary>4. 32 threads of a warp read floats at addresses base + 8 × threadIdx.x (bytes), with base 32-byte aligned. How many 32-byte sectors are touched and what fraction of the bytes fetched is used?</summary>

The stride is 8 bytes = 2 words. Thread k reads 4 bytes at offset 8k, so the 32 threads span 8 × 31 + 4 = 252 bytes, which is 8 sectors (256 bytes, since 252 bytes starting at an aligned address ends in the 8th sector). Useful bytes = 32 × 4 = 128 of the 256 fetched: 50 %, the stride-2 row of the table.
</details>

<details><summary>5. In the tiled matmul with N = 2048 and T = 16, what is the global-memory read traffic, and what is the arithmetic intensity (ignoring the write of C)?</summary>

Reads = 2N³ × 4 bytes ÷ T = 2 × 2048³ × 4 ÷ 16 = 2 × 8,589,934,592 × 4 ÷ 16 = 4,294,967,296 bytes = 4.29 GB. FLOPs = 2N³ = 17.18 × 10<sup>9</sup>. Intensity = 17.18 × 10<sup>9</sup> ÷ 4.29 × 10<sup>9</sup> = 4 FLOP/byte = T ÷ 4.
</details>

<details><summary>6. A vendor lists "2000 TFLOPS FP8" and "1000 TFLOPS FP16" for a chip and claims 3× the competitor's 650 TFLOPS FP16. List three questions you would ask before accepting the comparison.</summary>

(1) Are the figures dense or sparse? A "1000/2000" pair means the larger number uses structured sparsity, and a dense-versus-sparse comparison overstates by 2×. (2) Which precision and accumulation is each number, and is the competitor's 650 FP16 dense with the same accumulation? (3) Are they final, boost-clock figures for a shipping part and the same power class (TDP, system or chip)? Also worth asking: what fraction of peak real kernels achieve on each chip, and at what batch size and quality target.
</details>

## Go deeper

**Run it.** Free GPUs are available in browser notebooks. Compile the vector-add and tiled matmul above (the snippets in this chapter were not compiled), time them with CUDA events, repeat the measurement as described in the performance chapter, and compare achieved bandwidth and FLOPS with the peak figures you computed. Then change `TILE` from 16 to 32, remove the padding or barriers deliberately, and watch what changes. Use NVIDIA Nsight Compute to read the counters for coalescing, bank conflicts and occupancy for each variant.

**Read.** The A100 and H100 whitepapers are free and readable; look at the SM diagrams and the tensor-core sections, and note which figures each marks as preliminary. The CUDA Programming Guide's chapters on the programming model and on writing SIMT kernels are short. Chapter 10 of the second edition of *A Primer on Memory Consistency and Cache Coherence* covers GPU memory models.

**Books.** *Programming Massively Parallel Processors* by Kirk and Hwu teaches the model and the optimisation techniques used here (tiling, coalescing, occupancy) with code. *Computer Architecture: A Quantitative Approach* by Hennessy and Patterson has a chapter on data-level parallelism and GPUs.

**Where this goes next.** The next chapter, on what neural networks ask of hardware, counts FLOPs and bytes for GEMM, convolution and attention. After it, the roofline chapter turns the peak and bandwidth numbers computed here into a plot, and the chapter on systolic arrays shows a design that takes the tensor core's idea (a fixed matrix unit fed from local memory) further.
