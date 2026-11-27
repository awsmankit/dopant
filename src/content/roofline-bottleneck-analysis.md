---
title: "The roofline model and finding the bottleneck"
summary: Build a roofline for a real chip from its datasheet, place matrix multiplies, attention and decode on it, and read from the plot whether to fuse, tile, batch or quantise.
level: advanced
minutes: 50
prerequisites: [ai-workloads-on-hardware]
reviewed: 2026-11-27
sources:
  - Roofline. An Insightful Visual Performance Model for Floating-Point Programs and Multicore Architectures (Williams, Waterman, Patterson; UC Berkeley tech report EECS-2008-134, 2008) | https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.pdf
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., ISCA 2017) | https://arxiv.org/abs/1704.04760
  - NVIDIA A100 Tensor Core GPU Architecture whitepaper (2020) | https://images.nvidia.com/aem-dam/en-zz/Solutions/data-center/nvidia-ampere-architecture-whitepaper.pdf
  - NVIDIA H100 Tensor Core GPU datasheet (July 2023; copy hosted by a reseller) | https://openzeka.com/wp-content/uploads/2023/12/h100-datasheet-1.pdf
  - GPU Performance Background User's Guide (NVIDIA; ops:byte ratio, V100 example) | https://docs.nvidia.com/deeplearning/performance/dl-performance-gpu-background/index.html
  - Nsight Compute Profiling Guide (NVIDIA; roofline charts in the Speed Of Light section) | https://docs.nvidia.com/nsight-compute/ProfilingGuide/index.html
  - Efficiently Scaling Transformer Inference (Pope et al., 2022; memory time versus compute time) | https://arxiv.org/abs/2211.05102
  - FlashAttention (Dao et al., 2022; GPU memory hierarchy bandwidths, fusion) | https://arxiv.org/abs/2205.14135
---

## Why this matters

The first question in AI-chip design is whether a workload is limited by the arithmetic units or by the memory. The answer decides what you spend silicon on. If compute limits a workload, you add multipliers. If memory limits it, extra multipliers sit idle, and you need more bandwidth, more on-chip memory, or a smaller data format. The roofline model answers the question in one picture, from two numbers about the chip and one about the kernel.

The model is also how published AI hardware is compared and critiqued. The 2017 paper on Google's first TPU uses it to explain why four of its six production neural networks ran far below the chip's peak and what to change. In practice, designers use it in the first week of a project, before any RTL exists, to rule out architectures that cannot work. You will use the same method here: take a datasheet, draw the roofs, place the workloads, and read off the advice.

## What you will be able to do

- State the roofline bound, derive it from two time limits, and compute a chip's ridge point from its spec sheet.
- Build a roofline for a chip at several precisions, with dated and sourced numbers, and place kernels on it.
- Compute how much of peak a kernel can reach from its arithmetic intensity alone.
- Predict the effect of fusion, tiling, larger batches and quantisation, and put numbers on each.
- Explain what a basic roofline does not capture, and which measurements to take next.

## Core ideas

### Two limits, one formula

A kernel does F floating-point operations and moves B bytes between DRAM and the chip. The chip can do at most π FLOP/s (its peak compute) and can move at most β bytes/s (its peak memory bandwidth). The kernel cannot finish faster than either limit allows:

**time ≥ F / π** (compute time) and **time ≥ B / β** (memory time)

If compute and data movement overlap perfectly, the time is the larger of the two. Achieved performance is P = F / time, so

**P ≤ min(π, β × I)** where **I = F / B** is the arithmetic intensity.

The second term comes from F / (B / β) = β × I. This is the formula in Williams, Waterman and Patterson's 2008 report, written there as Attainable GFlops/sec = Min(Peak Floating Point Performance, Peak Memory Bandwidth × Operational Intensity). It is a bound, not a prediction: a real kernel lands on or below the line.

Plotted on log-log axes with intensity on the x axis and performance on the y axis, β × I is a straight line with slope 1 (a diagonal, since log P = log β + log I) and π is a horizontal line. Together they form a roof: a slanted part on the left, where bandwidth limits you, and a flat part on the right, where compute limits you.

