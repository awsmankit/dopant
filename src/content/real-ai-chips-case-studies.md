---
title: "Case studies: how real AI chips are built"
summary: Four published AI chips, the first and fourth-generation Google TPU, the NVIDIA H100 and the Cerebras wafer-scale engine, compared on the same axes, with a method for turning any spec sheet into a roofline.
level: expert
minutes: 35
format: lessons
prerequisites: [systolic-arrays-dataflow, memory-systems-for-ai, interconnect-and-scale-out, numerics-for-ai, ai-compilers-and-software-stack]
needs:
  - the roofline and its ridge point | roofline-bottleneck-analysis
  - a systolic matrix unit | systolic-arrays-dataflow
  - BF16, FP8 and INT8 | numerics-for-ai
  - SRAM on the chip, HBM beside it | memory-systems-for-ai
  - chip-to-chip links such as NVLink | interconnect-and-scale-out
  - TDP, the power a cooler is built for | power-thermals-efficiency
reviewed: 2026-11-30
sources:
  - Jouppi et al., In-datacenter performance analysis of a tensor processing unit (ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Jouppi et al., TPU v4, an optically reconfigurable supercomputer for ML with hardware support for embeddings (ISCA 2023) | https://arxiv.org/abs/2304.01433
  - NVIDIA H100 Tensor Core GPU datasheet (2023; copy hosted by a reseller) | https://openzeka.com/wp-content/uploads/2023/12/h100-datasheet-1.pdf
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper, V1.02, 2022 (mirror copy; specifications marked preliminary by NVIDIA) | https://www.hpctech.co.jp/assets/images/info/catalog/pdf/gtc22-whitepaper-hopper_v1.02.pdf
  - Lie, Cerebras architecture deep dive, IEEE Micro 43(3), May/June 2023 (Hot Chips 34 article on WSE-2 and CS-2) | https://8968533.fs1.hubspotusercontent-na2.net/hubfs/8968533/IEEE%20Micro%202023-03%20Hot%20Chips%2034%20Cerebras%20Architecture%20Deep%20Dive.pdf
  - Lie, Wafer-scale AI, GPU impossible performance, Hot Chips 2024 slides (WSE-3) | https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf
---

## Why this matters

Every AI-chip spec sheet is a claim about a design. Four chips with unusually good public documents show the main choices a chip makes, what each choice cost, and how to check a vendor's number before you repeat it in a design review.

## What you will be able to do

- Say what bet a chip makes, and what it gave up for it.
- Turn a spec sheet into a roofline, naming the precision and the memory level.
- Recompute a marketing ratio and say what it compares.

## Four chips, four bets

Each chip bets on where the bottleneck will be. Google's first **TPU** (tensor processing unit) bet on cheap 8-bit inference, TPU v4 on networks of 4,096 chips, NVIDIA's H100 on staying a general GPU, and Cerebras's **WSE-2** (wafer-scale engine) on keeping all memory on one silicon wafer.

```figure
id: chip-design-bets-table
kind: interactive
what: Four rows, TPU v1, TPU v4, H100 SXM and WSE-2, each with a log-scale bar and the value of the chosen column, peak compute, memory bandwidth, on-chip memory, power or silicon area, plus a tag saying what kind of figure it is. Clicking a column name re-sorts the rows; red tags mark rows measured on a different basis (8-bit against 16-bit, on-chip SRAM against off-chip DRAM, measured power against TDP, upper bounds). Clicking a chip shows its bet, what the bet cost and what is not published.
teaches: Each chip is a bet on one bottleneck, and a spec column only ranks chips when every row measures the same thing.
```

<details class="more"><summary>More detail: six questions for any chip, and how far to trust each source</summary>

Ask the same six questions of every chip, in this order:

1. **Design goal.** Which workload, and which constraint: latency, throughput, cost, time to deploy?
2. **Compute.** What does one clock cycle do? How many multiply-accumulates (MACs), at what precision, with how much control logic?
3. **Memory.** How much on the chip, how much off it, at what bandwidth, managed by hardware (a cache) or by software (a scratchpad)?
4. **Interconnect.** How does it reach the host and other chips of its kind?
5. **Numerics.** Which formats, and how are range and accuracy managed?
6. **Software.** What does the programmer or compiler see, and what is hidden?

Then ask what the design traded away, and what the document does not tell you.

The four kinds of source support different conclusions:

- **Conference papers** (TPU v1 at ISCA 2017, TPU v4 at ISCA 2023): peer-reviewed, with methods and measured results. The vendor's own engineers wrote them, so they chose the baselines and workloads.
- **Designers' articles** (Cerebras, IEEE Micro 2023): the rationale in the designers' words, with few measured results.
- **Vendor whitepapers and datasheets** (NVIDIA, 2022 and 2023): authoritative on the architecture, but check the date and status of every number.
- **Conference slides** (Hot Chips 2024): current, but claims come without methods and comparisons are chosen to make a point.

</details>

## Where each chip keeps its memory

Click through the four block diagrams. The biggest store of memory sits in a different place each time: plain DRAM on the card, **HBM** (high-bandwidth memory: DRAM chips stacked beside the processor in one package), or the wafer itself.

```figure
id: four-chip-block-diagrams
kind: interactive
what: A block diagram of one chip at a time (TPU v1, TPU v4, H100 SXM or WSE-2), drawn at the same level of abstraction, with an outlined region for what is on the chip and a column for what sits outside it. Blue boxes are memory, orange compute, green links, each labelled with its size or bandwidth; a dark tag marks the block that holds the most memory. Clicking any block opens a panel with what it does and its numbers.
teaches: The four designs spend silicon differently, and only the wafer keeps its largest memory on the chip; the other three keep it in DRAM outside.
```

<details class="more"><summary>More detail: each chip on the six axes</summary>

**TPU v1** (Jouppi et al., ISCA 2017; deployed 2015). *Goal:* inference under strict response-time limits, at 10 times the cost-performance of GPUs. The chip "was designed, verified, built, and deployed in datacenters in just 15 months", so it is a PCIe card that the host feeds with instructions. *Compute:* 256 × 256 = {{num:tpuv1.macs}} 8-bit MACs at {{num:tpuv1.clock}} in 28 nm: {{num:tpuv1.macs}} × 2 × 700 MHz = 91.75 TOPS, which the paper rounds to {{num:tpuv1.peak}}. The array is systolic, so the 24 MiB buffer is read far less often. About a dozen CISC-style instructions take 10 to 20 cycles each on average. Control is about 2 % of the die. *Memory:* a 24 MiB unified buffer and 4 MiB of accumulators, managed by software, and 8 GiB of DDR3 at {{num:tpuv1.weightBandwidth}}. *Interconnect:* PCIe Gen3 x16 to the host, four TPUs per server, no chip-to-chip network. *Numerics:* int8 with 32-bit accumulators; mixed 8- and 16-bit operands run at half speed, 16-bit at quarter speed. *Software:* TensorFlow; a user-space driver compiles each model on first use and caches it. *Measured:* about 15 to 30 times faster than a contemporary K80 GPU or Haswell CPU, with 30 to 80 times the TOPS per watt, on six production apps. 75 W TDP, 40 W busy, 28 W idle; at 10 % load it drew 88 % of full-load power. It left out sparsity support "for time-to-deploy reasons".

**TPU v4** (Jouppi et al., ISCA 2023; deployed 2020). *Goal:* training and serving large models, including embedding-heavy recommenders and LLMs, on a supercomputer. *Compute:* two TensorCores, each with four 128 × 128 matrix units and a vector unit: 8 × 16,384 MACs × 2 × 1,050 MHz = 275 TFLOPS (BF16 or int8). 7 nm, under 600 mm², 22 billion transistors. Four SparseCores, about 5 % of the die area and power, speed embedding lookups 5 to 7 times. *Memory:* 32 GiB of HBM2 at 1,200 GB/s; on chip, 128 MiB of CMEM (a shared scratchpad) + 32 MiB of vector memory + 10 MiB of SparseCore memory = 170 MiB. Turning CMEM off cost 1.2 times in performance on average. *Interconnect:* six 50 GB/s links in a 3D torus; optical circuit switches join 64-chip blocks into up to 4,096 chips, for under 5 % of system cost and under 3 % of system power. *Numerics:* BF16 and int8. *Result:* 2.1 times the performance and 2.7 times the performance per watt of TPU v3, about 40 % of the efficiency gain from the 7 nm process and the rest from design, such as clock gating. Measured chip-plus-HBM power on production work: 90 W idle, 121, 170 and 192 W minimum, mean and maximum. TDP: "N.A.".

**H100 SXM** (whitepaper V1.02, 2022, for the organisation; datasheet, 2023, for the numbers). *Goal:* a general data-centre GPU for AI and scientific computing. *Compute:* 132 of the full die's 144 **SMs** (streaming multiprocessors, the GPU's cores), each with 128 FP32 cores and 4 tensor cores: 16,896 and 528 in all. TSMC 4N, 80 billion transistors, 814 mm². Datasheet peaks: {{num:h100.fp16TensorDense}} FP16 dense (1,979 with sparsity) and 1,979 FP8 dense. *Memory:* 80 GB of HBM3 in five working stacks of six on a 5,120-bit interface, {{num:h100.memBandwidth}}. On chip: 50 MB of L2 (60 MB on the full die) and, per SM, a 256 KB register file and 256 KB of L1 and shared memory: 50 + 33.0 + 33.0 = about 116 MB. *Interconnect:* 18 NVLink 4 links, 900 GB/s in total; PCIe Gen 5 x16, 128 GB/s. *Numerics:* FP64 down to FP8 and INT8; the Transformer Engine picks FP8 or FP16 per layer and scales tensors into FP8's range. *Software:* CUDA, with threads, blocks and clusters. *Trade:* it keeps the whole SIMT machine (single instruction, multiple threads) around the tensor cores: area and power a pure matrix engine would not spend, in exchange for running anything. TDP up to 700 W. Switching off 12 of 144 SMs and one of six HBM stacks shows yield shaping the product.

