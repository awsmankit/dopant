---
title: Power, heat and performance per watt
summary: Where an accelerator's power goes, why voltage and data movement dominate, how heat limits the design, and how to compute and read efficiency numbers without being misled.
level: advanced
minutes: 55
prerequisites: [cmos-logic-gates, memory-systems-for-ai]
reviewed: 2026-11-27
sources:
  - Horowitz, Computing's energy problem (and what we can do about it), ISSCC 2014 | https://gwern.net/doc/cs/hardware/2014-horowitz-2.pdf
  - Esmaeilzadeh et al., Dark silicon and the end of multicore scaling (ISCA 2011) | https://research.cs.wisc.edu/vertical/papers/2011/isca11-darksilicon.pdf
  - Jouppi et al., In-datacenter performance analysis of a tensor processing unit (ISCA 2017) | https://arxiv.org/abs/1704.04760
  - Jouppi et al., TPU v4, an optically reconfigurable supercomputer for ML (ISCA 2023) | https://arxiv.org/abs/2304.01433
  - NVIDIA H100 Tensor Core GPU Architecture whitepaper, V1.02, 2022 (mirror copy; preliminary specifications) | https://www.hpctech.co.jp/assets/images/info/catalog/pdf/gtc22-whitepaper-hopper_v1.02.pdf
  - O'Connor et al., Fine-grained DRAM, energy-efficient DRAM for extreme bandwidth systems (MICRO 2017) | https://www.cs.utexas.edu/~skeckler/pubs/MICRO_2017_Fine_Grained_DRAM.pdf
  - Texas Instruments, Semiconductor and IC package thermal metrics, SPRA953D (2024) | https://www.ti.com/lit/an/spra953d/spra953d.pdf
  - Intel, What is Thermal Design Power (TDP)? | https://www.intel.com/content/www/us/en/support/articles/000055611/processors.html
  - Google Data Centers, efficiency and PUE | https://datacenters.google/efficiency/
  - Power usage effectiveness (definition, ISO/IEC 30134-2, caveats) | https://en.wikipedia.org/wiki/Power_usage_effectiveness
  - Llama Team, The Llama 3 herd of models (Meta, 2024) | https://arxiv.org/abs/2407.21783
---

## Why this matters

Power is the budget that every other decision in an AI accelerator is spent from. Transistors are cheap and plentiful; what limits a chip is how many of them can switch, how fast, before the package cannot shed the heat. The H100 whitepaper (2022) lists a 700 W thermal design power for the SXM5 module, and Meta's Llama 3 paper (2024) describes training runs with 16 thousand of them. A chip designer has to decide, before any RTL exists, how many watts go to arithmetic, to on-chip memory, to the HBM interface and to the links, and the answers set die size, clock, voltage and cooling.

