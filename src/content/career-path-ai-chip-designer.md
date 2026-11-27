---
title: "Your path: from AI engineer to AI chip designer"
summary: A map of the roles in AI chip design, how an ML engineer's skills transfer to each, a portfolio of projects that proves real skill, and a checked list of books, courses, papers, conferences and open projects.
level: advanced
minutes: 35
prerequisites: [big-picture, designing-an-ai-accelerator, tapeout-economics-open-silicon]
reviewed: 2026-11-27
sources:
  - Hennessy, Patterson and Kozyrakis, Computer Architecture, 7th edition (Elsevier, December 2025) | https://shop.elsevier.com/books/computer-architecture/hennessy/978-0-443-15406-5
  - Patterson and Hennessy, Computer Organization and Design RISC-V Edition, 2nd edition (Elsevier, 2020) | https://shop.elsevier.com/books/computer-organization-and-design-risc-v-edition/patterson/978-0-12-820331-6
  - Harris and Harris, Digital Design and Computer Architecture, RISC-V Edition (Elsevier, 2021) | https://shop.elsevier.com/books/digital-design-and-computer-architecture-risc-v-edition/harris/978-0-12-820064-3
  - Hwu, Kirk and El Hajj, Programming Massively Parallel Processors (Elsevier) | https://shop.elsevier.com/books/programming-massively-parallel-processors/hwu/978-0-323-91231-0
  - Sze, Chen, Yang and Emer, Efficient Processing of Deep Neural Networks (2020), free excerpt | https://eyeriss.mit.edu/2020_efficient_dnn_excerpt.pdf
  - Jouppi et al., In-Datacenter Performance Analysis of a Tensor Processing Unit (ISCA 2017, arXiv) | https://arxiv.org/abs/1704.04760
  - Williams, Waterman and Patterson, Roofline (Communications of the ACM, April 2009) | https://www.osti.gov/biblio/1407073
  - Parashar et al., Timeloop (ISPASS 2019) | https://accelergy.mit.edu/timeloop.pdf
  - Genc et al., Gemmini (DAC 2021, arXiv) | https://arxiv.org/abs/1911.09925
  - Dao et al., FlashAttention (arXiv 2022) | https://arxiv.org/abs/2205.14135
  - Keshav, How to read a paper (ACM SIGCOMM Computer Communication Review, 2007) | https://web.stanford.edu/class/ee384m/Handouts/HowtoReadPaper.pdf
  - MIT 6.5930/1 Hardware Architecture for Deep Learning, Spring 2026 | https://csg.csail.mit.edu/6.5930/
  - Stanford CS 217 Hardware Accelerators for Machine Learning, Winter 2026 | https://cs217.stanford.edu/
  - Zero to ASIC Course | https://www.zerotoasiccourse.com/
  - ISCA, International Symposium on Computer Architecture | https://iscaconf.org/
  - MICRO, International Symposium on Microarchitecture | https://www.microarch.org/
  - HPCA, International Symposium on High-Performance Computer Architecture | https://hpca-conf.org/
  - ASPLOS | https://www.asplos-conference.org/
  - ISSCC | https://www.isscc.org/
  - Hot Chips | https://hotchips.org/
  - DAC, Design Automation Conference | https://www.dac.com/
  - FOSSi Foundation | https://fossi-foundation.org/
---

## Why this matters

You started this course as someone who knew what a model does and nothing about the silicon that runs it. By now you have the pieces: the workload, the architecture, the flow from RTL to GDSII, the economics. What remains is to turn that into a job, and that needs a different kind of knowledge. You need to know which of several quite different jobs you want, what evidence will convince a hiring team that you can do it, and where to keep learning.

AI chip design is not one job. A team building an accelerator includes architects, RTL designers, verification engineers, physical designers, test engineers, analog designers, compiler and kernel engineers, firmware engineers, packaging engineers and performance analysts. An ML engineer's background is a strong start for some of these roles and a weak one for others. The honest move is to say which, and to say what has to be added.

This chapter is advice, and where it is a judgement and not a verifiable fact, it says so. The facts in it are checked: every book, paper, course, conference and open-source project named here was looked up on its own page or repository on **27 November 2026**, and the chapter says what was found. It contains no salary or hiring figures, because I did not open a source for any, and the section on the job landscape explains how to get your own.

