---
title: "The big picture: from a battery to an AI chip"
summary: What a chip is, what sits between an app and a transistor, who builds chips, and where this course takes you, with optional extras for AI engineers.
level: foundation
minutes: 15
format: lessons
prerequisites: []
reviewed: 2026-11-29
sources:
  - In-Datacenter Performance Analysis of a Tensor Processing Unit (Jouppi et al., ISCA 2017) | https://arxiv.org/abs/1704.04760
  - PyTorch 2 paper (Ansel et al., ASPLOS 2024), TorchDynamo and TorchInductor | https://docs.pytorch.org/assets/pytorch2-2.pdf
  - Strengthening the Global Semiconductor Value Chain (SIA and BCG, April 2021) | https://www.semiconductors.org/wp-content/uploads/2021/05/BCG-x-SIA-Strengthening-the-Global-Semiconductor-Value-Chain-April-2021_1.pdf
  - PTX, the parallel thread execution virtual ISA (NVIDIA documentation) | https://docs.nvidia.com/cuda/parallel-thread-execution/
  - ECE 5745 Tutorial 5, a manual RTL-to-layout ASIC flow (Cornell University) | https://cornell-ece5745.github.io/ece5745-tut5-asic-tools/
  - Fabless manufacturing | https://en.wikipedia.org/wiki/Fabless_manufacturing
  - Tape-out | https://en.wikipedia.org/wiki/Tape-out
  - Process design kit | https://en.wikipedia.org/wiki/Process_design_kit
  - Non-recurring engineering | https://en.wikipedia.org/wiki/Non-recurring_engineering
  - Semiconductor device fabrication (process node naming) | https://en.wikipedia.org/wiki/Semiconductor_device_fabrication
---

## Why this matters

Your phone, your laptop and every AI model run on **chips**: small slices of silicon covered in tiny switches. This course starts with a battery and a light, and ends with designing a chip. This chapter is the map. Nothing here needs to stick yet.

## What you will be able to do

- Say what a chip is and what is inside one.
- Name who designs, makes and packages a chip.
- Know which lessons to skip now if you do not write AI code.

## A chip is billions of tiny switches

Zoom into a graphics card and you find a package, then a slice of silicon, then a grid of **transistors**: switches turned on and off by electricity. A big chip has billions of them.

```figure
id: chip-zoom
kind: interactive
what: Four drawings that zoom into each other, a circuit board, the chip package on it, the silicon die inside, and a grid of transistors, with a glowing ring marking where the next zoom goes. Clicking the ring or Zoom in dives into that spot; a panel gives the real size of each view.
teaches: A chip is a slice of silicon covered in billions of transistors, and each zoom level is a different part of the course.
```

## Every app passes through layers

When an app or an AI model runs, its work passes down about ten layers, from software to silicon. Each layer hides the details of the one below. This course climbs them from the bottom up. The orange pill in the drawing is one operation sent down the layers: `y = x @ W`, a neural-network layer, where `@` is Python's matrix multiply, `x` the input and `W` a grid of learned numbers.

```figure
id: stack-diagram
kind: interactive
what: A vertical stack of ten layers, from the PyTorch model at the top to the data centre at the bottom, grouped by braces into software, the contract (instruction set), logic design, physical design, manufacturing and systems. A pill labelled y = x @ W rides beside the selected layer and can be sent down the stack one layer at a time. A panel says what the selected layer decides and what it hides.
teaches: Where each discipline of the course sits, and that each layer sees only a simplified picture of the one below.
```

<details class="more"><summary>More detail: the contract in the middle, and why the layers are not free</summary>

The **instruction set** (or command interface) is the contract between software and hardware. A lot can change on both sides without breaking it, which is why a new chip generation can run old software.

The layers are not free. A compiler that cannot express a hardware feature leaves it unused, and hardware the compiler cannot target is wasted silicon. That is why chip teams and compiler teams work on the same project from the start.

Real stacks have more layers and some merge, so treat the drawing as a map, not a specification.

</details>

## A chip takes years, and has a one-way door

