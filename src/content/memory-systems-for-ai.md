---
title: "Memory systems for AI: SRAM, DRAM and HBM"
summary: How memory bandwidth is built from wires and data rate, why AI chips stack their DRAM as HBM beside the processor, what on-chip SRAM is for, and how to compute the limit memory puts on LLM decode speed and batch size.
level: advanced
minutes: 25
format: lessons
prerequisites: [roofline-bottleneck-analysis, memory-sram-dram]
needs:
  - DRAM rows, banks and refresh; SRAM is small and fast | memory-sram-dram
  - a cache fills itself, a scratchpad is filled by software, and tiling reuses data on chip | caches-memory-hierarchy
  - an SM and its shared memory on a GPU | gpu-architecture
  - decode reads every weight for each new token, and the KV cache | ai-workloads-on-hardware
  - arithmetic intensity, the ridge point and the roofline | roofline-bottleneck-analysis
reviewed: 2026-11-30
sources:
  - NVIDIA A100 Tensor Core GPU Architecture whitepaper (2020) | https://images.nvidia.com/aem-dam/en-zz/Solutions/data-center/nvidia-ampere-architecture-whitepaper.pdf
  - NVIDIA H100 Tensor Core GPU datasheet (July 2023; copy hosted by a reseller) | https://openzeka.com/wp-content/uploads/2023/12/h100-datasheet-1.pdf
  - NVIDIA H200 Tensor Core GPU product page (accessed 2026) | https://www.nvidia.com/en-us/data-center/h200/
  - Micron HBM3E product page (accessed 2026) | https://www.micron.com/products/memory/hbm/hbm3e
  - Micron GDDR6X product page (accessed 2026) | https://www.micron.com/products/memory/graphics-memory/gddr6x
  - Micron DDR5 SDRAM product page (accessed 2026) | https://www.micron.com/products/memory/dram-components/ddr5-sdram
  - Micron LPDDR5X product page (accessed 2026) | https://www.micron.com/products/memory/dram-components/lpddr5x
  - JEDEC press release, JESD238 HBM3 (27 January 2022; reprint on Design-Reuse, jedec.org could not be retrieved) | https://www.design-reuse.com/news/51330/jedec-hbm3-standard.html
  - JEDEC press release, JESD270-4 HBM4 (16 April 2025; reprint on StorageNewsletter, jedec.org could not be retrieved) | https://www.storagenewsletter.com/2025/04/17/jedec-and-industry-leaders-collaborate-to-release-jesd270-4-hbm4-standard/
  - High Bandwidth Memory (summary of the JEDEC HBM generations and their press releases) | https://en.wikipedia.org/wiki/High_Bandwidth_Memory
  - Roofline. An Insightful Visual Performance Model for Floating-Point Programs and Multicore Architectures (Williams, Waterman, Patterson, 2008) | https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.pdf
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., ISCA 2017) | https://arxiv.org/abs/1704.04760
  - FlashAttention (Dao et al., 2022; memory hierarchy figure) | https://arxiv.org/abs/2205.14135
  - Efficiently Scaling Transformer Inference (Pope et al., 2022) | https://arxiv.org/abs/2211.05102
  - LLaMA. Open and Efficient Foundation Language Models (Touvron et al., 2023; Table 2 model shapes) | https://arxiv.org/abs/2302.13971
  - An Introduction to the Compute Express Link (CXL) Interconnect (Das Sharma, Blankenship, Berger; ACM Computing Surveys, 2024) | https://arxiv.org/abs/2306.11227
  - Learning both Weights and Connections for Efficient Neural Networks (Han et al., 2015; 45 nm energy table) | https://arxiv.org/abs/1506.02626
---

## Why this matters

An AI chip often waits on memory, not on its multipliers. Memory **capacity** decides which model fits on the chip. Memory **bandwidth**, the bytes it can move per second, decides how fast the chip writes tokens. This chapter shows how bandwidth is built, why AI chips stack their memory, and how to compute the limit it sets.

## What you will be able to do

- Compute a memory's bandwidth from its wires and data rate, and check a datasheet with it.
- Explain why AI chips use thousands of slow wires to stacked memory beside the processor.
- Compute the limit memory puts on LLM decode speed and batch size for a real chip.

## Compute grew faster than memory

Each GPU generation added compute faster than memory bandwidth. So a kernel needs more operations per byte, a higher **ridge point**, before memory stops holding it back. This widening gap is called the **memory wall**.

