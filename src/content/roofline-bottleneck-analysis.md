---
title: "The roofline model and finding the bottleneck"
summary: Draw a chip's roofline from its datasheet, place matrix multiplies, attention and decode on it, and read from the plot whether to fuse, tile, batch or quantise.
level: advanced
minutes: 25
format: lessons
prerequisites: [ai-workloads-on-hardware]
needs:
  - arithmetic intensity, the FLOPs a kernel does per byte it moves | ai-workloads-on-hardware
  - decode reads every weight once per step, and each sequence keeps a KV cache | ai-workloads-on-hardware
  - Tensor Cores, SMs and the GPU memory hierarchy | gpu-architecture
  - tiling, reusing a block of data while it is on chip | caches-memory-hierarchy
  - TOPS, and a MAC counted as two operations | big-picture
  - log scales, where each step multiplies | numbers-for-electronics
reviewed: 2026-11-30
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

An AI chip team first asks what limits a workload: the arithmetic units or the memory. If memory limits it, extra multipliers sit idle. The **roofline model** answers in one picture, from two datasheet numbers and one number about the kernel.

## What you will be able to do

- Work out a chip's ridge point and a kernel's speed limit from a datasheet.
- Place AI kernels on a roofline and choose between fusing, tiling, batching and quantising.
- Read a published roofline without mixing up MACs and operations.

## Two limits make one roof

A kernel does F floating-point operations (**FLOP**) and moves B bytes to and from DRAM; its intensity is I = F ÷ B. It cannot beat the chip's peak compute, nor bandwidth × I. So **attainable speed = min(peak, bandwidth × I)**.

```figure
id: roofline-anatomy
kind: interactive
what: A log-log roofline for the A100 using FP16 Tensor Cores, intensity 0.1 to 10,000 FLOP per byte against 0.1 to 1,000 TFLOPS. A slope-1 bandwidth roof of 1,555 GB/s meets the 312 TFLOPS peak at a ridge of 200.6 FLOP per byte; the area under the slope is shaded memory-bound and the rest compute-bound. A draggable kernel shows its ceiling on the roof, its measured speed and the headroom between, with buttons that jump to element-wise, decode, 64-token and big-GEMM intensities.
teaches: Two limits form one roof, and a kernel's intensity fixes its ceiling before any tuning.
```

<details class="more"><summary>More detail: the derivation, which bytes count, and reading any roofline</summary>

The chip can do at most π FLOP/s (peak compute) and move at most β bytes/s (peak bandwidth). So the kernel's time is at least F ÷ π and at least B ÷ β. If computing and data movement overlap perfectly, the time is the larger of the two, and performance P = F ÷ time gives **P ≤ min(π, β × I)**. Williams, Waterman and Patterson (2008) write it as Attainable GFlops/sec = Min(Peak Floating Point Performance, Peak Memory Bandwidth × Operational Intensity). It is a bound, not a prediction: a real kernel lands on or below it. On log-log axes β × I is a straight line of slope 1 (log P = log β + log I) and π is flat.

**Which bytes count.** Williams et al. count only bytes that reach DRAM after the caches have filtered them; a value loaded once and reused from cache a hundred times counts once. That is why tiling matters: a better-blocked kernel moves fewer DRAM bytes for the same FLOPs and moves right. The previous chapter's "minimum bytes" is the best case. Counting bytes at another level (the L2 cache, shared memory) gives a different intensity and a different roof.

**Reading a roofline plot.**

1. Read the axes. Both are logarithmic. Check what x counts (FLOP or MACs, and bytes at which memory) and what y counts (FLOP or operations, and at which precision).
2. Find the slope. Its height at x = 1 equals the bandwidth: a slope through 1.5 TFLOPS at x = 1 is 1.5 TB/s. The flat part is peak compute.
3. Find the ridge where they meet. Left of it is memory-bound, right of it compute-bound.
4. Read each point. Its vertical distance to the roof, on the log scale, is the headroom. A point on the slope is already as fast as its intensity allows.
5. Look for extra lines: lower flat ceilings (a slower precision, no Tensor Cores) and extra slopes (L2, network).
6. Ask what moves a point. Right means fewer bytes or more reuse; up means the kernel is not using what the chip has.

