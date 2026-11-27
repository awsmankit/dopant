---
title: "From a PyTorch op to silicon: how AI chips are made, and by whom"
summary: The whole path from a line of PyTorch to a packaged chip in a data centre, the stages and people that make a chip, why custom silicon exists, and how this course is laid out.
level: foundation
minutes: 30
prerequisites: []
reviewed: 2026-11-27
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

You already know the top of the stack: a model, a framework, a tensor op. This course is about everything below it. A line such as `y = x @ W` ends up as electrons moving through transistors that a team of people designed, checked, laid out, had manufactured on a wafer, cut out, packaged, mounted on a board and installed in a server. Each step is somebody's job, each has its own vocabulary, and a decision made at one step constrains all the others.

That is why a chip designer who understands only their own step builds the wrong chip. A matrix unit that is too wide for the memory feeding it sits idle. An instruction set that the compiler cannot target is wasted silicon. A design that cannot be tested or packaged never ships. The people who do well in this field can follow a requirement from a workload down to a wire and back up.

An AI engineer starts with an unusual advantage. You can already say what the workload does, which operations dominate it, what precision it tolerates and where it spends its time. Chip teams need exactly that knowledge, and they often have too little of it. This chapter gives you the map, so that every later chapter has a place to sit.

## What you will be able to do

- Name the layers between a PyTorch operation and silicon, and say what each layer decides and what it hides.
- Describe the stages of a chip's life from requirements to volume production, and say which can overlap and which cannot.
- Say what each engineering role does and which skills of an AI engineer transfer to it.
- Read the industry vocabulary (ASIC, SoC, PDK, fabless, tape-out, node, die, TOPS) without stopping.
- Explain, with a worked break-even calculation, when a custom chip is worth building.
- Plan a route through the course.

## Core ideas

### The stack: from Python to silicon

A computing system is a stack of layers. Each layer offers the one above it a simpler picture of what is below, which is called an **abstraction**, and each layer makes decisions that the upper layers cannot see. The table follows one tensor operation down the stack for a GPU-class accelerator. Real stacks have more layers and some layers merge, so treat it as a map and not as a specification.

| Layer | What it decides | What it hides from the layer above |
|---|---|---|
| Model and framework (PyTorch) | Which operations the computation consists of, in what precision | Where and how each operation runs |
| Compiler | How operations are fused, ordered, tiled and turned into kernels | Which instructions and memory layout the kernels use |
| Runtime and driver | When kernels are launched, how memory is allocated and copied, how work is queued | Command formats, device memory management, scheduling |
| Instruction set or command interface | The contract: which operations the hardware promises to perform | How the hardware actually performs them |
| Microarchitecture | How many units, how they are connected, which memories, how wide the data paths are | The register-level and gate-level structure |
| RTL (register-transfer level) | Every register and every combinational function, written as code in Verilog or a similar language | Which gates, which cell sizes, where on the die |
| Gates and layout | Which standard cells implement the logic, where each is placed, how wires are routed | The shape of the transistors and the manufacturing process |
| Silicon | The transistors and metal wires patterned on a wafer by a manufacturing process | Nothing: this is the physical thing |
| Package and board | How the die connects to power, memory and other chips, and how heat leaves | The die's internal wiring |
| Server and data centre | How many chips, how they communicate, how they are powered and cooled | The individual board |

Two ideas about this table matter later. First, the instruction set (or command interface) is the contract between software and hardware. A great deal of work on both sides is possible without breaking it, which is why a new chip generation can run old software. Second, the layers are not free. A compiler that cannot express a hardware feature leaves it unused, and hardware that the compiler cannot target does not get used at all. That is the reason chip teams and compiler teams work on the same project from the start.

```figure
id: stack-diagram
kind: diagram
what: A vertical stack of ten labelled boxes from top to bottom matching the table (PyTorch model, compiler, runtime and driver, instruction set, microarchitecture, RTL, gates and layout, silicon, package and board, server and data centre). To the left, braces group them as software (first three), the contract (instruction set), logic design (microarchitecture, RTL), physical design (gates and layout), manufacturing (silicon) and systems (package to data centre). The example operation y = x @ W is written beside the top box and an arrow shows it descending.
teaches: Where each discipline of the course sits in the stack, and that each layer sees only the layer directly below it.
```