## What you will be able to do

- Name the main roles in AI chip design and say what each person does day to day.
- Say which of your existing skills transfer to each role, and what you must add.
- Choose a learning path for a target role from the chapters of this course and the outside resources below.
- Build a portfolio of projects in a sensible order, each with evidence a reviewer can check.
- Read an architecture paper in a structured way and judge its claims.
- Use the final checklist to judge which parts of the course you have not yet mastered.

## Core ideas

### A map of the roles

The table is a synthesis of the roles in the earlier chapters, not a survey of job titles. Titles differ across companies, and a small team merges several of these roles into one person.

| Role | What the work is | What an ML engineer already has | What to add | Course chapters to study |
|---|---|---|---|---|
| Architect and performance modeller | Decide what the chip does and how fast; model workloads on candidate designs before any RTL exists | Workload knowledge, profiling, numerics | Computer architecture, memory systems, analytical models | Chapters on the roofline model, memory systems for AI, and designing an AI accelerator |
| RTL designer | Write the synthesizable hardware | Programming discipline | Hardware thinking, timing, Verilog or SystemVerilog | Chapters on Verilog and SystemVerilog, RTL design that synthesizes well |
| Verification engineer | Prove the design is right before tape-out | Testing mindset, Python, reference models | Simulation, coverage, assertions, formal methods | Chapters on simulation and testbenches, and on verification |
| Physical design engineer | Turn netlists into a layout that meets timing, power and area | Little | Timing, floorplanning, tool flows | Chapters on synthesis and standard cells, physical design, timing closure |
| DFT and test engineer | Make the chip testable and yield visible | Little | Scan, ATPG, yield models, test flows | Chapter on design for test, yield and binning |
| Analog and mixed-signal designer | PLLs, SerDes, references, ADCs, I/O | Little | Circuits, SPICE, layout | Chapters on analog basics and on analog and mixed-signal blocks |
| Compiler and kernel engineer | Make models run well on the chip | The closest match: PyTorch, kernels, graph optimisation | The hardware's memory model and instruction interface | Chapters on the software stack, GPUs, and AI workloads on hardware |
| Performance engineer | Measure and explain where time and energy go | Profiling and benchmarking | Counters, rooflines, microarchitecture | Chapters on measuring performance and the roofline model |
| Packaging and thermal engineer | Package, cool and power the chip | Little | Materials, thermal and mechanical design | Chapters on advanced packaging and on power and heat |
| Firmware and driver engineer | Bring up and drive the hardware | Systems programming | Registers, interrupts, DMA, bring-up | Chapters on virtual memory, interrupts and I/O, and on debugging and bring-up |

```figure
id: role-skill-map
kind: diagram
what: A matrix with ten rows (architect and performance modeller, RTL designer, verification engineer, physical design engineer, DFT and test engineer, analog and mixed-signal designer, compiler and kernel engineer, performance engineer, packaging and thermal engineer, firmware and driver engineer) and three columns (what an ML engineer already has, what to add, distance from an ML background). The last column is a shaded bar from short to long, with compiler and kernel, performance and architecture shortest and physical design, DFT, analog and packaging longest. A note states that the bars are the author's judgement.
teaches: Which roles are a short step from an ML background and which need the most new material, so the reader can choose a target.
```

Two patterns stand out, and they are my own judgement from the structure of the work. First, ML engineers come closest to the architect, compiler, kernel and performance roles, because those roles take a workload as input and reason about what it needs. Second, the circuit-level roles (physical design, DFT, analog, packaging) require the most new material, and they have the fewest ways to practise outside a company, with the exception of the open-source flows described in the previous chapter.

### Skill ladders

The course levels (foundation, intermediate, advanced, expert) work as a ladder. Here is what each rung looks like for a general hardware skill set, and for each target role the next rung is the one where the role's chapters begin.

| Level | You can | Evidence |
|---|---|---|
| Foundation | Read a schematic and a datasheet; reason about voltage, current and timing | You can find and explain the numbers on a datasheet |
| Intermediate | Write and simulate RTL, run it on an FPGA, explain pipelines and caches | A CPU running on a board |
| Advanced | Model an accelerator on a roofline, write synthesizable RTL with a self-checking testbench, take a design through a flow to timing closure | A design with reports you can explain |
| Expert | Make architecture trade-offs with numbers, defend them in review, and find faults in other people's designs | A write-up of a design, with measured results, that a stranger can follow |

