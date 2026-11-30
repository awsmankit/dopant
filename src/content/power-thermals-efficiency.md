---
title: Power, heat and performance per watt
summary: Where an accelerator's power goes, why voltage and data movement dominate, how heat limits the design, and how to compute and read efficiency numbers without being misled.
level: advanced
minutes: 30
format: lessons
prerequisites: [cmos-logic-gates, memory-systems-for-ai]
needs:
  - each charge and discharge of a gate's load costs C·V², and transistors leak a little even when idle | cmos-logic-gates
  - thermal resistance θ, and junction temperature = air temperature + θ × P | reading-datasheets
  - SRAM and DRAM, and why DRAM sits off the chip | memory-sram-dram
  - tiling, reusing a block of data on chip before moving on | caches-memory-hierarchy
  - TOPS, and a multiply-add counted as two operations | big-picture
reviewed: 2026-11-30
sources:
  - Horowitz, Computing's energy problem (and what we can do about it), ISSCC 2014 | https://gwern.net/doc/cs/hardware/2014-horowitz-2.pdf
  - Esmaeilzadeh et al., Dark silicon and the end of multicore scaling (ISCA 2011) | https://research.cs.wisc.edu/vertical/papers/2011/isca11-darksilicon.pdf
  - Jouppi et al., In-datacenter performance analysis of a tensor processing unit (ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Jouppi et al., TPU v4, an optically reconfigurable supercomputer for ML (ISCA 2023) | https://arxiv.org/abs/2304.01433
  - NVIDIA H100 Tensor Core GPU datasheet (July 2023; copy hosted by a reseller) | https://openzeka.com/wp-content/uploads/2023/12/h100-datasheet-1.pdf
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper, V1.02, 2022 (mirror copy; preliminary specifications) | https://www.hpctech.co.jp/assets/images/info/catalog/pdf/gtc22-whitepaper-hopper_v1.02.pdf
  - O'Connor et al., Fine-grained DRAM, energy-efficient DRAM for extreme bandwidth systems (MICRO 2017) | https://www.cs.utexas.edu/~skeckler/pubs/MICRO_2017_Fine_Grained_DRAM.pdf
  - Texas Instruments, Semiconductor and IC package thermal metrics, SPRA953D (2024) | https://www.ti.com/lit/an/spra953d/spra953d.pdf
  - Intel, What is Thermal Design Power (TDP)? | https://www.intel.com/content/www/us/en/support/articles/000055611/processors.html
  - Google Data Centers, efficiency and PUE | https://datacenters.google/efficiency/
  - Power usage effectiveness (definition, ISO/IEC 30134-2, caveats) | https://en.wikipedia.org/wiki/Power_usage_effectiveness
  - Llama Team, The Llama 3 herd of models (Meta, 2024) | https://arxiv.org/abs/2407.21783
---

## Why this matters

An AI chip is limited less by how many transistors it has than by how many it can switch before it overheats. Power is the budget every design choice is paid from: clock, voltage, memory, cooling. It is also how chips are compared, so you need to read a "TOPS per watt" claim critically.

## What you will be able to do

- Estimate how power changes with voltage, clock and activity.
- Show why moving data costs more energy than computing with it.
- Compute a junction temperature from a heat path, and take apart a vendor efficiency figure.

## Power has two parts: switching and leaking

**Switching power** is P = α · C · V² · f: the share of nodes that switch each cycle (α, the **activity factor**), times the capacitance, the supply voltage squared and the clock. **Leakage** flows even when nothing switches. Stopping a block's clock (**clock gating**) removes only the first; cutting its supply (**power gating**) removes both.

```figure
id: power-gating-floorplan
kind: interactive
what: A die drawn as six blocks, four matrix units and two SRAM banks, each showing its switching watts (orange) and leaking watts (blue). Clicking a block cycles it through running, clock stopped (dashed outline, switching 0 W, still leaking) and power off (dark, 0 W). A bar beside the die stacks the chip's switching power on its leakage, from 100 W with everything running (76 W switching, 24 W leakage, invented round numbers).
teaches: Clock gating removes a block's switching power but not its leakage; power gating removes both, at the cost of waking the block up again.
```

<details class="more"><summary>More detail: where the formula comes from, and the third kind of power</summary>

Charging a node of capacitance C to V draws a charge Q = C·V from the supply, so the supply delivers C·V². Half is stored on the capacitor and half is lost as heat in the pull-up transistors; discharging loses the stored half. So each 0 → 1 → 0 cycle costs C·V², and with α such cycles per clock at frequency f, **P = α · C · V² · f**, summed over every node. Papers differ on whether α counts all transitions or only rising ones, which moves a factor of 2; check the convention before comparing numbers.

As an illustration with invented inputs (not a real chip): 10<sup>10</sup> nodes of 0.2 fF, α = 0.1, V = 0.8 V and f = 1.5 GHz give 10<sup>10</sup> × 0.2 × 10<sup>−15</sup> × 0.64 × 0.1 × 1.5 × 10<sup>9</sup> = **192 W**.

There is a third, smaller kind: **short-circuit power**, the brief current from supply to ground while both transistors of a gate are partly on during a transition. **Leakage** flows through transistors that are never fully off. It rises with temperature and supply voltage, and can be a large share in big SRAM arrays, hot chips and idle blocks; the split depends on the process and the design.

Clock gating lowers α. Power gating also removes leakage, but the block must save or lose its state and needs time and energy to wake up. Each lever in the formula is a design tool: voltage and clock (next lesson), activity (gating and avoiding useless switching), and capacitance (shorter wires, data kept close to where it is used).

</details>

## Voltage is the biggest lever

Gates switch faster at a higher voltage, so the fastest clock rises with V. Power rises with V² × f, so pushing for speed costs far more power than it gains. Running each chip at the lowest voltage that meets its clock, and changing both with the load, is **DVFS** (dynamic voltage and frequency scaling).

```figure
id: voltage-frequency-power-plot
kind: interactive
what: A plane with supply voltage (0.6 to 1.05 V) across and clock speed (0 to 140 % of nominal) up. A slanted black line marks the fastest clock at each voltage (taken as proportional to V), with the region above it shaded "gates too slow". A red curve marks the power limit (power proportional to V² × clock, 100 % at 0.9 V and full clock), with the region above it shaded "over the power limit", and a dashed 50 % power curve. The learner drags the operating point; read-outs give voltage, clock, power as a percentage of the limit and energy per operation (V²), and a panel says whether the point works, fails timing or is over the limit.
teaches: Lowering voltage by a sixth costs 17 % of the speed but saves 42 % of the power; raising the clock 10 % needs about 10 % more voltage and 33 % more power, so a chip at its power limit gains little from a higher clock.
```

<details class="more"><summary>More detail: the cubic rule, its limits, and dark silicon</summary>

**Worked example.** Lower a block from 0.9 V to 0.75 V, assuming the clock scales with V (a first-order simplification). The clock falls to 0.75 / 0.9 = 0.833. Power scales by V² f: 0.833² × 0.833 = **0.579**, 42 % less. Energy per operation scales by V²: 0.833² = **0.694**. To get the throughput back, use 1 / 0.833 = 1.2 units: total power 1.2 × 0.579 = **0.695**, 30 % less for the same work, if it parallelises, for 20 % more area. Going up, 10 % more clock and voltage costs 1.1³ = 1.33 times the power.

**Where the rule breaks.** Near the lowest usable voltage, the clock falls faster than the voltage, and leakage adds power that does not shrink with the clock. Real voltage-frequency curves are measured per chip. Horowitz (2014) notes that mobile processors support many voltage and frequency pairs, and that a chip with high leakage or a low threshold voltage can be run at a lower supply.

**Dennard scaling and dark silicon.** In constant-field (Dennard) scaling, shrinking dimensions and voltage by S per generation scales capacitance by 1/S, voltage by 1/S and speed by S. With S = √2, power per transistor changes by (1/S)(1/S)²(S) = 0.5 while transistors per area double, so power per mm² stays constant. Horowitz explains why this ended: threshold voltage could no longer fall because leakage rose, so supply voltage stopped falling as fast. With V fixed, power per transistor stays at 1 while density doubles: power per mm² doubles each generation. Processors hit what he calls the power wall for air cooling, "around 100W" for a low-cost heat sink at office noise levels, and moved to multiple cores. Esmaeilzadeh et al. (2011) projected from their models that at 22 nm 21 % of a fixed-size chip must be powered off, and at 8 nm more than 50 %: **dark silicon**. That is a projection, not a measurement, but it explains why AI chips spend their power on a few well-fed, specialised matrix units.

**Design examples.** The TPU v4 paper (Jouppi et al., 2023) reports 2.7 times the performance per watt of TPU v3, and credits about 40 % of that gain to the move from 16 nm to 7 nm and the rest to design, such as clock gating and pipeline balancing.

</details>

## Moving data costs more than math

On a 45 nm chip (Horowitz, ISSCC 2014), a 16-bit multiply cost about 1 picojoule (pJ, 10<sup>−12</sup> J). Reading the operands from DRAM cost over a thousand times more. Newer chips are cheaper everywhere, but the gap remains.

```figure
id: energy-per-op-ladder
kind: interactive
what: Horizontal bars on a log axis from 0.01 to 10,000 pJ with Horowitz's 2014 values for 45 nm at 0.9 V. Arithmetic in blue - 8-bit add 0.03, 32-bit add 0.1, 8-bit multiply 0.2, 16-bit float add 0.4, 16-bit float multiply 1.1, 32-bit multiply 3.1, 32-bit float multiply 3.7. Reading 64 bits in orange - 8 KB SRAM 10, 32 KB SRAM 20, 1 MB SRAM 100, DRAM 1,300 to 2,600 drawn as a range. Clicking a row makes it the yardstick and every other row shows how many times its energy that is.
teaches: A DRAM read costs more than a thousand times a 16-bit multiply, and even a small on-chip SRAM read costs more than the arithmetic, so where data comes from decides the energy.
```

<details class="more"><summary>More detail: the whole table, and newer DRAM figures</summary>

| Operation (45 nm, 0.9 V, Horowitz, ISSCC 2014, Figure 1.1.9) | Energy |
|---|---|
| 8-bit / 32-bit integer add | 0.03 pJ / 0.1 pJ |
| 8-bit / 32-bit integer multiply | 0.2 pJ / 3.1 pJ |
| 16-bit float add / multiply | 0.4 pJ / 1.1 pJ |
| 32-bit float add / multiply | 0.9 pJ / 3.7 pJ |
| 64-bit read from an 8 KB / 32 KB / 1 MB cache | 10 pJ / 20 pJ / 100 pJ |
| 64-bit DRAM access | 1.3 to 2.6 nJ |

A DRAM access costs 1,300 / 1.1 = 1,182 to 2,600 / 1.1 = 2,364 times a 16-bit float multiply; a 32 KB cache read is 20 / 0.03 = 667 times an 8-bit add. The same paper puts the overhead of one instruction in a simple processor (fetch, register file, control) at about 70 pJ, against a few pJ for the arithmetic, which is why accelerators drop most of that machinery.

**Newer DRAM.** O'Connor et al. (MICRO 2017) give the energy to access one bit as about 3.97 pJ for **HBM2** (high-bandwidth memory, DRAM dies stacked beside the processor) and 14.0 pJ for GDDR5. That is the DRAM device alone, not the controller or the on-chip wires. At the H100 SXM's {{num:h100.memBandwidth}} (datasheet, 2023), HBM2-class energy would be 3.35 × 10<sup>12</sup> × 8 × 3.97 × 10<sup>−12</sup> = **106 W**, about 15 % of 700 W. The H100 uses HBM3, for which these sources give no per-bit figure, so treat this as an order of magnitude.

</details>

## Reuse pays for the trip

The fix is reuse: fetch a word once, keep it on chip, and use it for many multiply-adds, as tiling does. The fetch energy is then shared. A batch-1 decode step uses each weight once, so it spends almost all its energy moving weights.

```figure
id: energy-per-mac-reuse
kind: interactive
what: A log-log plot of energy per 16-bit multiply-add (1 to 2,000 pJ) against multiply-adds per fetched 64-bit word (1 to 10,000), using Horowitz's 45 nm figures. The orange curve, fetch energy divided by reuse plus 1.5 pJ, falls towards a dashed blue floor labelled "arithmetic alone, 1.5 pJ". A green marker shows where movement and arithmetic cost the same (867 for DRAM, 13 for a 32 KB SRAM) and a dotted line marks a batch-1 decode with 16-bit weights (4 per word). The learner drags the dot along the curve and switches the source between DRAM and SRAM; a bar shows the split between moving and computing.
teaches: From DRAM a word must feed several hundred multiply-adds before arithmetic dominates, and from a small SRAM about a dozen, which is why accelerators have large on-chip memories and why batching helps.
```

<details class="more"><summary>More detail: Horowitz's rule, and the energy of one decoded token</summary>

Horowitz (2014) concludes that the best efficiency, around 1 pJ per operation, needs short integers (8 to 16 bits), "tens of data operations" for each local memory fetch, "and roughly a thousand operations" for each DRAM fetch. The drawing reproduces that: 1,300 / 1.5 = 867 multiply-adds per DRAM word, and 20 / 1.5 = 13 per 32 KB SRAM word.

**One decoded token.** A 70-billion-parameter model in BF16 has 140 GB of weights, and at batch 1 every token reads them all from HBM once.

- Time per token at {{num:h100.memBandwidth}}: 140 / 3,350 = **41.8 ms**, about 24 tokens per second (a bandwidth bound, ignoring the KV cache).
- DRAM energy at 3.97 pJ/bit: 140 × 10<sup>9</sup> × 8 × 3.97 × 10<sup>−12</sup> = **4.45 J per token**.
- Arithmetic: 2 × 70 × 10<sup>9</sup> = 1.4 × 10<sup>11</sup> operations at 0.71 pJ each (the H100's dense peak over 700 W, see the last lesson) = **0.099 J**.
- Reading weights costs 4.45 / 0.099 = **45 times** the arithmetic. At batch 8 the weight energy per token is 0.56 J; at batch 64, 0.069 J. The two are equal near batch 45.

This uses an HBM2-era energy per bit, ignores on-chip movement and the KV cache, and takes the peak energy per operation, so it shows the structure of the cost rather than a measurement: decode is a memory-energy problem.

</details>

## Heat must find a way out

All the power becomes heat at the **junction** (the transistor layer) and must flow out through each layer to the air or coolant. Each layer has a **thermal resistance** θ in K/W (1 K is a step of 1 °C), so **T<sub>junction</sub> = T<sub>coolant</sub> + P × (sum of θ)**. Above the chip's limit, it **throttles**: it lowers its clock and voltage.

```figure
id: thermal-resistance-chain
kind: interactive
what: A cross-section of a cooled chip from the coolant at the top down through the cold plate, the thermal paste (TIM), the package lid, the die and the substrate, with heat arrows rising from the junction. A draggable dot on a track sets the chip power (100 to 1,000 W). Clicking the paste swaps good (0.0123 K/W) and poor (0.0614 K/W) paste; clicking the cold plate cycles 0.02, 0.04 and 0.08 K/W. Beside it a temperature column climbs from 30 °C coolant in one step per layer (power times θ) to the junction temperature, against a red 90 °C limit line; the starting point is 700 W, die and lid 0.020 K/W, giving 80.6 °C. A panel shows the sum and the most power this cooling supports.
teaches: Junction temperature is coolant temperature plus power times the sum of the layers' thermal resistances, so each layer can be read and improved separately, and the cooling sets the power the chip can sustain.
```

<details class="more"><summary>More detail: the worked numbers, TDP, cooling and getting the power in</summary>

**Worked example** (assumed values, not published ones): 700 W, 30 °C coolant, a 90 °C junction limit, 0.020 K/W for die and lid, 0.040 K/W from cold plate to coolant. A layer of thickness t, conductivity k and area A has θ = t / (k·A). A 50 µm paste with k = 5 W/m·K over an 814 mm² die (the H100's die area in the 2022 whitepaper) gives 50 × 10<sup>−6</sup> / (5 × 814 × 10<sup>−6</sup>) = **0.0123 K/W**; with k = 1 W/m·K it is 0.0614 K/W. In total 0.0723 K/W, so T<sub>junction</sub> = 30 + 700 × 0.0723 = **80.6 °C**, and this cooling supports (90 − 30) / 0.0723 = 830 W. Average heat flux is 700 W / 8.14 cm² = 86 W/cm²; hot spots run hotter than this even-spread model shows.

**Datasheet θ values.** The TI note SPRA953D (2024) defines θ<sub>JC</sub> (junction to case) as measured with the case pressed to a cold plate, useful for the surface a heat sink mounts on. It warns that using θ<sub>JA</sub> (junction to ambient air) in T<sub>J</sub> = T<sub>A</sub> + θ<sub>JA</sub> × P is a misapplication unless it describes your own board and cooling, because the standard test board itself acts as the heat sink.

**TDP** (thermal design power) is the power a cooling solution is designed to remove, with a vendor-specific definition. It is not a measured or guaranteed maximum. NVIDIA's H100 datasheet lists "up to 700 W (configurable)" for the SXM module and 300 to 350 W for the PCIe card, which it lists as air-cooled.

**Cooling.** Air heat sinks are simple and cheap. Water holds far more heat per litre than air, so liquid flowing through a cold plate carries more heat away through a smaller path; the TPU v4 board has four liquid-cooled packages (Jouppi et al., 2023). Immersion cooling sinks the whole board in a liquid that does not conduct electricity.

**Getting the power in.** A chip takes its power at under 1 V, so the current is huge: at an assumed 0.8 V, 700 W is 700 / 0.8 = **875 A**, and 0.1 mΩ of path resistance wastes 875² × 0.0001 = 77 W. Carrying the power at a higher voltage and converting it near the chip cuts the current: 700 W is 58.3 A at 12 V and 14.6 A at 48 V, so the loss in an assumed 1 mΩ falls from 3.4 W to 0.21 W. On the die, the same I × R drop lowers the voltage the transistors see, so designers add voltage margin, which costs power as V².

</details>

## Read a TOPS per watt claim

Performance per watt is operations per second divided by watts; **1 TOPS/W** (or TFLOPS/W, for floating point) equals 1 pJ per operation. One chip can quote very different numbers: fewer bits, counting skipped zeros (**sparsity**) and peak instead of measured speed all raise it. Match the conditions first.

```figure
id: efficiency-claim-checklist
kind: interactive
what: A spec card for the NVIDIA H100 SXM (datasheet, 2023; maximum TDP 700 W) with clickable conditions - number format (FP16/BF16 or FP8/INT8), zeros skipped (dense or with sparsity) and speed (peak or measured). Beside it, bars of TFLOPS per watt for all five combinations - FP16 measured in Llama 3 training 0.57, FP16 dense 1.41, FP16 sparse 2.83, FP8 dense 2.83, FP8 sparse 5.65 - with the chosen one highlighted. Read-outs give throughput, TFLOPS per watt and picojoules per operation.
teaches: The same chip and the same watts give efficiency figures ten times apart depending on precision, sparsity and peak versus measured, so a claim means nothing until its conditions are stated.
```

<details class="more"><summary>More detail: which watts, older claims, and the data centre</summary>

**TFLOPS** is 10<sup>12</sup> floating-point operations per second; a multiply-add counts as two. The H100 SXM datasheet (2023) lists FP16 and BF16 tensor throughput of 1,979 TFLOPS "with sparsity", so {{num:h100.fp16TensorDense}} dense: 989.5 / 700 = **1.41 TFLOPS/W**, or 0.71 pJ per operation. The 2022 Hopper whitepaper gave preliminary figures (1,000 dense and 2,000 sparse FP16 TFLOPS, 3,000 GB/s); this chapter uses the final datasheet.

**Measured, not peak.** Meta's Llama 3 paper (2024) reports 400 TFLOPS per GPU in BF16 on 16,384 H100s, each "running at 700W TDP": 41 % of the dense peak, and 38 to 43 % across its configurations. If each GPU drew the full 700 W, that is 400 / 700 = 0.57 TFLOPS/W, or 1.75 pJ per operation. The real draw is not given, so this is a bound.

**Which watts?** TDP, measured chip power, chip plus memory, board, or whole server. The first TPU paper (Jouppi et al., 2017) reports TOPS per watt 30 to 80 times higher than its contemporary GPU and CPU on Google's 2015 inference workloads, and separates total power (with a share of the host server) from incremental power. It also found the TPU was not energy proportional: at 10 % load it used 88 % of its full-load power. For a chip that is often idle, idle power matters as much as peak efficiency.

**The data centre.** **PUE** (power usage effectiveness) is total facility energy divided by the energy delivered to the computers, so 1.0 is ideal (ISO/IEC 30134-2). Google reports a fleet average of 1.09 for 2025; the TPU v4 paper cites a worldwide average of 2.50 in 2008 and 1.57 later, and Google's own fall from 1.21 to 1.10. For 100 MW of computers, PUE 1.09 means 9 MW of overhead and 1.57 means 57 MW. PUE says nothing about how well the chips use the power they get.

</details>

## Common mistakes

- **Using P ∝ f³ everywhere.** It assumes the voltage tracks the clock and ignores leakage; near the lowest voltage both assumptions fail.
- **Treating TDP as measured power.** It is what the cooling is designed for.
- **Using a datasheet θ for a different board or cooler.** The value belongs to its test setup.
- **Comparing TOPS per watt across precisions, or dense with sparse.** Write both conditions next to every figure.
- **Quoting peak as sustained.** Real training reached about 40 % of the H100's dense peak.
- **Counting only arithmetic.** Moving data from DRAM can cost far more than computing with it.

## Check yourself

<details><summary>1. A chip draws 500 W, almost all switching power, at 0.85 V and 1.5 GHz. Estimate its power at 0.75 V and 1.3 GHz.</summary>

Switching power scales with V² × f: (0.75 / 0.85)² × (1.3 / 1.5) = 0.7785 × 0.8667 = 0.675, so about 500 × 0.675 = 337 W. Leakage does not scale this way, so the real figure is higher if leakage is a large part of the 500 W.
</details>

<details><summary>2. An idle block keeps its data. Should you stop its clock or switch off its power, and what does each save?</summary>

Stopping the clock saves its switching power and keeps the data, but the block still leaks. Switching the power off saves the leakage too, but the data is lost unless saved first, and waking up takes time and energy. For a short idle period with data to keep, stop the clock.
</details>

<details><summary>3. A 400 W accelerator has die-to-case plus paste of 0.05 K/W and a heat sink of 0.08 K/W to room air at 35 °C. What is the junction temperature, and the most power for a 95 °C limit?</summary>

Total θ = 0.05 + 0.08 = 0.13 K/W. T<sub>junction</sub> = 35 + 400 × 0.13 = 87 °C. Maximum power = (95 − 35) / 0.13 = 462 W. Both assume an even spread of heat and a steady state.
</details>

<details><summary>4. A vendor quotes 3,958 TFLOPS on a 700 W chip, so 5.65 TFLOPS/W. What do you ask before comparing it with another chip?</summary>

Which number format (it is the H100's FP8 figure, twice the FP16 one), whether sparsity is counted (it is; dense is half, 2.83), whether it is peak or measured on a real workload (measured training reached about 40 % of peak), and whether 700 W is the TDP or a measured power, and for which parts.
</details>

<details><summary>5. Using the drawing's figures, why does a batch-1 decode step spend almost all its energy moving weights, and what changes at batch 64?</summary>

Each 64-bit word of 16-bit weights feeds only 4 multiply-adds at batch 1, while a DRAM read costs over 800 times a multiply-add, so movement is about 99.5 % of the energy. At batch 64 each word feeds 256 multiply-adds, so the fetch cost per multiply-add falls 64-fold, though from DRAM movement still dominates.
</details>

<details><summary>Challenge (uses More detail): 6. A 13-billion-parameter model in INT8 (1 byte per weight) is decoded at batch 1 and batch 32. Using 3.97 pJ/bit for HBM, what is the weight-reading energy per token?</summary>

13 × 10<sup>9</sup> bytes × 8 = 1.04 × 10<sup>11</sup> bits; × 3.97 × 10<sup>−12</sup> J = 0.413 J per token at batch 1, and 0.413 / 32 = 0.0129 J at batch 32, if each weight is read once per step and shared by all 32 sequences. It ignores the KV cache, which is not shared and grows with the batch.
</details>

<details><summary>Challenge (uses More detail): 7. A 20 MW cluster (computer load) can go in a facility with PUE 1.2 or 1.5. How much more energy per year does the second use?</summary>

20 × 1.2 = 24 MW and 20 × 1.5 = 30 MW: 6 MW more. Over 8,760 hours that is 52,560 MWh, about 52.6 GWh a year, for the same computing.
</details>

## Go deeper

**Read:** Horowitz's ISSCC 2014 plenary (five pages, the basis of this chapter), and the first TPU paper for an honest power analysis with total and incremental power. TI's SPRA953 explains thermal metrics clearly.

**Measure:** on a machine with an NVIDIA GPU, `nvidia-smi` reports power draw and clocks. Run matrix multiplies of several sizes and precisions, compute achieved TFLOPS per watt, and compare with peak over TDP.

**Next:** the software stack, from PyTorch to kernels. Later, the signoff chapter covers voltage drop on the die, and the packaging chapter covers removing heat from stacked dies.