**WSE-2 and WSE-3** (Lie, IEEE Micro 2023; Hot Chips 2024). *Goal:* remove the memory wall by putting memory on the silicon next to the compute. *WSE-2:* TSMC 7 nm, 46,000 mm², 2.6 trillion transistors, 850,000 cores in 84 die-sized regions. Each core has 48 kB of SRAM (half its area), four 16-bit fused multiply-accumulate (FMAC) units for FP16 and BF16, 16 registers and eight microthreads, at 1.1 GHz and 30 mW peak. 7.5 PFLOPS FP16 dense, 75 with claimed sparsity; check: 850,000 × 4 × 2 × 1.1 GHz = 7.48 PFLOPS. 20 PB/s of memory bandwidth, 220 Pb/s of fabric. *Fabric:* a 2D mesh with a five-port router per core, one cycle per hop, and spare links across the gaps between dies, because a wafer always has defects. *Off the wafer:* weights live in MemoryX (DRAM and flash) and stream in at 1.2 Tb/s; SwarmX broadcasts weights to several systems and sums their gradients, so scaling is data-parallel only. The compiler lowers TensorFlow or PyTorch. *Sparsity:* a core computes when data arrives, so zeros can be skipped. *WSE-3:* 5 nm, 46,225 mm², 4 trillion transistors, 900,000 cores, 44 GB, 21 PB/s, 214 Pb/s and "125 Petaflops of AI compute", with no precision or sparsity stated. *Trade:* capacity comes from area (850,000 × 48 kB = 40.8 GB), the wafer needs a purpose-built system, and cost and power are not given.