### Learning paths by target role

These paths use this course's chapters, in order. Each starts from an AI engineer with no hardware background.

- **Architect or performance modeller:** the digital logic part, the computer architecture part (especially pipelining, caches and performance analysis), then the whole of the AI hardware part. Add a quantitative treatment of memory and a modelling tool such as Timeloop.
- **RTL or verification engineer:** the digital logic part to its end, the CPU build, then the chapters on RTL for synthesis and verification. Add cocotb and formal tools, and build a design you can verify exhaustively.
- **Physical design or DFT engineer:** the digital logic and CPU parts, then the whole silicon part, then run the open flow from the previous chapter until you can read every report it produces.
- **Compiler, kernel or performance engineer:** the computer architecture part, the GPU chapter, the AI hardware part up to the software stack, and then write kernels in a language such as Triton and measure them against a roofline.
- **Analog or mixed-signal designer:** the electronics part in full, the boards part, the analog and mixed-signal chapter, and then a circuits course with SPICE practice. This is the longest path from software.

### Portfolio projects, in order

A portfolio is evidence that you did the work, so each item should have a repository, a README with measured results, and something a reviewer can run. This is the order I recommend, and each project builds on the one before. The order is a judgement.

1. **A RISC-V CPU on an FPGA.** Build the CPU from the course, run a program on a board, and verify it with the official `riscv-tests` suite (the repository `riscv-software-src/riscv-tests` is active, with its last push on 24 November 2026). Evidence: the test results and a waveform of a failing case you fixed.
2. **A small systolic-array accelerator.** Build a small matrix engine in RTL with a cocotb testbench that checks it bit-exactly against a Python reference. Compare its utilisation and throughput with the numbers you predicted from a roofline. Evidence: a table of predicted and measured results, and an explanation of the gap.
3. **A design through an open ASIC flow.** Harden a design with LibreLane and read the timing, area, DRC and LVS reports. Evidence: a report showing what limited timing and what you changed.
4. **A shuttle submission.** Submit a small design to a shared-wafer program such as Tiny Tapeout or wafer.space (the previous chapter gives dated prices and tools). Evidence: the chip on your desk and a bring-up write-up, including what did not work.
5. **A quantisation or roofline study of a real model.** Pick an open model, measure its operations' arithmetic intensity on real hardware, place them on a roofline, and show the effect of changing precision or batch size. Evidence: the plot, the measurements and the conclusion. This is the project where your ML background is the advantage.
6. **A contribution to an open hardware project.** Fix a bug, add a test or improve the documentation in a project from the list below. Evidence: a merged pull request.

```figure
id: portfolio-ladder
kind: diagram
what: A six-step staircase from bottom to top. Step 1 RISC-V CPU on an FPGA (evidence: riscv-tests results). Step 2 small systolic array checked bit-exactly against a Python model (evidence: predicted versus measured table). Step 3 design through an open ASIC flow with LibreLane (evidence: timing, area, DRC and LVS reports). Step 4 shuttle submission (evidence: chip and bring-up write-up). Step 5 quantisation or roofline study of a real model (evidence: roofline plot and measurements). Step 6 merged contribution to an open hardware project (evidence: pull request). A side arrow marks step 5 as the one that uses an ML background most.
teaches: The order in which portfolio projects build on each other and the checkable evidence each one produces.
```

The project list is the strongest recommendation of this chapter. A reviewer cannot judge a certificate, but can read a repository.

### Open projects worth contributing to

Each of these was found on GitHub on 27 November 2026 as a public repository with a recent push. I record what its own description says.

