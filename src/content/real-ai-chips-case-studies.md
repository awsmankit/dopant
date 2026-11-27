---
title: "Case studies: how real AI chips are built"
summary: Four published AI accelerators, the first and fourth-generation Google TPU, the NVIDIA H100 and the Cerebras wafer-scale engine, compared on shared axes, with a method for turning any spec sheet into a roofline.
level: expert
minutes: 70
prerequisites: [systolic-arrays-dataflow, memory-systems-for-ai, interconnect-and-scale-out, numerics-for-ai, ai-compilers-and-software-stack]
reviewed: 2026-11-27
sources:
  - Jouppi et al., In-datacenter performance analysis of a tensor processing unit (ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Jouppi et al., TPU v4, an optically reconfigurable supercomputer for ML with hardware support for embeddings (ISCA 2023) | https://arxiv.org/abs/2304.01433
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper, V1.02, 2022 (mirror copy; specifications marked preliminary by NVIDIA) | https://www.hpctech.co.jp/assets/images/info/catalog/pdf/gtc22-whitepaper-hopper_v1.02.pdf
  - Lie, Cerebras architecture deep dive, IEEE Micro 43(3), May/June 2023 (Hot Chips 34 article on WSE-2 and CS-2) | https://8968533.fs1.hubspotusercontent-na2.net/hubfs/8968533/IEEE%20Micro%202023-03%20Hot%20Chips%2034%20Cerebras%20Architecture%20Deep%20Dive.pdf
  - Lie, Wafer-scale AI, GPU impossible performance, Hot Chips 2024 slides (WSE-3) | https://hc2024.hotchips.org/assets/program/conference/day2/72_HC2024.Cerebras.Sean.v03.final.pdf
---

## Why this matters

Every number in AI-hardware marketing is a claim about a design, and the way to judge a claim is to know how real designs were made and what they traded away. Four chips with strong public documentation are enough to show the main design axes: a small inference ASIC built in 15 months, a training supercomputer built around its network, a flexible GPU that carries decades of programmability, and a wafer-sized chip that removes off-chip memory altogether. Each made a different bet on where the bottleneck would be, and the papers say, with unusual honesty in two of the four cases, what the bet cost.

For a chip designer the skill is not memorising specifications. It is reading a primary document and extracting what was decided, why, and what is missing; converting a spec sheet into a roofline and a ridge point; and noticing when a headline ratio compares unlike things. Those are the tasks of an architect in a design review, and of anyone who has to argue for or against a competitor's approach.

This chapter uses only primary sources that were opened and read for it: two ISCA papers, an IEEE Micro article, a vendor architecture whitepaper and a set of conference slides. Every figure carries its source and year. It has a section on what is not publicly known, because a design discussion that ignores the gaps in the evidence goes wrong.

## What you will be able to do

- Describe a chip on six axes: goal, compute organisation, memory system, interconnect, numerics, software model.
- Convert a spec sheet into peak compute, peak bandwidth and a ridge point, and state which precision and which memory level each refers to.
- Recognise and recompute marketing ratios, including unit mismatches (operations versus multiply-accumulates, dense versus sparse, one memory level versus another).
- Say what each design traded for what, and which workloads each bet suits.
- Read a whitepaper, a conference paper or a Hot Chips talk critically: preliminary versus final figures, vendor-chosen baselines, and what is omitted.
- State what is not publicly known about each chip, and avoid filling the gap with guesses.

## Core ideas

This chapter assumes the roofline model, the systolic-array and number-format chapters, and the interconnect and compiler chapters before it. Arithmetic intensity is operations per byte moved, and a **ridge point** is the intensity at which peak compute equals peak bandwidth times intensity, so below it a kernel is bandwidth-bound.

### Sources and how much to trust them

The four documents differ in kind, and the kind sets what you can conclude.

- **Conference papers (ISCA 2017, ISCA 2023).** Peer-reviewed, with methods and measured results. Written by the vendor's own engineers, so baselines and workloads are their choice, but the descriptions of design decisions are the richest available.
- **Journal or magazine articles by the designers (IEEE Micro, 2023).** Design rationale in the designers' words, usually without full evaluation. Measured results are sparse.
- **Vendor whitepapers (NVIDIA, 2022).** Authoritative on architecture, because it is the vendor's own account, but dated: the H100 whitepaper used here marks clocks, memory data rate and several throughput figures as "Not Finalized" or "Preliminary", and its own footnote says they "are subject to change in the shipping products".
- **Conference slides (Hot Chips 2024).** Compact and current, but slides are presentation material: claims are not accompanied by methods, and comparisons are chosen to make a point.

Rules for this chapter: where two numbers for one thing differ, say so; where a number is derived, show the arithmetic.

### A six-axis template

For each chip ask the same six questions, in this order.

1. **Design goal.** Which workload, which constraint (latency, throughput, cost, time to deploy)?
2. **Compute organisation.** What does one clock cycle do? How many multiply-accumulates, at what precision, with what control overhead?
3. **Memory system.** How much on-chip memory, how much off-chip, at what bandwidth, managed by hardware or software?
4. **Interconnect.** How does it talk to the host and to other chips of the same kind?
5. **Numerics.** Which formats, and how are accuracy and range managed?
6. **Software model.** What does the programmer or compiler see? What is hidden?

Then ask what the design traded away to get what it got, and what the document does not tell you.

### Case 1: the first-generation TPU (Google, paper 2017, deployed 2015)

**Goal.** Inference only, for datacenter neural-network applications with rigid response-time limits. The mandate was a 10× cost-performance improvement over GPUs, and the chip "was designed, verified, built, and deployed in datacenters in just 15 months" (Jouppi et al., ISCA 2017). That schedule shaped everything: the chip is a PCIe coprocessor so that it could plug into existing servers, and the host sends it instructions rather than letting it fetch its own.

**Compute.** A matrix multiply unit of 256 × 256 = 65,536 8-bit multiply-accumulate units, clocked at 700 MHz in a 28 nm process. Peak: 65,536 × 2 × 700 MHz = 91.75 TOPS, which the paper rounds to 92 TOPS, counting each multiply-accumulate as two operations. The unit is **systolic**: data and partial sums move between neighbouring cells so that the large on-chip buffer is read far less often, because, in the authors' words, reading a large SRAM costs much more power than the arithmetic. The instruction set is about a dozen CISC-style instructions with a repeat field, at an average of 10 to 20 clock cycles per instruction. Control is about 2 % of the die; the datapath is nearly two thirds (the 24 MiB unified buffer almost a third, the matrix unit a quarter).

**Memory.** A 24 MiB unified buffer and 4 MiB of 32-bit accumulators on chip (28 MiB in all), and an 8 GiB DDR3 "weight memory" with 34 GB/s of bandwidth (Table 2 of the paper). Software, not a cache, manages the on-chip memory.

**Interconnect.** PCIe Gen3 x16 to the host; four TPUs per server. There is no chip-to-chip network.

**Numerics.** 8-bit integers, with 16-bit products and 32-bit accumulators. Mixed 8-bit and 16-bit operands run at half speed and 16-bit by 16-bit at quarter speed. Quantisation was the enabling assumption.

**Software.** Models are written in TensorFlow. A user-space driver compiles a model the first time it is evaluated and caches the program image. A lightweight kernel driver handles memory management and interrupts.

**The trade.** The roofline in the paper shows a ridge point at about 1,350 operations per byte of weights fetched, and four of the six production applications are memory-bandwidth-limited on the TPU. The authors' own what-if is the lesson: a design with GDDR5 weight memory (more than five times the bandwidth) would have moved the ridge to 250 and tripled the achieved performance, at a cost of about 10 % more die area, but it would not have fitted a 15-month schedule. The chip also omitted sparsity support "for time-to-deploy reasons", and its energy proportionality is poor: at 10 % load it used 88 % of its full-load power on the benchmark measured.

**Measured outcome.** The paper reports the TPU "about 15X – 30X faster" than a contemporary K80 GPU or Haswell CPU, with TOPS/Watt "about 30X – 80X higher", over a workload of six production applications (ISCA 2017). Peak power: 75 W TDP, 40 W measured when busy, 28 W idle.

### Case 2: TPU v4 (Google, paper 2023, deployed from 2020)

**Goal.** Training and inference of large models, including embedding-heavy recommendation models and LLMs, at supercomputer scale, with high availability.

**Compute.** Each chip has two TensorCores, each with four 128 × 128 matrix multiply units and a vector unit; 8 × 16,384 = 131,072 multiply-accumulates at 1,050 MHz gives 131,072 × 2 × 1.05 × 10⁹ = 275 TFLOPS, matching the paper's 275 (bf16 or int8). It is made in 7 nm and measures less than 600 mm². SparseCores, 5 % of the die area and power, accelerate embedding lookups by 5× to 7×.

**Memory.** 32 GiB of HBM2 at 1,200 GB/s; on chip, a 128 MiB shared "CMEM" scratchpad plus 32 MiB of vector memory and 10 MiB of sparse-core memory, 170 MiB in all (128 + 32 + 10). Turning CMEM off cost an average of 1.2× performance in the paper's production workloads.

**Interconnect.** Six inter-chip links at 50 GB/s each form a 3D torus. Optical circuit switches join 64-chip 4 × 4 × 4 blocks into up to 4,096 chips, can route around failed hosts and reconfigure the topology, and are reported at under 5 % of system cost and under 3 % of system power. (The previous chapter covers the interconnect in detail.)

**Numerics.** bf16 and int8.

**Software.** The paper's own conclusion stresses that a compiler must exploit the chip's features. Some wins are searched: the PA-NAS search over model and topology settings improved a recommendation model's end-to-end performance by more than 10 %.

**The trade.** The paper says TPU v4 has 2.1× the performance and 2.7× the performance per watt of TPU v3, with about 40 % of the efficiency gain from technology (7 nm against 16 nm) and the rest from design, for example clock gating. Measured chip-plus-HBM power on production workloads was 90 W idle and 121, 170 and 192 W minimum, mean and maximum. Peak compute per watt of mean power is 275 / 170 = 1.62 TFLOPS/W, but that mixes a peak with a measured mean and is not comparable to a TDP-based figure. TDP is listed as "N.A.".

### Case 3: the NVIDIA H100 (whitepaper 2022)

**Goal.** A general data-centre accelerator for AI and scientific computing, where programmability across many workloads matters as much as peak throughput on one.

**Compute.** The SXM5 version has 132 streaming multiprocessors (SMs) of a full 144-SM die, with 128 FP32 cores and 4 fourth-generation tensor cores per SM (16,896 FP32 cores and 528 tensor cores in total), in TSMC's 4N process, 80 billion transistors, 814 mm². The whitepaper lists peak dense FP16 tensor throughput as 1,000 TFLOPS and FP8 as 2,000 TFLOPS, with double those figures using structured sparsity, all marked preliminary. The tensor cores double the per-SM MMA rate of the A100 on equivalent types and quadruple it for FP8.

**Memory.** 80 GB of HBM3 from 5 active stacks (the full die has 6) on a 5,120-bit interface, with a stated 3,000 GB/s (not finalized in the document). On chip: 50 MB of L2 (60 MB on the full die), 256 KB of combined L1 and shared memory per SM and a 256 KB register file per SM. Totalling the SRAM-like storage: 50 MB + 132 × 256 KB of register file (33.0 MB) + 132 × 256 KB of L1 and shared memory (33.0 MB) = 116 MB. A thread block cluster and distributed shared memory let SMs in a cluster share data, and the tensor memory accelerator copies tiles asynchronously.

**Interconnect.** Eighteen NVLink 4 links give 900 GB/s per GPU in total; NVSwitch fabrics extend this, and a PCIe Gen 5 x16 interface connects to the host. (The interconnect chapter derived these figures.)

**Numerics.** FP64, TF32, FP16, BF16, FP8 and INT8. The Transformer Engine analyses tensor statistics at each layer and chooses between FP8 and FP16 formats, scaling tensors into FP8's limited range.

**Software.** CUDA and the library ecosystem; the architecture is exposed through a thread, block and cluster hierarchy that compilers and library authors target.

**The trade.** The H100 keeps the full SIMT machine: 16,896 FP32 cores alongside the tensor cores, caches, a large register file and a thread scheduler. This costs area and power that a pure matrix engine would not spend, and buys the ability to run anything. TDP is 700 W for the SXM5 module. Yield and binning are visible in the specification: the shipping part disables 12 of 144 SMs and one of six HBM stacks.

### Case 4: the Cerebras wafer-scale engine (IEEE Micro 2023, Hot Chips 2024)

**Goal.** Remove the memory wall by putting all memory on silicon next to the compute, and remove the scale-out problem by making one chip large enough to hold a whole model's activations.

**Compute and memory.** The article describes WSE-2 (TSMC 7 nm): 850,000 small cores on 84 dies of about 10,000 cores each, 46,000 mm², 2.6 trillion transistors. Each core has 48 kB of private SRAM, a 256-byte software-managed cache, a 64-bit data path made of four 16-bit fused multiply-accumulate units (FP16 and BF16, with a 16-bit or FP32 accumulator), 16 general-purpose registers and eight concurrent "microthreads"; it runs at 1.1 GHz and "consumes 30 mW of peak power". Half the core's silicon area is SRAM. The memory delivers 192 bits per cycle (two 64-bit reads and a 64-bit write), and there is no shared memory in the traditional sense: sharing is explicit, over the fabric. The WSE-2's published totals are 20 PB/s of memory bandwidth and 220 Pb/s of fabric bandwidth, and 7.5 PFLOPS dense FP16 peak, 75 PFLOPS with a claimed 10× sparsity acceleration. The dense figure follows from the core: 850,000 cores × 4 FMAC units × 2 FLOPs × 1.1 GHz = 7.48 PFLOPS. The Hot Chips 2024 slides give the WSE-3 (TSMC 5 nm) as 46,225 mm², 4 trillion transistors, 900,000 cores, 44 GB of on-chip memory, 21 PB/s of memory bandwidth, 214 Pb/s of fabric bandwidth and "125 Petaflops of AI compute", without stating the precision or sparsity basis of the last figure.

**Interconnect.** On the wafer, a 2D mesh with a five-port router per core, static routes ("colors"), single-cycle latency per hop, and a die-to-die interface that crosses the scribe line in high metal layers, with redundant links and auto-correction state machines because defects are inevitable across more than a million wires. Between wafers (systems), 1.2 Tb/s of I/O per CS-2 (the 2024 slides describe RDMA over Ethernet between CS-3 systems), and a "SwarmX" fabric that broadcasts weights and reduces gradients.

**Software model.** Weights live off the wafer in a "MemoryX" unit (DRAM and flash) and are streamed in one layer at a time at full I/O bandwidth, so model size is not limited by on-chip memory. Each streamed weight triggers an AXPY (scalar times vector plus vector) on a batch of activations resident on the wafer, and then is discarded. Multi-system scaling is data-parallel only. Instructions per core are generated by the Cerebras compiler, which lowers TensorFlow or PyTorch programs.

**Sparsity.** The dataflow core triggers compute by arriving data, filters zeros at the sender, and can skip them, which the article calls native unstructured-sparsity acceleration. "As high as 10× more utilization than GPUs" is claimed for unstructured sparse compute, estimated against an A100 (the article's footnote).

**The trade.** SRAM is much less dense than DRAM, so capacity comes from wafer area: 850,000 × 48 kB = 40.8 GB. The wafer needs a purpose-built system around it (the article calls the CS-2 "co-designed around the WSE-2" so that the chip can be used in a standard data-centre environment), and models whose weights do not fit on the wafer rely on weight streaming from outside. Cost and system power are not given in the sources used here.

```figure
id: four-chip-block-diagrams
kind: diagram
what: Four simplified block diagrams on one page at the same scale of abstraction. (1) TPU v1 - host over PCIe Gen3 x16, unified buffer 24 MiB, 256x256 systolic matrix unit, accumulators 4 MiB, activation unit, weight FIFO fed from 8 GiB DDR3 at 34 GB/s. (2) TPU v4 - two TensorCores with four 128x128 MXUs each, 128 MiB CMEM, 32 GiB HBM2 at 1,200 GB/s, 6 ICI links at 50 GB/s, SparseCores. (3) H100 SXM5 - 132 SMs with tensor cores, 50 MB L2, five HBM3 stacks (3,000 GB/s preliminary), 18 NVLink links, PCIe Gen 5. (4) WSE-2 - a grid of dies, each a mesh of cores with 48 kB SRAM, fabric across the scribe lines, MemoryX streaming weights in at 1.2 Tb/s. Each block is labelled with its figure and source year.
teaches: How the same six axes show up in four very different organisations, and where each puts its largest memory.
```

### Comparison on shared axes

The table puts published (as stated by each source, with the year) and derived figures side by side. "Peak" is the vendor's headline peak, so precisions differ: compare ratios inside a column, not across without care.

| Axis | TPU v1 (ISCA 2017) | TPU v4 (ISCA 2023) | H100 SXM5 (whitepaper 2022, preliminary) | WSE-2 (IEEE Micro 2023) / WSE-3 (Hot Chips 2024) |
|---|---|---|---|---|
| Process, area | 28 nm; die area listed "NA", at most half of a 662 mm² CPU, so ≤ 331 mm² | 7 nm, < 600 mm² | 4N, 814 mm² | 7 nm, 46,000 mm² / 5 nm, 46,225 mm² |
| Peak compute as published | 92 TOPS, int8 | 275 TFLOPS, bf16 or int8 | 1,000 TFLOPS FP16 dense; 2,000 with sparsity; FP8 2,000 dense | 7.5 PFLOPS FP16 dense, 75 sparse / "125 Petaflops of AI compute" (basis not stated) |
| On-chip memory | 28 MiB | 170 MiB | 116 MB (computed) | 40.8 GB (computed from 850,000 × 48 kB) / 44 GB |
| Off-chip memory | 8 GiB DDR3, 34 GB/s | 32 GiB HBM2, 1,200 GB/s | 80 GB HBM3, 3,000 GB/s | None for compute; weights streamed from MemoryX at 1.2 Tb/s = 150 GB/s |
| Chip-to-chip | PCIe Gen3 x16 | 6 links × 50 GB/s, 3D torus, optical switching | NVLink 4, 900 GB/s; NVSwitch | 1.2 Tb/s I/O per system; SwarmX |
| Power as published | 75 W TDP; 40 W busy | 90 W idle, 170 W mean, 192 W max (measured, chip plus HBM) | 700 W TDP | Not stated in the sources used (30 mW peak per core) |
| Numerics | int8 | bf16, int8 | FP64 to FP8, INT8 | FP16, BF16 (WSE-2), sparsity |
| Ridge point (computed) | 1,350 MAC/B, or 2,706 op/B | 229 FLOP/B (vs HBM) | 333 FLOP/B FP16 dense; 667 FP8 dense | 0.375 FLOP/B dense, 3.75 sparse (vs on-chip SRAM) |

```figure
id: four-chip-roofline
kind: plot
what: A log-log roofline plot with arithmetic intensity (FLOP per byte, 0.1 to 10,000) on x and attainable performance (TFLOPS, 1 to 10,000,000) on y. Four rooflines drawn from the table - TPU v1 (92 TOPS, 34 GB/s), TPU v4 (275 TFLOPS, 1,200 GB/s HBM), H100 FP16 dense (1,000 TFLOPS, 3,000 GB/s), WSE-2 dense FP16 (7,500 TFLOPS, 20 PB/s on-chip). Each ridge point is marked and labelled with its value. A shaded band at intensity 1 marks batch-1 decode on FP16 weights.
teaches: The ridge point is a design decision, spanning more than three orders of magnitude across these chips, and where a workload falls relative to it decides which design suits it.
```

### What the differences teach

- **The ridge point encodes the bet about the workload.** The TPU v1 placed it at 1,350 and then found that most of its workloads sat below it. TPU v4 and H100 sit in the low hundreds, matched to large-batch training and to well-tiled GEMM. The wafer sits below 1 because all its memory is local SRAM, which makes batch-1 matrix-vector products compute-bound for the first time.
- **On-chip memory is the scarce resource, and each design buys it differently.** TPU v1: 28 MiB of software-managed buffer. TPU v4: 128 MiB of CMEM added to cut HBM traffic. H100: 116 MB spread across registers, L1 and L2. Cerebras: wafer-scale area. The motive is the energy argument of the power chapter: DRAM access costs three orders of magnitude more than arithmetic.
- **Specialisation and flexibility trade against each other.** The first TPU dropped caches, out-of-order execution and multithreading for deterministic execution that suited tail-latency limits. The H100 kept the machinery of a general processor around its tensor cores. The wafer chose a small general core with dataflow triggering and sparse support.
- **Scale strategy follows from the chip.** PCIe-only for a single-chip inference card; a torus with optical switching for a training supercomputer; a switched NVLink and InfiniBand hierarchy for a GPU; data-parallel-only scaling for a wafer that holds the model's activations.
- **Numerics follow the workload and the era.** int8 for 2015 inference, bf16 for training, FP8 managed in hardware for transformers, FP16 with sparsity for a sparse-friendly core.
- **Yield shapes the product.** The H100 ships with SMs and a memory stack disabled; the wafer builds redundancy into the die-to-die links.

### What is not publicly known

State this plainly in any design discussion. Based on the documents used here:

- **TPU v1:** the die area (listed "NA"), the exact production volume, and compiler internals beyond the driver description.
- **TPU v4:** a TDP ("N.A." in Table 4), the internal organisation of the matrix units beyond their dimensions, die area beyond "< 600 mm²", and the compiler's algorithms.
- **H100:** the whitepaper's clocks, memory data rate and throughput figures are preliminary, with the final numbers published elsewhere; the internal tensor-core design, the die floorplan, per-block power, the NVLink protocol details, and HBM3 energy per bit are not in the document.
- **Cerebras:** the chip or system power of WSE-3, the precision and sparsity basis of its 125-petaflop figure, the yield and spare-core strategy beyond redundant links, the derivation of the 20 and 21 PB/s figures, and sustained utilisation on real training runs.

## Worked examples

### 1. From spec sheet to roofline

For each chip, peak compute divided by memory bandwidth, using the figures in the table.

- **TPU v1:** 92 × 10¹² / 34 × 10⁹ = **2,706 operations per byte**. The paper's ridge point is **1,350**. The difference is a factor of 2, which is the number of operations per multiply-accumulate. The paper's roofline counts multiply-accumulates (45.9 × 10¹² MAC/s / 34 GB/s = 1,349), while its headline 92 TOPS counts two operations per MAC. Reading a spec sheet means checking which one a figure uses.
- **TPU v4:** 275 × 10¹² / 1,200 × 10⁹ = **229 FLOP/B** against HBM. Including the 128 MiB CMEM lowers the effective ridge point for workloads that fit in it, but the paper does not give a bandwidth for CMEM.
- **H100 SXM5 (preliminary):** 1,000 × 10¹² / 3,000 × 10⁹ = **333 FLOP/B** for FP16 dense, and 2,000 / 3,000 = **667 FLOP/B** for FP8. Moving from FP16 to FP8 doubles the peak but not the bandwidth, so the ridge moves right and more kernels become memory-bound.
- **WSE-2 (against the on-chip SRAM bandwidth):** 7.5 × 10¹⁵ / 20 × 10¹⁵ = **0.375 FLOP/B** dense. A batch-1 matrix-vector product with FP16 weights does 2 FLOPs per 2-byte weight, 1 FLOP/B, so it lies to the right of the ridge and is compute-bound there. On the H100 the same kernel at 1 FLOP/B is 333 times below the ridge.

A second check on the wafer's numbers: 850,000 cores × 24 bytes per cycle (192 bits) × 1.1 GHz = 22.4 PB/s, the same order as the stated 20 PB/s. The article does not show its derivation, so this is a plausibility check, not a confirmation.

### 2. Translating a marketing comparison

The Hot Chips 2024 slide comparing WSE-3 with the H100 lists chip size 57×, cores 52×, on-chip memory 880× and memory bandwidth 7,000×. Recompute each:

- **Area:** 46,225 / 814 = 56.8. ✓ (57×)
- **Cores:** 900,000 / 16,896 = 53.3, or 900,000 / (16,896 + 528) = 51.7 if the 528 tensor cores are counted. The slide's 52× matches the second. It compares a wafer core (8-way 16-bit SIMD, 48 kB of SRAM) with a GPU FP32 lane and a tensor core, so it is a count of unlike things.
- **On-chip memory:** 44 GB / 0.05 GB = 880, where 0.05 GB is the H100's 50 MB L2 alone. Counting its register files and L1/shared memory as well (116 MB, computed above) gives 44 × 10⁹ / 116 × 10⁶ = 379.
- **Bandwidth:** 21 PB/s / 0.003 PB/s = 7,000. The same deck elsewhere uses 3.35 TB/s for an H100, which gives 21 × 10¹⁵ / 3.35 × 10¹² = 6,269. And the comparison sets the wafer's aggregate SRAM bandwidth against the GPU's HBM bandwidth. A like-for-like figure would use the GPU's aggregate register file and shared-memory bandwidth, which the whitepaper does not give.

None of this makes the claims false. It shows that each ratio compares a chosen pair of quantities, so you must ask "of what, against what".

### 3. What does the speed-up actually show?

The same deck reports 1,800 output tokens per second per user on Llama 3.1 8B and 450 on the 70B model, with 20× over "hyperscale clouds" (source: Artificial Analysis, as cited in the slides; vendor-presented, 2024). The 8B model in FP16 is 16 GB of weights, read once per token at batch 1.

- Rate of weight reads implied by 1,800 tokens/s: 1,800 × 16 GB = **28.8 TB/s**, which is 0.14 % of the 21 PB/s the slides give for the wafer.
- For the 70B model (140 GB, on four WSE-3 systems with 4 × 44 = 176 GB): 450 × 140 GB = 63 TB/s, 0.075 % of 4 × 21 PB/s.
- A bandwidth-only bound for an H100 at 3.35 TB/s and 140 GB of weights is 3,350 / 140 = 24 tokens/s on one GPU, and 26.8 TB/s / 140 GB = 191 tokens/s for eight (the slide's own aggregate figure, ignoring communication).

The wafer is therefore not limited by memory bandwidth at batch 1, which is the design's purpose, and the reported rate is set by something else: pipeline latency, fabric communication, or compute scheduling, which the slides do not say. The 7,000× bandwidth ratio and the roughly 5× to 20× user-speed ratio are different numbers, and the second is the one that matters to a user.

### 4. What weight streaming demands

Take the CS-2's 1.2 Tb/s I/O as 150 GB/s and assume FP16 weights (an assumption; the article does not state the streamed precision). Weights arrive at 150 × 10⁹ / 2 = 75 × 10⁹ per second. To keep a 7.5 PFLOPS machine busy, each weight must be used in 7.5 × 10¹⁵ / 75 × 10⁹ = 100,000 FLOPs, which is 50,000 multiply-accumulates, so the wafer needs about 50,000 activation vectors (batch × sequence tokens) resident to hide the streaming. This is why weight streaming is described as natural for large-batch training with long sequences, and why latency-bound inference uses the other mode, with weights resident on the wafer, shown in the Hot Chips 2024 slides.

## How to read a whitepaper, a paper or a Hot Chips talk critically

1. **Read the date and the status.** Is it a launch document with "preliminary" figures? Which revision? The H100 whitepaper's values differ from the shipping product's.
2. **Find the baseline and who chose it.** A 30× claim against a two-year-old GPU measures the generation gap as much as the design.
3. **Find the unit behind every figure:** operations or multiply-accumulates; dense or sparse; which precision; chip, module or system; peak, measured or TDP.
4. **Find the memory level behind every bandwidth** (HBM, L2, SRAM, fabric) and the capacity that goes with it.
5. **Separate measured results from model results.** The TPU v1 paper's performance model is within 8 % of hardware counters on average; its hypothetical TPU' is a model.
6. **Compute the derived numbers yourself** (ridge point, bytes per FLOP, energy per operation) and compare them with the document's.
7. **List what is missing,** and treat it as unknown, not as "fine".
8. **Ask what the designers gave up,** and look for the sentence where they say it. The best documents contain one.

```figure
id: spec-to-roofline-worksheet
kind: table-visual
what: A one-page worksheet filled in for the H100 row. Left column - the questions (precision, dense or sparse, peak FLOPS, memory level, bandwidth, capacity, ridge point, power basis, source and year). Right column - the answers with the source page cited, and a bottom row computing 1,000e12 / 3,000e9 = 333 FLOP/B. Cells where the source says preliminary are flagged amber.
teaches: A repeatable procedure for turning any spec table into a roofline while recording how trustworthy each number is.
```

## Common mistakes

- **Comparing peak figures at different precisions.** 92 TOPS int8, 275 TFLOPS bf16 and 1,000 TFLOPS FP16 are not ranked by size.
- **Taking sparse peaks as dense.** The H100 and WSE-2 figures double or increase tenfold with sparsity.
- **Treating "bandwidth" as one thing.** HBM bandwidth, on-chip SRAM aggregate bandwidth and fabric bandwidth answer different questions.
- **Using preliminary numbers as final.** Check the footnotes.
- **Concluding efficiency from a power number alone.** TPU v4's 170 W is a measured mean for the chip with HBM; the H100's 700 W is a TDP for a module.
- **Reading a marketing ratio as a performance ratio.** The 7,000× in Worked example 2 is not a speed-up.
- **Filling gaps with guesses.** If power, area or utilisation is not published, say that it is unknown.

## Check yourself

<details><summary>1. The TPU v1 paper gives a ridge point of 1,350 operations per byte. Show that it is consistent with 92 TOPS and 34 GB/s, and explain the factor of 2.</summary>

92 × 10¹² / 34 × 10⁹ = 2,706 operations per byte. The roofline in the paper counts multiply-accumulates: 65,536 × 700 × 10⁶ = 45.9 × 10¹² MAC/s, and 45.9 × 10¹² / 34 × 10⁹ = 1,349 MAC per byte. The 92 TOPS headline counts a multiply-accumulate as two operations, so 2,706 = 2 × 1,353. This is a unit mismatch inside one paper, resolved by recomputing.
</details>

<details><summary>2. An H100's on-chip memory is stated as 0.05 GB on a slide and the full count is 116 MB. Where does 116 MB come from, and which comparison is fairer for a wafer with 44 GB?</summary>

50 MB of L2, plus a 256 KB register file per SM and 256 KB of combined L1 and shared memory per SM, with 132 SMs: 132 × 256 KB = 33.0 MB each, so 50 + 33.0 + 33.0 = 116 MB. Against 44 GB the ratio is 44 × 10⁹ / 116 × 10⁶ = 379, not 880. The fairer one counts every SRAM-like level, though the two memories are used very differently (registers hold a few kilobytes per thread block, the wafer holds model state), so neither ratio predicts performance.
</details>

<details><summary>3. A WSE-3 delivers 1,800 tokens/s on an 8-billion-parameter FP16 model. What weight-read bandwidth does that imply, and what does it say about the bottleneck?</summary>

Weights: 8 × 10⁹ × 2 bytes = 16 GB per token. 1,800 × 16 GB = 28.8 TB/s, which is 28.8 × 10¹² / 21 × 10¹⁵ = 0.14 % of the stated 21 PB/s. Memory bandwidth is not the limiting factor at batch 1 on this chip; something else (latency across the pipeline, fabric, scheduling, host overheads) is, and the slides do not say what.
</details>

<details><summary>4. Using the preliminary figures, can you say whether TPU v4 or the H100 is more efficient in TFLOPS per watt?</summary>

Compute: TPU v4 is 275 / 170 = 1.62 TFLOPS/W (peak bf16 over measured mean chip-plus-HBM power) and H100 is 1,000 / 700 = 1.43 TFLOPS/W (peak FP16 dense over TDP). They are not comparable: the numerators are peaks at different formats, the denominators are a measured mean on production workloads and a TDP, and the H100 figure is preliminary and includes the module's HBM only if the 700 W does. Real efficiency needs the same workload, the same precision and the same power measurement on both.
</details>

<details><summary>5. How many activation vectors must be resident on a CS-2 to hide weight streaming, assuming FP16 weights, 1.2 Tb/s of I/O and 7.5 PFLOPS dense?</summary>

Weights per second: 150 × 10⁹ bytes / 2 bytes = 75 × 10⁹. FLOPs available per weight: 7.5 × 10¹⁵ / 75 × 10⁹ = 100,000, which is 50,000 multiply-accumulates, so about 50,000 activation vectors (batch × sequence length) must share each weight. The assumption of FP16 streaming is mine; with 8-bit weights the number doubles.
</details>

<details><summary>6. Why is the H100's 700 W TDP a comparison point for TPU v1's 75 W only with great care?</summary>

They differ in process (4N against 28 nm), precision (FP16 and FP8 against int8), purpose (training and inference against inference), and packaging (a 700 W module with HBM against a PCIe card with DDR3). Compare energy per operation on a shared workload instead, or compare each chip with its own contemporary baseline, as each paper does.
</details>

## Go deeper

**Do it yourself.** Take any accelerator's public spec sheet and fill in the six-axis template and the roofline worksheet. Then try to find, in the vendor's documents, the three numbers you would need to compute energy per operation, and record which are missing. The exercise is the same one a competitive-analysis engineer does.

**Read next.** The first TPU paper (Jouppi et al., ISCA 2017) is the best-documented ASIC case and unusually honest about trade-offs; read its Sections 4, 7 and 8. The TPU v4 paper has the data on optical switching and the carbon-footprint analysis. The H100 whitepaper is the primary source for the GPU. The Cerebras IEEE Micro article is the clearest description of a wafer-scale design. Another public document worth the same treatment, not used in this chapter, is the Groq tensor streaming processor paper (Abts et al., ISCA 2020), which describes a deterministic design without caches or arbiters.

**Where this goes next.** The accelerator-design chapter turns these comparisons into a method, a worked sizing exercise and a design-review checklist. The advanced-packaging and chiplets chapter explains how the industry has been combining dies, a middle path between a reticle-sized chip and a wafer.