### The lifecycle of a chip

A chip is not designed in a straight line. The stages below are in a typical order, but many run in parallel.

| Stage | What happens | Overlaps with |
|---|---|---|
| Market and workload requirements | Decide what the chip is for, what it must achieve and what it may cost | Architecture (they feed each other) |
| Architecture | Choose units, memories, numerics, interfaces; build performance models | Early RTL and software work |
| RTL design | Write the design as synthesizable code | Verification, software, physical planning |
| Verification | Show by simulation, formal methods and emulation that the RTL does what the specification says | Runs from the first RTL until tape-out |
| Physical design | Turn RTL into gates, place and route them, and close timing and power | Late RTL fixes, design for test |
| Design for test (DFT) | Add structures that let manufactured chips be tested for defects | Built in during synthesis and physical design |
| Signoff and tape-out | Final checks, then the layout is sent to the manufacturer | Strictly after the checks pass |
| Fabrication | The foundry builds the wafers | Software and board work continue |
| Packaging and test | Wafers are cut into dies, dies are packaged and tested | Strictly after fabrication |
| Bring-up | First chips are powered up and checked; bugs are found | Software enablement |
| Software enablement | Compiler, drivers and libraries are made to work on real hardware | Starts well before silicon, using simulators, emulation and FPGA prototypes |
| Production | Volume manufacturing, test, binning and shipment | Continuing software and field support |

Some orderings are strict. The layout cannot go to the foundry until signoff passes, wafers cannot be packaged before they are made, and bring-up cannot start without chips. Tape-out is the point at which the final layout data is sent to the manufacturer to make the photomasks, and it is a one-way door. If the first silicon has a bug, the options are a software workaround or a new version of the layout with new masks. The new version is called a **spin**, and first silicon often needs one.

Durations are the least stable facts here, so only sourced ones are given. The Google paper that introduced the first TPU says the chip was "designed, verified, built, and deployed in datacenters in just 15 months", and the word "just" is theirs: it was an unusually fast, high-priority project (Jouppi et al., 2017). The SIA and BCG industry report (2021) says a complex system-on-chip for a phone "requires several years of effort by a large team of hundreds of engineers". Use "years from concept to volume" as the honest rule.

```figure
id: chip-lifecycle-timeline
kind: diagram
what: A horizontal Gantt-style chart with twelve rows (the stages in the table) and time running left to right with no numeric scale. Bars overlap heavily: architecture, RTL, verification, software enablement as long overlapping bars; physical design and DFT starting midway; a vertical line labelled "tape-out" after which only fabrication, packaging, bring-up and production run in sequence, with software enablement continuing under them.
teaches: Which stages overlap, that verification and software run almost the whole project, and that tape-out is a hard boundary in the sequence.
```

### Who does what

Chip projects are team efforts with specialised roles. The table lists the roles, what each does day to day, and where your background as an AI engineer already helps. Real teams combine and split these jobs in different ways, and the names vary between companies.

| Role | What they do | AI-engineer overlap |
|---|---|---|
| Architect and performance modeller | Decide what the chip contains and predict its performance with models before anything is built | Strong: workload analysis, profiling, roofline-style reasoning |
| RTL designer | Write the hardware description of the blocks | Weak at first: this is a new language and a new way of thinking |
| Verification engineer | Build testbenches and reference models, write assertions, find bugs before tape-out | Moderate: Python reference models, test-driven habits, numerics checks |
| Physical design engineer | Floorplan, place, route and close timing, power and area | Little: this is a new field, though optimisation thinking helps |
| DFT engineer | Add scan chains and self-test logic so manufactured chips can be tested | Little |
| Analog and mixed-signal designer | Design clocks (PLLs), high-speed links, converters and I/O circuits | Little: a deep specialty in its own right |
| Packaging and thermal engineer | Design the package and cooling, model heat and mechanical stress | Little |
| Firmware and driver engineer | Write the low-level software that controls the chip | Moderate: systems programming |
| Compiler and kernel engineer | Make models run fast on the hardware: code generation, kernels, libraries | Direct: this is the closest match to what many AI engineers do already |
| Product and test engineer | Bring up the part, build production test programs, analyse yield and failures | Moderate: data analysis |
| CAD and EDA engineer | Build and maintain the internal tools and flows the team uses | Moderate: software and automation |