| Project | What it is (from its description) | Last push |
|---|---|---|
| Chipyard (`ucb-bar/chipyard`) | "An Agile RISC-V SoC Design Framework with in-order cores, out-of-order cores, accelerators, and more" | 10 Nov 2026 |
| Gemmini (`ucb-bar/gemmini`) | "Berkeley's Spatial Array Generator"; the paper (Genc et al., DAC 2021) describes an open-source full-stack DNN accelerator generator | 23 Nov 2026 |
| Chisel (`chipsalliance/chisel`) | "A Modern Hardware Design Language" | 25 Nov 2026 |
| CVA6 (`openhwfoundation/cva6`) | A configurable 6-stage RISC-V core that can boot Linux in application-class configurations | 27 Nov 2026 |
| Ibex (`lowRISC/ibex`) | A small 32-bit RISC-V core with a focus on verification | 25 Nov 2026 |
| OpenTitan (`lowRISC/opentitan`) | An open-source silicon root of trust | 27 Nov 2026 |
| PULP (`pulp-platform/pulp`) | A microcontroller domain with an 8-core cluster | 26 Nov 2026 |
| Timeloop (`NVlabs/timeloop`) | Modelling, mapping and code generation for tensor-algebra workloads on accelerator architectures | 26 Jul 2026 |
| SCALE-Sim (`scalesim-project/SCALE-Sim`) | "Repository to host and maintain SCALE-Sim code", a simulator for systolic-array accelerators | 7 Nov 2026 |
| hls4ml (`fastmachinelearning/hls4ml`) | "Machine learning on FPGAs using HLS" | 27 Nov 2026 |
| FINN (`Xilinx/finn`) | A dataflow compiler for quantised neural-network inference on FPGAs | 27 Nov 2026 |
| CIRCT (`llvm/circt`) | "Circuit IR Compilers and Tools" | 27 Nov 2026 |
| cocotb (`cocotb/cocotb`) | "Python-based chip (RTL) verification" | 27 Nov 2026 |
| Yosys, OpenROAD, LibreLane, Verilator, KLayout | The open flow from the previous chapter | all within the last weeks |

Two cautions. The NVIDIA Deep Learning Accelerator repositories (`nvdla/hw`, `nvdla/sw`) are widely cited, but their last pushes were in March 2022 and January 2021. Read them as a reference design and do not expect a maintained project. The Accelergy energy-estimation repository, which pairs with Timeloop, had its last push in May 2025, so check its state before you depend on it. Neither of these is a judgement on quality, only on activity.

How to start contributing, which is my advice and not a rule: read the project's contribution guide, reproduce a bug before you try to fix it, begin with a test or a documentation fix to learn the review process, and ask in the project's own channel before you do anything large. The FOSSi Foundation describes itself as the custodian of the free and open source silicon movement, runs the ORConf conference (ORConf 2026, in Ghent, had taken place by the time I looked) and publishes a newsletter, and is a place to find the community.

### Resources

**Books.** All of these were confirmed on their publisher's pages.

- *Computer Architecture: A Quantitative Approach*, John L. Hennessy, David A. Patterson and Christos Kozyrakis, 7th edition (Elsevier lists it as published 2 December 2025). The standard graduate text.
- *Computer Organization and Design RISC-V Edition: The Hardware Software Interface*, David A. Patterson and John L. Hennessy, 2nd edition (December 2020). The entry-level companion, built on RISC-V.
- *Digital Design and Computer Architecture, RISC-V Edition*, Sarah Harris and David Harris (2021), which covers logic design and builds a RISC-V processor, with SystemVerilog and VHDL.
- *Programming Massively Parallel Processors*, Wen-mei Hwu, David Kirk and Izzat El Hajj. Elsevier lists the 4th edition from 2022 and points to a newer edition. Read the newest one you can get.
- *Efficient Processing of Deep Neural Networks*, Vivienne Sze, Yu-Hsin Chen, Tien-Ju Yang and Joel Emer (Morgan & Claypool, Synthesis Lectures on Computer Architecture, 2020). Its abstract says it covers a taxonomy of hardware approaches to DNN accelerators and the key metrics for comparing them. This is the closest book to the AI-hardware part of this course, and a free excerpt is on the authors' site.

**Courses.**

- MIT 6.5930/1, *Hardware Architecture for Deep Learning*, taught by Vivienne Sze and Joel Emer, had a Spring 2026 website with its prerequisites listed (a signal-processing or machine-learning course, and a computation-structures course).
- Stanford CS 217, *Hardware Accelerators for Machine Learning*, Winter 2026, taught by Thierry Tambe and Kunle Olukotun. Its page lists hands-on work in C++/SystemC, high-level synthesis and cloud FPGAs, and its schedule section was empty, with office hours directed to Canvas, so I cannot tell you what is public.
- Zero to ASIC Course, run by Matt Venn: a digital course using the SkyWater PDK and LibreLane, and an analog course using Xschem, ngspice and Magic, ending in a chip made through Tiny Tapeout. The site says 650 people have taken the course and 200 have submitted designs. It offers paid ticket options, so it is not free.