```figure
id: memory-wall-ridge
kind: interactive
what: Log-log rooflines for the V100, A100 40 GB and H100 SXM, each scaled to its own dense FP16 Tensor Core peak, with ridge points at 139, 201 and 295 FLOP per byte marked. A draggable kernel marker on the intensity axis (8 to 1,000 FLOP per byte) shows the share of peak the kernel reaches on each chip; at 150 FLOP per byte that is 100%, 75% and 51%.
teaches: Compute grew faster than bandwidth, so the ridge point moves right each generation and the same kernel falls further below peak on newer chips.
```

<details class="more"><summary>More detail: the numbers behind the wall</summary>

Dense FP16 Tensor Core peak and memory bandwidth, from NVIDIA documents:

| GPU (document, year) | FP16 Tensor, dense (TFLOPS) | Bandwidth (GB/s) | Ridge (FLOP per byte) |
|---|---|---|---|
| V100 (A100 whitepaper comparison table, 2020) | 125 | 900 | 139 |
| A100 40 GB (whitepaper, 2020) | 312 | 1555 | 201 |
| H100 SXM (datasheet, 2023) | 989.5 | 3350 | 295 |

From V100 to H100, compute grew 7.9× and bandwidth 3.7×. From A100 to H100, 3.2× and 2.2×. The H100's {{num:h100.fp16TensorDense}} is half the datasheet's 1,979 TFLOPS, which is marked "with sparsity". The ratio, not any one number, is the memory wall: each generation needs more data reuse from software and more on-chip memory from hardware to stay compute-bound.

</details>

## Bandwidth is wires times rate

Every memory obeys one rule: **bandwidth = data wires × rate per wire ÷ 8**, the 8 turning bits into bytes. The A100's 5,120 wires at 2.43 Gb/s (gigabits per second) give {{num:a100.memBandwidth}}. You can reach the same bandwidth with a few fast wires or many slow ones.

```figure
id: bandwidth-width-rate-chart
kind: plot
what: A log-log chart of interface width in data pins (32 to 8,192) against data rate per pin (1 to 30 Gb/s), with diagonal lines of constant bandwidth at 100 GB/s, 1 TB/s and 10 TB/s. Points mark a GDDR6X device (32 pins, 19 to 24 Gb/s), a 12-device GDDR6X system (384 pins, 24 Gb/s, 1,152 GB/s), an HBM2 stack (1,024 pins, 2.43 Gb/s, 311 GB/s), the A100's five stacks (5,120 pins, 1,555 GB/s) and an HBM3E stack (1,024 pins, 9.2 Gb/s). A draggable design point reads out its bandwidth.
teaches: Bandwidth is the product of width and rate; HBM reaches high bandwidth with many pins at modest rates, graphics memory with few pins at high rates.
```

<details class="more"><summary>More detail: data rates, checking a datasheet, and peak against delivered</summary>

**Data rate** is per wire (per pin). It is quoted as millions of transfers per second (MT/s, one bit per pin per transfer), as Gb/s per pin, or as a clock in MHz with "DDR". Double data rate means data moves on both clock edges, so the A100's 1215 MHz DDR is 2 × 1215 = 2430 MT/s, or 2.43 Gb/s per pin.

**Checking the A100 40 GB specification** (whitepaper, 2020): 5120-bit HBM2 interface, 1215 MHz DDR, 1555 GB/s, 40 GB, 40,960 KB of L2.

1. Bandwidth: 5120 / 8 = 640 bytes per transfer × 2.43 × 10<sup>9</sup> = 1555.2 GB/s. The table agrees.
2. Structure: five active HBM2 stacks of 1024 wires each (5 × 1024 = 5120), driven by ten 512-bit memory controllers. Each stack gives 1024 × 2.43 / 8 = 311 GB/s.
3. Capacity: 40 GB over five stacks is 8 GB each; the whitepaper says eight dies per stack, so 1 GB per die (my division).
4. Ridge: 312 TFLOPS / 1555 GB/s = 201 FLOP per byte.
5. Reading all of memory once takes 40 / 1555 = 25.7 ms, so a model filling it could not decode faster than about 39 tokens per second at batch 1.

Units: "40 GB" and "1555 GB/s" are decimal (10<sup>9</sup>), but 40,960 KB of L2 is 40 × 1024 KB. Binary and decimal units sit side by side in many specifications; 1024<sup>3</sup> is 7.4% more than 1000<sup>3</sup>.

