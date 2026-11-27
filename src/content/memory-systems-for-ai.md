---
title: "Memory systems for AI: SRAM, DRAM and HBM"
summary: How memory bandwidth and capacity are built from interface width, data rate and stacking, why HBM is wide and slow per pin, how on-chip SRAM is used, and how to compute the memory bound on LLM decode for a real chip.
level: advanced
minutes: 55
prerequisites: [roofline-bottleneck-analysis, memory-sram-dram]
reviewed: 2026-11-27
sources:
  - NVIDIA A100 Tensor Core GPU Architecture whitepaper (2020) | https://images.nvidia.com/aem-dam/en-zz/Solutions/data-center/nvidia-ampere-architecture-whitepaper.pdf
  - NVIDIA H100 Tensor Core GPU datasheet (July 2023; copy hosted by a reseller) | https://openzeka.com/wp-content/uploads/2023/12/h100-datasheet-1.pdf
  - NVIDIA H200 Tensor Core GPU product page (accessed 2026) | https://www.nvidia.com/en-us/data-center/h200/
  - Micron HBM3E product page (accessed 2026) | https://www.micron.com/products/memory/hbm/hbm3e
  - Micron GDDR6X product page (accessed 2026) | https://www.micron.com/products/memory/graphics-memory/gddr6x
  - Micron DDR5 SDRAM product page (accessed 2026) | https://www.micron.com/products/memory/dram-components/ddr5-sdram
  - High Bandwidth Memory (summary of the JEDEC HBM generations and their press releases; JEDEC's own pages could not be retrieved) | https://en.wikipedia.org/wiki/High_Bandwidth_Memory
  - Roofline. An Insightful Visual Performance Model for Floating-Point Programs and Multicore Architectures (Williams, Waterman, Patterson, 2008) | https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.pdf
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., ISCA 2017) | https://arxiv.org/abs/1704.04760
  - FlashAttention (Dao et al., 2022; memory hierarchy figure) | https://arxiv.org/abs/2205.14135
  - Efficiently Scaling Transformer Inference (Pope et al., 2022) | https://arxiv.org/abs/2211.05102
  - LLaMA. Open and Efficient Foundation Language Models (Touvron et al., 2023; Table 2 model shapes) | https://arxiv.org/abs/2302.13971
  - An Introduction to the Compute Express Link (CXL) Interconnect (Das Sharma, Blankenship, Berger; ACM Computing Surveys, 2024) | https://arxiv.org/abs/2306.11227
  - Learning both Weights and Connections for Efficient Neural Networks (Han et al., 2015; 45 nm energy table) | https://arxiv.org/abs/1506.02626
---

## Why this matters

Memory decides what an AI accelerator can run and how fast. Capacity decides which model fits on a chip at all. Bandwidth decides how fast the chip can generate tokens, because decode reads every weight for every token. Energy per bit moved decides how much of the power budget the multipliers get. Of the three, bandwidth has grown more slowly than compute for years, which makes memory the first thing a designer examines in any new accelerator and the place where most of the interesting architecture sits: high-bandwidth memory stacks, large on-chip SRAM, and the formats and algorithms that move fewer bytes.

The chapter gives you the formulas to turn a memory specification into bandwidth and capacity numbers, a picture of how the pieces are built, and the calculation that links memory to LLM serving speed. You will use the roofline chapter's arithmetic intensity and the DRAM and SRAM cell chapter's vocabulary (banks, rows, refresh).

## What you will be able to do

- Compute memory bandwidth from interface width and data rate, and check a datasheet's bandwidth against its bus description.
- Explain why HBM uses thousands of slow pins, where its structure differs from DDR and GDDR, and what the stack, base die and interposer do.
- Describe how an accelerator uses on-chip SRAM as a cache or as a software-managed scratchpad.
- Compute the weights-plus-cache bound on decode throughput and the number of sequences that fit, for a published chip.
- Read a memory specification and a memory-hierarchy diagram critically.

## Core ideas

### The memory wall, in numbers

Compute throughput of AI chips has grown faster than memory bandwidth. Taking dense FP16 Tensor Core peak and memory bandwidth from NVIDIA documents:

| GPU (document, year) | FP16 Tensor, dense (TFLOPS) | Bandwidth (GB/s) | Ridge (FLOP per byte) |
|---|---|---|---|
| V100 (A100 whitepaper comparison table, 2020) | 125 | 900 | 139 |
| A100 40 GB (whitepaper, 2020) | 312 | 1555 | 201 |
| H100 SXM (datasheet, 2023) | 989.5 | 3350 | 295 |