University course pages change each term, so check what is public when you look.

**Papers.** Each was confirmed as listed.

- Jouppi et al., *In-Datacenter Performance Analysis of a Tensor Processing Unit*, ISCA 2017 (arXiv 1704.04760).
- Williams, Waterman and Patterson, *Roofline: an insightful visual performance model for multicore architectures*, Communications of the ACM 52(4), April 2009.
- Parashar et al., *Timeloop: A Systematic Approach to DNN Accelerator Evaluation*, ISPASS 2019.
- Genc et al., *Gemmini: Enabling Systematic Deep-Learning Architecture Evaluation via Full-Stack Integration*, DAC 2021.
- Dao, Fu, Ermon, Rudra and Ré, *FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness* (arXiv, 2022), an example of an algorithm designed around the memory hierarchy.
- Sze, Chen, Yang and Emer, *Efficient Processing of Deep Neural Networks: A Tutorial and Survey* (arXiv 1703.09039, 2017).

**Conferences.** The facts below are what each conference's own site said on 27 November 2026.

| Conference | What it is | Latest and next |
|---|---|---|
| ISCA | The long-running computer architecture symposium (its archive starts at ISCA 1 in December 1973) | ISCA 53, Raleigh, June 2026; ISCA 54 in Atlanta, 2027 (no dates on the page) |
| MICRO | "The premier forum for presenting, discussing, and debating innovative microarchitecture ideas" | The site lists MICRO-59 for 31 October to 4 November 2026 in Athens |
| HPCA | A forum for computer architecture research | HPCA 2026 in Sydney; HPCA 2027 in Salt Lake City (no dates on the page) |
| ASPLOS | Multidisciplinary computer systems research | ASPLOS 2026 in Pittsburgh (March); ASPLOS 2027 in Heraklion, Crete, 11 to 15 April 2027 |
| ISSCC | The foremost forum for advances in solid-state circuits and systems-on-a-chip, sponsored by IEEE and SSCS | ISSCC 2027, San Francisco, 14 to 18 February 2027 |
| Hot Chips | A symposium on high-performance chips, with talks on CPUs, GPUs and AI accelerators | Hot Chips 2026 was 23 to 25 August (tutorials 23 August); its site offers slide and video access |
| DAC | The Design Automation Conference, sponsored by ACM and IEEE | DAC 2027, San Jose, 11 to 14 July 2027 |

For someone coming from AI engineering, a useful division, which is my judgement, is this. ISCA, MICRO, HPCA and ASPLOS are where accelerator architecture research appears. Hot Chips is where companies present chips that exist. ISSCC is where circuits and silicon results appear, and DAC is where tools and flows do.

### How to read an architecture paper

Keshav's three-pass method is a good base. It was written for papers in general, and it works for architecture papers. In the first pass, which takes about five to ten minutes, you read the title, abstract and introduction, the section headings and the conclusions, and glance at the references. You should then be able to answer five questions: the paper's category, its context, whether its assumptions look valid, its contributions and its clarity. In the second pass, which takes up to an hour, you read with care and look closely at the figures, and in the third you try to re-implement the paper mentally, making the same assumptions as the authors.

```figure
id: three-pass-reading
kind: diagram
what: Three stacked boxes for Keshav's three passes. Pass 1, five to ten minutes: title, abstract, introduction, headings, conclusions, glance at references, then answer the five Cs (category, context, correctness, contributions, clarity). Pass 2, up to an hour: read with care, study the figures, skip proofs, mark unread references. Pass 3: re-implement the paper mentally with the authors' assumptions. A side column lists the architecture-specific questions (workload and precision, process node and baseline, peak or achieved, complete energy, simulated or built).
teaches: A repeatable method for reading an architecture paper, with the chip-specific questions to ask in each pass.
```

The following additions are my own, for papers that propose or report a chip. They are the questions the first chapters of this course taught you to ask.

