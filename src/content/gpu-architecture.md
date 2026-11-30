---
title: "GPUs: thousands of threads, one instruction"
summary: Why a GPU trades single-thread speed for throughput, how threads, warps, blocks and streaming multiprocessors run your kernel, what divergence, coalescing and bank conflicts cost, and how tiling and tensor cores make matrix multiply fast.
level: advanced
minutes: 30
format: lessons
prerequisites: [multicore-coherence-consistency, performance-analysis]
needs:
  - out-of-order cores, branch prediction and SIMD lanes | modern-cpu-microarchitecture
  - caches, and tiling to reuse data that is already on chip | caches-memory-hierarchy
  - threads on several cores, and caches that may disagree | multicore-coherence-consistency
  - Little's law, latency and throughput | performance-analysis
  - the FP32 and FP16 number formats | binary-arithmetic-number-formats
reviewed: 2026-11-30
sources:
  - NVIDIA A100 Tensor Core GPU Architecture whitepaper (Ampere, 2020) | https://images.nvidia.com/aem-dam/en-zz/Solutions/data-center/nvidia-ampere-architecture-whitepaper.pdf
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper v1.02 (Hopper, 2022; copy hosted by LSU) | https://www.ece.lsu.edu/koppel/gp/refs/gtc22-whitepaper-hopper.pdf
  - NVIDIA H100 Tensor Core GPU datasheet (July 2023; copy hosted by a reseller) | https://openzeka.com/wp-content/uploads/2023/12/h100-datasheet-1.pdf
  - NVIDIA CUDA Programming Guide, 1.2 Programming Model | https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html
  - NVIDIA CUDA Programming Guide, 2.3 Writing SIMT Kernels | https://docs.nvidia.com/cuda/cuda-programming-guide/02-basics/writing-cuda-kernels.html
  - NVIDIA CUDA Programming Guide, 3.2 Advanced Kernel Programming | https://docs.nvidia.com/cuda/cuda-programming-guide/03-advanced/advanced-kernel-programming.html
  - NVIDIA CUDA C++ Best Practices Guide (coalescing, occupancy) | https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html
  - AMD ROCm HIP documentation, Hardware implementation | https://rocm.docs.amd.com/projects/HIP/en/latest/understand/hardware_implementation.html
  - Nagarajan, Sorin, Hill and Wood, A Primer on Memory Consistency and Cache Coherence, 2nd edition (2020), chapter 10 | https://pages.cs.wisc.edu/~markhill/papers/primer2020_2nd_edition.pdf
---

## Why this matters

Almost every neural network is trained and served on GPUs, and every new AI chip is measured against one. A GPU spends its silicon on thousands of simple arithmetic lanes instead of on making one thread fast. Knowing when that pays off, and what wastes it, is how you start to judge any accelerator.

## What you will be able to do

- Say how a GPU runs thousands of threads, and why it needs that many.
- Spot code that wastes a warp's work: split branches, scattered loads, bank conflicts.
- Explain how tiles and tensor cores make a matrix multiply fast.

## A CPU finishes one job fast, a GPU finishes many

A CPU core is built for **latency**: one thread finished as soon as possible, using branch prediction, out-of-order execution and big caches. A GPU is built for **throughput**: thousands of simple, slower lanes that together finish the most work per second.

```figure
id: cpu-vs-gpu-throughput
kind: interactive
what: Two chips side by side, a CPU of 8 cores that are mostly control and cache with a small arithmetic unit each, and a GPU that is a thin strip of control and cache over a 64 × 64 grid of 4,096 tiny lanes. A draggable dot on a log axis sets the number of independent jobs from 1 to 100,000; the cores and lanes in use light up, and two bars show the time until every job is done on each chip, with the first-result time under each bar. Toy numbers, marked illustrative, 1 time unit per job on a core and 20 per job on a lane.
teaches: The CPU always gives the first answer sooner, but with thousands of independent jobs the GPU finishes all of them far sooner; with few jobs most of the GPU sits idle.
```