Efficiency is also how competing chips are compared. A claim such as "30 to 80 times higher TOPS per watt" (the first-generation TPU paper's abstract, 2017, against a contemporary GPU and CPU) is only meaningful once you know which watts, which precision and which workload it refers to. This chapter gives you the physical model (dynamic power, voltage, leakage), the thermal model (a chain of thermal resistances), the energy table that explains why data movement dominates, and the habits needed to read a power specification or an efficiency chart critically.

## What you will be able to do

- Derive dynamic power P = αCV²f, and estimate how power changes when voltage and frequency change together.
- Explain why Dennard scaling ended, and what "dark silicon" means for a chip with a fixed cooling budget.
- Use published energy-per-operation figures to show why a design must reuse data, and compute the energy of an LLM decode step.
- Compute a junction temperature from a chain of thermal resistances, and size liquid or air flow for a given power.
- Estimate current, resistive loss and voltage margin in power delivery to a high-power chip.
- Compute and critique TOPS/W, pJ per operation, energy per token and PUE.

## Core ideas

### Where chip power goes

CMOS power has three parts. **Dynamic power** is spent charging and discharging capacitance when signals switch. **Short-circuit power** is the brief current that flows from supply to ground while a gate's pull-up and pull-down transistors are both partly on during a transition. **Leakage power** flows even when nothing switches, through transistors that are not fully off, and depends on threshold voltage, temperature and supply voltage. In a busy compute chip dynamic power is typically the largest part, but leakage can be a large fraction, especially in big SRAM arrays, at high temperature and in idle blocks, and the split depends on the process and the design.

The dynamic term follows from a short argument. Charging a node of capacitance C from a supply at V through the pull-up network draws a charge Q = CV from the supply, so the supply delivers energy QV = CV². Half of that, ½CV², ends up stored on the capacitor and half is dissipated in the transistors. Discharging dissipates the stored ½CV². So each 0→1 transition costs CV² from the supply. If the node makes a 0→1 transition with probability α (the **activity factor**) per clock cycle, and the clock runs at f:

**P<sub>dynamic</sub> = α · C · V² · f**, summed over all nodes of the chip.

Papers differ on whether α counts all transitions or only rising ones, which moves a factor of 2 between formulas; check the convention before comparing numbers. As an illustration with invented inputs (not a published chip): 10¹⁰ switchable nodes averaging 0.2 fF, α = 0.1, V = 0.8 V and f = 1.5 GHz give 10¹⁰ × 0.2 × 10⁻¹⁵ × 0.64 × 0.1 × 1.5 × 10⁹ = 192 W.

The formula tells you where to look. Power falls with the square of voltage, linearly with frequency, linearly with activity and linearly with capacitance (wire length and transistor size). Each of those is a design lever: voltage and frequency by DVFS, activity by clock gating and data-gating, capacitance by physical design and by keeping data close to where it is used.

### Voltage, frequency and why power grows faster than speed

A gate switches faster when its supply voltage is higher, because the transistors drive more current. Over a modest range around the operating point, a common first-order simplification is that maximum frequency is roughly proportional to V. Then P ∝ V²f ∝ f³ while performance grows only with f, and energy per operation, which scales as V², grows with the square of frequency. Real chips depart from the cubic law: near the minimum usable voltage, frequency falls faster than voltage, and leakage adds a term that does not shrink with frequency. The shape of the curve is measured per chip.

**Dynamic voltage and frequency scaling (DVFS)** exploits the relation by running each chip at the lowest voltage that meets the required frequency. Horowitz's ISSCC 2014 plenary describes the practice: a chip with high leakage or a low average threshold can be run at a lower voltage, and DVFS lets mobile processors support many voltage and frequency pairs. For a data-centre accelerator the same logic applies in firmware: clocks and voltage are raised while thermal and power limits allow and lowered when they do not.

Two related ideas apply at the design level. **Clock gating** stops the clock to registers whose contents will not change, which removes their switching (lowers α) but not their leakage. **Power gating** disconnects the supply from an idle block with a switch transistor, removing leakage as well, at the cost of wake-up time and energy and of the state that must be saved or retained. The TPU v4 paper credits about 40 % of its 2.7× performance-per-watt gain over TPU v3 to the process change from 16 nm to 7 nm and the rest to design improvements, giving clock gating and pipeline balancing as examples (Jouppi et al., 2023).

```figure
id: voltage-frequency-power-plot
kind: plot
what: Three curves against normalised supply voltage V/V0 from 0.7 to 1.0 on the x axis, with f assumed proportional to V. Curve 1 - frequency (a straight line). Curve 2 - dynamic power, V cubed. Curve 3 - energy per operation, V squared. Marked points at V/V0 = 0.833 (power 0.579, frequency 0.833, energy per op 0.694), matching the worked example, and a note that leakage and the minimum-voltage floor are ignored.
teaches: Lowering voltage by a sixth cuts power by 42 percent but speed by only 17 percent, so many slower, lower-voltage units beat one fast unit, if the work parallelises.
```

### Dennard scaling and dark silicon

In 1974 Dennard and colleagues described constant-field scaling: shrink every dimension and the voltage by a factor S, and a transistor's capacitance falls by S, its voltage by S and its speed rises by S. Take S = √2 per generation, which doubles transistors per area. Power per transistor is C·V²·f, which changes by (1/S) × (1/S)² × S = 1/S² = 0.5. Transistors per area rise by S² = 2. Power density is unchanged: twice the transistors for the same power per mm². This is the arithmetic behind decades of free speed-ups.

It stopped because the voltage stopped scaling. Horowitz (2014) gives the cause: the threshold voltage could no longer be scaled because leakage currents rose, so supply voltage fell more slowly than feature size while frequencies rose faster than constant-field scaling called for. With V constant, power per transistor changes by (1/S) × 1 × S = 1, so power per mm² grows by S² = 2 per generation. Processors then hit what Horowitz calls the power wall for air cooling, "around 100 W" for a low-cost heatsink and acceptable noise, and the industry moved to multicore.

The consequence, with a fixed power and cooling budget, is that you can build more transistors than you can switch at once. Esmaeilzadeh et al. (2011) projected, using ITRS-based device scaling and their models, that at 22 nm 21 % of a fixed-size chip must be powered off and that at 8 nm more than 50 % would be, and called the idle silicon **dark silicon**. It is a projection from a model, not a measurement of a shipped chip, but the mechanism is real and it explains the design style of AI accelerators: spend the power budget on a few well-fed, specialised units (large matrix engines at low precision) instead of on a large number of general-purpose cores that cannot all run.

### Where the energy goes: arithmetic versus movement

Horowitz's 2014 plenary tabulates rough energy costs for a 45 nm process at 0.9 V (his Figure 1.1.9). They are old, and absolute values are lower on modern nodes, but the ratios are the lesson:

| Operation (45 nm, 0.9 V, Horowitz, ISSCC 2014) | Energy |
|---|---|
| 8-bit integer add | 0.03 pJ |
| 32-bit integer add | 0.1 pJ |
| 8-bit integer multiply | 0.2 pJ |
| 32-bit integer multiply | 3.1 pJ |
| 16-bit floating-point add / multiply | 0.4 pJ / 1.1 pJ |
| 32-bit floating-point add / multiply | 0.9 pJ / 3.7 pJ |
| 64-bit read from an 8 KB / 32 KB / 1 MB cache | 10 pJ / 20 pJ / 100 pJ |
| 64-bit DRAM access | 1.3 to 2.6 nJ |

Dividing, a DRAM access costs 1,300 to 2,600 pJ against 1.1 pJ for a 16-bit floating-point multiply, 1,200 to 2,400 times as much (1,300 / 1.1 = 1,182; 2,600 / 1.1 = 2,364). Even a 32 KB cache read, at 20 pJ, is 667 times an 8-bit add (20 / 0.03). The same plenary notes that a simple instruction in a programmable processor costs about 70 pJ of overhead (instruction fetch, register file, control) while the arithmetic is a few pJ, and that the best efficiency needs "tens of data operations … for each local memory fetch, and roughly a thousand operations … for each DRAM fetch". This is the reason systolic arrays, large scratchpads and operand reuse exist.

More recent DRAM numbers: the MICRO 2017 paper on fine-grained DRAM (O'Connor et al.) gives the energy to access one bit in HBM2 as about 3.97 pJ/bit and GDDR5 as 14.0 pJ/bit (its Figure 1). That is the DRAM device's access energy and does not include the memory controller or the on-die network that moves the data to the compute units. At the H100's published (preliminary, 2022) bandwidth of 3,000 GB/s, running HBM2-class devices flat out would dissipate 3 × 10¹² × 8 × 3.97 × 10⁻¹² = 95 W, about 14 % of a 700 W budget, for DRAM access alone. No HBM3 per-bit figure appears in the sources listed here, so this is an order-of-magnitude estimate. With GDDR5-class energy the same bandwidth would need 336 W, which is how the paper argues that stacked memory made terabyte-per-second GPUs possible.

Leakage and memory also matter at the other end. Horowitz estimated last-level cache leakage at about 100 mW per MB in 45 to 32 nm parts, and noted that for such a processor more than 50 % of die energy went to caches and register files. These are CPU-era figures; they remain a reminder that large SRAMs are not free even when idle.

```figure
id: energy-per-op-ladder
kind: plot
what: A horizontal bar chart on a log axis from 0.01 pJ to 10,000 pJ with the Horowitz 2014 values (45 nm, 0.9 V) - 8-bit add 0.03, 8-bit multiply 0.2, 16-bit FP multiply 1.1, 32-bit FP multiply 3.7, 8 KB cache read 10, 32 KB cache read 20, 1 MB cache read 100, DRAM access 1,300 to 2,600 shown as a range bar. A second series for DRAM per bit - HBM2 3.97 pJ/bit and GDDR5 14.0 pJ/bit from O'Connor et al. 2017 - is drawn in a different colour, with a caption stating the process nodes and years differ.
teaches: Moving a word from DRAM costs three orders of magnitude more energy than computing with it, which is why reuse, not arithmetic speed, decides efficiency.
```

### Efficiency metrics

- **Energy per operation** in pJ is the physical quantity. **FLOPS per watt** (or TOPS per watt) is its reciprocal: 1 TFLOPS/W = 10¹² operations per joule = 1 pJ per operation. One floating-point multiply-accumulate counts as two operations.
- **Energy per token** (inference) or **energy per training run** is what a service operator pays for. It combines chip efficiency, utilisation, batch size and system overhead.
- **Performance per watt** at the system level includes host CPUs, memory, networking and cooling. A chip-level figure ignores them.

A table of reading questions, with the TPU papers as examples:

| Ask | Why |
|---|---|
| Which precision? | Energy per multiply falls steeply with width: Horowitz's table has 0.2 pJ for an 8-bit integer multiply against 3.1 pJ for 32-bit, 15 times less. FP8, FP16 and INT8 figures are not comparable (see the number-formats chapter). |
| Dense or sparse? | The H100 whitepaper (2022) lists FP16 tensor throughput as "1000/2000" TFLOPS, dense and with structured sparsity, so the second figure is 2× the first for the same silicon. |
| Peak, sustained or measured? | Peak is arithmetic units times clock. Sustained depends on utilisation. The first TPU paper (2017) reports measured TOPS on real workloads and a power measured while running them. |
| Which watts? | TDP, measured chip power, chip plus HBM, board, or whole server. The TPU v4 paper's power table is for "DSA plus HBM" and excludes switches; the first TPU paper separates total power (with a share of the host server) from incremental power. |
| Compared with what? | A 30× claim over a 2015-era K80 GPU says little about today's GPU. |

Power also varies with load. The first TPU paper found that its chip was not energy proportional: at 10 % load it used 88 % of its 100 %-load power on the benchmark it measured, against 56 % for the Haswell CPU and 66 % for the K80 GPU. The authors attribute it to a short design schedule that left out energy-saving features. If a chip is mostly idle in deployment (inference serving with variable traffic), idle power matters as much as peak efficiency.

### Thermal design

Electrical power ends as heat, and all of it has to leave through the package. In steady state, heat flows through a series of layers, each with a **thermal resistance** R in kelvin per watt, defined as the temperature difference across the layer divided by the power flowing through it. Series resistances add, as in a resistor chain, and the temperature rise from coolant to the transistors is:

**T<sub>junction</sub> = T<sub>coolant</sub> + P × (R<sub>die→case</sub> + R<sub>TIM</sub> + R<sub>heat sink or cold plate</sub>)**

The junction is the transistor layer. The **thermal interface material (TIM)** fills the microscopic gaps between the package lid and the heat sink. A layer of thickness t, area A and thermal conductivity k has R = t / (k·A) (Fourier's law for one-dimensional conduction).

The metric names are standardised but easy to misuse. Texas Instruments' application note (2024) defines R<sub>θJC</sub> as junction-to-case resistance measured with the case pressed to a cold plate, "good to determine the thermal resistance between the die and the surface onto which a heat sink is to be mounted", and warns that R<sub>θJA</sub> (junction to ambient) depends on the PCB and the system, so the textbook formula T<sub>J</sub> = T<sub>A</sub> + R<sub>θJA</sub> × P is a misapplication unless the resistance describes your actual system.

**TDP** (thermal design power) is a cooling target. Definitions are vendor-specific: Intel's support page says it "refers to the power consumption under the maximum theoretical load" at published frequency, and notes that turbo boost or heavy vector workloads can draw more power than TDP, but only temporarily. Treat a TDP as the power the cooling solution is designed for, not as a guaranteed maximum or average of the chip.

**Throttling** is the response when a limit is reached: sensors report junction temperature or power above its limit, and firmware lowers frequency and voltage until it is back inside. The result is that sustained performance depends on cooling, ambient temperature and airflow, not only on the chip.

Heat also has to be carried away by a fluid. The heat balance is P = ṁ · c<sub>p</sub> · ΔT, with ṁ the mass flow, c<sub>p</sub> the specific heat (about 4,186 J/kg·K for water and about 1,005 J/kg·K for air near room temperature) and ΔT the coolant's temperature rise. For 700 W and a 10 K rise, water needs 700 / (4,186 × 10) = 0.0167 kg/s, about 1.0 litre per minute. For a 15 K rise in air (1.2 kg/m³), 700 / (1,005 × 15) = 0.0464 kg/s = 0.0387 m³/s, about 82 cubic feet per minute, for a single chip. Water carries more heat per unit volume by a factor of roughly 3,500, which is why high-power accelerators move to liquid cooling: the TPU v4 board in the ISCA 2023 paper has four liquid-cooled packages. Immersion cooling submerges the board in a dielectric liquid; it solves the same heat-balance problem differently.

```figure
id: thermal-resistance-chain
kind: diagram
what: A cross-section of a package with a heat sink or cold plate, labelled from bottom to top - silicon die with a heat source (junction), package lid, thermal interface material (TIM), cold plate or heat sink, coolant stream. Next to it, the equivalent electrical circuit of resistors in series with temperature nodes (T junction, T case, T plate, T coolant) and the worked numbers from the thermal example (0.020, 0.0123 and 0.040 K/W, 700 W, 80.6 degrees C).
teaches: Junction temperature is coolant temperature plus power times the sum of series resistances, and each layer's contribution can be read and improved separately.
```

### Power delivery

A chip draws its power at low voltage and therefore at very high current. For P = 700 W at an assumed core voltage of 0.8 V (illustrative; core voltages are not published in the whitepaper), I = P / V = 700 / 0.8 = **875 A**. At such currents, small resistances matter: through 0.1 mΩ of cumulative resistance the loss is I²R = 875² × 0.0001 = 77 W, and 38 W through 50 µΩ. The remedy is to convert voltage as close to the chip as possible, since distributing the same power at a higher voltage cuts current in proportion and loss with its square: 700 W at 12 V is 58.3 A and at 48 V is 14.6 A, so through an assumed 1 mΩ the loss falls from 3.40 W to 0.21 W, a factor of 16.

The same effect shows up on die as **IR drop** and supply droop: the voltage at a transistor is lower than at the package pin, and fast current changes cause transient dips. Designers must guarantee timing at the lowest voltage that occurs, so margin is added to the supply. To first order, power rises with V², so each 10 mV of margin at 0.8 V costs about 2 × 10 / 800 = 2.5 % in power. This is why power-integrity engineering (the timing-closure and signoff chapter, and the earlier high-speed board chapter) is also energy engineering.

### Data-centre efficiency

**Power usage effectiveness (PUE)** is total facility energy divided by the energy delivered to IT equipment, so the ideal is 1.0 and the overhead (cooling, power conversion, lighting) is PUE − 1. It was developed by The Green Grid and published as ISO/IEC 30134-2 in 2016. Google reports a trailing-twelve-month fleet PUE of 1.09 for 2025 across its large data centres. The TPU v4 paper cites a worldwide average of 1.57 (and 2.50 in 2008), and Google's own improvement from 1.21 in 2008 to 1.10 at the time of writing.

For 100 MW of IT load, PUE 1.09 means a 109 MW facility, 9 MW of overhead; PUE 1.57 means 157 MW, 57 MW of overhead; PUE 2.50 means 250 MW. The metric has limits: it ignores climate, depends on what is counted as IT, and rises when IT efficiency improves with fixed overheads. It says nothing about how efficiently the chips use the power they receive.

## Worked examples

### 1. What does DVFS buy?

A block runs at V = 0.9 V. Lower the voltage to 0.75 V, assuming f ∝ V (a simplification).

- Frequency scales by 0.75 / 0.9 = 0.833.
- Dynamic power scales by V²f: 0.833² × 0.833 = **0.579**, a 42 % reduction.
- Energy per operation scales by V²: 0.833² = **0.694**, a 31 % reduction.
- Throughput of one unit falls to 83 %. To restore total throughput, 1 / 0.833 = 1.2 units are needed, with total power 1.2 × 0.579 = **0.695**. If the work parallelises, 30 % less power for the same throughput. The cost is 20 % more area.

Going the other way, raising the clock 10 % needs about 10 % more voltage and costs 1.1³ = 1.33 times the power, 33 % more for 10 % more speed. This is why chips at their power limit gain little from higher clocks.

### 2. Peak efficiency of two GPUs, from the whitepaper

The H100 whitepaper (V1.02, 2022, with several specifications marked "not finalized") lists peak dense FP16 tensor throughput of 1,000 TFLOPS for the H100 SXM5 with a TDP of 700 W, and 312 TFLOPS for the A100 with 400 W.

- H100: 1,000 / 700 = **1.43 TFLOPS/W**, so 1 / 1.43 = **0.70 pJ per FLOP**.
- A100: 312 / 400 = **0.78 TFLOPS/W**, or **1.28 pJ per FLOP**.
- Generational gain: 1.43 / 0.78 = **1.83×**, though some of it is a clock and process effect and some is design.
- At the sparse figure (2,000 TFLOPS), H100 would read 2.86 TFLOPS/W, double the dense figure for the same chip. Only the dense number compares fairly with workloads that are not structurally sparse.

These are peaks divided by TDP. For a sustained estimate, the Llama 3 paper reports 400 BF16 TFLOPS per GPU (41 % MFU) on 16,384 GPUs at 700 W TDP each. If a GPU actually drew its full 700 W, 400 / 700 = 0.57 TFLOPS/W, or 1.75 pJ per FLOP. The true draw is not given in the paper, so this is a bound, not a measurement.

Treat the comparison with Horowitz's table carefully. His 16-bit floating-point multiply plus add is 1.1 + 0.4 = 1.5 pJ per multiply-accumulate at 45 nm in isolation; the H100's whole-chip 0.70 pJ per FLOP is 1.4 pJ per multiply-accumulate on a far newer node, including everything that burns power at peak. The numbers are not comparable, since a tensor core amortises operand delivery over many multiply-accumulates, but together they show how far the cost per operation has already fallen, and why the rest of the chip is now the problem.

### 3. Energy per token in decode

A 70-billion-parameter model in BF16 has 140 GB of weights. At batch size 1, every generated token reads all weights from HBM once.

- Time per token at 3,000 GB/s: 140 / 3,000 = **46.7 ms**, or 21 tokens per second per GPU (a bandwidth bound, ignoring the KV cache).
- DRAM access energy at 3.97 pJ/bit: 140 × 10⁹ × 8 × 3.97 × 10⁻¹² = **4.45 J per token**.
- Arithmetic: 2 × 70 × 10⁹ = 1.4 × 10¹¹ FLOP × 0.70 pJ = **0.098 J per token** at the H100 peak figure above.
- The ratio is 4.45 / 0.098 = **45 times** more energy in reading weights than in computing with them.
- Batching amortises weight reads: at batch 8, 4.45 / 8 = 0.56 J per token; at batch 64, 0.069 J. DRAM energy per token equals compute energy at a batch near 45.

The result uses an HBM2-era energy per bit, ignores on-chip transfer energy and the KV cache, and takes the chip's peak energy per FLOP, so treat it as an estimate that shows the structure of the cost. The structure is the point: decode is a memory-energy problem, which is the same conclusion as the roofline chapter's bandwidth bound, expressed in joules.

### 4. A junction-temperature budget

The H100 die is 814 mm² (whitepaper, 2022). At 700 W the average heat flux is 700 / 8.14 cm² = **86 W/cm²**.

Assume a junction limit of 90 °C and 30 °C coolant (both assumptions for this exercise, not published values). The budget is (90 − 30) / 700 = **0.086 K/W**.

Take a TIM with conductivity k = 5 W/m·K and a thickness of 50 µm over the die area (assumed): R = t / (kA) = 50 × 10⁻⁶ / (5 × 814 × 10⁻⁶) = **0.0123 K/W**, a rise of 0.0123 × 700 = 8.6 K. If the conductivity were 1 W/m·K the resistance would be 0.0614 K/W and the rise 43 K, half the budget, which shows why the TIM is a design item.

Add an assumed 0.020 K/W for the die and package lid and 0.040 K/W for a cold plate to coolant. The total is 0.020 + 0.0123 + 0.040 = 0.0723 K/W, so the rise is 50.6 K and T<sub>junction</sub> = 30 + 50.6 = **80.6 °C**, inside the 90 °C limit by 9.4 K. Hot spots are not captured: the junction temperature at a dense block is higher than this average-flux model suggests, and that is what the limit has to be set against.

## How to read a power and thermal specification, and an efficiency chart

**A power specification** is a small table; read it as follows.

1. **Find the definition of the power figure.** TDP, typical, maximum, measured? On what workload? At which frequency?
2. **Look for the range, not only the peak:** idle, minimum, mean and maximum power. The TPU v4 paper lists measured chip-plus-HBM power on production workloads as 90 W idle and 121, 170 and 192 W minimum, mean and maximum (v4), against 123 W idle and 175, 220 and 262 W for v3 (2023). Idle at 90 W is 53 % of the 170 W mean (90 / 170), so a lightly loaded v4 wastes a lot.
3. **Find the thermal limit:** maximum junction or case temperature, and the cooling assumption (air, liquid, inlet temperature).
4. **Check the power-delivery assumptions:** supply voltages, maximum current, transient limits.

**An efficiency chart** (performance per watt against some axis) needs a different checklist: log or linear axis, normalised to what baseline, which workload, which precision, whether power is chip-level or system-level, and whether both axes use the same operation counting (multiply-accumulate counted as one or two). The first TPU paper's performance-per-watt figure is a good practice example: it plots relative performance per watt of GPU and TPU servers against a CPU server, shows "total" (including the host server's power) and "incremental" (excluding it) as separate bars, and uses TDP as the power basis. A reader who knows these three choices can tell what the claim covers and what it does not.

```figure
id: efficiency-claim-checklist
kind: table-visual
what: A one-page annotated table. Rows are the first TPU paper's headline, the TPU v4 versus A100 power comparison and the H100 whitepaper's FP16 line. Columns are precision, dense or sparse, power basis (TDP, measured chip, chip plus HBM, whole server), baseline, workload, and the resulting figure, with the cells that change the answer highlighted.
teaches: How to take a vendor efficiency number apart into its five hidden choices before comparing it with anything.
```

## Common mistakes

- **Using the cubic rule outside its range.** P ∝ f³ assumes V ∝ f and negligible leakage. Near minimum voltage frequency falls faster than voltage, and static power dominates at low activity.
- **Treating TDP as measured power or maximum power.** It is a cooling target with a vendor-specific definition.
- **Using R<sub>θJA</sub> from a datasheet for a different board or heat sink.** The datasheet value belongs to a standard test board.
- **Comparing TOPS/W across precisions, or dense with sparse.** Always write the precision and whether structured sparsity is counted.
- **Quoting peak efficiency as if it were sustained.** Utilisation (Llama 3's 38 to 43 % of peak FLOPs on the H100) and idle power change the energy per task.
- **Forgetting the memory.** Chip-only figures exclude HBM power, which in the estimate above is roughly 14 % of the TDP for DRAM access alone.
- **Reading PUE as chip efficiency.** PUE measures a facility's overhead, not what the accelerators do with their power.
- **Applying Dennard-era intuition.** Shrinking a design no longer keeps power density constant, so a die that fits is not a die that can run at full activity.

## Check yourself

<details><summary>1. A chip draws 500 W, mostly dynamic power, at 0.85 V and 1.5 GHz. Estimate its power at 0.75 V and 1.3 GHz.</summary>

Power scales with V²f: (0.75 / 0.85)² × (1.3 / 1.5) = 0.7785 × 0.8667 = 0.675, so about 500 × 0.675 = 337 W. Leakage does not scale this way, so the real figure is somewhat higher if leakage is a large part of the 500 W.
</details>

<details><summary>2. Why did power density stay constant under Dennard scaling and rise afterwards? Give the factor per generation.</summary>

Per generation with S = √2: capacitance falls by 1/S, frequency rises by S, and voltage falls by 1/S under Dennard scaling. Power per transistor then scales as (1/S)(1/S²)(S) = 1/S² = 0.5, while density rises by S² = 2, so power per mm² is constant. When voltage stops falling, power per transistor scales as (1/S)(1)(S) = 1, and power per mm² rises by S² = 2 each generation.
</details>

<details><summary>3. A 13-billion-parameter model is quantised to INT8 (1 byte per weight). Using 3.97 pJ/bit, what is the DRAM energy to generate one token at batch 1, and at batch 32?</summary>

Weights: 13 GB = 13 × 10⁹ bytes × 8 bits = 1.04 × 10¹¹ bits. Energy: 1.04 × 10¹¹ × 3.97 × 10⁻¹² = 0.413 J per token at batch 1, and 0.413 / 32 = 0.0129 J per token at batch 32, assuming each weight is read once per step and shared by all 32 sequences. It ignores the KV cache, which is not shared between sequences and grows with batch size, and ignores on-chip movement.
</details>

<details><summary>4. A 400 W accelerator has R<sub>die→case</sub> + R<sub>TIM</sub> = 0.05 K/W and a heat sink with 0.08 K/W to the room air at 35 °C. What is the junction temperature, and what is the maximum power for a 95 °C limit?</summary>

Total resistance 0.05 + 0.08 = 0.13 K/W. T<sub>J</sub> = 35 + 400 × 0.13 = 87 °C. The maximum power is (95 − 35) / 0.13 = 462 W. Both numbers assume uniform heat flux and a steady state.
</details>

<details><summary>5. An operator can build a 20 MW (IT load) cluster in a facility with PUE 1.2 or PUE 1.5. How much more energy per year does the second use?</summary>

Facility power is 20 × 1.2 = 24 MW and 20 × 1.5 = 30 MW; the difference is 6 MW. Over 8,760 hours that is 6 × 8,760 = 52,560 MWh, or 52.6 GWh per year, for identical computing.
</details>

<details><summary>6. A vendor states 2,000 TFLOPS for FP16 on a 700 W chip. List what you would ask before computing 2.86 TFLOPS/W.</summary>

Whether 2,000 is dense or sparse (the H100 whitepaper lists 1,000 dense and 2,000 with structured sparsity for FP16, so dense would give 1.43 TFLOPS/W); whether 700 W is TDP or measured at that workload; whether it is the chip or the module with HBM; and whether the figure is a peak of the arithmetic units or sustained on a real workload, where utilisation reported for Llama 3 training was 38 to 43 % of peak.
</details>

## Go deeper

**Do it yourself.** Take a clocked circuit you can simulate, such as a multiply-accumulate unit from the earlier chapters, and estimate its switching activity from a simulation trace. Combine with an extracted or assumed capacitance in the dynamic-power formula and observe how α changes with input data (random data against zeros).

**Measure a real chip.** On a machine with an NVIDIA GPU, the nvidia-smi tool reports power draw and clocks while a matrix multiplication runs. Plot achieved TFLOPS per watt for several matrix sizes and precisions, and compare with the peak-over-TDP figure; the gap is your first real efficiency study.

**Read next.** Horowitz's ISSCC 2014 plenary is five pages, and the foundation for this chapter. The first TPU paper (Jouppi et al., ISCA 2017) is a model of an honest efficiency analysis, with total and incremental power and a section on energy proportionality. The TPU v4 paper has a power and carbon-footprint section worth reading for how it assembles system-level claims. For thermal metrics, the Texas Instruments application note SPRA953 is short and clear. For the physics, *Low Power Digital CMOS Design* by Chandrakasan and Brodersen is a classic that Horowitz cites for the parallel-versus-voltage argument.

**Where this goes next.** The transistor-scaling chapter explains why voltage stopped scaling in terms of device physics. The timing-closure and signoff chapter covers IR drop and electromigration signoff. The advanced-packaging chapter covers heat removal from stacked dies, and the accelerator-design chapter uses the energy table of this chapter in its architecture sizing.