**Reading any memory specification**, in order: technology and generation; data wires per device and number of devices (count data pins only); data rate, converted to Gb/s per pin; bandwidth, checked against wires × rate ÷ 8; capacity and its units; whether ECC (error-correcting code) bits are inside the figure. If a vendor quotes "aggregate" bandwidth, as the H100 datasheet does for the two-board H100 NVL, check what is being added up.

**Peak is not delivered.** A datasheet bandwidth assumes every pin busy on every transfer. The 2008 roofline report measured four systems with the Stream benchmark: a Xeon system delivered 5.9 of 21.3 GB/s read peak (28%), an Opteron X4 system 16.6 of 21.2 (78%), an UltraSPARC T2+ system 26.0 of 42.6 (61%), and a Cell system 47.0 of 51.2 (92%). The causes are inside the DRAM: the memory controller must spread requests across banks to hide opening and closing rows, refresh takes time, and small scattered reads waste each burst. Long sequential reads, like streaming weights, come close to peak; scattered ones, like embedding lookups, do not. ECC costs too: the TPU paper notes that ECC and a disabled boost mode cut the K80 GPU's bandwidth in its tests from 240 to 160 GB/s. Plan with a measured efficiency, not the peak.

</details>

## Four families of DRAM

DRAM comes in four families. **DDR** plugs into slots on the board. **LPDDR** (low-power DDR) is soldered beside phone and laptop chips. **GDDR** (graphics DDR) rings a graphics chip. **HBM** (high-bandwidth memory) sits inside the processor's own package. Wires on a board are costly, so only HBM goes really wide.

```figure
id: dram-families-wiring
kind: interactive
what: A top view of a circuit board with a processor in the middle and four selectable memory families drawn on the board itself. DDR5 shows eight channel slots of 64 data wires at 8.8 Gb/s far from the processor; LPDDR5X eight 16-bit channels at 10.7 Gb/s close beside it; GDDR6X twelve 32-wire packages at 24 Gb/s in a ring; HBM2 five 1,024-wire stacks at 2.43 Gb/s inside the processor's package on an interposer. Clicking a site fits or removes that device; the wire count, the sum devices × wires × rate ÷ 8, and the bandwidth update live (12 GDDR6X packages give 1,152 GB/s, five HBM2 stacks 1,555 GB/s).
teaches: All DRAM families follow width × rate; board memory uses few fast wires, HBM uses thousands of slow wires because it sits inside the package.
```

<details class="more"><summary>More detail: the families in numbers</summary>

| Family | Data wires per device | Rate per wire | Bandwidth per device | Source |
|---|---|---|---|---|
| DDR5 | 64 per DIMM (two 32-bit subchannels) | 4800 to 8800 MT/s | 38.4 to 70.4 GB/s | Micron DDR5 page, 2026 |
| LPDDR5X | 16 per channel | up to 10.7 Gb/s | 21.4 GB/s per channel | Micron LPDDR5X page, 2026 |
| GDDR6 | 32 per package | 14 to 16 Gb/s | 56 to 64 GB/s | Micron GDDR6X page |
| GDDR6X | 32 per package | 19 to 24 Gb/s | 76 to 96 GB/s | Micron GDDR6X page |
| HBM2 (as in the A100) | 1024 per stack | 2.43 Gb/s | 311 GB/s | A100 whitepaper, 2020 |

The DDR5 width is derived: Micron lists "dual independent channels per DIMM" and says one subchannel fetches a 64-byte cache line in a 16-transfer burst, so each subchannel is 64 B / 16 = 4 bytes = 32 bits, and a DIMM 64 data bits (ECC bits extra). Micron says the JEDEC LPDDR5X standard (July 2023) defines x16 and x8 one-channel devices; a chip uses several channels side by side.

A graphics system multiplies by the number of packages: Micron's example is 12 GDDR6X packages, a 384-bit bus, giving 912 to 1152 GB/s. GDDR6X reaches its rate by sending two bits per symbol (PAM4 signalling, four voltage levels). An HBM system multiplies by the number of stacks.