On the A100 plot, a point at (1, 1.5 TFLOPS) is on the slope and 200 times below the flat roof: no change to the arithmetic will help it. A point at (500, 120 TFLOPS) is right of the ridge but well under the roof, so its limit is something the plot does not show, such as tile shape, too few active threads, or Tensor Cores not being used.

</details>

## The ridge point

The two lines meet where peak = bandwidth × I, at the **ridge point** I = peak ÷ bandwidth. Left of it a kernel is **memory-bound**, right of it **compute-bound**. The H100 SXM's ridge is {{num:h100.fp16TensorDense}} ÷ {{num:h100.memBandwidth}} = 295 FLOP per byte.

```figure
id: ridge-point-by-generation
kind: interactive
what: Log-log rooflines of three NVIDIA GPUs for dense FP16 on Tensor Cores - V100 (125 TFLOPS, 900 GB/s, ridge 139), A100 40 GB (312 TFLOPS, 1,555 GB/s, ridge 201) and H100 SXM (989.5 TFLOPS, 3.35 TB/s, ridge 295). Clicking a roof selects that chip; its flat roof and its slope carry drag handles, and its ridge is marked with a dashed drop line and the sum peak ÷ bandwidth.
teaches: The ridge is peak divided by bandwidth; compute has grown faster than bandwidth, so each generation needs more reuse per byte.
```

<details class="more"><summary>More detail: three generations, dense and sparse peaks</summary>

| GPU (document, year) | FP16 Tensor, dense (TFLOPS) | Memory bandwidth | Ridge (FLOP per byte) |
|---|---|---|---|
| V100 (A100 whitepaper comparison table, 2020) | 125 | 900 GB/s | 139 |
| A100 40 GB (whitepaper, 2020) | {{num:a100.fp16Tensor}} | {{num:a100.memBandwidth}} | 201 |
| H100 SXM, the server-module version (datasheet, July 2023) | {{num:h100.fp16TensorDense}} | {{num:h100.memBandwidth}} | 295 |

The H100 datasheet lists 1,979 TFLOPS for FP16 Tensor Core with a footnote "With sparsity"; the dense rate is half. Sparsity here means a pruned weight pattern that the hardware can skip, and most kernels do not have it. From V100 to H100 compute grew 7.9 times and bandwidth 3.7 times, so the ridge roughly doubled.

NVIDIA's performance guide calls the same quantity the ops:byte ratio and notes it depends on which memory you measure against: for the V100 it quotes 125 TFLOPS against about 900 GB/s of off-chip bandwidth and 3.1 TB/s of L2 bandwidth, a ratio between 40 and 139.

</details>

## Each number format has its own roof

Peak compute depends on the number format (FP32 is 32-bit floating point; FP16 and BF16 are 16-bit) and on whether the **Tensor Cores** (matrix units) do the work. A faster format raises the flat roof; memory stays the same, so the ridge moves right.

```figure
id: roofline-a100-precisions
kind: interactive
what: A100 40 GB roofline with one 1,555 GB/s slope and four flat roofs - 19.5 TFLOPS (FP32), 78 (FP16 non-tensor), 156 (TF32 tensor) and 312 (FP16/BF16 tensor) - with ridges at 12.5, 50.2, 100.3 and 200.6 FLOP per byte. A draggable kernel and four clickable precision cards show the ceiling and the bound for each format at the kernel's intensity.
teaches: One memory, several compute ceilings: the same kernel can be compute-bound in FP32 and memory-bound on the Tensor Cores.
```

<details class="more"><summary>More detail: the A100's roofs, and where 312 comes from</summary>

From the A100 whitepaper (2020, 40 GB model), at the boost clock. Its memory is five active HBM2 stacks (high-bandwidth memory, DRAM dies stacked beside the GPU) on a 5,120-bit interface at 1,215 MHz double data rate, stated as {{num:a100.memBandwidth}}. Ridges are π ÷ β.

| A100 40 GB (2020 whitepaper) | Peak π (TFLOPS) | Ridge (FLOP per byte) |
|---|---|---|
| FP16 or BF16 on Tensor Cores, dense | 312 | 200.6 |
| TF32 on Tensor Cores, dense | 156 | 100.3 |
| FP16, ordinary (non-tensor) cores | 78 | 50.2 |
| FP32, ordinary cores | 19.5 | 12.5 |