</details>

## Turn a spec sheet into a roofline

Peak compute ÷ memory bandwidth is the **ridge point**: how many operations a kernel must do per byte it reads before compute, not memory, becomes the limit. First write down the document and its date, the precision, and **dense or sparse** (sparse peaks count zeros the chip skips).

```figure
id: spec-to-roofline-worksheet
kind: interactive
what: A worksheet filled in for the H100 SXM. Rows ask which document and date, which precision, dense or sparse, peak compute, memory level and capacity, bandwidth, ridge point (peak ÷ bandwidth with the arithmetic) and power basis. The first three answers are dashed cells the learner clicks to switch between datasheet 2023 and whitepaper 2022, FP16 and FP8, dense and sparse; cells the whitepaper marks preliminary turn amber. Below, a small roofline shows the current roof and ridge against a grey baseline, the datasheet FP16 dense roof at 295 FLOP per byte.
teaches: A repeatable way to turn a spec table into a ridge point while recording which conditions and which document each number depends on.
```

<details class="more"><summary>More detail: the H100 whitepaper numbers, and a reading checklist</summary>

The H100 has two primary documents, and their numbers differ. The architecture whitepaper (V1.02, 2022) gives 1,000 TFLOPS FP16 dense, 2,000 FP8 dense and 3,000 GB/s, and its footnotes call them "preliminary ... subject to change in the shipping products"; the boost clock and memory data rate are "Not Finalized". The datasheet for the shipping SXM part (2023) gives 1,979 TFLOPS FP16 and 3,958 FP8 "with sparsity", so {{num:h100.fp16TensorDense}} and 1,979 dense, and {{num:h100.memBandwidth}}. The FP16 ridge moves from 1,000 ÷ 3.0 = 333 to 989.5 ÷ 3.35 = 295 FLOP per byte. This chapter takes its numbers from the datasheet and only the organisation (SMs, caches, links) from the whitepaper.