**Transfers directly.** Workload analysis (which ops, which shapes, how much memory moves), performance modelling, writing and tuning kernels, numerics (what precision a model tolerates), and compilers. These decide what the hardware should be, which is why architecture and compiler roles are the natural first move.

**Is new.** Describing hardware as concurrent logic instead of sequential instructions. Timing: a signal has to travel through logic within a clock period. Physical limits: area, power and heat are costs you cannot ignore. And a different culture of testing, because a bug in silicon cannot be patched by shipping a new version the next day. Most of the later chapters exist to build these skills.

### The industry in a paragraph

For most of the industry's history a company designed and manufactured its own chips. A company that does so is an **integrated device manufacturer (IDM)**. A **fabless** company designs and sells chips but pays another company to manufacture them, and the company that manufactures wafers for others is a **foundry**. Wikipedia dates the first fabless company to 1969 and TSMC's founding in 1987 as the event that made foundries the cornerstone of the fabless model. A modern AI chip is usually designed by a fabless company or a cloud company's in-house team, manufactured by a foundry, and assembled and tested by a specialist.

The SIA and BCG report splits the industry's activities into chip design, wafer fabrication, assembly, packaging and test, electronic design automation (EDA), core IP and manufacturing equipment. **EDA** is the software used to design chips. **IP blocks** (or "IP cores") are reusable designs, such as a memory interface or a processor core, that a design team licenses instead of writing. The report credits EDA with about 3 % of industry R&D in 2019, EDA and core IP vendors together with about 4 % of the industry's value added, and calls state-of-the-art EDA tools "indispensable" for designing competitive chips. A foundry publishes a **process design kit (PDK)**, which is a set of files that models its manufacturing process for the design tools, including device models and the design rules a layout has to obey.

```figure
id: industry-structure-diagram
kind: diagram
what: A left-to-right flow of boxes. "Fabless company or in-house team (architecture, RTL, verification, physical design)" receives arrows from "EDA vendors (tools)", "IP vendors (blocks, interface PHYs)" and "Foundry (PDK, process)". An arrow labelled "layout data at tape-out" goes to "Foundry (wafer fabrication)", then "OSAT (assembly, packaging, test)", then "Board and system makers", then "Cloud or customer". A second small box "IDM" encloses design, fab and packaging together.
teaches: Who supplies what to whom, and what an IDM does in-house that a fabless company buys.
```

### Why custom silicon exists

A general-purpose processor spends silicon and energy on features that make it fast on many different programs: caches, out-of-order execution, speculation. A chip aimed at one kind of work can drop most of that and spend the savings on the operations that dominate the workload. The Google TPU is a published example. Its core is a matrix unit with 65,536 8-bit multiply-accumulate units (MACs) and 28 MiB of software-managed on-chip memory. The paper says it ran Google's production inference workloads about 15 to 30 times faster than its contemporary GPU or CPU, with 30 to 80 times higher TOPS per watt. Those results are for 2015-era hardware (an Nvidia K80 and an Intel Haswell server CPU) and for that particular workload, so read them as one dated data point and not as a general law.

The cost is flexibility and money. A custom chip has a large **non-recurring engineering (NRE)** cost, which is a one-time expense paid once however many chips are made. Per-unit costs, in contrast, are paid on every chip. The SIA and BCG report gives scale for NRE: development of a flagship smartphone SoC "could well exceed $1 billion", while derivatives of a prior design, or simpler chips in mature process nodes, "would cost just $20 million to $200 million". Custom silicon pays only if the NRE can be spread over enough units, or if the gain per unit is big enough to be worth it.