```figure
id: roofline-anatomy
kind: plot
what: A log-log plot with arithmetic intensity (FLOP per byte, 0.1 to 10000) on the x axis and performance (TFLOPS, 0.1 to 1000) on the y axis. A diagonal line labelled "bandwidth roof, slope 1" meets a horizontal line labelled "peak compute" at a marked ridge point. The region under the diagonal is shaded "memory-bound", the region under the flat part "compute-bound". A dashed vertical line at a chosen intensity meets the roof at the attainable performance, and a point below it is labelled "measured", with the gap labelled "headroom".
teaches: How the two limits form one roof, where the ridge sits, and that a kernel's intensity fixes its ceiling before any tuning.
```

### Operational intensity: which bytes count

Williams et al. define **operational intensity** as operations per byte of DRAM traffic, and count only bytes that reach main memory after the cache hierarchy has filtered them. A value that is loaded once and reused from cache a hundred times counts once. That is why the model reflects tiling and cache size: a better-blocked kernel moves fewer DRAM bytes for the same FLOPs and so moves right on the x axis. The previous chapter's "minimum bytes" is the best case of this quantity, and measured DRAM traffic is the real one.

The same idea works one level up or down. Count bytes at the L2 cache, and you get a different intensity and a different roof. The TPU paper redefines the x axis as operations per byte of weights read from DRAM, because the weights of its networks do not fit on chip while the activations do.

### The ridge point

The roofs meet where π = β × I, at

**I\* = π / β**

the **ridge point**. It is the minimum intensity at which the chip can reach its peak compute. The paper's reading is the useful one: if the ridge is far to the right, only kernels with very high intensity can use the chip fully; if it is far to the left, almost any kernel can. The ridge is also the amount of arithmetic the chip needs per byte to stay busy, so it tells you how much data reuse the software and on-chip memory must deliver.

### A roofline from a datasheet

Peak compute is not one number. It depends on the data format and on whether the matrix units are used. The A100 whitepaper (2020, for the 40 GB model) lists, among others, the peak rates below, all at the boost clock. Its memory is five active HBM2 stacks on a 5120-bit interface at 1215 MHz double data rate, which the whitepaper states as 1555 GB/s. I computed the ridge points as π / β.

| A100 40 GB (2020 whitepaper) | Peak π (TFLOPS) | Ridge (FLOP per byte) |
|---|---|---|
| FP16 or BF16 on Tensor Cores, dense | 312 | 200.6 |
| TF32 on Tensor Cores, dense | 156 | 100.3 |
| FP16, ordinary (non-tensor) cores | 78 | 50.2 |
| FP32, ordinary cores | 19.5 | 12.5 |

The 312 TFLOPS can be reproduced from the architecture description: 108 SMs, each with 4 Tensor Cores doing 256 FP16 fused multiply-adds per cycle, at a 1410 MHz boost clock. 108 × 4 × 256 × 2 FLOP × 1.41 × 10<sup>9</sup> = 311.9 × 10<sup>12</sup>. The whitepaper also gives a sparse figure that is twice the dense one (624 TFLOPS), which needs a weight pattern that the model must be pruned to. **Always use the dense number unless your kernel really is sparse.** Different precisions have different ridge points on the same chip, which is the first lesson: a faster number format makes the ridge move right, and the same kernel can switch from compute-bound to memory-bound.

Comparing three generations of NVIDIA data-centre GPUs shows the trend (each from its vendor document, with the year):

| GPU (document, year) | FP16 Tensor, dense (TFLOPS) | Memory bandwidth (GB/s) | Ridge |
|---|---|---|---|
| V100 (A100 whitepaper comparison table, 2020) | 125 | 900 | 139 |
| A100 40 GB (whitepaper, 2020) | 312 | 1555 | 201 |
| H100 SXM (datasheet, July 2023) | 989.5 | 3350 | 295 |

For the H100 the datasheet lists 1979 TFLOPS for FP16 Tensor Core with a footnote "with sparsity"; I halved it to get the dense value, because the footnote marks the figure as "With sparsity". The ridge point rose from 139 (V100) to 201 (A100, 2020) to 295 (H100, 2023). Compute grew faster than bandwidth, so kernels need more reuse each generation. The memory chapter returns to this trend.