Most stages of a chip project overlap. One moment does not: **tape-out**, when the finished layout (the drawing of every transistor and wire) goes to the factory. A bug found after it costs new masks (the stencils the factory prints the chip through) or a software workaround.

```figure
id: chip-lifecycle-timeline
kind: interactive
what: A Gantt-style chart of twelve stages from requirements to production with no time scale. Verification and software enablement run almost the whole project. A vertical tape-out line separates design from fabrication, packaging, bring-up and production. A red bug marker can be dragged along the timeline, and a panel says what the bug costs before and after tape-out.
teaches: Which stages overlap, and that tape-out is a hard boundary after which bugs are far more expensive.
```

<details class="more"><summary>More detail: every stage, and how long it takes</summary>

| Stage | What happens |
|---|---|
| Requirements | Decide what the chip is for, what it must achieve and what it may cost |
| Architecture | Choose units, memories, numerics and interfaces; build performance models |
| RTL design | Write the design as synthesizable code |
| Verification | Show by simulation, formal methods and emulation that the RTL meets the specification |
| Physical design | Turn RTL into gates, place and route them, close timing and power |
| Design for test | Add structures that let made chips be tested for defects |
| Signoff and tape-out | Final checks, then the layout data goes to the manufacturer |
| Fabrication | The foundry builds the wafers |
| Packaging and test | Wafers are cut into dies, packaged and tested |
| Bring-up | First chips are powered up and checked |
| Software enablement | Compiler, drivers and libraries; starts long before silicon, on simulators and FPGA prototypes |
| Production | Volume manufacturing, test, binning and shipment |

A fixed version after a bug is called a **spin**, and first silicon often needs one.

Durations vary a lot, so only sourced ones are given. Google's first TPU was "designed, verified, built, and deployed in datacenters in just 15 months", an unusually fast, high-priority project (Jouppi et al., 2017). The SIA and BCG report (2021) says a complex phone system-on-chip "requires several years of effort by a large team of hundreds of engineers".

</details>

## Many people build one chip

A chip team has a dozen kinds of job, from designing the logic to keeping it cool. If you already write AI code, two of them (architecture and compilers) use skills you have.

```figure
id: roles-overlap
kind: interactive
what: Eleven role tiles arranged in four columns by how much of an AI engineer's skill carries over (direct, strong, moderate, little), from the compiler and kernel engineer to the packaging and thermal engineer. Picking a tile shows what that role does day to day.
teaches: The roles on a chip team, and which are the natural first move for an AI engineer.
```

<details class="more"><summary>More detail: what transfers, and what is new</summary>

**Transfers directly:** workload analysis (which ops, which shapes, how much memory moves), performance modelling, writing and tuning kernels, numerics and compilers. These decide what the hardware should be.

**Is new:** describing hardware as logic that all runs at once, timing (a signal must arrive within a clock period), physical limits on area, power and heat, and a testing culture for something that cannot be patched after it ships. Most later chapters build these skills.

</details>

## Who makes what

Most AI chips are designed by one company, made by another (a **foundry**) and packaged by a third. The design tools and many ready-made blocks come from other companies again.

```figure
id: industry-structure-diagram
kind: interactive
what: A left-to-right chain of boxes from the chip designer to the foundry, packaging, the system maker and the customer, with EDA tools, IP blocks and the foundry's PDK feeding into the designer from above. A dot carries the tape-out data from the designer to the foundry. A toggle draws a dashed outline around design, fabrication and packaging to show an integrated device manufacturer (IDM).
teaches: Who supplies what to whom, and what a fabless company buys that an IDM does itself.
```

<details class="more"><summary>More detail: the industry in a paragraph, and the words you will meet</summary>

A company that designs and manufactures its own chips is an **integrated device manufacturer (IDM)**. A **fabless** company designs chips and pays a **foundry** to make them. Wikipedia dates the first fabless company to 1969, and TSMC's founding in 1987 as the event that made foundries the cornerstone of the fabless model.

The SIA and BCG report credits EDA with about 3 % of industry R&D in 2019, and EDA plus core IP vendors with about 4 % of the industry's value added.