In 2013, according to the TPU paper, Google projected that a voice-search habit of 3 minutes per day per person would force its data centres to double their computing capacity if served by CPUs. That is the form the argument usually takes: not "a custom chip is faster", but "a custom chip is cheaper for this workload at our volume".

## Worked example: follow an op down the stack

Take one linear layer in bf16 (16-bit brain floating point, 2 bytes per value): `y = x @ W`, with W of shape 4096 × 4096 and a batch of 1 token, as in LLM decoding.

1. **Model and framework.** The operation is a matrix-vector product. Its work is 2 × 1 × 4096 × 4096 = **33.6 million floating-point operations**, counting each multiply-add as two. The weights occupy 4096 × 4096 × 2 bytes = **33.6 million bytes**.
2. **Compiler.** The compiler can fuse the bias and activation into the same kernel so the output is not written to memory and read back. TorchInductor, the default backend of `torch.compile`, generates Triton code for GPUs and C++ for CPUs (Ansel et al., 2024). The matrix multiply itself may instead go to a vendor library kernel.
3. **Runtime and driver.** The kernel is queued to the device, and the driver allocates and moves memory. On NVIDIA GPUs the kernel is expressed in PTX, a virtual instruction set that "is translated at install time to the target hardware instruction set" (NVIDIA PTX documentation). This virtual layer is one way software written for one GPU generation keeps working on the next.
4. **Microarchitecture.** The hardware has to bring all 33.6 MB of weights from memory, and it does about one useful operation per byte moved: 33.6 million operations over 33.6 million bytes (plus 16 kilobytes for x and y) gives an arithmetic intensity of **about 1 operation per byte**. At batch 128 the same weights serve 128 tokens: 2 × 128 × 4096 × 4096 = 4.29 billion operations over about 35.7 million bytes, **about 120 operations per byte**.
5. **What that tells the chip designer.** At batch 1 the op is limited by memory bandwidth, so a bigger matrix unit does nothing for it. At batch 128 the compute units matter much more. The same op wants different hardware depending on how it is used. This is the kind of reasoning that a later chapter makes exact with the roofline model.
6. **Below the architecture.** The design of the matrix unit becomes RTL, which becomes gates, a layout and a die. For scale, the TPU's peak is 65,536 MACs × 2 operations × 700 MHz = **91.75 TOPS**, which the paper rounds to 92 TOPS. The multiplication of the unit count by the clock is how every peak figure on a spec sheet is made.

Now the economics, with invented illustrative numbers. Suppose a custom accelerator has NRE of $100 million (inside the SIA range above) and saves $500 per unit against the best off-the-shelf alternative, counting purchase price and running cost. The break-even volume is 100,000,000 / 500 = **200,000 units**. At a saving of $100 per unit it is 1,000,000 units, and at $2,000 it is 50,000. If you sell only 10,000 units, the NRE alone adds $10,000 per unit, so a custom chip loses. This calculation ignores the time value of money and the risk of a failed tape-out, both of which push the break-even volume higher.

```figure
id: nre-breakeven-plot
kind: interactive
what: A plot with annual or lifetime unit volume on a log x axis (1,000 to 10,000,000) and total cost on a log y axis. Two lines: "off-the-shelf" (a straight line through the origin with slope equal to unit cost) and "custom chip" (a straight line starting at an NRE intercept of $100 million with a lower slope, the unit cost minus $500). They cross at 200,000 units. Sliders change NRE and the per-unit saving and the crossing point moves.
teaches: Fixed cost against variable cost: below the crossing volume the flexible part wins, above it the custom chip wins, and the crossing moves with NRE and saving.
```

## Vocabulary you will meet constantly