TF32 is an NVIDIA Tensor Core format with FP32's exponent range and FP16's precision. The 312 TFLOPS follows from the hardware: {{num:a100.sms}} SMs, each with 4 Tensor Cores doing 256 FP16 fused multiply-adds per cycle, at {{num:a100.boostClock}}: 108 × 4 × 256 × 2 FLOP × 1.41 × 10<sup>9</sup> = 311.9 × 10<sup>12</sup>. The whitepaper also gives a sparse figure twice as high (624 TFLOPS). Use the dense number unless your kernel really is sparse.

</details>

## Where real kernels land

On the A100, element-wise work and batch-1 decode sit far down the slope, under 1% of peak. Large matrix multiplies (**GEMMs**) and fused attention reach the flat roof. A memory-bound point speeds up only by moving right: fewer bytes for the same work.

```figure
id: roofline-kernel-placement
kind: interactive
what: The A100 FP16 Tensor Core roofline (312 TFLOPS, 1,555 GB/s, ridge 200.6) with clickable points for element-wise work (0.25), decode linear layer and attention (1.0), the same linear layer at 8, 64 and 256 tokens (8, 62, 228), attention at a 2048-token prefill (60 unfused) and a 4096-cubed GEMM (1365). Two dashed arrows can be clicked - fuse attention (60 to 1024) and quantise decode weights to INT8 (1 to 2) - and the point slides to its new place.
teaches: Where each workload sits, and that fusing and quantising are moves to the right, the only kind that helps a memory-bound point.
```

<details class="more"><summary>More detail: the table, and each move in numbers</summary>

Attainable = min(312 TFLOPS, 1,555 GB/s × I), all FP16, minimum-traffic intensity from the previous chapter.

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

The linear layer reaches the ridge at 223 tokens. A square FP16 GEMM has intensity n ÷ 3, which passes 200.6 at n = 602, so a multiply smaller than about 600 × 600 × 600 cannot be compute-bound on this chip even with ideal reuse. Element-wise kernels use under 1% of the arithmetic whatever you do; the only cure is moving fewer bytes.

**Four moves.** Raise intensity by moving fewer bytes (fuse, tile, use a smaller format); raise it by sharing weights over more tokens (batch); climb up to the roof if you are below it (better tiling, more parallel work, using the Tensor Cores); or change the roof itself, which is a hardware change.

**Fusion.** A feed-forward activation of 2048 × 16384 FP16 values is 67.1 MB. Three element-wise kernels each read and write it: 402.7 MB, at least 259 µs at 1,555 GB/s. Fused into one kernel: 134.2 MB, 86 µs. For attention at 2048 tokens, d<sub>model</sub> = 4096 and 32 heads, the unfused version moves about 1,141 MB (Q, K, V, O and the score matrix four times) at 60 FLOP per byte; fused, 67 MB at 1,024. The bounds are 734 µs and 220 µs.

**Tiling.** A GEMM holding a T × T tile of the output on chip loads 2T values per step and does 2T² FLOPs, so its DRAM intensity is T ÷ b, which is T ÷ 2 in FP16. Reaching the ridge of 200.6 needs T ≥ 402: 402 × 402 × 4 B = 646 KB (631 KiB) of FP32 accumulators for one tile. Real kernels use smaller tiles and rely on the 40 MB L2 cache to share loads between tiles, so on-chip capacity sets the DRAM intensity.

**Quantisation.** Halving the bytes per weight doubles decode intensity: 1 for FP16, 2 for INT8 (8-bit integers), 4 for 4-bit weights. Lower precisions also have higher peaks, so quantising moves the roof as well as the point.

</details>

## Batching decode, and the KV cache wall

Batching lets B sequences share one read of the weights, so decode moves right. But each sequence brings its own **KV cache** (the stored keys and values), whose traffic grows with B. Throughput flattens near bandwidth ÷ cache size, far below the compute roof.

```figure
id: decode-throughput-vs-batch
kind: interactive
what: Decode tokens per second (0 to 25,000) against batch size (log, 1 to 512) for a 6.44-billion-parameter FP16 model on a 312 TFLOPS, 1,555 GB/s chip. The weights-only curve climbs to about 24,000 where it meets the compute roof near batch 200; the curve with a 1.07 GB per-sequence KV cache climbs 111, 579, 1,220, 1,383 and flattens towards 1,448. A shaded wall marks batches that do not fit in 40 GB (more than 25). A draggable batch marker reads out both curves, and a switch picks 32 or 8 key-value heads.
teaches: Batching amortises the weights but not the KV cache, so decode saturates far below the compute roof until the cache shrinks.
```