From V100 to H100, compute grew 7.9× and bandwidth 3.7×. From A100 to H100, 3.2× and 2.2×. The H100 figure of 989.5 is half the datasheet's 1,979 TFLOPS, which is marked as "with sparsity". The ridge point rises, so each generation needs more data reuse from the software and more on-chip memory from the hardware to stay compute-bound. This ratio, not any single number, is the "memory wall" for AI.

### Bandwidth from width and data rate

All of these memories share one formula.

**Bandwidth (bytes/s) = interface width (bits) × data rate per pin (bits/s) / 8**

Data rate is *per pin*, in bits per second, and is quoted either as a transfer rate (MT/s, or GT/s, million or billion transfers per second, one bit per pin per transfer) or as a Gb/s per pin. A memory clocked at 1215 MHz with data on both clock edges (double data rate, DDR) does 2 × 1215 = 2430 million transfers per second per pin, or 2.43 Gb/s.

The A100 whitepaper (2020, 40 GB model) lets us check the formula on a real part. Its table lists a 5120-bit HBM2 interface at 1215 MHz DDR and a bandwidth of 1555 GB/s. 5120 bits × 2.43 Gb/s / 8 = 1555.2 GB/s. ✓. The same document describes the structure behind the 5120: five active HBM2 stacks, each with eight dies, and ten 512-bit memory controllers (5 × 1024 bits = 10 × 512 bits). Each stack has 1024 data pins and delivers 311 GB/s. The 40 GB capacity is five stacks of 8 GB, each an 8-high stack of 1 GB dies (the die size is my division, 8 GB over 8 dies).

Different memory families are different choices of width and rate. All of the figures below are from vendor or standards sources, with the date or the generation shown.

| Family | Interface per device | Rate per pin | Bandwidth per device | Source |
|---|---|---|---|---|
| DDR5 SDRAM | 64-bit module channel (standard) | 4800 to 8800 MT/s (Micron, product page 2026) | 38.4 GB/s at 4800 MT/s, 70.4 GB/s at 8800 MT/s | computed from the Micron rates |
| GDDR6 | 32 I/O per package | 14 to 16 Gb/s | 56 to 64 GB/s | Micron GDDR6X page, GDDR6 column |
| GDDR6X | 32 I/O per package | 19 to 24 Gb/s | 76 to 96 GB/s | Micron GDDR6X page |
| HBM2 (as used in A100) | 1024 per stack | 2.43 Gb/s | 311 GB/s per stack | A100 whitepaper, 2020 |
| HBM3E | 1024 I/O | greater than 9.2 Gb/s | about 1.2 TB/s per stack | Micron HBM3E page |
| HBM3 | 1024 | up to 6.4 Gb/s | 819 GB/s | JEDEC release, January 2022, as summarised on Wikipedia |
| HBM4 | 2048 | up to 8 Gb/s | up to 2 TB/s | JEDEC release, April 2025, as summarised on Wikipedia |

(The 64-bit DDR width is the standard module width, which I did not take from the Micron page. The page lists the data rates only.)

A graphics-memory system multiplies the single-device figure by the number of devices: Micron's GDDR6X page describes an example of 12 packages of 32 I/O for a 384-bit bus, which at 24 Gb/s is 384 × 24 / 8 = 1152 GB/s. An HBM system multiplies by the number of stacks. Three of the quoted bandwidths are for a *stack*, and a GPU carries several. The GDDR6X example has 384 data pins, and the A100's HBM2 has 5120.

```figure
id: bandwidth-width-rate-chart
kind: plot
what: A log-log scatter with interface width in data pins (x axis, 32 to 8192) against data rate per pin in Gb/s (y axis, 1 to 30), with diagonal iso-bandwidth lines labelled 100 GB/s, 1 TB/s and 10 TB/s. Points for a GDDR6X device (32 pins, 19 to 24 Gb/s), a 12-device GDDR6X system (384 pins, 24 Gb/s, 1152 GB/s), an HBM2 stack (1024 pins, 2.43 Gb/s), the A100's five stacks (5120 pins, 2.43 Gb/s, 1555 GB/s) and an HBM3E stack (1024 pins, 9.2 Gb/s).
teaches: Bandwidth is the product of width and rate, and HBM reaches high bandwidth with many pins at modest rates while graphics memory uses few pins at high rates.
```