| Term | Meaning |
|---|---|
| ASIC | Application-specific integrated circuit: a chip designed for a particular job, as opposed to a programmable part |
| FPGA | Field-programmable gate array: a chip whose logic and wiring can be reconfigured after manufacture; used for prototyping and for low-volume products |
| SoC | System on chip: processors, memory controllers and interfaces integrated on one die |
| IP block | A reusable, pre-designed block that is licensed and integrated into a chip |
| PDK | Process design kit: the foundry's files that describe its manufacturing process to the design tools |
| Foundry, fabless, IDM | Manufacturer for others; designer without factories; company that does both |
| EDA | Electronic design automation: the software used to design, verify and lay out chips |
| Tape-out | Sending the final layout data to the manufacturer; the point of no return for that version |
| Node | The name of a manufacturing process generation, such as "7 nm". Since 1994 the number has not been a measurable feature size, and Wikipedia calls it "more of a marketing term", so compare nodes by density and published results, not by the name |
| SKU | Stock-keeping unit: a specific product variant, such as the same die sold with different numbers of cores enabled |
| Die | One rectangle of silicon cut from a wafer, carrying a complete circuit |
| Package | The housing that connects the die to a board and removes heat |
| Chiplet | A small die designed to be combined with others in one package |
| FLOPS, TOPS | Floating-point operations per second, and operations per second of any type (often integer). Tera means 10<sup>12</sup>. By the usual convention a multiply-accumulate counts as two operations |

One caution runs through the whole course. A figure such as "92 TOPS" is only meaningful with its precision attached (8-bit integer here), whether it is a peak or a sustained rate, and whether sparsity is assumed. Vendor numbers that leave this out are not comparable.

## How to use this course

The course has 61 chapters in seven parts. **Start here** is this chapter and a field guide to the documents you will read. **Electronics** (10 chapters) takes you from voltage and resistance to transistors and amplifiers. **Boards and microcontrollers** (6) puts a real chip on a real board. **Digital logic** (10) builds gates into registers, state machines and memories and ends with Verilog and an FPGA. **Computer architecture** (9) builds a CPU and then explains how real ones go faster. **Parallel and AI hardware** (11) turns to GPUs, workloads, the roofline model, systolic arrays and number formats. **From design to silicon** (13) follows a design through synthesis, layout, signoff, manufacturing and packaging.

Each chapter states its prerequisites and has the same shape: why it matters, what you will be able to do, the ideas, a worked example, common mistakes, questions you can answer to check yourself, and where to go next. Work the examples with a pencil and a calculator, and answer the questions before opening them. Where a chapter introduces a kind of drawing or document, it has a section on how to read it, because reading the documents of the field is part of the skill.

Reading and building belong together. A chapter on timing makes sense when you have watched a signal fail to arrive in time. Suggestions for things to build or buy are at the end of each chapter, and the course is arranged so that each part ends with something you can run outside the browser.

Where you start depends on your background. If you know electronics, skim the electronics part and start carefully at digital logic. If you know digital design but not AI workloads, go to the architecture part and then the AI part. If you know neither, take it in order.

## Common mistakes

- **Thinking the chip is the product.** The product is chip, package, board, software and system together. A chip with excellent peak specifications and weak software or integration is hard to use, and users judge the whole system.
- **Treating the layers as independent.** An architecture choice made without asking what the compiler can express, or without a power budget, is a guess.
- **Believing peak figures.** A peak is the clock times the number of units. It says nothing about whether the memory can feed them. Ask about sustained performance on a real workload, at which precision.
- **Believing node names.** "5 nm" is a generation label, not a measured length.
- **Assuming hardware can be patched like software.** After tape-out a bug costs a spin or a workaround. This is why verification gets so much attention.
- **Believing the TPU numbers apply to every chip and workload.** They are one design, one workload and one year.
- **Thinking an AI engineer must first become an analog designer.** The roles differ a lot. Start with the role your skills fit and learn outward.

## Check yourself

<details><summary>1. A chip's matrix unit has 16,384 MACs running at 1 GHz. What is its peak in TOPS, counting each MAC as two operations? What else do you need to know before believing the number?</summary>