NVIDIA's performance guide uses the same quantity under the name ops:byte ratio, and notes that it depends on which memory you measure against: for the V100 it quotes 125 TFLOPS against about 900 GB/s of off-chip bandwidth and 3.1 TB/s of L2 bandwidth, giving a ratio between 40 and 139.

```figure
id: roofline-a100-precisions
kind: plot
what: Roofline plot for the A100 40 GB with a shared bandwidth diagonal of 1555 GB/s and four horizontal roofs at 19.5 (FP32), 78 (FP16 non-tensor), 156 (TF32 tensor) and 312 (FP16/BF16 tensor) TFLOPS. The ridge points are marked at 12.5, 50.2, 100.3 and 200.6 FLOP per byte. Log-log axes, intensity 0.1 to 10000.
teaches: One memory system, several compute ceilings: a faster precision raises the roof and moves the ridge to the right.
```

### Placing kernels on the A100 roofline

With the ridge of 200.6 FLOP per byte for FP16 Tensor Core math, each kernel from the previous chapter lands as follows. Attainable performance is min(312 TFLOPS, 1555 GB/s × I). All FP16, minimum-traffic intensity.

| Kernel | Intensity I | Attainable (TFLOPS) | % of peak | Region |
|---|---|---|---|---|
| ReLU or other simple element-wise op | 0.25 | 0.39 | 0.12% | memory |
| Residual add | 0.17 | 0.26 | 0.08% | memory |
| Linear layer, 4096 × 4096, 1 token | 1.0 | 1.55 | 0.50% | memory |
| Decode attention over the KV cache | 1.0 | 1.56 | 0.50% | memory |
| Same linear layer, 8 tokens | 8.0 | 12.4 | 4.0% | memory |
| Same, 64 tokens | 62 | 96.5 | 30.9% | memory |
| Same, 128 tokens | 120 | 187 | 60.0% | memory |
| Same, 256 tokens | 228 | 312 | 100% | compute |
| Square GEMM, 4096 × 4096 × 4096 | 1365 | 312 | 100% | compute |
| Fused attention, 2048 tokens, prefill | 1024 | 312 | 100% | compute |

The linear layer reaches the ridge at 223 tokens, from solving the intensity formula for I = 201. For a square GEMM with FP16 operands, the intensity n / 3 passes 200.6 at n = 602, so a matrix multiply smaller than about 600 × 600 × 600 cannot be compute-bound on this chip even with ideal reuse.

The element-wise rows say something simpler: whatever you do, those kernels use less than 1% of the arithmetic. They are not slow because they are poorly written, they are slow because they have nothing to compute, and the only way to speed them up is to move fewer bytes.

### What the plain roofline leaves out

The roofline is an upper bound with a few assumptions: perfect overlap of compute and memory, one memory level that matters, and enough parallelism to reach both peaks. Real kernels fall below it for four reasons, and each has a standard extension.

**Ceilings.** Williams et al. add lower horizontal and diagonal lines for things that stop a kernel reaching the roof: no SIMD, unbalanced multiply and add, poor memory-access patterns. You cannot cross a ceiling without performing the matching optimisation, and the gap between ceilings estimates what it is worth. On the A100 the FP16 non-tensor roof at 78 TFLOPS is such a ceiling for a kernel that fails to use Tensor Cores: 4× below the Tensor roof.

**A hierarchy of roofs.** Each level of memory has its own bandwidth, and a kernel has a different intensity at each level (fewer bytes at the L2 than at the registers, fewer still at DRAM). Plotting one roof per level is a **hierarchical roofline**. The FlashAttention paper draws the memory hierarchy of a GPU with 40 GB of HBM: on-chip SRAM at 19 TB/s and 20 MB, HBM at 1.5 TB/s. A kernel that is fine against DRAM can still be limited at the L2 or the shared memory.