- **Which workload, at which precision?** A figure in operations per second means little without the data type and the model.
- **Which process node, and what is the baseline?** A comparison across process nodes is not a comparison of designs. Check that the baseline is a fair one and not a straw man.
- **Peak or achieved?** Look for measured utilisation and for where the time goes. The roofline gives you the check.
- **Is the energy figure complete?** Does it include the memory and the data movement, or only the arithmetic?
- **Is it simulated or built?** A simulated design has no silicon risk. A built one has measurements.
- **What is not said?** Look for what the authors leave out: the workloads they did not run, the baselines they did not include, and the costs they did not count.

### The job landscape, and what I can honestly say

I opened no source for salary or job-market figures, so I give none. Any such number you see should come with a source and a date, and it should be for a role, a country and a company type that match yours.

What I can say without a source is a set of judgements:

- Hardware teams hire for depth in a role, and the entry points differ by role. Roles close to software (compiler, kernel, performance, firmware, modelling) are easier to move into from an AI background than circuit-level roles.
- Hardware development cycles are long, and mistakes are expensive after tape-out. A team therefore values evidence that you check your own work: a verified design, a reproduced bug, a measured result.
- The industry uses commercial EDA tools for production work, and you will probably not have access to them as an individual. The open flows teach the same concepts, and the previous chapter says where they fall short.
- Job titles, team structures and requirements vary widely across companies, so read job descriptions directly.

A method that works: collect twenty postings for a role you want from companies that make chips, write the required skills in a table, and count how often each appears. That gives you a ranked list of what to learn, current as of the day you do it, and it costs an afternoon.

### Interview preparation by role

This is general advice, not a survey of any company's process. Expect, for each role, work like the following, and practise it out loud.

- **Architect or modeller:** size an accelerator for a workload with a roofline and justify the choice of memory bandwidth and on-chip memory. Explain a trade-off with numbers.
- **RTL designer:** write a FIFO, a counter or a small FSM in Verilog from a description, and say what hardware it makes.
- **Verification engineer:** write a testbench and a checker for a block, and explain what you would test and how you would know you were done.
- **Physical design or timing engineer:** compute setup and hold slack from a path description, and say what you would change to fix a violation.
- **Compiler or kernel engineer:** write or tune a matrix-multiply kernel, and explain tiling, memory reuse and occupancy.
- **Any role:** walk through a project in your portfolio, including what went wrong. Reviewers press on the parts you did not do yourself, so know every line.

## Worked example: choosing a path

Take an ML engineer who writes training and serving code, has used PyTorch profiler traces, and has finished this course.

1. **Role options.** The closest match is performance and kernel work, then architecture and modelling. The circuit-level roles are a larger step.
2. **Choose a target.** Say the engineer picks performance modelling for an inference accelerator.
3. **Fill the gaps.** From the role table: the memory-system and roofline chapters, the design chapter on accelerators, Timeloop for modelling, and the Sze book for the dataflow vocabulary.
4. **Portfolio.** Project 5 first (the roofline and quantisation study of a real model), because it uses existing strengths, then project 2 (a small systolic array checked against a Python model), then project 3 (the open flow), because the area and timing results from real silicon flows make the model credible.
5. **Evidence to show.** A repository for each project, a README with a table of predicted against measured numbers, and an explanation of the largest gap.
6. **Reading.** One paper a week, read in three passes, with notes on the questions above, concentrating on papers from ISCA, MICRO and Hot Chips.

The engineer ends with artefacts that show modelling skill, hardware understanding and the habit of checking predictions against measurements. That is the combination the performance-modelling role asks for.

## Common mistakes

- **Collecting certificates and courses instead of projects.** A reviewer can read a repository. Finish projects.
- **Skipping verification.** A design with no self-checking testbench is not a portfolio item.
- **Reporting peak numbers.** Report measured utilisation and explain the gap with the prediction.
- **Treating all roles as one.** The skills, tools and interviews differ. Choose a target and build toward it.
- **Relying on old resources.** Check the date, the activity of a repository, and whether a program still runs. Several once-prominent open-hardware programs have stopped or changed.
- **Waiting until you are ready.** The first project does not need to be good. The fourth will be better because you did the first three.
- **Ignoring the community.** Open projects, conferences and workshops are where people learn who you are.
- **Citing a number with no source.** This applies to salary data, market-size claims and benchmark results, and to the claims you make in an interview.

## Check yourself