**Why HBM is wide.** To reach 1555 GB/s with 24 Gb/s pins you need 1555 × 8 / 24 = 518 pins, each driven hard over centimetres of board. The A100 instead uses 5120 pins at 2.43 Gb/s. Inside a package, wires are short and fine, so thousands of them are practical and each can run slowly at lower energy. The A100 whitepaper says its HBM2 sits "on the same physical package as the GPU, providing substantial power and area savings compared to traditional GDDR5/6 memory designs". Width is cheap inside a package and expensive on a board.

</details>

## Inside an HBM stack

An HBM **stack** is a pile of DRAM dies on a **base die**, a logic die that talks to the processor. **Through-silicon vias** (TSVs), copper wires straight through each die, join the layers. The stack sits on a **silicon interposer**, a slice of silicon with very fine wiring, millimetres from the processor.

```figure
id: hbm-stack-structure
kind: 3d
what: A cutaway 3D view of an accelerator package. A processor die sits in the centre with an HBM stack on each side, each eight DRAM dies on a base logic die, with copper TSVs through the dies and micro-bumps between layers. All sit on a silicon interposer with dense wires to the processor (labelled 1,024 data wires per stack), on a package substrate with solder balls. The top die can be dragged up to fan the stack out, and every part can be clicked for a description; A100 values are given (five stacks, eight dies each, 5,120 wires, 2.43 Gb/s).
teaches: How a stack gets its width (many short vertical and interposer wires), what the base die and TSVs are, and why the memory sits beside the processor, not on a distant board.
```

<details class="more"><summary>More detail: channels, capacity and the HBM generations</summary>

The stack's interface is split into independent **channels**, each a separate DRAM interface with its own banks, so many requests run at once. HBM3 has 16 channels, each split into two pseudo channels (32 in all); HBM4 doubles that to 32 channels.

| Generation | Data wires per stack | Rate per wire | Bandwidth per stack | Source |
|---|---|---|---|---|
| HBM2 (A100) | 1024 | 2.43 Gb/s | 311 GB/s | A100 whitepaper, 2020 |
| HBM3 | 1024 | up to 6.4 Gb/s | 819 GB/s | JEDEC press release, January 2022 |
| HBM3E | 1024 | more than 9.2 Gb/s | more than 1.2 TB/s | Micron HBM3E page, 2026 |
| HBM4 | 2048 | up to 8 Gb/s | up to 2 TB/s | JEDEC press release, April 2025 |

JEDEC's own pages could not be retrieved, so the two JEDEC rows come from reprints of its press releases (listed in the sources). The HBM3 release gives 6.4 Gb/s and 819 GB/s per device; 819.2 × 8 / 6.4 = 1024 wires. The HBM4 release states the 2048-bit interface.

Stack heights: HBM3 supports 4-, 8- and 12-high stacks with 16-high planned; HBM4 supports 4 to 16 high, up to 64 GB per stack (32 Gb dies, 16 high). Micron's HBM3E is 24 GB in an 8-high stack and 36 GB in a 12-high stack. The costs of HBM, apart from price, are this limited capacity per stack and the packaging: every stack must be assembled onto the same interposer as the processor.

</details>

## On-chip SRAM is small and very fast

Beside the arithmetic sits **SRAM**: tens of megabytes, with over ten times HBM's bandwidth. It holds the tiles being worked on, never the whole model. A **scratchpad** is SRAM that software fills on purpose; a cache fills itself.

```figure
id: accelerator-memory-hierarchy
kind: interactive
what: Chip-wide capacity bars on a log axis (10 kB to 1 TB) for the levels of an A100-class GPU: registers (256 KB per SM, 27,648 KB in all), L1 and shared memory (up to 192 KB per SM), L2 (40 MB), HBM2 (40 GB, 1,555 GB/s) and host memory over PCIe, each with who manages it. A draggable working-set marker, with presets from one 64 × 64 tile to the weights of a 65 B-shaped model, highlights the fastest level that can hold it.
teaches: Capacity grows and bandwidth shrinks as you move away from the arithmetic units, and each level has a different manager.
```

<details class="more"><summary>More detail: A100 SRAM, caches against scratchpads, and the cost of moving data</summary>

The FlashAttention paper's Figure 1 shows a GPU with 40 GB of HBM as SRAM at 19 TB/s with 20 MB, and HBM at 1.5 TB/s with 40 GB: about 13 times the bandwidth and 1/2000 of the capacity. The A100 whitepaper lists a 256 KB register file per SM (streaming multiprocessor; 27,648 KB across 108 SMs), up to 192 KB of combined L1 cache and shared memory per SM (up to 164 KB of it as shared memory), and a 40 MB L2 cache, 6.7 times the V100's. Together that is about 87 MiB, 0.7% of the 12.9 GB of FP16 weights of the 6.44 B-parameter model used across these chapters.

