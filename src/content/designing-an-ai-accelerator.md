---
title: "Designing an AI accelerator: from workload to architecture"
summary: Size a small language-model inference chip step by step, from operations and bytes per token to bandwidth, array size, SRAM, power, area and heat, then meet the tools and the review.
level: expert
minutes: 30
format: lessons
prerequisites: [real-ai-chips-case-studies, roofline-bottleneck-analysis, power-thermals-efficiency]
needs:
  - prefill, decode and the KV cache of a language model | ai-workloads-on-hardware
  - the roofline, arithmetic intensity and the ridge point | roofline-bottleneck-analysis
  - a systolic array of multiply-accumulate units | systolic-arrays-dataflow
  - DRAM bandwidth and on-chip SRAM | memory-systems-for-ai
  - energy per operation and per byte, and thermal resistance | power-thermals-efficiency
reviewed: 2026-11-30
sources:
  - Parashar et al., Timeloop, a systematic approach to DNN accelerator evaluation (ISPASS 2019) | https://accelergy.mit.edu/timeloop.pdf
  - Timeloop project website (Timeloop and Sparseloop) | https://timeloop.csail.mit.edu/
  - Wu, Emer, Sze, Accelergy, an architecture-level energy estimation methodology for accelerator designs (ICCAD 2019) | https://accelergy.mit.edu/paper.pdf
  - Accelergy project website | https://accelergy.mit.edu/
  - Samajdar et al., SCALE-Sim, systolic CNN accelerator simulator (2018) | https://arxiv.org/abs/1811.02883
  - SCALE-Sim v2 repository README | https://github.com/scalesim-project/scale-sim-v2
  - Kwon et al., Understanding reuse, performance, and hardware cost of DNN dataflows, a data-centric approach using MAESTRO (MICRO 2019 version of the 2018 arXiv paper) | https://arxiv.org/abs/1805.02566
  - MAESTRO project website | https://maestro.ece.gatech.edu/
  - Gemmini repository README | https://github.com/ucb-bar/gemmini
  - Chipyard repository README | https://github.com/ucb-bar/chipyard
  - NVDLA, the NVIDIA Deep Learning Accelerator | https://nvdla.org/
  - CACTI repository README | https://github.com/HewlettPackard/cacti
  - Ramulator 2.0 repository README | https://github.com/CMU-SAFARI/ramulator2
  - Jouppi et al., In-datacenter performance analysis of a tensor processing unit (ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Horowitz, Computing's energy problem (and what we can do about it), ISSCC 2014 | https://gwern.net/doc/cs/hardware/2014-horowitz-2.pdf
  - O'Connor et al., Fine-grained DRAM (MICRO 2017) | https://www.cs.utexas.edu/~skeckler/pubs/MICRO_2017_Fine_Grained_DRAM.pdf
  - Lie, Cerebras architecture deep dive, IEEE Micro 2023 (core area and SRAM figures) | https://8968533.fs1.hubspotusercontent-na2.net/hubfs/8968533/IEEE%20Micro%202023-03%20Hot%20Chips%2034%20Cerebras%20Architecture%20Deep%20Dive.pdf
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper, V1.02, 2022 (preliminary specifications) | https://www.hpctech.co.jp/assets/images/info/catalog/pdf/gtc22-whitepaper-hopper_v1.02.pdf
  - NVIDIA H100 Tensor Core GPU datasheet (July 2023; copy hosted by a reseller) | https://openzeka.com/wp-content/uploads/2023/12/h100-datasheet-1.pdf
  - JEDEC LPDDR5X announcement (July 2021), as summarised by ThinkComputers | https://thinkcomputers.org/jedec-announces-new-and-updated-lpddr5x-memory-standard-up-to-8533-mbps-for-5g-and-ai-tech/
  - PCI Express version table (per-lane rates and encoding) | https://en.wikipedia.org/wiki/PCI_Express
---

## Why this matters

A chip design starts as arithmetic: a workload and a few targets, turned into an array size, a memory and a power budget. This chapter does that arithmetic once, end to end, for a small chip that runs a language model. The numbers are a design exercise, not a real product.

## What you will be able to do

- Turn a model into operations and bytes per token, then into bandwidth and array targets.
- Size on-chip memory from the ridge point, and power from energy per operation and per byte.
- Check a design against area and heat limits, and name the number to distrust first.

## Start from the workload

Write the model down as numbers. Ours: 24 layers, 1.2 billion weights in INT8 (one byte each) and 2,048 tokens of context. Generating one token (**decode**) reads every weight and the whole **KV cache** (the stored keys and values of earlier tokens) once.

```figure
id: workload-per-token
kind: interactive
what: Two bars for one decode step of the exercise model. The bytes bar stacks 1.208 GB of weights and a KV cache that grows with context (201 MB at 2,048 tokens); the operations bar stacks 2.42 GOP for the weights and the attention operations. Dragging the end of the KV cache changes the context length from 256 to 8,192 tokens; clicking the weights block switches between 8-bit and 4-bit weights. Read-outs give GB per token, GOP per token and operations per byte.
teaches: A decode step does only about two operations per byte it reads, at any context length, so it will be limited by memory.
```

<details class="more"><summary>More detail: the workload arithmetic, the targets, and the design loop</summary>

**The workload** (all assumptions chosen for the exercise): a decoder-only transformer, INT8 weights and INT8 KV cache, 24 layers, hidden size d = 2,048, feed-forward width 4d, multi-head attention with the KV width equal to d, context length 2,048.

- Parameters: 12 d² per layer × 24 layers = 12 × 2,048² × 24 = **1.208 billion** (embeddings ignored). Weight bytes at INT8: **1.208 GB**.
- KV cache per token: K and V, 2 × 2,048 B per layer × 24 layers = 98,304 B. At 2,048 tokens: **201.3 MB**.
- Decode step at full context: operations = 2 × 1.208 × 10⁹ (weights) + 4 × 24 × 2,048 × 2,048 (attention) = 2.416 × 10⁹ + 0.403 × 10⁹ = **2.82 GOP** (billion operations). Bytes = 1.208 + 0.201 = **1.409 GB**. Intensity = 2.82 / 1.409 = **2.0 operations per byte**. Attention adds 2 operations per KV byte, so the intensity stays about 2 at any context length.
- Prefill of a 512-token prompt: 2 × 1.208 × 10⁹ × 512 + 4 × 24 × 512² × 2,048 / 2 (causal attention, half the scores) = 1.237 × 10¹² + 0.026 × 10¹² = **1.263 TOP**.

**The targets** (also assumptions): decode at least **20 tokens/s** for one user; a 512-token prompt in at most **2 s**; power **5 W**; die area **100 mm²**; a 7 nm-class process. Write every target with a unit and decide which are hard limits. Real projects add cost per unit, the one-time design cost, and the schedule: the first TPU was "designed, verified, built, and deployed in datacenters in just 15 months", and its paper lists the features (a GDDR5 interface, sparsity support) that the schedule left out.

**The loop.** Targets → a spreadsheet-level model of bytes, operations and joules → architecture (array, dataflow, memory, numerics, interconnect, host and software interface) → design-space exploration with tools → detailed models (cycle-accurate simulation, RTL, physical estimates) → review and commitment, after which change gets expensive. Each stage reaches back and revises the one before.

</details>

## Memory sets the decode speed

Tokens per second can never exceed bandwidth ÷ bytes per token. Twenty tokens per second needs 28.2 GB/s. A 64-bit **LPDDR5X** bus (the low-power DRAM used in phones) peaks at 68.3 GB/s; if 70 % of that is usable, decode tops out at 33.9 tokens/s.

```figure
id: decode-bandwidth-bound
kind: interactive
what: A plot of the most tokens per second against memory bandwidth (0 to 150 GB/s) for the exercise model, as two straight lines, 8-bit weights (1.409 GB per token) and 4-bit weights (0.805 GB per token). A dashed line marks the 20 tokens per second target; markers show a 64-bit LPDDR5X bus at its 68.3 GB/s peak and at 47.8 GB/s usable. A dot on the 8-bit line is dragged along the bandwidth axis; read-outs give the bandwidth, the token rate for both weight formats and whether the target is met.
teaches: Decode speed is bandwidth divided by bytes per token, so the memory bus, not the compute, decides it; fewer bytes per weight raise it.
```

<details class="more"><summary>More detail: the bandwidth arithmetic, and 4-bit weights</summary>

- Required: 1.409 GB × 20 = **28.2 GB/s**.
- Available: 8,533 Mbit/s per pin (the maximum in JEDEC's 2021 LPDDR5X announcement, as summarised in the source list) × 64 pins / 8 = **68.3 GB/s** peak. The 70 % usable share is an assumption, to be replaced by a measurement or a DRAM simulation: 47.8 GB/s.
- Maximum decode rate: 47.8 / 1.409 = **33.9 tokens/s**, a margin of 1.7× over the target. The requirement is 41 % of peak bandwidth.

A 4-bit weight format shrinks the bytes to 0.604 + 0.201 = 0.805 GB per token (same KV cache) and raises the bound to 47.8 / 0.805 = 59 tokens/s, at an accuracy cost that is outside this sizing.

</details>

## Prefill sets the array size

Reading the prompt (**prefill**) works on 512 tokens at once, so it needs compute. Assume an 800 MHz clock and 60 % of peak in use: a 32 × 32 array of MACs (multiply-accumulate units) finishes in 1.28 s, inside 2 s. Decode speed does not move, and the array idles 94 % of decode. That is correct, not a defect.

```figure
id: array-size-prefill
kind: interactive
what: A square grid of MAC cells whose corner is dragged to set the rows and columns (8 to 64 each, from 64 to 4,096 MACs). Beside it, a bar of prefill time against a 2 s target line, and a bar of decode tokens per second against the 20 tokens per second line that stays at 33.9 whatever the array. Read-outs give MACs, peak TOPS at 800 MHz and the share of the array busy in decode.
teaches: A bigger array shortens prefill but leaves decode where the memory put it, so the compute-bound phase sizes the array.
```

<details class="more"><summary>More detail: from the prefill target to a MAC count</summary>

Decode needs only 2.82 GOP × 20 = 56 GOPS. Prefill needs 1.263 TOP in 2 s: **0.63 TOPS** sustained (TOPS: trillions of operations per second, a multiply-add counting as two). At the assumed 60 % utilisation that is 1.05 TOPS peak, and at the assumed 800 MHz, 1.05 × 10¹² / (2 × 0.8 × 10⁹) = **658 MACs**. Round up to 32 × 32 = 1,024 MACs: peak 1,024 × 2 × 0.8 GHz = **1.64 TOPS**, prefill 1.263 / (0.6 × 1.638) = **1.28 s**.

| MACs | Peak (TOPS) | Prefill time at 60 % (s) | Meets 2 s? |
|---|---|---|---|
| 256 | 0.41 | 5.14 | no |
| 512 | 0.82 | 2.57 | no |
| 1,024 | 1.64 | 1.28 | yes |
| 2,048 | 3.28 | 0.64 | yes, with margin |
| 4,096 | 6.55 | 0.32 | yes, extra area unused in decode |

In decode at batch 1 the array does 47.8 GB/s × 2.0 operations per byte = 95.6 GOPS: **5.8 %** of its peak. That would be a defect in a compute-bound phase; here it is the right answer.

</details>

## The ridge point sizes the on-chip memory

The **ridge point**, peak ÷ bandwidth, is 1.64 TOPS ÷ 47.8 GB/s = 34 operations per byte. Each weight byte gives 2 operations per token, so prefill must share every fetched weight among at least 18 tokens. Their activations live in on-chip SRAM: 64 tokens need 1,168 KiB, so 2 MiB.

```figure
id: sizing-roofline
kind: interactive
what: A log-log roofline of the designed chip, intensity 1 to 1,000 operations per byte against 50 to 3,000 GOPS, with a memory slope of 47.8 GB/s, a flat roof at 1,638 GOPS and the ridge at 34 operations per byte. Decode sits at 2.0 operations per byte and 95.6 GOPS. A dot for prefill is dragged along the roofline to set how many tokens share each weight fetch (1 to 256); a bar beside the plot shows the SRAM those tokens need against the 2 MiB chosen.
teaches: Sharing each weight among more tokens moves prefill past the ridge, but every extra token costs on-chip memory, so the ridge point sizes the SRAM.
```

<details class="more"><summary>More detail: the buffers for a 64-token chunk</summary>

Ridge = 1.638 × 10¹² / 47.8 × 10⁹ = 34.3 operations per byte, and 34.3 / 2 = 17.1, so a chunk needs **at least 18 tokens** to be compute-bound. (An earlier version of this chapter said 17, which lands just below the ridge.) Chunks of T = 64 tokens give 2 × 64 = 128 operations per byte, 3.7× the ridge. Buffers for one chunk, INT8 activations:

- Feed-forward hidden activations: 64 × 8,192 × 1 B = **512 KiB**.
- Input, output and residual vectors: 3 × 64 × 2,048 = **384 KiB**.
- Weight double buffer (an assumed two tiles of 128 KiB, so one loads while the other is used): **256 KiB**.
- Attention score block, 64 × 64 INT32 values (an online-softmax block, as in the compiler chapter): **16 KiB**.
- Total 1,168 KiB; round up to **2 MiB**, leaving room for accumulators and control state. A 128-token chunk would need 2,112 KiB and no longer fit.

</details>

## Power is mostly moving bytes

Power = operations per second × energy per operation + bytes per second × energy per byte. At 20 tokens/s the MACs draw 8 mW; reading weights from DRAM draws 0.9 to 3.2 W. The range comes from two published DRAM energies; the real LPDDR5X figure must come from its vendor. The MAC and SRAM energies are for an older 45 nm process.

```figure
id: sizing-energy-breakdown
kind: interactive
what: Two stacked horizontal bars of modelled decode power for the designed chip, a low case (DRAM 3.97 pJ per bit, small SRAM) and a high case (DRAM 14.0 pJ per bit, large SRAM), each split into DRAM, SRAM and MAC power, against a dashed 5 W budget line; the gap up to 5 W is hatched as unmodelled. A handle on a token-rate ruler (5 to 33.9 tokens per second) sets the rate; at 20 tokens per second the totals are 1.04 W and 3.87 W. Read-outs give joules per token and the DRAM share.
teaches: At batch 1 nearly all the power moves data, so the biggest lever is bytes per token and the biggest unknown is the DRAM energy per bit.
```

<details class="more"><summary>More detail: the power arithmetic, and a fair GPU comparison</summary>

Energies: Horowitz (ISSCC 2014, 45 nm) gives an 8-bit multiply 0.2 pJ and a 32-bit add 0.1 pJ, a 64-bit read of a 32 KB SRAM 20 pJ (2.5 pJ per byte) and of a 1 MB SRAM 100 pJ (12.5 pJ per byte). O'Connor et al. (MICRO 2017) give 3.97 pJ per bit for HBM2 and 14.0 pJ per bit for GDDR5.

- **MACs:** 0.3 pJ × 28.2 × 10⁹ MACs/s (1.409 × 10⁹ per token × 20) = **8 mW**.
- **SRAM:** each weight byte is written into a buffer and read out: 28.2 GB/s × 2 × (2.5 to 12.5 pJ) = **0.14 to 0.70 W**.
- **DRAM:** 28.2 GB/s × 8 bits × 3.97 pJ = **0.90 W**; with 14.0 pJ, **3.16 W**.
- **Total:** **1.04 W** to **3.87 W**, or 0.052 to 0.19 J per token. Clock tree, leakage, control core, the static power of the PHYs (the analog circuits that drive the memory and link pins) and the host link are not modelled; the 5 W budget leaves 1.1 to 3.9 W for them. DRAM is 86 % of the low case and 82 % of the high one.

**A GPU, fairly.** Hold the model, precision, batch and service level fixed. For an H100 SXM, take the datasheet's {{num:h100.memBandwidth}} and its "up to 700 W" TDP (thermal design power: the heat its cooling must remove) as bounds. (The 2022 whitepaper's preliminary 3,000 GB/s is superseded; an earlier version of this chapter used it.)

- **Batch 1:** a step reads 1.409 GB: 0.42 ms, about 2,380 tokens/s, 700 W × 0.42 ms = **0.29 J per token**.
- **Batch 8:** 1.208 + 8 × 0.201 = 2.82 GB: 0.84 ms, 1,189 tokens/s per user, **0.074 J per token**.
- **Batch 64:** 1.208 + 64 × 0.201 = 14.09 GB: 4.21 ms, 15,213 tokens/s in total, **238 per user**, **0.046 J per token**.

The small chip's 0.05 to 0.19 J per token (plus unmodelled terms) is close to the GPU at batch 64 and far better than at batch 1, but it serves one user at 20 to 34 tokens/s in 5 W, where the GPU serves 64 users at 238 each in 700 W. These use the TDP, not a measurement, so they bound the comparison rather than settle it.

</details>

## Check area and heat, then the whole sheet

Area: at the first TPU's 28 nm density, 1,024 MACs and 2 MiB take at most 10.5 mm² of a 100 mm² budget. Heat: junction temperature = air temperature + power × thermal resistance. With an assumed 35 °C air and 10 K/W, 5 W gives 85 °C, under a 95 °C limit.

```figure
id: sizing-worksheet
kind: interactive
what: A block diagram of the whole design - DRAM, the memory bus, the on-chip SRAM, the MAC array and a clock - in which the learner drags the bus width (16 to 128 bits), the SRAM size (0.5 to 8 MiB), the array corner (8 to 64 rows and columns) and the clock period (400 MHz to 1.2 GHz), and picks the low or high DRAM energy. Six read-outs check the targets - decode tokens per second, prefill time, array use in decode, power, area of MACs and SRAM, and junction temperature - turning red when a target is missed.
teaches: Every block moves a different target, and the binding constraint changes as you drag: memory for decode, the array for prefill, DRAM energy for power and heat.
```

<details class="more"><summary>More detail: where the area and heat numbers come from, and the other choices</summary>

**Area.** For the 28 nm first TPU, the matrix unit is about a quarter of the die and the die is at most 331 mm² (the paper says at most half the 662 mm² Haswell die). So 65,536 MACs take at most 83 mm²: at most **1,263 µm² per MAC** with its registers, and 1,024 MACs at most **1.3 mm²**. The 24 MiB buffer is "almost a third" of the die: at most **4.6 mm² per MiB**, 9.2 mm² for 2 MiB. For a 7 nm point, half of a Cerebras core of about 38,000 µm² holds 48 kB of SRAM: 0.41 mm² per MiB, so 2 MiB is about **0.81 mm²**, 11× less (one macro, not a general density). The LPDDR5X controller and PHY, host interface, control core, network on chip and pad ring are not in these sources; get them from IP vendors. A small accelerator's die is likely set by I/O, not compute.

**Heat.** The 35 °C air, 95 °C junction limit and 10 K/W from junction to air are design-exercise assumptions for a small package with a small heat sink, not published values. They allow at most (95 − 35) / 10 = **6 W**. Take the real resistance from the package and cooling you choose. The drawing checks the worse phase: decode at its service rate, or prefill flat out.

**Other choices.** Dataflow: keep stationary the operand with the most reuse per fetch (systolic-array chapter). Numerics: fewer bytes per weight raise decode speed when memory-bound. Sparsity support: only if utilisation gains pay for the control. Interconnect: only if the model does not fit one chip. **Host link:** loading 1.208 GB over PCIe Gen 4 x4 (16 GT/s × 4 lanes × 128/130 / 8 = 7.88 GB/s) takes 0.15 s, so a narrow link is enough.

</details>

## Model first, then tools, then review

Fast models like this sheet prune thousands of candidates; slower tools confirm a few finalists. Each tool's published accuracy holds for the designs it was checked on, so treat it as evidence, not as your error bar.

```figure
id: dse-tool-landscape
kind: interactive
what: A horizontal axis from fast and coarse (left) to slow and detailed (right) with the exploration tools placed along it - your roofline sheet, MAESTRO, Timeloop, Accelergy, CACTI, SCALE-Sim, Ramulator 2.0, and Gemmini RTL in Chipyard - grouped as analytical, energy and area, cycle-accurate, and RTL. Clicking a tool shows what it does, its inputs and outputs, and how it was validated.
teaches: Use fast, coarse models to prune a huge space and slow, detailed ones to confirm a few designs, and know the evidence behind each tool's accuracy.
```

<details class="more"><summary>More detail: the tools, their error bars, the interfaces, build or buy, failure modes and a review checklist</summary>

**The tools** (each checked against its own paper or documentation). **Timeloop** (ISPASS 2019): an analytical model plus a mapper that searches the ways of mapping a layer onto an architecture; its site adds sparse tensors (Sparseloop). **Accelergy** (ICCAD 2019): energy from user-defined components and action counts, with plug-ins such as CACTI. **MAESTRO** (MICRO 2019): a cost model for dataflows written as data-centric directives, about 0.17 million designs per second in its paper. **SCALE-Sim:** a cycle-accurate systolic-array simulator (configuration and layer files in; cycles, stalls, utilisation, bandwidth and SRAM and DRAM traces out); version 3 adds Ramulator for DRAM. **CACTI:** access time, power, cycle time and area of memories; its README supports 90, 65, 45 and 32 nm. **Ramulator 2.0:** a cycle-accurate DRAM simulator with DDR, LPDDR and HBM models. **Gemmini:** a Chisel systolic accelerator driven by custom RISC-V instructions through RoCC (the Rocket core's custom-coprocessor interface), with output- and weight-stationary dataflows. **Chipyard:** an SoC framework with Rocket, BOOM and CVA6 cores, Gemmini and NVDLA, FireSim FPGA-accelerated simulation and the Hammer VLSI flow. **NVDLA:** NVIDIA's open, configurable inference accelerator with Verilog, a C model, compiler and drivers.

**Mapping matters.** For VGG conv3_2 on a 1,024-MAC NVDLA-like design, Timeloop found 480 thousand mappings within 5 % of peak performance that varied nearly 19× in energy efficiency, and only one was energy-optimal.

**Published error bars.** Timeloop: energy within 8 % on all 107 DeepBench workloads (NVDLA-derived and Eyeriss references); cycles 78 % to 99 % of the reference, mean 95 %. Accelergy: total energy within 5 % of post-layout on Eyeriss (65 nm, AlexNet), components within 8 %. MAESTRO: runtime within 3.9 % on average against RTL of MAERI and Eyeriss. SCALE-Sim: checked against an in-house RTL model of an output-stationary array. Cautions: each was checked on designs its authors knew; references are models or post-layout estimates, not silicon; clock trees, control, leakage and wiring are not modelled; and technology inputs age (CACTI stops at 32 nm, Horowitz is 45 nm). The sources give no general error bound for early estimates of a new architecture, so keep margins explicit.

**Hardware–software interface.** Three patterns: a small instruction set run by the chip (the first TPU had about a dozen CISC-style instructions sent over PCIe, 10 to 20 cycles per instruction on average); custom instructions on a host core (Gemmini via RoCC); or a command queue of descriptors and a doorbell register, as most discrete accelerators use (DMA and doorbells are in the virtual-memory and I/O chapter). Write the compiler's view of the chip (tile sizes, latencies) in the same document as the architecture.

**Build or buy.** Standard cells and SRAM compilers come from the foundry. License or reuse the control core (open RISC-V cores are in Chipyard), on-chip interconnect, DRAM, PCIe and SerDes (high-speed serial link) controllers and PHYs, which are analog-heavy and tied to the process. Build the MAC array, dataflow control, buffers and DMA engines, and the compiler on an existing framework such as MLIR (Multi-Level Intermediate Representation), TVM or Triton.

**Failure modes.** Low utilisation: the first TPU's six production workloads ran at 2.8 to 86.0 TOPS against a {{num:tpuv1.peak}} peak, mean 21.4 TOPS (23 %). Memory bottleneck: four of the six were bandwidth-limited, and the paper's hypothetical GDDR5 version would have tripled performance. Missing software: the TPU succeeded partly because applications were already in TensorFlow. Optimising for the wrong phase: compute sized for decode, or bandwidth sized for prefill.

**Reading an exploration result.** The Pareto front is the set of designs no other design beats in every metric. Find it, find the knee where more area or energy buys little, and compare the gap between two candidates with the model's error: if the error is larger, decide on schedule, software or risk. MAESTRO's case study found its energy-optimised design used 10.6× more SRAM and 80 % of the processing elements of the throughput-optimised one, with a 65 % better energy-delay product at 62 % of the throughput, for one VGG16 layer.

**Review checklist.** Workload (models, phases, shapes, in two years?). Targets with numbers and priorities. Roofline at the precision used, and where each phase sits. Bytes per unit of work and a capacity check. Energy by level, with source and node. Utilisation by layer type, with causes. Mapping, and what a naive one costs. Numerics and accuracy evidence. Memory hierarchy, double buffering, bank conflicts. Interconnect, host path, weight-load time. Software: compiler, libraries, debugger, profiler, simulator, and who writes the first kernels. Build or buy for each block. Which tool produced each number, and its margin. The baseline, held fixed. Risks, and the cheapest experiment to retire each. If you cannot answer an item, that is the finding.

</details>

## Common mistakes

- **Sizing the array for decode.** Decode needs bandwidth; prefill sets the array.
- **Calling the idle array in decode a defect.** Using 5.8 % of the array is right for decode at batch 1; in prefill it would be a defect.
- **Treating assumed numbers as facts.** The 70 % usable bandwidth, 60 % utilisation, 800 MHz and 10 K/W are design-exercise numbers; replace each with a measurement or a vendor figure.
- **Using old energy tables silently.** A 45 nm table applied to a 7 nm design needs a stated scaling argument.
- **Trusting a tool outside the designs it was checked on.**

## Check yourself

<details><summary>1. The same chip gets twice the DRAM bandwidth (95.6 GB/s usable). What happens to the decode limit and to the array size?</summary>

Decode limit = 95.6 / 1.409 = 67.8 tokens/s, double. The array size is set by prefill, not decode, so it stays 1,024 MACs for the 2 s target. The ridge point halves to 1.638 × 10¹² / 95.6 × 10⁹ = 17 operations per byte, so fewer tokens need to share each weight fetch. Power would rise only if the chip actually ran more tokens per second.
</details>

<details><summary>2. A teammate wants 4,096 MACs "to be safe". Use the array drawing to answer.</summary>

4,096 MACs cut prefill to 0.32 s against a 2 s target, but decode stays at 33.9 tokens/s because memory sets it, and the array would sit almost entirely idle in decode. It adds area and, while prefill runs, power, and it raises the ridge point to 137 operations per byte, so more SRAM is needed to feed it. The smallest array that meets prefill with margin, 1,024 to 2,048 MACs, is the better answer.
</details>

<details><summary>3. Modelled decode power is 0.9 to 3.2 W for DRAM but 8 mW for the MACs. Which single input should you pin down first, and why?</summary>

The DRAM energy per bit of the memory you will use (LPDDR5X here). It is most of the modelled power at either end, and the two published values differ by 3.5×. A more efficient MAC changes almost nothing; halving the DRAM energy per bit saves more than all the compute power.
</details>

<details><summary>4. The package you can afford has 15 K/W from junction to air instead of the assumed 10 K/W. With 35 °C air and a 95 °C limit, does the 5 W budget still work?</summary>

Maximum power = (95 − 35) / 15 = 4 W, below the 5 W budget. Either cut power (fewer bytes per token, a lower token rate) or pay for better cooling. At 5 W the junction would reach 35 + 5 × 15 = 110 °C.
</details>

<details><summary>Challenge (uses More detail): 5. Work out energy per token and tokens per second per user for the H100 at batch 8, and say what the trend tells you.</summary>

Bytes per step = 1.208 + 8 × 0.201 = 2.82 GB; at 3.35 TB/s that is 0.84 ms, so 8 / 0.84 ms ≈ 9,510 tokens/s in total and 1,189 per user; energy at 700 W is 700 × 0.84 ms / 8 = 0.074 J per token. It sits between batch 1 (0.29 J) and batch 64 (0.046 J). The gain flattens because each extra user adds its own KV cache to the bytes read.
</details>

<details><summary>Challenge (uses More detail): 6. Timeloop reports energy within 8 % on 107 workloads. Your design uses a new dataflow in a 5 nm process. How should you use that figure?</summary>

As evidence that the method can be accurate on designs like those it was checked on, not as your error bar. Your dataflow was not in the validation, and the energy and area inputs must come from data for your process. Check against a small RTL block or synthesised netlist early, and keep an explicit margin until then.
</details>

## Go deeper

**Do it yourself.** Rebuild this sizing in a spreadsheet, then change one assumption at a time (context, precision, memory type) and watch which constraint binds. Run a 32 × 32 array in SCALE-Sim on one transformer layer's matrix shapes and compare its cycles and bandwidth with the sheet. For RTL, generate a small Gemmini through Chipyard.

**Read next.** Timeloop (Parashar et al., ISPASS 2019) on mapping as search; Accelergy (Wu, Emer and Sze, ICCAD 2019) on energy models; the first TPU paper (Jouppi et al., ISCA 2017), with its performance model and fallacies.

**Next chapter:** the chip design flow, from RTL to a layout.