| Term | Meaning |
|---|---|
| ASIC | A chip designed for one job, as opposed to a programmable part |
| FPGA | A chip whose logic can be reconfigured after it is made |
| SoC | System on chip: processors, memory controllers and interfaces on one die |
| IP block | A pre-designed block licensed and built into a chip |
| PDK | The foundry's files that describe its process to the design tools |
| EDA | The software used to design, verify and lay out chips |
| Tape-out | Sending the final layout to the manufacturer |
| Node | A process generation name such as "7 nm"; since 1994 not a measured size |
| Die | One rectangle of silicon cut from a wafer |
| Chiplet | A small die designed to be combined with others in one package |
| TOPS | Trillions of operations per second; a multiply-add counts as two |

</details>

## For AI engineers: follow one op down

*Optional: skip this if you do not write AI code yet; the AI part of the course comes back to it.* One 4096 × 4096 layer at batch 1 does about one operation per byte it reads, so memory speed decides everything. Drag the batch size.

```figure
id: op-intensity-batch
kind: interactive
what: A log-log plot of operations per byte against batch size (1 to 1024) for y = x @ W with a 4096 × 4096 bf16 weight matrix. A dashed line at 100 operations per byte marks the balance point of an example chip with 100 TOPS and 1 TB/s; the area below is shaded "limited by memory" and above "limited by compute". A draggable dot on the curve shows the batch, the operations per byte and the speed the example chip reaches.
teaches: The same operation is memory-bound at small batches and compute-bound at large ones, so it wants different hardware depending on how it is used.
```

<details class="more"><summary>More detail: the op, layer by layer</summary>

1. **Model.** In bf16 (2 bytes per value), y = x @ W with W of 4096 × 4096 and one token is 2 × 4096 × 4096 = **33.6 million operations**, and the weights are **33.6 million bytes**: about 1 operation per byte.
2. **Compiler.** It can fuse the bias and activation into the same kernel. TorchInductor, the default backend of `torch.compile`, generates Triton code for GPUs (Ansel et al., 2024).
3. **Runtime and driver.** On NVIDIA GPUs the kernel is expressed in PTX, a virtual instruction set that "is translated at install time to the target hardware instruction set".
4. **Microarchitecture.** At batch 128 the same weights serve 128 tokens: 4.29 billion operations over about 35.7 million bytes, **about 120 operations per byte**.
5. **Below that,** the matrix unit becomes RTL, gates, a layout and a die. The TPU's peak is 65,536 MACs × 2 × 700 MHz = **91.75 TOPS**, which the paper rounds to 92. Every peak on a spec sheet is made this way: units times clock.

</details>

## Why companies build their own chips

Designing a chip costs a fortune once, then each copy saves a little money. It only pays off once enough copies are made: past the point where the two cost lines cross.

```figure
id: nre-breakeven-plot
kind: interactive
what: A log-log plot of total cost against the number of chips made (1,000 to 10 million). The off-the-shelf line rises from the origin; the custom-chip line starts at a one-time cost of $100 million and rises more slowly. The one-time cost is dragged on the left axis and the saving per chip on a scale at the right; the break-even volume is marked where the lines cross (200,000 chips at $100 million and $500).
teaches: Fixed cost against cost per unit: below the crossing the standard part wins, above it the custom chip wins, and the crossing moves with the one-time cost and the saving.
```

<details class="more"><summary>More detail: the TPU, and what chips really cost to design</summary>

The first Google TPU dropped most of a general processor's machinery for one big matrix unit: 65,536 8-bit multiply-accumulate units and 28 MiB of on-chip memory. On Google's 2015 inference workloads it was about 15 to 30 times faster than its contemporary GPU or CPU, with 30 to 80 times better TOPS per watt. That is one design, one workload and one year, not a law.

The one-time cost is called **non-recurring engineering (NRE)**. The SIA and BCG report says a flagship phone SoC "could well exceed $1 billion", while simpler chips "would cost just $20 million to $200 million". With $100 million of NRE and a $500 saving per chip, break-even is 100,000,000 ÷ 500 = **200,000 chips**.

In 2013, the TPU paper says, Google projected that three minutes of voice search per person per day would double its data-centre computing if served by CPUs. That is the usual argument: not "faster", but "cheaper for this workload at our volume".