<details class="more"><summary>More detail: the decode numbers, and capacity</summary>

The 32-layer, d<sub>model</sub> = 4096 model from the previous chapter has 6.44 × 10<sup>9</sup> parameters (12.9 GB in FP16) and a KV cache of 1.07 GB per sequence at a 2,048-token context. For a step with B sequences, memory time = (weights + B × cache) ÷ β, compute time = B × FLOPs per token ÷ π, and the step takes the larger.

| Batch B | Memory time (ms) | Compute time (ms) | Tokens/s | Tokens/s if the cache were free |
|---|---|---|---|---|
| 1 | 8.98 | 0.045 | 111 | 121 |
| 8 | 13.81 | 0.36 | 579 | 965 |
| 64 | 52.48 | 2.86 | 1,220 | 7,724 |
| 256 | 185.06 | 11.45 | 1,383 | 24,214 |

The limit is 1,555 GB/s ÷ 1.07 GB = 1,448 tokens per second, whatever the batch. The lever is the cache: grouped-query attention (8 key-value heads shared by 32 query heads) cuts it to a quarter and raises the limit to about 5,790. Capacity is a second wall: 40 GB holds the weights plus (40 − 12.9) ÷ 1.07 = 25 sequences, 80 GB about 62.

</details>

## The first TPU: count MACs or operations, not both

Google's first **TPU** (tensor processing unit) paper drew this plot. Its ridge of about 1,350 counts each multiply-accumulate (**MAC**) once: {{num:tpuv1.macs}} MACs × {{num:tpuv1.clock}} ÷ {{num:tpuv1.weightBandwidth}} = 1,349 MACs per weight byte. The {{num:tpuv1.peak}} peak counts a MAC as two, so as operations the ridge is 2,699.

```figure
id: tpu-v1-roofline
kind: interactive
what: The first TPU's roofline (peak 91.75 TOPS, weight memory 34 GB/s, ridge 1,349 MACs per weight byte) with its six production networks at their Table 1 intensities and Table 3 measured speeds - MLP0 (200, 12.3), MLP1 (168, 9.7), LSTM0 (64, 3.7), LSTM1 (96, 2.8), CNN0 (2888, 86) and CNN1 (1750, 14.1 TOPS). Networks are clickable; the slope can be dragged up to try faster weight memory, with a button for the paper's GDDR5 what-if (ridge 250). A switch counts the x axis in MACs, in operations, or mixed up, where MLP0, MLP1 and LSTM0 are flagged above their own roof.
teaches: The paper's ridge counts MACs while its TOPS count operations; counted consistently either way the picture holds, and mixing the units produces impossible points.
```

<details class="more"><summary>More detail: the evidence, and the six networks</summary>

**Which unit.** The paper (Jouppi et al., 2017) calls both axes "operations" and never says which count it uses on x. Its numbers settle it. 92 TOPS ÷ 34 GB/s is 2,706, not 1,350; 65,536 × 700 MHz ÷ 34 GB/s = 1,349 matches. In its Table 1, "TPU Ops / Weight Byte" equals the batch size for the MLPs (200 and 168), which is true only if one 8-bit weight used once per example is one operation, that is one MAC. If x were in the same operations as the y axis, MLP0's roof would be 34 GB/s × 200 = 6.8 TOPS, yet the paper measured 12.3 TOPS. And the paper's other ridges are halved the same way: Haswell CPU 1.3 TFLOPS ÷ 51 GB/s = 25, given as 13; K80 GPU die 2.8 TFLOPS ÷ 160 GB/s = 17.5, given as 9. So the x axis counts a MAC as one operation and the y axis counts it as two. This is our reading of the paper's numbers, not a sentence in it.

With x in MACs per weight byte, each network's bound is min(91.75, 2 × 34 GB/s × I) TOPS:

| Network | I (MACs per weight byte) | Bound (TOPS) | Measured (TOPS) | Measured ÷ bound |
|---|---|---|---|---|
| MLP0 | 200 | 13.6 | 12.3 | 90% |
| MLP1 | 168 | 11.4 | 9.7 | 85% |
| LSTM0 | 64 | 4.4 | 3.7 | 85% |
| LSTM1 | 96 | 6.5 | 2.8 | 43% |
| CNN0 | 2888 | 91.75 | 86.0 | 94% |
| CNN1 | 1750 | 91.75 | 14.1 | 15% |

MLP is a multilayer perceptron, LSTM a long short-term memory network, CNN a convolutional network. The paper says "the MLPs and LSTMs are memory bound", and three of the four run at 85 to 90% of their bound. CNN1 is far below its roof: its counters show the matrix unit active in under half the cycles, and on those cycles only about half of the 65,536 MACs held useful weights. LSTM1's matrix unit was active in 10.5% of cycles, with 10.6% of cycles in pipeline stalls for read-after-write dependences.

The paper's performance model asks what faster memory would do. GDDR5 memory, as on the K80, would raise weight bandwidth more than five times and move the ridge from 1,350 to 250, for a geometric-mean speedup of 2.6 and a weighted-mean speedup of 3.9. Raising the clock 4 times has almost no effect on the MLPs and LSTMs, because they sit under the slope.

</details>

## Below the roof

The roof is a ceiling, not a prediction. A kernel can sit under it because it misses the Tensor Cores (a lower **ceiling**), because another memory level limits it (a **hierarchical roofline** draws one slope per level), or because too few memory requests are in flight.

```figure
id: hierarchical-roofline
kind: interactive
what: An A100 roofline with two slopes - HBM at 1,555 GB/s (ridge 200.6) and on-chip SRAM at about 19 TB/s (ridge 16.4) - the 312 TFLOPS Tensor Core roof and a dashed, clickable 78 TFLOPS ceiling for a kernel without Tensor Cores. One kernel is drawn as two draggable dots joined by a line at its speed: blue at its intensity against HBM, green at its intensity against on-chip memory. Each dot shows its own roof above it; presets give a decode layer, a well-tiled GEMM and a GEMM with poor on-chip reuse, and the read-out names the limiting roof and what would help.
teaches: A kernel has a different intensity at each memory level and runs at the lowest roof any of them touches, so it can be limited on chip or by a ceiling while looking fine against DRAM.
```

<details class="more"><summary>More detail: ceilings, latency, measuring, and network roofs</summary>

**Ceilings.** Williams et al. draw lower lines for optimisations a kernel has not made (no SIMD, unbalanced multiplies and adds, poor access patterns). You cannot pass a ceiling without making that optimisation. On the A100 the 78 TFLOPS FP16 non-tensor roof is such a ceiling, 4 times below the Tensor roof.

**Hierarchy.** The FlashAttention paper gives an A100's on-chip SRAM as about 19 TB/s (20 MB in total) and its HBM as 1.5 TB/s (40 GB). A kernel that is fine against HBM can still be limited at the L2 or the shared memory.