<details class="more"><summary>More detail: where the silicon goes, and the price</summary>

The CPU spends transistors on control and caches to cut the time of one instruction stream. The GPU spends them on arithmetic units and register files. The NVIDIA A100 (whitepaper, 2020) has {{num:a100.sms}} streaming multiprocessors with 64 FP32 units each: 6,912 FP32 arithmetic units on one chip. The Google TPU paper made the same argument at the extreme: dropping the latency machinery lets a chip be "relatively small and low power" while carrying a huge arithmetic array.

The price is that the work must split into very many independent pieces. A task with one long chain of dependent steps runs poorly on a GPU: only one lane can work on it, and that lane is slow.

</details>

## Threads, warps, blocks and grids

You write a **kernel**, a function every thread runs on its own data. Threads are grouped into **blocks**, and one launch's blocks form a **grid**. The hardware runs threads 32 at a time as a **warp**, one instruction for all 32: **SIMT** (single instruction, multiple threads). Each block runs on one **SM** (streaming multiprocessor), the GPU's repeated core.

```figure
id: gpu-thread-hierarchy
kind: interactive
what: On the left, a grid of 4 × 3 thread blocks; one block is opened to show its threads as warps of 32 and the shared memory only that block can see. On the right, four SMs, each with slots for blocks and a thread count out of 2,048. Blocks are dragged from the grid onto the SMs (or all scheduled at once), and the block size is chosen from 128, 256, 512 or 1,024 threads; read-outs give how many blocks fit per SM and how many wait.
teaches: The programmer's grid of blocks of threads maps onto warps and SMs; a whole block always sits on one SM, and bigger blocks mean fewer fit at once.
```

<details class="more"><summary>More detail: the rules, a first kernel, and other GPU makers</summary>

**Rules from the CUDA Programming Guide.** A thread has its own registers and its own indices. Threads in a block can cooperate through fast on-chip **shared memory** and wait for each other at a barrier, `__syncthreads()`. A block can hold up to 1,024 threads on the A100. "All threads of a thread block are executed in a single SM", and "different thread blocks within the grid are scheduled among the available SMs and may be executed in any order". So blocks must never wait for each other (the other block may not be running yet), and the same program runs unchanged on a GPU with 20 SMs or 132. Blocks share results through main memory, atomic operations, or by ending the kernel and starting another.

**SIMT and SIMD.** Like the SIMD lanes of a CPU, the 32 threads of a warp share one fetched and decoded instruction, so the cost of fetching and scheduling it is spread over 32 operations. Unlike SIMD, each thread looks to the programmer like an ordinary thread with its own control flow, and the hardware sorts out branches (see the divergence lesson).

**A first kernel.** This vector add is from the CUDA Programming Guide:

```cuda
__global__ void vecAdd(float* A, float* B, float* C, int vectorLength)
{
    int workIndex = threadIdx.x + blockIdx.x * blockDim.x;
    if (workIndex < vectorLength)
    {
        C[workIndex] = A[workIndex] + B[workIndex];
    }
}
// launch with 256 threads per block, rounding the block count up:
// vecAdd<<<(n + 255) / 256, 256>>>(dA, dB, dC, n);
```

Each thread finds its element from its place in the block (`threadIdx.x`), its block's place in the grid (`blockIdx.x`) and the block size (`blockDim.x`). For n = 1,000,000: ⌈1,000,000 ÷ 256⌉ = 3,907 blocks, 1,000,192 threads, and the last block has 1,000,000 − 3,906 × 256 = 64 working threads and 192 idle ones (the `if` stops them). Each block is 256 ÷ 32 = 8 warps, and an A100 SM holds 2,048 ÷ 256 = 8 such blocks.