**Latency and parallelism.** To sustain bandwidth β against a memory with latency L, the chip needs about β × L bytes in flight (Little's law). With an assumed round trip of 600 ns, which I chose for illustration, the A100 needs about 933 KB of outstanding requests spread across its SMs; a kernel with too few threads or too small a footprint stays under the diagonal because it never has enough requests in flight. Likewise a kernel that launches too few thread blocks leaves some SMs idle and sits below the horizontal roof. These are **latency-bound** and **parallelism-bound** regimes; the roofline shows only the gap, not the cause.

**Utilisation of the matrix unit.** The TPU's CNN1 had a very high operational intensity (1750) and still reached only 14.1 of 92 TOPS. The paper's counters show that the matrix unit was active for less than half of the cycles, and that on active cycles only about half of its 65,536 MACs held useful weights, because some layers have shallow feature depths. The roofline said it could run faster, and the counters said why it did not.

### Moves you can read from the plot

The plot gives you four ways to improve a kernel, and each is a move on the plot:

1. **Raise intensity at fixed FLOPs** by moving fewer bytes: fuse operations, tile for reuse, or use a smaller data format. This is a move to the right.
2. **Raise the intensity of a shared resource** by amortising weights over more tokens: batch more requests. Also a move to the right.
3. **Move up to the roof** if you are below it: better tiling, more parallelism, using the matrix units.
4. **Change the roof**: a faster number format raises the flat part, a faster memory raises the diagonal. This is a hardware change.

Numbers for each, on the A100 40 GB (all lower bounds on time, assuming perfect overlap).

**Fusion.** A feed-forward activation tensor of 2048 × 16384 FP16 values is 67.1 MB. Three element-wise operations on it in separate kernels each read and write the tensor: 3 × 134.2 = 402.7 MB, which takes 259 µs at 1555 GB/s. Fused into one kernel the traffic is 134.2 MB, 86 µs, a 3× saving with no hardware change. For attention at 2048 tokens, d<sub>model</sub> = 4096 and 32 heads, the unfused version moves about 1141 MB (Q, K, V, O and the score matrix four times) and has an intensity of 60 FLOP per byte; the fused one moves 67 MB at an intensity of 1024. At the A100 roofs, that is a bound of 734 µs against 220 µs.

**Tiling.** Consider a GEMM that holds a T × T tile of C on chip and streams the matching strips of A and B. Each step loads 2T values of A and B and does 2T² FLOPs, so intensity against DRAM is T / b, which is T / 2 in FP16. To reach the ridge of 201 you would need T ≥ 401, which means 401 × 401 × 4 B = 643 KB (628 KiB) of FP32 accumulators for that one tile, plus space for the operands. Real GPU kernels use smaller tiles and rely on the L2 cache (40 MB on the A100) to share loads between tiles, which is why the L2 and shared memory sizes are part of the roofline argument. Intensity at DRAM level is a function of on-chip capacity.

**Quantisation.** Halving the bytes per weight doubles the decode intensity of a linear layer: 2M / b is 1 at M = 1 for FP16, 2 for INT8, 4 for 4-bit weights, and the attainable memory-bound speed rises in proportion. Quantisation also raises the roof, because lower precisions have higher peak rates, so it moves a kernel in both directions at once.

### Measuring

A roofline needs three measurements for a real kernel: the FLOPs performed, the DRAM bytes moved, and the time. Profilers supply them from hardware counters. NVIDIA's Nsight Compute, for example, lists roofline charts (including a hierarchical Tensor Core chart) in its Speed Of Light analysis. The achieved FLOP/s is the FLOP counter divided by time; the intensity is the FLOP counter divided by the DRAM byte counter. Check the profiler's FLOP definition against the one you use, since a fused multiply-add may count once or twice. The two peaks should be measured too, with a large GEMM and a streaming-copy benchmark, because datasheet peaks are rarely reached: in the 2008 report, Table 1 lists a Xeon E5345 system with a peak DRAM bandwidth of 21.3 GB/s for reads and a measured Stream figure of 5.9 GB/s.

### Beyond one chip

Anything with a bandwidth can be a roof. When a model is split across chips, each chip has a **network intensity**: FLOPs done per byte it must send or receive. The H100 SXM datasheet (2023) lists 900 GB/s of NVLink bandwidth and 128 GB/s for PCIe Gen5. At the dense FP16 peak of 989.5 TFLOPS, that is 1099 FLOP per byte of NVLink traffic and 7730 per byte over PCIe. A step that communicates more often than that, per unit of math, is network-bound. The interconnect chapter derives communication volumes; the point here is that the same plot, with a new x axis, carries over.

## Worked examples

### Decode throughput against batch size

Take the 32-layer, d<sub>model</sub> = 4096 model from the previous chapter: 6.44 × 10<sup>9</sup> parameters, 12.9 GB of FP16 weights, a KV cache of 1.07 GB per sequence at a 2048-token context, and 2N FLOPs per token plus 4 × 2048 × 4096 × 32 for attention. Put it on a chip with the A100's 312 TFLOPS and 1555 GB/s. For a decode step with B sequences, the memory time is (weights + B × cache) / β, and the compute time is B × FLOPs per token / π; the step takes the larger, which gives tokens per second = B / time.

| Batch B | Memory time (ms) | Compute time (ms) | Tokens/s | Tokens/s if the cache were free |
|---|---|---|---|---|
| 1 | 8.98 | 0.045 | 111 | 121 |
| 8 | 13.81 | 0.36 | 579 | 965 |
| 64 | 52.48 | 2.86 | 1220 | 7724 |
| 256 | 185.06 | 11.45 | 1383 | 24214 |

At batch 1 the chip spends 8.98 ms per token reading 12.9 GB of weights plus a cache of 1.07 GB, and only 0.045 ms computing. If only the weights counted, the decode speed would keep climbing with batch until the compute roof near B ≈ 200. With a multi-head cache, throughput flattens: as B grows, each sequence adds 1.07 GB of traffic, and the speed approaches 1555 GB/s / 1.07 GB = 1448 tokens per second whatever the batch. The roofline says that for this model and context, the lever is the cache (fewer key-value heads, smaller cache formats, shorter context), not the multipliers.

Capacity is the second wall. On a 40 GB device the weights leave room for (40 − 12.9) / 1.07 = 25 sequences at this context, so the batch-64 row would not fit, and 80 GB would allow 62. The memory chapter treats capacity and bandwidth together.

```figure
id: decode-throughput-vs-batch
kind: plot
what: Line plot of decode tokens per second (y axis, 0 to 25000) against batch size (x axis, log scale 1 to 512) for the 6.4 B-parameter model on a chip with 312 TFLOPS and 1555 GB/s. Two curves: "with multi-head KV cache" climbing 111, 579, 1220, 1383 and flattening towards 1448, and "weights only" climbing to a plateau of about 24,000 where it meets the compute roof at B near 200. A vertical line marks the 25-sequence capacity limit for 40 GB.
teaches: Batching moves weight reads to the right on the roofline but cannot help the KV cache, so throughput saturates far below the compute roof until the cache itself is shrunk.
```

### The first TPU against its roofline

The TPU paper (Jouppi et al., ISCA 2017) lists the chip's peak as 92 TOPS and its DDR3 weight memory bandwidth as 34 GB/s, with a ridge it gives as 1350 operations per weight byte. The headline numbers do not divide to that: 92 × 10<sup>12</sup> / 34 × 10<sup>9</sup> = 2706. The answer is that the 92 TOPS counts a multiply and an add separately (256 × 256 MACs × 2 × 700 MHz = 91.75 TOPS), while the paper's intensity axis counts a MAC as one operation: 256 × 256 × 700 MHz / 34 GB/s = 1349. The same halving explains the paper's ridge of 13 for the Haswell CPU (1.3 TFLOPS over 51 GB/s is 25, half of it 12.7) and 9 for the K80 GPU die (2.8 TFLOPS over 160 GB/s is 17.5, half 8.75). Table 1 of the paper supports this reading, since for the MLPs the "ops per weight byte" equals the batch size (200 and 168), which is true only if one MAC is one op. This is my reading of the paper, not a statement in it.

Using it, the roofline bound for each of the six production networks is min(92, 2 × 34 GB/s × I) TOPS, with I the paper's operations per weight byte (Table 1) and the measured TOPS from its Table 3:

| Network | I (MAC per weight byte) | Bound (TOPS) | Measured (TOPS) | Measured / bound |
|---|---|---|---|---|
| MLP0 | 200 | 13.6 | 12.3 | 90% |
| MLP1 | 168 | 11.4 | 9.7 | 85% |
| LSTM0 | 64 | 4.4 | 3.7 | 85% |
| LSTM1 | 96 | 6.5 | 2.8 | 43% |
| CNN0 | 2888 | 92 | 86.0 | 93% |
| CNN1 | 1750 | 92 | 14.1 | 15% |

The four MLP and LSTM networks sit on the sloped part of the roof, which is why the paper says that "the MLPs and LSTMs are memory bound", and three of them run at 85% to 90% of their bound. LSTM1 and CNN1 are the instructive cases: both are far below their roof. For CNN1 the paper's counters attribute the gap to idle matrix-unit cycles and half-empty weight tiles. For LSTM1 its Table 3 shows the matrix unit active in only 10.5% of cycles, with RAW pipeline stalls of 10.6% in addition to the weight stalls. A roofline tells you the best you could do, and the counters tell you why you did not.

The paper then asks what a better memory would do. Replacing the DDR3 weight memory with the GDDR5 of the K80 would raise bandwidth by more than a factor of five and move the ridge from 1350 to 250, and the performance model predicts a geometric-mean speedup of 2.6 and a weighted-mean speedup of 3.9. Increasing the clock rate alone changes almost nothing, because the networks that matter are under the sloped roof.

## How to read a roofline plot

1. **Read the axes first.** Both are logarithmic. The x axis is intensity (FLOP per byte, and check whether bytes means DRAM bytes), the y axis is performance (check FLOP or MAC, and the precision).
2. **Find the roof.** The diagonal is the bandwidth: its height at x = 1 equals the bandwidth in the same units, so a diagonal passing through 1.5 TFLOPS at x = 1 is 1.5 TB/s. The flat part is the peak compute.
3. **Find the ridge** where they meet. Everything to its left is bound by memory, everything to its right by compute.
4. **Read each point** from its x position. Its vertical distance to the roof, measured in the log scale, is the headroom. A point on the diagonal is doing the best possible for its intensity.
5. **Look for ceilings and extra roofs** (dashed horizontal lines for lower-precision or non-tensor limits, additional diagonals for L2 or network bandwidth). A point below a ceiling has not done the corresponding optimisation.
6. **Ask what moves a point.** Right means fewer bytes or more reuse; up means the kernel is not using what the chip has.

For the A100 plot above, a point at (1, 1.5 TFLOPS) lies on the diagonal and 200 times below the flat roof: nothing the programmer does to the arithmetic will help it. A point at (500, 120 TFLOPS) is right of the ridge and well below the flat roof, so its limit is something the roofline does not show, such as tile shape, occupancy, or Tensor Cores not being used.

```figure
id: roofline-kernel-placement
kind: plot
what: The A100 FP16 Tensor Core roofline (312 TFLOPS flat roof, 1555 GB/s diagonal, ridge 200.6) with labelled points at intensity 0.25 (element-wise), 1.0 (decode linear layer and decode attention), 8, 62 and 228 (the same linear layer at 8, 64 and 256 tokens), 1024 (fused prefill attention) and 1365 (4096 cubed GEMM). Arrows from the unfused attention point (60) to the fused one (1024) and from the FP16 decode point to the INT8 one (2.0) show two optimisation moves.
teaches: Where each workload from the previous chapter sits, and what fusing or quantising does to a point.
```

## Common mistakes

- **Using the sparse or lowest-precision peak.** A spec sheet's biggest number is usually with sparsity or at the narrowest format. Use the peak for the precision and sparsity your kernel really uses.
- **Mixing MACs and FLOPs.** One axis counting a MAC as one operation and the other counting two shifts the ridge by a factor of 2. The TPU paper shows how this appears in practice.
- **Mixing byte definitions.** Intensity against DRAM, L2 and registers are different quantities with different roofs.
- **Treating the roofline as a prediction.** It is a ceiling. Reaching 100% of it needs perfect overlap, perfect parallelism and no utilisation loss.
- **Believing that the memory-bound region means "the kernel is bad".** A point on the diagonal is optimal for its intensity. Only a change that raises intensity helps.
- **Adding compute to a memory-bound design.** The TPU paper's data shows a four-fold clock increase doing almost nothing for the memory-bound networks.
- **Forgetting capacity.** The roofline says nothing about whether the weights and cache fit in memory.

## Check yourself

<details><summary>1. A chip has 400 TFLOPS peak and 2 TB/s memory bandwidth. What is its ridge point, and what fraction of peak can a kernel with intensity 50 FLOP per byte reach?</summary>

Ridge = 400 × 10<sup>12</sup> / 2 × 10<sup>12</sup> = 200 FLOP per byte. At I = 50 the bound is 2 TB/s × 50 = 100 TFLOPS, which is 25% of peak. The kernel is memory-bound; to reach peak it would need 4 times more reuse (or 4 times fewer bytes).
</details>

<details><summary>2. A kernel on the A100 reads a 1 GB tensor and writes a 1 GB tensor, doing 4 FLOPs per element on 2-byte elements. What is its bound on time?</summary>

The tensor has 5 × 10<sup>8</sup> elements, so F = 2 × 10<sup>9</sup> FLOPs, and the traffic is 2 GB, so I = 1 FLOP per byte. The memory time is 2 × 10<sup>9</sup> B / 1555 × 10<sup>9</sup> B/s = 1.29 ms. The compute time is 2 × 10<sup>9</sup> / 312 × 10<sup>12</sup> = 6.4 µs. The bound is 1.29 ms, 200 times the compute time, and only fusion with its neighbours or a smaller format can reduce it.
</details>

<details><summary>3. The H100 datasheet lists FP8 Tensor Core at 3958 TFLOPS with sparsity and 3.35 TB/s of memory bandwidth. What ridge should you use for dense FP8 math?</summary>

Dense is half of the sparse figure: 1979 TFLOPS. The ridge is 1979 × 10<sup>12</sup> / 3.35 × 10<sup>12</sup> = 591 FLOP per byte, double the FP16 ridge of 295. Using the sparse number would give 1181, which would wrongly suggest that almost nothing can be compute-bound.
</details>

<details><summary>4. For the batch-1 decode example, weights are quantised from FP16 to INT8 (cache stays FP16). How does the memory time per token change on a 1555 GB/s chip?</summary>

Weights fall from 12.88 GB to 6.44 GB; the cache stays at 1.07 GB. Memory time goes from (12.88 + 1.07) / 1555 = 8.97 ms to (6.44 + 1.07) / 1555 = 4.83 ms, a 1.86× speed-up, not 2×, because the cache is not quantised. That is why large-batch or long-context decode needs the cache quantised as well.
</details>

<details><summary>5. A GEMM kernel on a 40 MB-L2 GPU runs at 40% of the compute roof although its intensity is 800 FLOP per byte. Name two causes that the basic roofline cannot show.</summary>

Its intensity puts it right of the ridge (about 200), so memory bandwidth against DRAM is not the limit. Candidates are limits that do not appear in the plot: a bandwidth limit at a different level of the hierarchy (shared memory or L2), too few thread blocks to fill every SM, tile sizes that leave part of the matrix unit idle, or the kernel not using the Tensor Cores at all (the A100's FP16 non-tensor ceiling is 25% of the Tensor roof). A hierarchical roofline and counters for SM utilisation and tensor-pipe activity separate these.
</details>

## Go deeper

**Draw one yourself.** Pick a GPU or accelerator you have access to, and write down peak compute and memory bandwidth from the vendor datasheet for the precision you care about, plus the footnotes. Then measure both: a large FP16 matrix multiply for π, a device-to-device copy of a large tensor for β. Compare. The measured values are the roofs a real kernel can reach. Plot the kernels of a model you know against them.

**Read.** The original roofline report by Williams, Waterman and Patterson is short and readable, and the TPU paper by Jouppi et al. is the best worked example of the model applied to AI hardware, with the counters to explain each gap. Section 2 of the Pope et al. paper on transformer inference sets out the memory-time and compute-time argument for decode in the same terms.

**Tools.** Nsight Compute shows roofline charts for a single kernel on NVIDIA GPUs. For a model-level view, write the FLOPs and bytes per operation yourself, as in the previous chapter, and compute the bound for each.

**Where this goes next.** The systolic-array chapter shows hardware that buys intensity with local reuse. The memory chapter works out what the diagonal of the roofline costs in DRAM and HBM, and the case-study chapter turns published specifications into rooflines for several designs.