- A **cache** is managed by hardware: tags and replacement decide what stays. Software need not know, but hits are not guaranteed, so timing varies.
- A **scratchpad** (shared memory on a GPU, the Unified Buffer on the TPU) is managed by software, which moves data in and out explicitly. No tags, efficient area and predictable timing, at the cost of compiler or programmer effort.

The first TPU chose a 24 MiB software-managed Unified Buffer plus 4 MiB of accumulators (28 MiB on chip, against 8 MiB for the K80 die in its Table 2) and a deterministic execution model to meet 99th-percentile response-time limits; the buffer was sized so that "no DRAM spilling or reloading happens during normal operation". Its weights came from DDR3 at {{num:tpuv1.weightBandwidth}}. GPUs mix both: the A100's L2 is a cache, its shared memory a scratchpad.

Accelerators use SRAM in three ways: **staging** (tiles are loaded from DRAM and consumed, ideally double-buffered so the next load overlaps the current compute), **reuse** (data many operations need, such as a weight tile in a systolic array or attention blocks in FlashAttention, stays on chip) and **accumulation** (partial sums that should never travel to DRAM). A tiled matrix multiply reads DRAM less as its tiles grow, and SRAM capacity limits the tile size.

**Moving data costs energy.** In Han et al.'s 45 nm table, a 32-bit read from off-chip DRAM costs 640 pJ against 5 pJ from a 32 KB SRAM, 128 times more; 10<sup>9</sup> connections read from DRAM 20 times a second would burn 12.8 W on DRAM alone. Those numbers belong to a 45 nm process and its DRAM interfaces, not to HBM. For a newer figure, Micron's GDDR6X page lists an average device power of 7.25 pJ per bit (8.0 for GDDR5, 7.5 for GDDR6). I have no sourced per-bit figure for HBM.

**Reading a hierarchy diagram.** Read the levels from the arithmetic outwards, note which are caches and which are scratchpads, and compute the bandwidth and capacity ratios between neighbours (19 against 1.5 TB/s is 13×; 20 MB against 40 GB is 1/2000). Find the level at which your kernel's working set stops fitting: that level's bandwidth is your kernel's roof.

</details>

## Decode is limited by memory

Writing one token (**decode**) reads every weight once. So the time per token is at least weight bytes ÷ bandwidth, however fast the multipliers are. Only fewer bytes per weight or more bandwidth make one stream faster.

```figure
id: decode-memory-bound-by-chip
kind: interactive
what: Bar chart of single-stream decode tokens per second for the 6.44 B-parameter model on the A100 40 GB (1,555 GB/s), H100 SXM (3,350 GB/s) and H200 (4,800 GB/s), each with FP16, 8-bit and 4-bit weights (12.9, 6.44 and 3.22 GB per token): 121, 241, 483; 260, 520, 1,040; 373, 745, 1,490 tokens per second. A draggable target line shows which chip and format combinations reach a chosen speed.
teaches: Decode speed scales with bandwidth divided by weight bytes, so a smaller format and faster memory are interchangeable levers.
```

<details class="more"><summary>More detail: the bound, chip by chip</summary>

A decode step for a batch of B sequences reads all W bytes of weights once (shared by the batch) and B × K bytes of KV cache (K per sequence). Ignoring compute, which is far below the memory time for the batches that fit:

**t ≥ (W + B × K) / bandwidth**, and throughput is B / t.

For one stream with a small cache this is bandwidth / W. For the 6.44 × 10<sup>9</sup>-parameter model (32 layers, width 4096):

| Chip (document, year) | Bandwidth (GB/s) | FP16, 12.9 GB | 8-bit, 6.44 GB | 4-bit, 3.22 GB |
|---|---|---|---|---|
| A100 40 GB (whitepaper, 2020) | 1555 | 8.29 ms, 121 tok/s | 4.14 ms, 241 tok/s | 2.07 ms, 483 tok/s |
| H100 SXM (datasheet, 2023) | 3350 | 3.85 ms, 260 tok/s | 1.92 ms, 520 tok/s | 0.96 ms, 1040 tok/s |
| H200 (NVIDIA page; 4.8 TB/s, 141 GB) | 4800 | 2.68 ms, 373 tok/s | 1.34 ms, 745 tok/s | 0.67 ms, 1490 tok/s |