**Latency and parallelism.** To sustain bandwidth β against a memory latency L, about β × L bytes must be in flight (Little's law). With a 600 ns round trip, assumed here for illustration, the A100 needs about 933 KB of outstanding requests across its SMs. A kernel with too few threads stays under the slope (latency-bound); one that launches too few thread blocks leaves SMs idle and stays under the flat roof (parallelism-bound). The plot shows the gap, not its cause.

**Measuring.** A real point needs FLOPs, DRAM bytes and time, which profilers read from hardware counters; Nsight Compute draws roofline charts in its Speed Of Light section. Check whether its FLOP count counts a fused multiply-add once or twice. Measure the peaks too (a large GEMM, a large copy): in the 2008 report a Xeon E5345 system with 21.3 GB/s of peak DRAM read bandwidth measured 5.9 GB/s in the Stream benchmark.

**Beyond one chip.** Any bandwidth can be a roof. The H100 SXM datasheet lists 900 GB/s of NVLink (NVIDIA's GPU-to-GPU link) and 128 GB/s of PCIe Gen5. At 989.5 TFLOPS that is 1,099 FLOP per byte over NVLink and 7,730 over PCIe: a step that communicates more often than that is network-bound.

</details>

## Common mistakes

- **Using the sparse peak.** A peak marked "with sparsity" is twice the dense rate.
- **Mixing MACs and operations.** The ridge comes out 2 times wrong.
- **Mixing memory levels.** Intensity against HBM and against on-chip memory have different roofs.
- **Treating the roof as a prediction.** It is a ceiling.
- **Blaming a kernel on the slope.** It is as fast as its intensity allows; only moving right helps.
- **Adding multipliers to a memory-bound design.** They sit idle.

## Check yourself

<details><summary>1. A chip has 400 TFLOPS peak and 2 TB/s of memory bandwidth. What is its ridge point, and what fraction of peak can a kernel with 50 FLOP per byte reach?</summary>

Ridge = 400 × 10<sup>12</sup> ÷ 2 × 10<sup>12</sup> = 200 FLOP per byte. At I = 50 the bound is 2 TB/s × 50 = 100 TFLOPS, 25% of peak. The kernel is memory-bound; it needs 4 times more reuse (or 4 times fewer bytes) to reach peak.
</details>

<details><summary>2. On the A100 (312 TFLOPS, 1,555 GB/s), a kernel reads a 1 GB tensor of 2-byte values, does 4 FLOPs per element and writes a 1 GB result. What bounds its time?</summary>

The tensor has 5 × 10<sup>8</sup> elements, so F = 2 × 10<sup>9</sup> FLOPs and B = 2 GB: I = 1 FLOP per byte, far left of the ridge. Memory time = 2 × 10<sup>9</sup> ÷ 1,555 × 10<sup>9</sup> = 1.29 ms; compute time = 2 × 10<sup>9</sup> ÷ 312 × 10<sup>12</sup> = 6.4 µs. The bound is 1.29 ms, 200 times the compute time, and only fusing it with its neighbours or a smaller format can cut it.
</details>

<details><summary>3. The H100 SXM datasheet lists FP8 Tensor Core at 3,958 TFLOPS with sparsity, and 3.35 TB/s. What ridge should you use for dense FP8 work?</summary>

Dense is half the sparse figure: 1,979 TFLOPS. Ridge = 1,979 ÷ 3.35 = 591 FLOP per byte, twice the FP16 ridge of 295. The sparse figure would give 1,181 and wrongly suggest that almost nothing can be compute-bound.
</details>

<details><summary>4. A paper lists a chip at 92 TOPS with 34 GB/s of weight memory and a ridge of about 1,350 operations per byte. Why not 92 ÷ 34 ≈ 2,700?</summary>

The 92 TOPS counts each MAC as two operations, but the ridge counts each MAC once: 65,536 MACs × 700 MHz ÷ 34 GB/s = 1,349 MACs per byte. Both are right in their own units; dividing one by the other mixes them. Always check what each axis counts.
</details>

<details><summary>5. A GEMM at 800 FLOP per HBM byte runs at 40% of the A100's compute roof. Name three causes the basic roofline cannot show.</summary>

It is right of the ridge (about 200), so HBM bandwidth is not the limit. Candidates: an on-chip memory level with too little reuse (a hierarchical roofline shows it), not using the Tensor Cores (the 78 TFLOPS ceiling is 25% of the roof), too few thread blocks to fill every SM, or tiles that leave part of the matrix unit idle.
</details>

<details><summary>Challenge (uses More detail): 6. In batch-1 decode, the weights go from FP16 to INT8 while the 1.07 GB KV cache stays FP16. How does the memory time per token change on a 1,555 GB/s chip?</summary>

Weights fall from 12.88 GB to 6.44 GB. Memory time goes from (12.88 + 1.07) ÷ 1,555 = 8.97 ms to (6.44 + 1.07) ÷ 1,555 = 4.83 ms: 1.86 times faster, not 2, because the cache was not quantised. Long-context and large-batch decode need the cache quantised too.
</details>

## Go deeper

**Draw one yourself.** For a GPU you can use, write down peak compute (for your precision, dense) and bandwidth from the datasheet, then measure both: a large FP16 matrix multiply and a large device-to-device copy. Plot your model's kernels against the measured roofs.

**Read.** Williams, Waterman and Patterson's roofline report is short. Jouppi et al.'s TPU paper is the best worked example on AI hardware. Section 2 of Pope et al. on transformer inference makes the same memory-time argument for decode.

**Tools.** Nsight Compute draws a roofline for one kernel on NVIDIA GPUs.

**Next.** The systolic-array chapter shows hardware that buys intensity through local reuse.