The kernel reads two 4-byte values and writes one, 12 bytes, for one addition: 1 ÷ 12 = 0.083 floating-point operations per byte. At {{num:a100.memBandwidth}}, 12 × 10<sup>6</sup> bytes take at least 7.7 µs, against about 0.05 µs for the arithmetic at the A100's FP32 peak, so memory sets the time by a factor of about 150. A launch this small is also dominated by fixed launch overhead: the model gives a lower bound, not a prediction.

**CUDA mapped to hardware.**

| Programming construct | Hardware |
|---|---|
| Thread | One lane of a warp, with its own registers in the SM's register file |
| Warp (32 threads) | The unit the scheduler issues one instruction to |
| Thread block | Stays on one SM for its whole life; shares its shared memory and barrier |
| Grid | All blocks of one launch, spread over the SMs in any order |
| `__shared__` variable | Space in the SM's shared memory |
| Local variables | Registers (spilled to memory if there are too many) |
| Global memory | The GPU's DRAM, reached through the L2 cache |

**Other makers.** AMD's ROCm documentation calls its SM a **compute unit (CU)**, "the fundamental execution block of AMD GPUs". AMD's warp, the **wavefront**, has "32 (RDNA) or 64 (CDNA) threads": RDNA is the consumer line, CDNA the data-centre line. A CDNA compute unit has four SIMD units of 16 single-precision ALUs each, and a **local data share (LDS)** that plays the role of shared memory. AMD's HIP language is close to CUDA, so the ideas transfer; sizes such as the wavefront width and bank count differ, so tuning needs the target's own documentation.

</details>

## Inside a streaming multiprocessor

An A100 SM is four identical partitions. Each has its own warp scheduler, a **register file** that keeps every resident thread's registers, and rows of arithmetic units. All four share 192 KB of L1 cache and shared memory. Because every warp's state stays in place, switching warps costs nothing.

```figure
id: a100-sm-diagram
kind: diagram
what: One A100 streaming multiprocessor after the whitepaper's Figure 7. An L1 instruction cache on top feeds four partitions in a 2 × 2 grid; each has an L0 instruction cache with a warp scheduler and dispatch unit, a 16,384 × 32-bit (64 KB) register file, 16 INT32, 16 FP32 and 8 FP64 units, one Tensor Core, 8 load/store units and a special-function unit. Below sit the 192 KB combined L1 data cache and shared memory (up to 164 KB shared) and four texture units. Clicking a unit lights it in all four partitions, and read-outs multiply it out per partition, per SM and for 108 SMs.
teaches: An SM is four partitions, each with its own scheduler, registers and execution units, sharing one data cache and shared memory, and per-SM counts times 108 give the chip totals.
```

<details class="more"><summary>More detail: numbers, memory levels, reading a GPU diagram</summary>

**Per SM (A100 whitepaper, 2020).** 64 FP32, 64 INT32 and 32 FP64 units, 4 tensor cores, a 256 KB register file (4 × 16,384 registers × 4 bytes), and 192 KB of L1 data cache and shared memory, of which up to 164 KB can be shared memory. Limits per SM: 64 warps (2,048 threads), 32 blocks and 65,536 32-bit registers, at most 255 registers per thread and 1,024 threads per block. Each scheduler issues one warp instruction per clock; a 32-thread FP32 instruction on 16 lanes takes 2 clocks to cover every thread. Across 108 SMs the registers total 27,648 KB, about two-thirds of the 40,960 KB L2 cache.

**The memory levels.** The CUDA guide calls the DRAM attached to the GPU "global memory, because it is accessible to all SMs". On the A100 it is **HBM2** (high-bandwidth memory: DRAM dies stacked beside the GPU on a very wide bus).

| Level | Who sees it | A100 (whitepaper, 2020) |
|---|---|---|
| Registers | one thread | 256 KB per SM, up to 255 per thread |
| Shared memory | one block | Software-managed, up to 164 KB per SM, in the same array as L1 |
| L1 data cache | one SM | Hardware-managed, shares the 192 KB array |
| L2 cache | whole GPU | 40 MB; kept coherent by hardware |
| Global memory (HBM2) | whole GPU | 40 GB at {{num:a100.memBandwidth}} |