A checklist for any whitepaper, paper or Hot Chips talk:

1. **Date and status.** A launch document? Which revision? Anything preliminary?
2. **Baseline.** Who chose it? A 30-times claim against an old GPU partly measures the generation gap.
3. **Unit behind every figure.** Operations or MACs; dense or sparse; which precision; chip, module or system; peak, measured or TDP.
4. **Memory level behind every bandwidth** (HBM, L2, SRAM, links), and the capacity that goes with it.
5. **Measured or modelled.** TPU v1's performance model is within 8 % of hardware counters on average; its improved "TPU′" exists only in that model.
6. **Derived numbers.** Compute the ridge point, bytes per FLOP or energy per operation yourself.
7. **What is missing.** Treat it as unknown, not as fine.
8. **What they gave up.** The best documents say so in one sentence; find it.

</details>

## Four ridge points on one roofline

At matched precision the chips' ridge points span three orders of magnitude. A batch-1 decode with 16-bit weights does about 1 FLOP (floating-point operation) per byte: memory-bound on TPU v4 and the H100, compute-bound only on the wafer, whose roof is its on-chip SRAM.

```figure
id: four-chip-roofline
kind: interactive
what: A log-log roofline, operations per byte from 0.1 to 10,000 against trillions of operations per second from 0.001 to 10,000. One roof per chip at a matched precision chosen below the plot, 16-bit float (TPU v4 275 TFLOPS at 1,200 GB/s, H100 989.5 at 3.35 TB/s, WSE-2 7,500 at 20 PB/s on-chip) or 8-bit integer (TPU v1 92 TOPS at 34 GB/s, TPU v4 275, H100 1,979), each labelled with its ridge point. A dashed kernel line is dragged along the bottom axis; dots show where it meets each roof, and read-outs give each chip's rate, its share of peak and whether memory or compute limits it. A dotted line marks batch-1 decode. Clicking a roof picks out that chip and shows the division.
teaches: The ridge point is a design decision that spans orders of magnitude across real chips, so the same kernel is memory-bound on one design and compute-bound on another.
```

<details class="more"><summary>More detail: the arithmetic behind each ridge point, and weight streaming</summary>

All counts treat one MAC as two operations.

- **TPU v1:** {{num:tpuv1.peak}} ÷ {{num:tpuv1.weightBandwidth}} = 2,706 operations per byte. The paper's roofline puts the ridge at about 1,350 because it counts MACs: 65,536 × 700 MHz = 45.9 × 10¹² MAC/s, ÷ 34 GB/s = 1,349. Its own what-if: GDDR5 memory, more than five times the bandwidth, would have moved the ridge to 250 and raised mean performance 2.6 times (geometric mean) or 3.9 times (weighted), for about 10 % more die, but not within 15 months.
- **TPU v4:** 275 × 10¹² ÷ 1,200 × 10⁹ = 229 FLOP per byte against HBM. CMEM lowers the effective ridge for data that fits in it, but the paper gives no CMEM bandwidth.
- **H100 (datasheet):** 989.5 ÷ 3.35 = 295 FLOP per byte for FP16 dense; FP8 and INT8 dense, 1,979 ÷ 3.35 = 591. A smaller format doubles the peak but not the bandwidth, so more kernels become memory-bound.
- **WSE-2:** 7.5 × 10¹⁵ ÷ 20 × 10¹⁵ = 0.375 FLOP per byte against on-chip SRAM. A batch-1 matrix-vector product with FP16 weights does 2 FLOPs per 2-byte weight, 1 FLOP per byte: right of the wafer's ridge, and 295 times below the H100's. A rough check of the 20 PB/s: 850,000 cores × 24 bytes per cycle × 1.1 GHz = 22.4 PB/s, the same order; the article does not show its derivation.