Peak = 16,384 × 2 × 1 × 10<sup>9</sup> = 32.8 × 10<sup>12</sup>, about 32.8 TOPS. You also need the precision of the operations (for example 8-bit integer), whether it is peak or sustained, whether sparsity is counted, and whether the memory can feed the unit. The same unit usually gives lower figures at higher precision.
</details>

<details><summary>2. At batch size 1 the layer in the worked example has about 1 operation per byte. A chip offers 100 TOPS and 1 TB/s of memory bandwidth. Is this layer limited by compute or by memory, and what rate does it achieve?</summary>

At 1 operation per byte, 1 TB/s of bandwidth supplies only 1 × 10<sup>12</sup> operations per second, which is 1 TOPS. That is one hundredth of the 100 TOPS peak, so the layer is memory-bound. Making the compute units bigger would not change the result. Raising the batch size to 128 raises the intensity to about 120 operations per byte, which would need 120 × 10<sup>12</sup> operations per second of compute to use all the bandwidth, so then the chip's 100 TOPS would limit it (the layer would reach about 100 TOPS).
</details>

<details><summary>3. A team estimates NRE of $40 million and a saving of $80 per chip against buying standard parts. What volume breaks even, and what would make you distrust the answer?</summary>

Break-even = 40,000,000 / 80 = 500,000 units. Distrust it if the saving per unit is uncertain (it depends on prices and workload at deployment time), if the NRE leaves out software and bring-up, if a failed tape-out would add a spin, or if the volume depends on a single customer. The simple model also ignores the time value of money and the market window.
</details>

<details><summary>4. Which of these must happen strictly after another stage, and which can overlap: verification and RTL design; software enablement and fabrication; packaging and fabrication; tape-out and signoff?</summary>

Verification overlaps with RTL design (it starts with the first RTL and continues). Software enablement can overlap with fabrication, since it uses simulators, emulation and FPGA prototypes. Packaging must come after fabrication, because the wafers have to exist. Tape-out comes strictly after signoff, because the checks decide whether the layout is ready to be sent.
</details>

<details><summary>5. An advertisement says a new chip is "built on a 3 nm process, so its transistors are 3 nm". What is wrong with the reasoning?</summary>

The node name has not matched a measurable feature size since about 1994 and is described as a marketing term with no standardised relation to feature sizes. The name tells you roughly which generation of a given foundry's process was used. Density and measured results tell you much more.
</details>

<details><summary>6. You are an AI engineer who has written custom CUDA kernels. Which two roles in the table are the closest match, and what is the biggest thing you would have to learn for each?</summary>

The architect and performance modeller, and the compiler and kernel engineer. For the first you would learn how hardware design costs area and power, and how to build analytical models of designs that do not exist yet. For the second you would learn the target's instruction set and memory hierarchy as a compiler sees them, and how code generation and scheduling work.
</details>

## Go deeper

**Read the primary paper.** The TPU paper (Jouppi et al., ISCA 2017, linked under Sources) is short, readable at your current level, and has a die floorplan, a block diagram and a roofline plot. Read it now to see the vocabulary in use, then again after the roofline and systolic-array chapters. Note which claims are measurements, which are projections and which are design choices.

**Read the argument for specialisation.** "A New Golden Age for Computer Architecture" by John Hennessy and David Patterson (Communications of the ACM, 2019) argues for domain-specific architectures and open instruction sets.

**Look at the flow.** The Cornell ECE 5745 tutorial listed under Sources shows an actual RTL-to-layout flow with real tools and real files. You do not need to run it. Read it for the names of the files that pass between stages (netlist, constraints, parasitics, layout), which you will meet again in the chip design flow chapters.

**Books for later.** *Computer Architecture: A Quantitative Approach* by Hennessy and Patterson, *Computer Organization and Design* (RISC-V edition) by Patterson and Hennessy, and *CMOS VLSI Design* by Weste and Harris. The course covers the same ground at its own pace, so none is needed yet.

**Where this goes next.** The next chapter is a field guide to the diagrams and documents you will read throughout, so you can recognise each one when it first appears. After that, the electronics part starts from voltage and current.