The per-SM L1 caches are not kept coherent with each other, which is why GPU memory models name a **scope** (one block, the whole GPU, or the whole system) for each synchronisation, as the multicore chapter described.

**Reading a whole-GPU diagram** (the A100 whitepaper's Figure 6, or any vendor's):

1. **Count the repeated units.** SMs are grouped into clusters (GPCs and TPCs in NVIDIA's names). The full GA100 die has 128 SMs; the A100 product enables 108. Shipping fewer units than the die holds is common on big chips.
2. **Find what the SMs share.** The L2 cache, the memory controllers and their HBM stacks (five stacks and ten 512-bit controllers on the A100), and the links to the host and other GPUs. Every point of contention lives here.
3. **Follow a load.** SM, L1, the on-chip network, an L2 slice, a memory controller, an HBM stack. Bandwidth is set by the narrowest step.
4. **Open one SM** and multiply its counts by the number of SMs and the clock to get peak throughput.
5. **Note what is missing.** No branch predictor, no reorder buffer, no big private cache per thread. The absence is the design.

</details>

## Other warps hide the wait

A load from the GPU's main memory takes hundreds of cycles. The GPU does not guess or reorder to cover the wait: its warp scheduler simply issues another warp that is ready. With enough warps, every cycle does useful work.

```figure
id: warp-latency-hiding
kind: interactive
what: A cycle-by-cycle chart of one warp scheduler over 48 cycles. Each row is a warp whose cells show it issuing an instruction (its own colour), waiting for memory (pale blue) or ready but queued (outlined). Each warp issues 4 instructions, the last a load, then waits 20 cycles. A bottom row shows which warp the scheduler issued each cycle, red when it is idle. A handle under the last warp row is dragged down to add warps (1 to 8); read-outs give the busy share, from 17 % with one warp to 100 % with six, and the warps needed, (4 + 20) ÷ 4 = 6. Illustrative cycle counts.
teaches: Latency is hidden, not removed, by having enough other warps ready to issue while some wait; the number needed is (work + wait) ÷ work.
```

<details class="more"><summary>More detail: occupancy, and how many warps are enough</summary>

The CUDA Best Practices Guide puts it plainly: "executing other warps when one warp is paused or stalled is the only way to hide latencies and keep the hardware busy." Even an arithmetic result takes about 4 cycles before the next instruction can use it (compute capability 7.0, per the guide).

**Occupancy** is "the ratio of the number of active warps per multiprocessor to the maximum number of possible active warps". A block only fits on an SM if every resource it needs is free, so the A100's limits (2,048 threads, 32 blocks, 65,536 registers, 164 KB shared memory per SM) set it. For 256-thread blocks (ignoring the hardware's register allocation granularity, which can lower these slightly):

| Kernel resource use | Blocks per SM | Threads per SM | Occupancy |
|---|---|---|---|
| 32 registers per thread | min(65,536 ÷ 8,192 = 8, 2,048 ÷ 256 = 8) = 8 | 2,048 | 100 % |
| 64 registers per thread | 65,536 ÷ 16,384 = 4 | 1,024 | 50 % |
| 128 registers per thread | 65,536 ÷ 32,768 = 2 | 512 | 25 % |
| 255 registers per thread | 65,536 ÷ 65,280 = 1 | 256 | 12.5 % |
| 32 registers and 48 KB shared memory per block | 164 ÷ 48 = 3 | 768 | 37.5 % |

This is the central tension in GPU programming: a kernel that keeps more data in registers or shared memory runs fewer warps at once. The guide warns that "higher occupancy does not always equate to higher performance", but low occupancy "always interferes with the ability to hide memory latency".