### Why HBM is wide and slow per pin

The two ways to reach 1.5 TB/s are a fast narrow bus and a slow wide one. With 24 Gb/s pins (the top of the GDDR6X range above) you would need 1555 × 8 / 24 = 518 data pins, and each pin would run at a rate that demands careful signalling over a board trace. The A100 instead uses 5120 pins at 2.43 Gb/s. A pin running ten times slower is easier to drive at low energy, which is the standard argument for HBM, and the A100 whitepaper says its HBM2 stacks sit "on the same physical package as the GPU, providing substantial power and area savings compared to traditional GDDR5/6 memory designs". Putting 5120 signals on a package, rather than on a circuit board, is possible because the wires are short and can be fine-pitched. The packaging chapter covers the silicon interposer that makes this possible; this chapter only needs the consequence: width is cheap inside a package and expensive on a board, so HBM trades width for speed.

An HBM **stack** is a set of DRAM dies (4, 8, 12 or 16 in the generations summarised in the sources above) stacked on top of one another over a **base logic die**, connected vertically by **through-silicon vias (TSVs)**, which are copper-filled holes through each die, and microbumps. The stack presents one 1024-bit interface (2048 bits for HBM4) to the processor, divided into independent channels: Micron describes HBM3E as 16 independent channels and 32 pseudo channels. Because each channel is a separate DRAM interface with its own banks, many requests proceed in parallel, which is how the stack sustains its bandwidth. The cost of HBM, apart from price, is capacity per package (24 GB for Micron's 8-high HBM3E, 36 GB for 12-high, per its page) and the packaging complexity: an HBM stack must be assembled onto the same carrier as the processor.

```figure
id: hbm-stack-structure
kind: 3d
what: A cutaway 3D view of an accelerator package. In the centre, a large processor die; on each side, a stack of eight DRAM dies on a base logic die, with vertical copper TSVs drawn through the dies and microbumps between layers. All sit on a thin silicon interposer with dense horizontal wires between the processor and the base dies (labelled "1024 data wires per stack"), mounted on a package substrate with larger solder balls underneath. Labels give A100 values: five active stacks, 8 dies per stack, 5120 pins, 2.43 Gb/s per pin.
teaches: How a stack gets its width (many short vertical and interposer wires), what the base die and TSVs are, and why the memory sits beside the processor, not on a distant board.
```

### Utilisation: peak is not delivered

A datasheet bandwidth is a peak: all pins busy on every transfer. Delivered bandwidth is lower. The 2008 roofline report measured it on four systems with the Stream benchmark and listed it beside the peak: a Xeon system delivered 5.9 GB/s against a 21.3 GB/s read peak (28%), an Opteron X4 system 16.6 of 21.2 (78%), an UltraSPARC T2+ system 26.0 of 42.6 (61%), and a Cell system 47.0 of 51.2 (92%). The reasons are inside the DRAM: the memory controller must schedule requests across banks and channels to hide row activation and precharge, accesses that hit an open row are cheap, refresh takes time, and small or scattered accesses waste each burst. Sequential, large, well-aligned reads, which is what weight streaming looks like, approach the peak; gather-style accesses, such as embedding lookups, do not.

ECC takes bandwidth too. The TPU paper notes that SECDED and the disabled boost mode reduced the K80's memory bandwidth from 240 to 160 GB/s in its benchmark (a 33% cut), while its TPU's DDR3 weight memory delivered 34 GB/s. For design work, use a measured efficiency from a copy benchmark, not the peak, and treat the figure as specific to a system and a generation.

### On-chip SRAM: caches and scratchpads

Off-chip memory is fast per pin but slow compared with SRAM on the same die. The FlashAttention paper's Figure 1 shows the memory hierarchy of a GPU with 40 GB of HBM as SRAM at 19 TB/s with 20 MB, and HBM at 1.5 TB/s with 40 GB: about 13 times the bandwidth, and 1/2000 of the capacity. The A100 whitepaper lists the on-chip storage: a 256 KB register file per SM (27,648 KB across 108 SMs), up to 192 KB of combined L1 cache and shared memory per SM (up to 164 KB of it configurable as shared memory), and a 40 MB L2 cache, 6.7 times the V100's. Together that is about 87 MB, against a 12.9 GB weight set for the 6.44 B-parameter model of earlier chapters, which is 0.7% of the weights. On-chip memory holds the working set, tiles and partial results, never the model.

There are two ways to manage it.

- A **cache** is hardware-managed. It holds recently used lines, and tag comparison and replacement decide what stays. It is transparent to software but its hit rate is not guaranteed, so latency varies.
- A **scratchpad** (shared memory in a GPU, the Unified Buffer in the TPU) is software-managed. The program or compiler decides what lives where and moves data explicitly. It needs no tags, uses area efficiently and gives deterministic timing, at the cost of compiler or programmer effort.

The TPU paper explains the second choice for its first chip: a 24 MiB software-managed Unified Buffer plus 4 MiB of accumulators (28 MiB on-chip in total, against 8 MiB for the K80 die in its Table 2) with a deterministic execution model chosen to meet 99th-percentile response-time limits. It sized the buffer so that "no DRAM spilling or reloading happens during normal operation". GPUs mix both: the A100's L2 is a cache, and its shared memory is a scratchpad that kernels fill by hand or through libraries.

Accelerators use SRAM in three ways. As **staging**: tiles of weights and activations are loaded from DRAM into SRAM and consumed there, ideally double-buffered so that the next load overlaps the current compute. As **reuse storage**: data that many operations need (a weight tile held in a systolic array, attention blocks in FlashAttention) stays on chip. And as **accumulation storage**: partial sums that must not travel to DRAM. The roofline chapter showed the link: DRAM intensity of a tiled GEMM is proportional to the tile size, and the tile size is limited by SRAM capacity.

```figure
id: accelerator-memory-hierarchy
kind: diagram
what: A pyramid or stacked-bars diagram of an A100-class memory hierarchy with three columns per level: capacity, bandwidth, and who manages it. Levels from top: registers (256 KB per SM, 27,648 KB total), L1 and shared memory (up to 192 KB per SM), L2 (40 MB), HBM2 (40 GB, 1555 GB/s), host memory over PCIe. Bars to scale on a log axis. The FlashAttention figure's numbers (SRAM 19 TB/s, 20 MB; HBM 1.5 TB/s, 40 GB) are marked on the right. Arrows show the direction of tile movement.
teaches: Capacity grows and bandwidth shrinks as you move away from the arithmetic units, and each level has a different manager.
```

### LLM inference as a memory problem

Take the decode equations from the earlier chapters. Each decode step reads all W bytes of weights once (shared by the batch) and B × K bytes of KV cache (K per sequence). Ignoring compute, which is far below the memory time for the batches that fit, one step takes

**t ≥ (W + B × K) / β**

and the throughput in tokens per second is B / t. For batch 1 with a small cache it reduces to β / W, bandwidth divided by weight bytes. The roofline chapter built the whole curve; here is the effect of the memory system on it. For the 6.44 × 10<sup>9</sup>-parameter model (32 layers, d<sub>model</sub> = 4096), the single-stream weight-only bound is (weights in bytes) / (bandwidth), computed for chips from three vendor documents:

| Chip (document, year) | Bandwidth (GB/s) | FP16 weights 12.9 GB | 8-bit weights 6.44 GB | 4-bit weights 3.22 GB |
|---|---|---|---|---|
| A100 40 GB (whitepaper, 2020) | 1555 | 8.29 ms, 121 tok/s | 4.14 ms, 241 tok/s | 2.07 ms, 483 tok/s |
| H100 SXM (datasheet, 2023) | 3350 | 3.85 ms, 260 tok/s | 1.92 ms, 520 tok/s | 0.96 ms, 1040 tok/s |
| H200 (NVIDIA page, 4.8 TB/s, 141 GB) | 4800 | 2.68 ms, 373 tok/s | 1.34 ms, 745 tok/s | 0.67 ms, 1490 tok/s |

Those are upper bounds on one stream's speed. They are determined by bandwidth and bytes alone, and the multipliers do not enter. Halving the bytes per weight doubles the bound, and so does doubling the bandwidth.

**Capacity** sets how many sequences can be batched. After the weights, the remaining memory holds KV caches, and each sequence needs K bytes. For a 65 B-shaped model from the LLaMA table (80 layers, d<sub>model</sub> = 8192, 64.4 × 10<sup>9</sup> parameters by 12 n<sub>layer</sub> d<sub>model</sub>²):

- FP16 weights are 128.8 GB, which do not fit in 80 GB. The model must be split across two or more chips or quantized.
- 8-bit weights are 64.4 GB. They fit in 80 GB with 15.6 GB spare. With multi-head attention in FP16, one 4096-token sequence needs 2 × 80 × 8192 × 2 B × 4096 = 10.7 GB, so only one sequence fits. With 8 key-value heads shared among 64 query heads the cache per sequence is an eighth, 1.34 GB, and 11 sequences fit.
- The bound on one stream of the 8-bit model on an H100 (3.35 TB/s) is 64.4 / 3350 = 19.2 ms per token, 52 tokens per second.

For the 6.44 B model on an 80 GB H100 with FP16 weights, a context of 2048 tokens (1.07 GB of cache per sequence with full multi-head attention), the weight traffic equals the cache traffic at a batch of 12 (W / K = 12.9 / 1.07), after which every extra sequence adds mostly cache traffic. The weights-plus-cache bound gives these token rates:

| Batch | Multi-head attention | 8 KV heads for 32 query heads |
|---|---|---|
| 1 | 240 tok/s | 255 tok/s |
| 8 | 1248 tok/s | 1783 tok/s |
| 32 | 2269 tok/s | 4992 tok/s |
| 62 | 2614 tok/s | 7034 tok/s |
| limit as B grows | 3120 tok/s | 12,480 tok/s |

The multi-head cache caps the throughput of the chip at 3350 / 1.07 = 3120 tokens per second and only 62 sequences fit in memory; sharing key-value heads raises both limits fourfold. This is why a memory-system designer cares about the *model* design as well: key-value heads, cache precision and context length are memory decisions.

Pope et al. give a vivid case: for a configuration with batch size 512 and context length 2048 on a very large model, the KV cache totals 3 TB, three times the size of the parameters, and at larger batches and contexts the time to load the cache dominates the time to load the weights. Batching is the remedy for weights and the problem for the cache.

```figure
id: decode-memory-bound-by-chip
kind: plot
what: Bar chart of single-stream decode tokens per second for the 6.44 B-parameter model, grouped by chip (A100 40 GB at 1555 GB/s, H100 SXM at 3350 GB/s, H200 at 4800 GB/s) with three bars each for FP16, 8-bit and 4-bit weights, using the table values 121/241/483, 260/520/1040 and 373/745/1490. A horizontal axis annotation shows bytes per token (12.9, 6.44, 3.22 GB).
teaches: Decode speed scales with bandwidth divided by weight bytes, so a smaller format and faster memory are interchangeable levers.
```

### Data movement energy

Moving data costs more than computing on it, as the systolic-array chapter showed with the 45 nm table in Han et al.: 640 pJ for a 32-bit read from off-chip DRAM against 5 pJ for a read from a 32 KB SRAM, a ratio of 128 (20 pJ per bit against 0.16 pJ per bit). The same paper turns it into a power: a network with 10<sup>9</sup> connections read from DRAM 20 times per second would burn 12.8 W on DRAM accesses alone. Those absolute numbers are for a 45 nm process and the DRAM interfaces of that time, so they should not be applied to HBM; HBM's lower energy per bit is a motivation for the stack, but I have no sourced figure for it here. The gap of roughly two orders of magnitude between on-chip memory and off-chip DRAM also appears in the Eyeriss-style energy model (a buffer at 6× and DRAM at 200× the cost of a MAC), and it is why on-chip capacity and reuse are central to accelerator architecture.

### Beyond the package: CXL and near-memory computing

When the capacity on the package is not enough, the next level is memory attached over a link. **CXL** (Compute Express Link) is an open standard interconnect between processors and devices such as accelerators and memory buffers. Das Sharma et al. describe it as using the PCIe physical layer, with bandwidth that scales with PCIe, and list server memory capacity expansion as a key use. The H100 datasheet lists PCIe Gen5 at 128 GB/s next to 3.35 TB/s of HBM bandwidth, a factor of 26, so memory reached over a PCIe-class link adds capacity but at a small fraction of HBM's speed. That fits cold data such as parts of a large cache or rarely used experts, not the weights that every token reads.

**Processing in or near memory** moves some arithmetic into the memory device so that data does not cross the pins. The TPU paper cites such work in 2017 as related research, and analog in-memory computing is also an active research direction. Treat them as areas of research and specialised products rather than as part of mainstream AI accelerators, and check the current status of any specific product before relying on it. I have not verified the state of any product.

## Worked example: reading an A100 memory specification

The A100 whitepaper's comparison table lists, for the 40 GB part: memory interface 5120-bit HBM2; memory size 40 GB; memory data rate 1215 MHz DDR; memory bandwidth 1555 GB/s; L2 cache 40,960 KB; shared memory per SM configurable up to 164 KB; register file per SM 256 KB; and TDP 400 W. Check it.

1. **Bandwidth from the bus.** 5120 / 8 = 640 bytes per transfer × 2.43 × 10<sup>9</sup> transfers per second = 1555.2 GB/s. The table agrees. If it had not, the stated bandwidth would use a different rate or be a rounded marketing figure.
2. **Capacity per stack.** 40 GB over five active stacks is 8 GB each. The whitepaper says each has eight dies, so 1 GB per die.
3. **Ridge point.** 312 TFLOPS / 1555 GB/s = 201 FLOP per byte, so a kernel needs 201 FLOPs for every DRAM byte to be compute-bound.
4. **Time to read all of memory.** 40 GB / 1555 GB/s = 25.7 ms. A decoder with a model filling the memory could not exceed about 39 tokens per second at batch 1.
5. **Capacity against the on-chip total.** 87 MB on chip is 0.2% of 40 GB, so only tiles and working sets live on chip.

Note that "40 GB" and "1555 GB/s" use decimal gigabytes in this document, and that the 40,960 KB of L2 is 40 × 1024 KB. Capacities in binary units and bandwidths in decimal units sit side by side in many specifications, and the 7.4% difference between 1024<sup>3</sup> and 1000<sup>3</sup> is easy to miss.

## How to read a memory specification and a hierarchy diagram

**A memory specification** has a few rows to find, in this order.

1. **Technology and generation** (HBM2, HBM3E, GDDR6X, LPDDR5X, DDR5).
2. **Interface width**, as bits per device and the number of devices or stacks (for example 5120-bit). Count data pins only.
3. **Data rate**, as MT/s, Gb/s per pin, or MHz DDR. Convert to Gb/s per pin.
4. **Bandwidth**, and verify it against width × rate / 8. If the vendor quotes "aggregate" bandwidth for two dies on a card, check what is being counted (the H100 NVL entry in the datasheet is marked "aggregate HBM bandwidth").
5. **Capacity** and its units, and the **number of stacks or devices**.
6. **ECC overhead and efficiency.** Ask whether the bandwidth is peak and whether ECC bits are inside it.

**A memory-hierarchy diagram** shows levels from the arithmetic units outward, usually with capacity and bandwidth beside each. Read the levels in order, note which are caches and which are scratchpads, and compute the bandwidth ratio and capacity ratio between neighbours: for the FlashAttention figure, 19 TB/s against 1.5 TB/s is 13× and 20 MB against 40 GB is 1/2000. Follow an arrow for a tile to see where the data is reused, and find the level at which the working set of your kernel stops fitting. That level's bandwidth is the roof for your kernel.

## Common mistakes

- **Treating peak bandwidth as delivered bandwidth.** Measure it with a streaming benchmark. The 2008 roofline report found 28% to 92% of read peak on four systems.
- **Mixing bits and bytes, or GB and GiB.** Pin rates are in bits, bandwidths in bytes.
- **Counting capacity per package as capacity per chip, or a stack's bandwidth as the whole GPU's.** Multiply by the number of stacks.
- **Quoting HBM3 figures for HBM3E or HBM4.** Pin rate, interface width and capacity differ between generations: HBM4 doubles the interface to 2048 bits.
- **Forgetting that the KV cache is per sequence.** It is the reason batching stops helping, and it competes with the weights for capacity.
- **Using energy-per-access numbers across processes.** The 45 nm DRAM and SRAM energies are an illustration of the ratio, not figures for HBM.
- **Assuming more bandwidth always helps.** It helps only if the kernel is memory-bound, which the roofline tells you.

## Check yourself

<details><summary>1. A processor has six HBM3E stacks. Using Micron's figures of 1024 I/O, 9.2 Gb/s per pin and 24 GB per 8-high stack, what are its bandwidth and capacity?</summary>

Per stack: 1024 × 9.2 / 8 = 1177.6 GB/s. Six stacks: 7065.6 GB/s, about 7.1 TB/s. Capacity: 6 × 24 = 144 GB. Micron's page says "more than 1.2 TB/s" per stack, so the product is a slightly conservative estimate using the quoted pin speed; both figures are vendor numbers.
</details>

<details><summary>2. A 13 × 10<sup>9</sup>-parameter model has FP16 weights and runs on a chip with 2 TB/s of memory bandwidth. What is the single-stream decode bound, and what if the weights are 8-bit but a 1 GB FP16 KV cache is read each step?</summary>

FP16 weights are 26 GB: 26 / 2000 = 13 ms per token, 76.9 tokens per second. With 8-bit weights, 13 GB: 6.5 ms, 153.8 tokens per second if the cache is free. With the 1 GB cache read as well: (13 + 1) / 2000 = 7 ms, 142.9 tokens per second. Quantizing the weights gave a 1.86× speed-up instead of 2× because the cache bytes did not shrink.
</details>

<details><summary>3. A model with 32.5 × 10<sup>9</sup> parameters (60 layers, d<sub>model</sub> = 6656, the LLaMA table's 32.5B row) uses 8-bit weights and FP16 multi-head KV cache on an 80 GB chip. How many 4096-token sequences fit?</summary>

KV per token: 2 × 60 × 6656 × 2 bytes = 1,597,440 bytes. Per 4096-token sequence: 6.54 × 10<sup>9</sup> bytes. Weights: 32.5 GB. Remaining: 47.5 GB. 47.5 / 6.54 = 7.3, so 7 sequences, before any activations or other overheads. If it used 13 key-value heads for its 52 query heads, each cache would be a quarter the size and 47.5 / 1.64 = 29 sequences would fit.
</details>

<details><summary>4. Explain why a stack of DRAM dies on a silicon interposer can use 1024 slow pins per stack, but a GDDR6X system on a circuit board uses about 384 fast ones.</summary>

On a board, every signal needs a trace of centimetres, a package ball and a driver able to cope with the trace, so pin count is limited and each pin is pushed to a high rate (19 to 24 Gb/s per pin in the Micron GDDR6X figures). In a package, wires between the processor and the stack are short and fine-pitched, so thousands of connections are practical and each can run slowly (2.43 Gb/s per pin for the A100's HBM2) at lower energy. Width is cheap in the package and expensive on a board. The product width × rate is similar: 5120 × 2.43 = 12.4 Tb/s for the A100 against 384 × 24 = 9.2 Tb/s for the GDDR6X example.
</details>

<details><summary>5. A hypothetical accelerator datasheet lists "8192-bit memory interface, 4.8 TB/s". What pin rate does that imply, and what kind of memory is it consistent with?</summary>

4.8 × 10<sup>12</sup> B/s × 8 / 8192 pins = 4.69 Gb/s per pin. That is slow per pin and very wide, which matches the HBM approach, not a graphics-memory one. Eight 1024-bit stacks at about 4.7 Gb/s each would give it. A datasheet like this is easy to check, and one whose numbers do not multiply out deserves suspicion.
</details>

## Go deeper

**Compute it for your own hardware.** Look up the memory specification of a GPU you use: interface width, data rate and stated bandwidth. Check the formula. Then run a large device-to-device copy (a `tensor.clone()` on a multi-gigabyte tensor) and compare the measured bytes per second, counting both read and write, with the peak. The ratio is the efficiency you should plan with.

**Size a deployment.** Pick an open model with published layer count, hidden size and head configuration. Compute weight bytes at 16, 8 and 4 bits, the KV cache per token, and the number of sequences of your target context that fit on a given chip's memory. Compute the weights-plus-cache decode bound at several batch sizes, as in this chapter. This exercise is the core of capacity planning for serving.

**Read.** Section 2 of Pope et al. covers memory time against compute time for inference. The roofline report and the TPU paper show how bandwidth shapes real designs. For CXL, the survey by Das Sharma, Blankenship and Berger is a readable overview. JEDEC publishes the HBM standards (JESD235 and its successors) for registered users, and memory vendors publish product briefs with the pin rates and capacities of each generation.

**Where this goes next.** The interconnect chapter treats links between chips with the same width-times-rate arithmetic. The power chapter follows data movement energy to the chip's thermal limits, and the packaging chapter explains the interposer and the assembly that make HBM possible. The case-study chapter lists the memory system of several real accelerators.