<details><summary>1. Why are the compiler, kernel and performance roles easier to enter from ML than physical design is? Give two reasons and one counter-argument.</summary>

The compiler, kernel and performance roles take a workload as input and reason about what it needs, which is what an ML engineer already does, and they use skills the engineer has (programming, profiling, numerics). Physical design needs timing, floorplanning and tool-flow knowledge that the ML background does not give, and it is harder to practise without access to commercial tools. A counter-argument: the open flows (LibreLane, OpenROAD, KLayout) allow practice of physical design on small designs, so it is possible, just longer. This is a judgement, not a measured fact.
</details>

<details><summary>2. Your first-pass read of an architecture paper shows a claim of "10x the performance of a GPU". List four questions you check before believing it.</summary>

At what precision and on which workload? Which GPU, on which process node, and is the baseline fairly tuned? Is the figure peak or achieved, and what was the utilisation? Is it simulated or measured on silicon, and does the energy figure include memory and data movement? Keshav's second pass adds looking carefully at the figures, including whether the axes are labelled and the results have error bars.
</details>

<details><summary>3. You have six months and one evening a week. Which three portfolio projects from the list would you choose for a compiler-and-kernel target, and why those?</summary>

Project 5 (the quantisation and roofline study) is the strongest, because it is close to the target role and uses existing skills. Project 2 (the systolic array checked against a Python model) gives hardware understanding of what the kernels run on. Project 1 (a RISC-V CPU on an FPGA) or project 3 (an open ASIC flow) comes third, depending on whether you want instruction-level or physical understanding. Projects 4 and 6 are valuable but are not essential for this role. The answer is a judgement, and any ordering that you can justify is acceptable.
</details>

<details><summary>4. A friend says "the NVDLA repositories are the best open accelerator project to contribute to". What did you find when you checked, and what do you recommend?</summary>

The `nvdla/hw` repository's last push was in March 2022 and `nvdla/sw` in January 2021. They remain a widely cited reference design but are not actively maintained. For contribution, choose a project with recent activity, such as Gemmini (last push 23 November 2026) or Chipyard (10 November 2026), and read the project's contribution guide first. Activity is not quality, so NVDLA can still be useful reading.
</details>

<details><summary>5. Using Keshav's method, how much time do the first and second pass take, and what do you decide at the end of the first pass?</summary>

The first pass takes about five to ten minutes and the second up to an hour. After the first pass you can answer the five Cs: category, context, correctness, contributions and clarity. With that you decide whether to read further: the paper may not interest you, may be outside what you know, or may make assumptions that look invalid.
</details>

<details><summary>6. You plan to publish a measured result from a Tiny Tapeout chip as a portfolio item. List what the write-up should contain so a stranger could check it.</summary>

The design repository and the commit used for submission; the shuttle and process; the tool versions and the hardening reports (timing, area, DRC and LVS); the test setup, with the board and firmware; the measured results next to the simulated ones; and an account of anything that failed and the diagnosis. A reviewer should be able to reproduce the simulation and see the evidence for each claim.
</details>

## Go deeper

**A final checklist.** You have learned the material of this course when you can do each of these without looking anything up:

- Explain what happens to a PyTorch matrix multiply from the framework down to the transistor, naming each layer and what it decides.
- Read a schematic, a datasheet, a timing diagram, a waveform, a floorplan and a roofline plot, and say what each shows.
- Write synthesizable RTL for a counter, a FIFO and a small processing element, with a self-checking testbench.
- Compute setup and hold slack, and say how a violation is fixed.
- Size a small accelerator for a workload with a roofline, an energy model and a memory budget, with every number computed.
- Describe the flow from RTL to GDSII, and name an open tool for each step.
- Read a shuttle price list, compute the cost of a small design, and plan a tape-out.
- Read an architecture paper and list what it does not say.
- Explain what the analog blocks in a digital chip do and why they limit it.

If one of these is shaky, go back to the chapter, then build something that uses it.

**What to do this week.**

1. Pick a target role from the table and write down why.
2. Choose the first portfolio project and write its acceptance test before you write any code.
3. Subscribe to one conference's announcements and read one paper from its latest proceedings, in three passes.
4. Open the repository of one project from the list and read its contribution guide.

**Where this goes next.** There is no next chapter. The rest is the work: building things, checking them against measurements, and reading what others have built.