**Weight streaming.** When the weights do not fit on the wafer, they stream from MemoryX at 1.2 Tb/s = 150 GB/s. Assuming FP16 weights (the article does not say), that is 75 × 10⁹ weights per second. To keep 7.5 PFLOPS busy, each weight must take part in 7.5 × 10¹⁵ ÷ 75 × 10⁹ = 100,000 FLOPs, 50,000 MACs, so about 50,000 activation vectors (batch × sequence tokens) must sit on the wafer. That suits large-batch training; for low-latency inference the Hot Chips 2024 slides keep the weights on the wafer instead.

</details>

## Translate a marketing ratio

A 2024 Cerebras slide gives its WSE-3 7,000 times the memory bandwidth of an H100. Change what the H100 side counts, then compare every ratio with the speed-up users actually saw.

```figure
id: marketing-ratio-check
kind: interactive
what: Four rows from the Hot Chips 2024 slide comparing WSE-3 with H100, chip size, cores, on-chip memory and memory bandwidth, each as WSE-3 value ÷ H100 value = ratio, with the slide's own figure beside it. Where the H100 side can be counted more than one way, it is a dashed button the learner clicks (FP32 cores alone or with tensor cores; 50 MB of L2 or 116 MB of all on-chip SRAM; 3 TB/s preliminary or 3.35 TB/s datasheet). Below, every ratio is a dot on one log scale from 1 to 10,000, with the slide's value as a dashed ring and a green band at 5 to 20 times for the speed-up users saw.
teaches: Every ratio compares a chosen pair of quantities, and none of the hardware ratios is the speed-up a user experiences.
```

<details class="more"><summary>More detail: what the speed claim shows, and what is not publicly known</summary>

The same deck reports 1,800 output tokens per second per user on Llama 3.1 8B and 450 on the 70B model, 20 times "hyperscale clouds" and, for 70B, 5 times "the fastest DGX-H100 solution" (results the slides credit to Artificial Analysis; vendor-presented, 2024). At batch 1, each token reads every weight once:

- The 8B model in FP16 is 16 GB: 1,800 × 16 GB = 28.8 TB/s, which is 0.14 % of the 21 PB/s.
- The 70B model is 140 GB, on four WSE-3s (4 × 44 = 176 GB): 450 × 140 GB = 63 TB/s, 0.075 % of 4 × 21 PB/s.
- A bandwidth-only bound for one H100 is 3.35 TB/s ÷ 140 GB = 24 tokens per second; for eight GPUs at 26.8 TB/s (the slides' figure), 191, ignoring communication.

So memory bandwidth does not limit the wafer here; pipeline latency, the fabric or scheduling does, and the slides do not say which.

**What is not publicly known**, from these documents:

- **TPU v1:** the die area (listed "NA"), production volume, compiler internals beyond the driver.
- **TPU v4:** a TDP ("N.A."), the inside of the matrix units, the exact die area, the compiler's algorithms.
- **H100:** the tensor-core design, the floorplan, power per block, NVLink protocol details, HBM3 energy per bit.
- **Cerebras:** chip or system power, the basis of "125 Petaflops", yield and spare-core strategy, how the 20 and 21 PB/s were derived, and sustained utilisation on real training runs.

</details>

## Common mistakes

- **Ranking peaks at different precisions.** {{num:tpuv1.peak}} int8, 275 TFLOPS (trillion FLOPs per second) BF16 and {{num:h100.fp16TensorDense}} FP16 are not in order of anything.
- **Taking sparse peaks as dense.** Sparse figures count zeros the chip skips.
- **Treating bandwidth as one thing.** Off-chip HBM and on-chip SRAM answer different questions.
- **Using preliminary numbers as final.** Read the date and the footnotes.
- **Comparing a TDP (thermal design power) with a measured mean.** TPU v4's 170 W was measured; the H100's 700 W is a limit.
- **Filling gaps with guesses.** If a number is not published, say so.

## Check yourself

<details><summary>1. The H100 datasheet gives 989.5 TFLOPS FP16 dense and 3.35 TB/s. What is its ridge point, and how fast does a kernel at 50 FLOP per byte run?</summary>

Ridge = 989.5 × 10¹² ÷ 3.35 × 10¹² = 295 FLOP per byte. 50 is left of the ridge, so the kernel is memory-bound: 50 × 3.35 TB/s = 167.5 TFLOPS, about 17 % of the peak.
</details>

<details><summary>2. Which of the four chips keeps its largest memory on the chip, and what does that cost it?</summary>

The WSE-2: all its working memory is SRAM inside the 850,000 cores. SRAM holds far less per mm² than DRAM, so even a whole wafer holds 40.8 GB; bigger models stream their weights in from MemoryX, and the wafer needs a purpose-built system. The other three keep their largest memory in DRAM outside the chip.
</details>

<details><summary>3. Why can you not rank TPU v1's 92 TOPS against the H100's 989.5 TFLOPS, and what can you compare instead?</summary>

The first is 8-bit integer, the second 16-bit float. Compare at matched precision: at 8-bit integer, dense, TPU v1 has 92 TOPS and the H100 1,979 TOPS (half its datasheet's 3,958 with sparsity). Even then the chips are seven years and many process generations apart.
</details>

<details><summary>4. A slide says chip A has 7,000 times the memory bandwidth of chip B. What do you ask before believing it means anything?</summary>

Which memory level each side is (on-chip SRAM against off-chip HBM is not like for like), which document and date each figure comes from (preliminary or final), and what speed-up users measured on a real workload. For WSE-3 against H100 the user-visible figure in the same slides is 5 to 20 times, not 7,000.
</details>

<details><summary>Challenge (uses More detail): 5. The TPU v1 paper gives a ridge point of about 1,350 operations per byte. Show that it is consistent with 92 TOPS and 34 GB/s.</summary>

92 × 10¹² ÷ 34 × 10⁹ = 2,706 operations per byte. The paper's roofline counts MACs: 65,536 × 700 × 10⁶ = 45.9 × 10¹² MAC/s, and 45.9 × 10¹² ÷ 34 × 10⁹ = 1,349. The headline 92 TOPS counts each MAC as two operations, so the two differ by a factor of 2.
</details>

<details><summary>Challenge (uses More detail): 6. Is TPU v4 or the H100 more efficient in TFLOPS per watt?</summary>

You cannot tell from these numbers. TPU v4: 275 ÷ 170 = 1.62 TFLOPS/W, a peak over a measured mean for chip plus HBM on production work. H100: 989.5 ÷ 700 = 1.41, a peak over a TDP. Both peaks are 16-bit, but one denominator is a measured average and the other a limit. A fair answer needs the same workload, precision and power measurement on both.
</details>

<details><summary>Challenge (uses More detail): 7. How many activation vectors must a CS-2 hold to hide weight streaming, with FP16 weights, 1.2 Tb/s of I/O and 7.5 PFLOPS dense? What if the weights were 8-bit?</summary>

150 × 10⁹ bytes per second ÷ 2 bytes = 75 × 10⁹ weights per second. 7.5 × 10¹⁵ ÷ 75 × 10⁹ = 100,000 FLOPs per weight, 50,000 MACs, so about 50,000 vectors. With 8-bit weights twice as many arrive per second, so each needs half the reuse: about 25,000 vectors (if the cores could compute on them at the same rate, which the article does not claim).
</details>

## Go deeper

**Do it yourself.** Take any accelerator's spec sheet and fill in the worksheet: document and date, precision, dense or sparse, memory level, ridge point, power basis. Then list what is missing.

**Read.** The first TPU paper (Jouppi et al., ISCA 2017), especially Sections 4, 7 and 8, is unusually honest about its trade-offs. The TPU v4 paper covers optical switching. The Cerebras IEEE Micro article is the clearest wafer-scale description. Worth the same treatment, though not used here: the Groq tensor streaming processor paper (Abts et al., ISCA 2020).

**Next chapter:** designing an AI accelerator, from workload to architecture.