These are upper bounds on one stream's speed, set by bytes and bandwidth alone. Halving the bytes per weight doubles the bound, and so does doubling the bandwidth.

</details>

## The KV cache fills the memory

Batching several sequences shares one read of the weights, so throughput rises. But each sequence keeps its own **KV cache**, the stored keys and values of its earlier tokens, which is read every step and takes memory. In the end the caches, not the weights, set the limit.

```figure
id: kv-cache-batch-capacity
kind: interactive
what: An 80 GB H100 drawn as one bar holding the 6.44 B model's 12.9 GB of FP16 weights and one KV cache per sequence (1.07 GB each with full multi-head attention for a 2048-token context, 0.27 GB with 8 key-value heads shared by 32 query heads), with a draggable handle at the end of the caches. Below, throughput against batch size from (12.9 GB + B × cache) / 3.35 TB/s for both attention types, with dashed ceilings at 3,120 and 12,480 tokens per second and red marks where memory is full (62 and 250 sequences).
teaches: Batching raises decode throughput by sharing the weight read, until the per-sequence caches dominate the bytes and fill the memory; smaller caches raise both limits.
```

<details class="more"><summary>More detail: capacity sums, a 65 B example, and memory beyond the package</summary>

**The 6.44 B model on an 80 GB H100** ({{num:h100.memBandwidth}}), FP16 weights (12.9 GB), 2048-token context: each sequence's cache with full multi-head attention is 2 × 32 layers × 4096 × 2048 tokens × 2 bytes = 1.07 GB. Cache traffic equals weight traffic at a batch of 12.9 / 1.07 = 12; beyond that, each extra sequence adds mostly cache bytes. (80 − 12.9) / 1.07 = 62 sequences fit.

| Batch | Multi-head attention | 8 KV heads for 32 query heads |
|---|---|---|
| 1 | 240 tok/s | 255 tok/s |
| 8 | 1248 tok/s | 1783 tok/s |
| 32 | 2269 tok/s | 4992 tok/s |
| 62 | 2614 tok/s | 7034 tok/s |
| limit as the batch grows | 3120 tok/s | 12,480 tok/s |

The ceiling is bandwidth / cache per sequence: 3350 / 1.07 = 3120 tokens per second. Sharing key-value heads shrinks each cache four times and raises both limits fourfold. Key-value heads, cache precision and context length are memory decisions.

**A 65 B-shaped model** (LLaMA table: 80 layers, width 8192; 12 × 80 × 8192² = 64.4 × 10<sup>9</sup> parameters) on 80 GB: FP16 weights are 128.8 GB and do not fit, so the model must be split across chips or quantized. 8-bit weights are 64.4 GB, leaving 15.6 GB. One 4096-token FP16 multi-head cache is 2 × 80 × 8192 × 2 B × 4096 = 10.7 GB, so one sequence fits; with 8 key-value heads for 64 query heads it is 1.34 GB and 11 fit. One stream is bounded at 64.4 / 3350 = 19.2 ms per token, 52 tokens per second.

Pope et al. give a large case: at batch 512 and context 2048 on a very large model, the KV cache totals 3 TB, three times the parameters, and loading it dominates. Batching is the remedy for weights and the problem for the cache.

**Beyond the package.** CXL (Compute Express Link) is an open standard link between processors and devices such as memory expanders; Das Sharma et al. describe it as running on the PCIe physical layer and list memory expansion as a key use. The H100 datasheet lists PCIe Gen5 at 128 GB/s beside 3.35 TB/s of HBM, a factor of 26, so linked memory adds capacity at a small fraction of HBM's speed: fit for cold data, not for weights every token reads.

**Computing in or near memory** moves some arithmetic into the memory device so data does not cross the pins. The TPU paper cites such work as related research in 2017, and analog in-memory computing is an active research area. Treat both as research and specialised products, not mainstream AI accelerators; I have not verified the state of any product.

</details>

## Common mistakes