</details>

## Common mistakes

- **Believing peak figures.** A chip's peak speed is its number of units times its clock rate (steps per second). It says nothing about whether memory can feed them.
- **Believing node names.** "5 nm" (5 nanometres, billionths of a metre) is a generation label, not a measured length.
- **Treating hardware like software.** After tape-out, a bug costs a spin (new masks and another trip through the factory) or a workaround.
- **Treating the layers as independent.** Hardware the compiler cannot use is wasted silicon.

## Check yourself

<details><summary>1. What is a transistor, and roughly how many does a big chip have?</summary>

A tiny switch that electricity turns on and off. A big modern chip has billions of them, about 50 nm apart, on a slice of silicon a few centimetres across.
</details>

<details><summary>2. Why can a bug found after tape-out not simply be fixed with an update, as software can?</summary>

Tape-out sends the finished design to the factory, which makes masks and prints the chips. After that the chip is physical: a fix needs a new design, new masks and another trip through the factory, or a software workaround.
</details>

<details><summary>3. A company designs chips but owns no factory. What is it called, and who makes its chips?</summary>

A fabless company. A foundry (such as TSMC) manufactures its chips, and a packaging company cuts, packages and tests them.
</details>

<details><summary>Challenge (uses More detail): 4. (For AI engineers) A chip's matrix unit has 16,384 MACs running at 1 GHz. What is its peak in TOPS, counting each MAC as two operations? What else do you need to know before believing the number?</summary>

Peak = 16,384 × 2 × 1 × 10<sup>9</sup> = 32.8 × 10<sup>12</sup>, about 32.8 TOPS. You also need the precision of the operations (for example 8-bit integer), whether it is peak or sustained, whether sparsity is counted, and whether the memory can feed the unit.
</details>

<details><summary>5. (For AI engineers) At batch size 1 the layer in "Follow one op down" does about 1 operation per byte. A chip offers 100 TOPS and 1 TB/s of memory bandwidth. Is this layer limited by compute or by memory, and what rate does it achieve?</summary>

At 1 operation per byte, 1 TB/s supplies only 10<sup>12</sup> operations per second: 1 TOPS, one hundredth of the peak. The layer is memory-bound, and bigger compute units would not help. At batch 128 (about 120 operations per byte) the 100 TOPS compute becomes the limit.
</details>

<details><summary>6. A team estimates the one-time design cost (called NRE, non-recurring engineering) at $40 million and a saving of $80 per chip against buying standard parts. What volume breaks even, and what would make you distrust the answer?</summary>

Break-even = 40,000,000 ÷ 80 = 500,000 chips. Distrust it if the saving per chip is uncertain, if the NRE leaves out software and bring-up, if a failed tape-out would add a spin, or if the volume depends on one customer. The simple model also ignores the time value of money.
</details>

<details><summary>7. Which of these must happen strictly after another stage, and which can overlap: verification and RTL design; software enablement and fabrication; packaging and fabrication; tape-out and signoff?</summary>

Verification overlaps with RTL design. Software enablement overlaps with fabrication, using simulators and FPGA prototypes. Packaging must come after fabrication, because the wafers have to exist. Tape-out comes strictly after signoff.
</details>

<details><summary>8. An advertisement says a new chip is "built on a 3 nm process, so its transistors are 3 nm". What is wrong with the reasoning?</summary>

The node name has not matched a measurable feature size since about 1994; it is a generation label. Density and measured results tell you much more.
</details>

<details><summary>9. (For AI engineers) You have written custom CUDA kernels. Which two roles are the closest match, and what would you have to learn for each?</summary>

The compiler and kernel engineer, and the architect and performance modeller. For the first, the target's instruction set and memory hierarchy as a compiler sees them. For the second, how hardware choices cost area and power, and how to model designs that do not exist yet.
</details>

## Go deeper

**AI engineers:** read the TPU paper (under Sources). It is short and has a floorplan, a block diagram and a roofline plot.

**Plan your route** on the [roadmap](#/roadmap): seven stages, with time estimates for your pace.

**Next chapter:** voltage, current and resistance, with a battery, a resistor and an LED you can drag.