**How many is enough?** Little's law from the performance chapter: bytes in flight = bandwidth × latency. With the A100's {{num:a100.memBandwidth}} and an assumed memory latency of 500 ns (an assumption for illustration, not a published figure): 1,555 × 10<sup>9</sup> × 500 × 10<sup>-9</sup> = 777,500 bytes must be in flight. Over 108 SMs that is about 7,200 bytes, or 1,800 outstanding 4-byte loads, per SM, which holds at most 2,048 threads. A kernel whose threads each have one 4-byte load in flight needs nearly full occupancy to keep memory busy. That, more than the number of arithmetic units, is why GPUs need so many threads.

</details>

## A split warp runs both paths

All 32 threads of a warp share one instruction. If some take an `if` and the rest take the `else`, the warp runs both paths one after the other, switching off the lanes not on each path. This is **divergence**. Different warps taking different paths cost nothing.

```figure
id: warp-divergence-timeline
kind: timing
what: A 32-lane warp drawn as a row of 32 squares, each lane coloured by the branch path it takes; clicking a lane flips its path, and presets give no divergence, a 16/16 if/else, odd and even lanes, and a 32-way switch. Below, one row per pass the warp must issue, with the lanes on that path lit and the others greyed, then a reconvergence row with all lanes active. Read-outs give the number of passes and the efficiency, 50 % for an even split and 1/32 for the switch.
teaches: A warp issues each distinct path in turn with the other lanes masked off, so efficiency in a branch is one divided by the number of paths its lanes take.
```

<details class="more"><summary>More detail: the guide's rules on divergence</summary>

The CUDA guide: "the warp executes each branch path taken, disabling threads that are not on that path", and "full efficiency is realized when all 32 threads of a warp agree on their execution path." Divergence only exists inside a warp, so a condition that is the same for all 32 threads, such as one based on `threadIdx.x / 32`, is free.

Since compute capability 7.0 the GPU "maintains execution state per thread, including a program counter and call stack" (independent thread scheduling). Threads can split and rejoin at a finer grain, and code may no longer assume a warp moves in lockstep: the guide warns this "can break code that relies on implicit warp-synchronous behavior" and asks for an explicit `__syncwarp()`. The cost rule is unchanged: a warp issues one instruction at a time for the threads on one path.

</details>

## Neighbours share one trip to memory

A warp's 32 loads are merged into as few 32-byte pieces of memory as possible. This is **coalescing**, and it works when neighbouring threads read neighbouring addresses. Shared memory is split into 32 **banks**; two threads reading different words in the same bank must take turns, a **bank conflict**.

```figure
id: coalescing-and-banks
kind: interactive
what: Two panels. Left, global memory as a row of 32-byte sectors with arrows from a warp's threads; dragging the orange tip of thread 1's arrow sets the stride between threads, and read-outs give the sectors touched and the share of bytes used (stride 1, 4 sectors, 100 %; stride 2, 8, 50 %; stride 4, 16, 25 %; stride 32, 32, 12.5 %). Right, shared memory as 32 banks with the bank number above each word; a warp reading a column of a [32][32] float array hits one bank 32 times, and clicking the dashed padding column makes the array [32][33], which spreads the column across all 32 banks.
teaches: How an address pattern decides how many memory transactions and bank cycles a warp needs, and that one word of padding removes a column's bank conflict.
```

<details class="more"><summary>More detail: the sector and bank arithmetic</summary>

**Coalescing.** On compute capability 6.0 and later, the CUDA Best Practices Guide says a warp's accesses are combined into 32-byte transactions; if thread k reads the k-th 4-byte word of an aligned array, the warp's 128 bytes come in four 32-byte transactions. Computed for other strides:

| Stride between threads (4-byte words) | 32-byte sectors | Bytes moved for 128 used | Efficiency |
|---|---|---|---|
| 1 | 4 | 128 | 100 % |
| 2 | 8 | 256 | 50 % (the guide's "50 % load/store efficiency") |
| 4 | 16 | 512 | 25 % |
| 32 | 32 | 1,024 | 12.5 % |

The guide's advice is "to maximize the ratio of bytes used to bytes transferred": read a row-major matrix with `threadIdx.x` running along the row.

**Banks.** "Successive 32-bit words map to successive banks", and each bank serves 32 bits per clock. Reads of the *same* word are broadcast and do not conflict. For a stride of s words, the conflict is gcd(s, 32)-way: stride 1 or 3 gives none, stride 2 gives 2-way, stride 4 gives 4-way, stride 32 gives 32-way. Declaring `smem[32][33]` makes a column's stride 33, and gcd(33, 32) = 1.

</details>

## Tiles in shared memory feed the tensor cores

A matrix multiply reads each number many times. A block copies a tile of A and of B into shared memory once, waits at a barrier, and then all its threads reuse them.

```figure
id: tiled-matmul-steps
kind: animation
what: C = A × B with 8 × 8 matrices and 4 × 4 tiles, drawn as the three matrices in tiles. The learner clicks a tile of C to choose the block's output, then steps through t = 0 and 1: the A tile and B tile copied into shared memory, a barrier, the multiply-adds into the accumulator, and a second barrier. Counters give 32 global reads and 64 multiply-adds per step, 64 reads for 128 multiply-adds in all, and a toggle shows the naive kernel's 256 reads, every element fetched 4 times.
teaches: How tiles are staged in shared memory, why two barriers are needed, and how each loaded element is reused as many times as the tile is wide.
```

<details class="more"><summary>More detail: the tiled kernel, and the traffic it saves</summary>

For N × N matrices with N = 4096 in FP32: 2N³ = 1.37 × 10<sup>11</sup> floating-point operations. The **naive kernel** gives one thread per output, reading a row of A and a column of B: 2N³ × 4 bytes = 549.8 GB from memory if no cache helps, 0.25 operations per byte, and 0.354 s at {{num:a100.memBandwidth}}.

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
```

**Reading it as hardware.** A block is 32 × 32 = 1,024 threads, 32 warps. `threadIdx.x` changes fastest within a warp, so both global loads read consecutive addresses (coalesced). In the inner loop `As[threadIdx.y][k]` is one word for the whole warp (a broadcast) and `Bs[k][threadIdx.x]` is stride 1: no bank conflicts. The tiles take 2 × 32 × 32 × 4 = 8 KiB of shared memory.

**The saving.** With tile width T the reads fall by T: for T = 32, 17.2 GB and T ÷ 4 = 8 operations per byte, 11.0 ms at full bandwidth against 7.05 ms for the arithmetic at FP32 peak. With T = 16 it is 34.4 GB, 22 ms. Tensor cores (next drawing) would do the arithmetic in 0.44 ms but need about 200 operations per byte to stay fed, which is why production kernels tile again in registers and are far more complex than this one.

</details>

A **tensor core** goes further: it multiplies two small tiles in hardware, 16 times the multiply-adds per clock of an A100's ordinary FP32 lanes.

```figure
id: tensor-core-race
kind: interactive
what: Top, one tensor core's work in one clock, drawn as an 8 × 4 tile of A to the left of an 8 × 8 tile of C and a 4 × 8 tile of B above it; clicking a square of C lights the row of A and column of B that feed it (4 multiply-adds), with the totals 8 × 4 × 8 = 256 per tensor core and, per SM per clock, 64 on the FP32 lanes against 4 × 256 = 1,024 on the tensor cores. Bottom, a race of the same 64 × 64 × 64 product (262,144 multiply-adds) on one SM: a clock marker dragged along an axis from 0 to 4,096 fills a bar for the FP32 lanes (4,096 clocks) and one for the tensor cores (256 clocks). A read-out gives the whole A100's peaks, 19.5 TFLOPS FP32 and 311.9 TFLOPS FP16 on tensor cores.
teaches: A tensor core does a whole small matrix multiply per clock, so the same product finishes 16 times sooner than on the FP32 lanes, if the data can keep up.
```

<details class="more"><summary>More detail: why tensor cores, and peaks from a spec sheet</summary>

**What it computes.** A matrix multiply-accumulate, D = A × B + C, on small tiles. Each A100 tensor core does 256 FP16 **FMA** (fused multiply-add) operations per clock, "an 8x4x8 mixed-precision matrix multiplication" (FP16 inputs, results added in FP32). The whitepaper says A100 tensor cores give "peak mixed-precision compute performance that is 16x higher than standard FP32 FMA operations". They also take BF16, TF32, INT8 and other inputs, a topic for the number-formats chapter.

**Why build them.** The ordinary lanes fetch, issue and read registers for every multiply. One tensor-core instruction does many, and its inputs are shared across the warp's 32 threads: for matrix multiply the A100 "issues 8x fewer instructions and performs 2.9x fewer register file accesses" than the V100 before it. When fetching and register reads cost more energy than the arithmetic, make each instruction do more arithmetic. Systolic arrays, a later chapter, take this further.

**Peak from the parts.** Peak **FLOPS** (floating-point operations per second; TFLOPS = 10<sup>12</sup>) = units × operations per unit per clock × clock. An FMA counts as 2 operations. The whitepaper's peaks use the {{num:a100.boostClock}} boost clock.

- FP32: 108 SMs × 64 lanes × 2 × 1.41 × 10<sup>9</sup> = 19.49 TFLOPS; published {{num:a100.fp32}}.
- FP16 on tensor cores: 108 × 4 × 256 × 2 × 1.41 × 10<sup>9</sup> = 311.9 TFLOPS; published {{num:a100.fp16Tensor}}. The second published figure, 624, assumes structured sparsity, which only networks pruned to a set pattern can use.
- Memory: a 5,120-bit bus at 1,215 MHz, two transfers per clock: 640 bytes × 2 × 1.215 × 10<sup>9</sup> = {{num:a100.memBandwidth}}.
- Balance: 311.9 TFLOPS ÷ 1.555 TB/s = 200 operations per byte for tensor-core FP16, 12.5 for FP32. Below that a kernel waits on memory; the roofline chapter builds on this.

**Reading a spec table critically.** The 2022 H100 whitepaper (v1.02) listed the H100 SXM5 with 132 SMs and 528 tensor cores, but its footnote calls the figures "preliminary", the boost clock "Not Finalized", and gives FP16 tensor as 1000/2000 TFLOPS (dense/sparse), FP32 as 60 TFLOPS and memory at 3000 GB/s. The shipping datasheet (2023) gives {{num:h100.fp16TensorDense}} dense (1,979 with sparsity), 67 TFLOPS FP32, {{num:h100.memBandwidth}}, and a TDP (thermal design power, the cooling target, not measured power) of up to 700 W. So: use the datasheet, compare dense with dense and the same precision, and remember a peak needs a clock. The H100's balance, 989.5 ÷ 3.35 ≈ 295 operations per byte, is higher than the A100's 200: newer chips need more reuse per byte to stay fed.

</details>

## Common mistakes

- **Treating a warp as 32 independent threads.** A split branch runs both paths.
- **Launching too few threads.** Then nothing covers the wait for memory.
- **Scattered or same-bank reads.** Neighbouring threads should read neighbouring addresses; pad a 32 × 32 shared array by one word per row.
- **Forgetting a barrier.** Threads then read a tile before it is loaded.
- **Quoting "TFLOPS" without the unit.** The A100's tensor cores do 16 times the work of its FP32 lanes.

## Check yourself

<details><summary>1. You must answer one request as fast as possible, and it is a single chain of steps where each needs the previous result. CPU or GPU, and why?</summary>

The CPU. Only one lane can work on a dependent chain, and a GPU lane is slow; the GPU's advantage needs thousands of independent jobs. The CPU's branch prediction, out-of-order execution and caches exist to make exactly this kind of single thread fast.
</details>

<details><summary>2. In a warp, lanes 0, 4, 8, … 28 take the if and the other lanes take the else; both sides take the same time. What share of the lane slots does useful work? What if all 32 lanes took the if?</summary>

Two paths, so the warp issues two passes: 8 lanes work in the first, 24 in the second. 32 useful lane slots out of 64: 50 %. If all lanes take the if, there is one pass and 100 %.
</details>

<details><summary>3. Each warp does 5 cycles of work, then waits 45 cycles for memory. How many warps keep one scheduler busy every cycle? What share is busy with 4 warps?</summary>

(5 + 45) ÷ 5 = 10 warps. With 4 warps: 4 × 5 = 20 busy cycles in every 50, 40 %.
</details>

<details><summary>4. A warp's 32 threads each read a 4-byte float, thread k at byte 8 × k from an aligned start. How many 32-byte pieces are fetched, and what share of the fetched bytes is used?</summary>

The threads span bytes 0 to 251, which lie in 8 pieces of 32 bytes (256 bytes). 32 × 4 = 128 bytes are used: 50 %.
</details>

<details><summary>Challenge (uses More detail): 5. A kernel uses 96 registers per thread and 128-thread blocks. On an A100 SM (65,536 registers, 2,048 threads, 32 blocks), how many blocks fit and what is the occupancy?</summary>

Registers per block = 96 × 128 = 12,288; 65,536 ÷ 12,288 = 5.33, so 5 blocks. Threads allow 2,048 ÷ 128 = 16 and the block limit is 32, so registers decide. 5 × 128 = 640 threads: 640 ÷ 2,048 = 31 %. Register allocation granularity can lower it slightly.
</details>

<details><summary>Challenge (uses More detail): 6. A GPU has 80 SMs with 128 FP32 lanes each and a 1.6 GHz boost clock. What is its FP32 peak? Its tensor cores do 512 FMA per clock per SM: what is that peak?</summary>

FP32: 80 × 128 × 2 × 1.6 × 10<sup>9</sup> = 32.8 TFLOPS. Tensor: 80 × 512 × 2 × 1.6 × 10<sup>9</sup> = 131.1 TFLOPS, 4 times the FP32 figure.
</details>

<details><summary>Challenge (uses More detail): 7. In the tiled matmul with N = 2048 and tile width 16, how many bytes are read from global memory, and how many operations per byte (ignoring the write of C)?</summary>

Reads = 2N³ × 4 ÷ T = 2 × 2048³ × 4 ÷ 16 = 4.29 × 10<sup>9</sup> bytes. Operations = 2N³ = 17.18 × 10<sup>9</sup>. 17.18 ÷ 4.29 = 4 operations per byte, which is T ÷ 4.
</details>

<details><summary>Challenge (uses More detail): 8. A vendor lists "2000 TFLOPS FP8" and "1000 TFLOPS FP16" and claims 3 times a rival's 650 TFLOPS FP16. Name three questions to ask first.</summary>

Dense or sparse? A sparse figure is twice the dense one. Same precision and accumulation on both sides? Final figures for a shipping part, at a stated clock and the same power class (TDP)? Also: what share of peak real kernels reach on each chip.
</details>

## Go deeper

**Run it.** Free notebook GPUs can run the vector add and the tiled matmul (the snippets here were not compiled). Time them, change `TILE` from 16 to 32, remove a barrier or the padding on purpose, and read the coalescing, bank-conflict and occupancy counters in NVIDIA Nsight Compute.

**Read.** The A100 and H100 whitepapers (SM diagrams and tensor-core sections), the CUDA Programming Guide's short programming-model chapters, and chapter 10 of *A Primer on Memory Consistency and Cache Coherence*. Books: *Programming Massively Parallel Processors* (Kirk and Hwu) and Hennessy and Patterson's *Computer Architecture: A Quantitative Approach*.

**Next:** what neural networks ask of hardware, counting operations and bytes for matrix multiply, convolution and attention.