- **Mixing bits and bytes.** Rates per wire are in bits; bandwidth is in bytes. Divide by 8.
- **Counting one stack as the whole chip.** Multiply by the number of stacks or packages.
- **Trusting peak bandwidth.** Real bandwidth is lower; measure it with a long copy.
- **Mixing HBM generations.** Wires, rate per wire and capacity change from one generation to the next.
- **Forgetting the KV cache.** It is per sequence, takes memory and is read every step, so it ends the gain from batching.
- **Expecting faster multipliers to speed up decode.** At small batches decode is limited by bytes ÷ bandwidth.
- **Treating SRAM as storage for the model.** It holds only the tiles being worked on.

## Check yourself

<details><summary>1. A memory stack has 2,048 data wires, each at 8 Gb/s. What is its bandwidth?</summary>

2048 × 8 / 8 = 2048 GB/s, about 2 TB/s. That matches the HBM4 figures: 2048 wires at up to 8 Gb/s.
</details>

<details><summary>2. Why does HBM use thousands of slow wires when GDDR6X uses a few hundred fast ones?</summary>

GDDR6X packages sit on the circuit board, where each wire is centimetres long and costly, so there are few wires and each is pushed very fast (24 Gb/s). HBM sits inside the package on a silicon interposer, where wires are millimetres long and fine, so thousands are practical and each can run slowly at lower energy (2.43 Gb/s on the A100). The products are similar: 5120 × 2.43 ÷ 8 = 1555 GB/s against 384 × 24 ÷ 8 = 1152 GB/s.
</details>

<details><summary>3. A 13 × 10<sup>9</sup>-parameter model has FP16 weights (2 bytes each) on a chip with 2 TB/s of bandwidth. What is the single-stream decode limit? What if the weights are 8-bit but a 1 GB KV cache is read every step?</summary>

FP16: 26 GB per token, 26 / 2000 = 13 ms, about 77 tokens per second. 8-bit: 13 GB plus 1 GB of cache = 14 GB, 7 ms, about 143 tokens per second. Halving the weights gave 1.86× instead of 2× because the cache bytes did not shrink.
</details>

<details><summary>4. A datasheet lists an 8192-bit memory interface and 4.8 TB/s. What rate per wire does that imply, and which memory family fits?</summary>

4.8 × 10<sup>12</sup> × 8 / 8192 = 4.69 Gb/s per wire. Very wide and slow per wire is the HBM approach: eight 1024-wire stacks at about 4.7 Gb/s. A datasheet whose numbers do not multiply out deserves suspicion.
</details>

<details><summary>5. In the KV cache drawing, why does throughput stop growing long before the memory is full?</summary>

Each step reads the weights once plus every sequence's cache. Once the caches outweigh the weights (about 12 sequences with multi-head attention), each extra sequence adds almost as many bytes as it adds tokens, so throughput approaches bandwidth ÷ cache size per sequence and flattens.
</details>

<details><summary>Challenge (uses More detail): 6. A processor has six HBM3E stacks. With Micron's 1,024 wires, 9.2 Gb/s per wire and 24 GB per 8-high stack, what are its bandwidth and capacity?</summary>

Per stack: 1024 × 9.2 / 8 = 1177.6 GB/s. Six stacks: 7065.6 GB/s, about 7.1 TB/s. Capacity: 6 × 24 = 144 GB. Micron says "more than 1.2 TB/s" per stack, so using the quoted 9.2 Gb/s is slightly conservative.
</details>

<details><summary>Challenge (uses More detail): 7. The LLaMA 32.5B shape (60 layers, width 6656) uses 8-bit weights and an FP16 multi-head KV cache on an 80 GB chip. How many 4096-token sequences fit?</summary>

Cache per token: 2 × 60 × 6656 × 2 bytes = 1,597,440 bytes; per sequence 6.54 GB. Weights 32.5 GB leave 47.5 GB: 47.5 / 6.54 = 7.3, so 7 sequences, before activations and other overheads. With 13 key-value heads for its 52 query heads each cache is a quarter the size and 29 fit.
</details>

## Go deeper

**Measure your own GPU.** Look up its interface width, data rate and bandwidth, and check the formula. Then time a large device-to-device copy (`tensor.clone()` on a multi-gigabyte tensor), counting both read and write bytes. The ratio to peak is the efficiency to plan with.

**Size a deployment.** For an open model, compute weight bytes at 16, 8 and 4 bits, the cache per token, how many sequences fit, and the decode limit at several batch sizes.

**Read** section 2 of Pope et al. on inference memory time, and the roofline report and TPU paper.

**Next:** links between chips, with the same width-times-rate arithmetic.
