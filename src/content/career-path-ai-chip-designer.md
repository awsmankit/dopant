---
title: "Your path: from AI engineer to AI chip designer"
summary: The roles on a chip team and what each hands on, the three that an AI engineer can enter first, the projects that prove each one, and the open tools, communities and papers to keep learning with.
level: advanced
minutes: 20
format: lessons
prerequisites: [big-picture, designing-an-ai-accelerator, tapeout-economics-open-silicon]
needs:
  - the roofline, arithmetic intensity and the ridge point | roofline-bottleneck-analysis
  - a testbench that checks a design against a reference model | simulation-testbenches-waveforms
  - the stack from PyTorch down to kernels | ai-compilers-and-software-stack
  - the flow from RTL to GDSII, and tape-out | chip-design-flow-overview
  - shared-wafer shuttles such as Tiny Tapeout | tapeout-economics-open-silicon
reviewed: 2026-11-30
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
  - FOSSi Foundation (checked 30 November 2026) | https://fossi-foundation.org/
  - Post-silicon validation (Wikipedia, for the definition) | https://en.wikipedia.org/wiki/Post-silicon_validation
  - Tiny Tapeout, FAQ (checked 30 November 2026) | https://tinytapeout.com/faq/
  - Tiny Tapeout, shuttle runs (checked 30 November 2026) | https://tinytapeout.com/runs/
  - cocotb documentation | https://docs.cocotb.org/en/stable/
  - gem5 simulator | https://www.gem5.org/
  - KLayout | https://www.klayout.de/
  - MLIR | https://mlir.llvm.org/
  - IREE | https://iree.dev/
  - Apache TVM | https://tvm.apache.org/
  - Triton language and compiler (repository; activity read from the GitHub API on 30 November 2026, as for every repository named in this chapter) | https://github.com/triton-lang/triton
  - riscv-tests, the official RISC-V test suite | https://github.com/riscv-software-src/riscv-tests
---

## Why this matters

You now know every layer, from a battery to tape-out. A real chip is built by a team of specialists, and your AI work already overlaps some of their jobs. This chapter helps you pick a first role, prove you can do it, and keep learning in public.

## What you will be able to do

- Say what each role on a chip team does and hands on.
- Pick a first role that suits an AI engineer, and say why.
- Choose a project, tools and reading that prove it.

## Eight jobs build one chip

Architects decide what the chip is. **RTL** (register-transfer level) designers write it, verification engineers try to break it, physical designers lay it out, and **DFT** (design for test) engineers make it testable. After tape-out, validation engineers test the first chips. Compiler and firmware engineers make it usable.

```figure
id: chip-team-map
kind: interactive
what: A map of eight role boxes. Hardware on the left, time running down - architecture and performance modelling; RTL design beside design verification; physical design beside DFT; a red dashed tape-out line; silicon validation. Software on the right for the whole project - ML compiler and kernels, firmware and drivers. Three boxes carry a star as first doors for AI engineers. Clicking a role draws blue arrows for what it takes in and orange arrows for what it hands on, and a panel lists its day-to-day work, inputs, outputs and the course chapters that prepare for it.
teaches: A chip team is a chain of hand-offs, each role works from another's output, and three roles start from work an AI engineer already does.
```

<details class="more"><summary>More detail: the other roles, and why titles vary</summary>

Real teams also have:

- **Analog and mixed-signal designers:** clock generators (PLLs), high-speed links (SerDes), converters and I/O, drawn transistor by transistor and simulated in SPICE. Chapters: analog basics; analog and mixed-signal blocks.
- **Packaging and thermal engineers:** the package, power delivery into it, and cooling. Chapters: advanced packaging and chiplets; power and heat.
- **CAD and flow engineers:** build and maintain the team's EDA (electronic design automation) tool flows and scripts. Chapter: the chip design flow.
- **Product and test engineers:** production test programs, yield analysis, binning. Chapter: design for test, yield and binning.
- **Performance engineers:** measure shipped chips and explain where time and energy go. Chapters: measuring performance; the roofline model.

The map is a synthesis of the earlier chapters, not a survey of job titles. Titles differ between companies, and a small team merges several of these roles into one person. Silicon validation (also called post-silicon validation) runs after the first chips come back and before release; it tests at full speed on real boards, with much less visibility into the chip than a simulation gives.

</details>

## Three doors open first

Performance modelling, ML compilers and design verification start from what you already do: study a workload, turn a model into fast code, or test against a reference model. Physical design is a fine later move, but almost every step is new.

```figure
id: first-role-path
kind: interactive
what: Four doors across the top - performance modelling, ML compiler and kernels, design verification (first doors) and physical design (a later door, dashed). Below, a path runs from "You - AI engineer" down a line of stepping stones to the chosen role. Green stones with a tick are skills an AI engineer usually has; orange numbered stones are skills to add, each labelled with the course chapter or outside tool that teaches it. Read-outs count the steps already known and to add (3 of 9, 3 of 9, 3 of 8, 1 of 8). Clicking a stone explains it and links the chapter.
teaches: The three first doors begin a third of the way along and the rest is chapters already read, while physical design starts almost from zero.
```

<details class="more"><summary>More detail: why these three, job adverts, and interviews</summary>

**Why these three.** This is the course's judgement, from the structure of the work. Each takes a workload, a model or a test as its input, and most of its output is code you can write and run at home. The circuit-level roles (physical design, DFT, analog, packaging) need the most new material and have the fewest ways to practise outside a company, apart from the open flows in the previous chapter. Firmware is also close to software, but needs registers, interrupts and bring-up.

**The job market.** This chapter quotes no salary or hiring figures, because none could be sourced. Any you see should come with a source and a date, for your role, country and kind of company. A method that works: collect twenty adverts for your target role from companies that make chips, list the required skills in a table, and count how often each appears. That ranks what to learn, as of the day you do it.

**Interviews, by role** (general advice, not any company's process):

- **Performance modelling:** size an accelerator for a workload with a roofline, and justify the memory bandwidth and on-chip memory with numbers.
- **ML compiler:** write or tune a matrix-multiply kernel, and explain tiling, memory reuse and occupancy.
- **Verification:** write a testbench and a checker for a block, and say how you would know you were done.
- **RTL:** write a FIFO, a counter or a small state machine in Verilog, and say what hardware it makes.
- **Physical design:** compute setup and hold slack from a path description, and say how to fix a violation.
- **Any role:** walk through a portfolio project, including what went wrong. Know every line.

</details>

## Prove it with a project

A reviewer cannot judge a certificate, but can read a repository. Pick one or two projects that prove your target role, put a prediction next to every measurement, and explain the gap.

```figure
id: portfolio-picker
kind: interactive
what: A grid of eight portfolio projects (roofline study of a real model, a fast kernel measured, a systolic array with bit-exact tests, an FPGA accelerator on a board, a RISC-V CPU passing riscv-tests, a design through an open ASIC flow, a Tiny Tapeout chip, a merged pull request) against five target roles (performance modelling, ML compiler, verification, RTL design, physical design). Full dots mark strong evidence and rings some. Clicking a role column re-sorts the projects for it; clicking a project shows what to build, what to show a reviewer and the chapters to start from.
teaches: Different projects prove different roles, so choose by target, and every project needs evidence a stranger can check.
```

<details class="more"><summary>More detail: what a write-up contains, a worked path, and Tiny Tapeout</summary>

**Every project's repository** should have a README with measured results, a script anyone can run, the prediction beside the measurement, and an account of what went wrong and how you found it. A design with no self-checking testbench is not a portfolio item. For the CPU, the official `riscv-tests` suite is active (last push 29 November 2026).

**A worked path.** An ML engineer who has used PyTorch profiler traces picks performance modelling for an inference accelerator. First the roofline study, because it uses existing strengths; then the systolic array checked against a Python model; then the open ASIC flow, because real area and timing make the model credible. The evidence: a README per project with predicted against measured numbers and the largest gap explained.

**Tiny Tapeout** puts many small designs, each in a **tile**, on one shared chip; a GitHub action runs the open flow. Its FAQ (read 30 November 2026) says you get one chip, on a breakout board with a demo board, and that manufacturing takes 6 to 9 months. The runs page listed shuttles open for submission on SKY130 and GF180MCU, with runs planned through 2027. Prices and dates are in the tape-out chapter; check the live page.

**A skills ladder** that matches the course levels:

| Level | You can | Evidence |
|---|---|---|
| Foundation | Read a schematic and a datasheet; reason about voltage, current and timing | You explain the numbers on a datasheet |
| Intermediate | Write and simulate RTL, run it on an FPGA, explain pipelines and caches | A CPU running on a board |
| Advanced | Model an accelerator on a roofline, write RTL with a self-checking testbench, take a design to timing closure | A design with reports you can explain |
| Expert | Make trade-offs with numbers, defend them in review, find faults in others' designs | A write-up a stranger can follow |

</details>

## Practise with open tools, in public

Every stage of a chip project has a free, active, open tool, and a community around it. A merged fix or test in one of them is evidence reviewers trust, because strangers already reviewed it.

```figure
id: open-tools-map
kind: interactive
what: A top-to-bottom flow of seven stages (model the chip, compile models, write RTL, simulate and verify, synthesise, place route and check, make a chip), each with chips for open tools - Timeloop, SCALE-Sim, gem5; Triton, TVM, IREE, MLIR; Chisel, Chipyard, Gemmini; Icarus Verilog, Verilator, cocotb, SymbiYosys; Yosys; OpenROAD, LibreLane, KLayout; Tiny Tapeout. A green row lists communities - FOSSi Foundation, Tiny Tapeout Discord, project issue trackers. Clicking a chip shows what the tool is, which role uses it, its repository and its last push as checked on 30 November 2026.
teaches: Every role can be practised at home on active open tools, and each has a community to learn from.
```

<details class="more"><summary>More detail: how to contribute, and projects to read with care</summary>

**Starting** (advice, not a rule): read the contribution guide, reproduce a bug before fixing it, begin with a test or a documentation fix to learn the review process, and ask in the project's own channel before anything large.

**More active projects** (each had a push in the last week on 30 November 2026): CVA6, a configurable 6-stage RISC-V core; Ibex, a small 32-bit RISC-V core with a focus on verification; OpenTitan, an open silicon root of trust; PULP, a RISC-V platform; CIRCT, circuit compiler tools on MLIR; hls4ml and FINN, which put neural networks on FPGAs; nextpnr, FPGA place and route.

**Read with care.** The NVIDIA Deep Learning Accelerator repositories (`nvdla/hw`, `nvdla/sw`) are widely cited, but their last pushes were in March 2022 and January 2021: read them as a reference design, not a maintained project. Accelergy, the energy estimator that pairs with Timeloop, last had a push in May 2025, and Timeloop in July 2026. Activity is not quality, only a sign of whether anyone will review your change.

**The FOSSi Foundation** calls itself "the custodian of the Free and Open Source Silicon movement". It runs ORConf (2026 was in Ghent) and publishes El Correo Libre, a monthly newsletter.

</details>

## Read papers like a reviewer

Chip papers lead with bold numbers. Read them in three passes, as Keshav suggests, and ask six questions before you repeat a headline.

```figure
id: three-pass-reading
kind: interactive
what: Three chevrons for Keshav's passes (pass 1 five to ten minutes, pass 2 up to an hour, pass 3 one to five hours) above a card with a made-up claim, "10× faster than a GPU", stamped with how many questions are still open. Six question tiles below - which workload and precision; which GPU and process node; peak or achieved; does the energy count memory; simulated or built; what is not said. Clicking a pass explains it; clicking a question ticks it and explains what it can expose, until the stamp reads checked.
teaches: A paper's headline number is a claim whose meaning depends on its workload, baseline, measurement and costs, and a three-pass read finds them.
```

<details class="more"><summary>More detail: Keshav's passes, papers to start with, and where they appear</summary>

**Keshav's method** (2007). Pass 1, about five to ten minutes: title, abstract and introduction, headings, conclusions, a glance at the references. Then answer the five Cs: category, context, correctness, contributions, clarity, and decide whether to read on. Pass 2, up to an hour: read with care, skip proofs, study the figures (are axes labelled, are there error bars?). Pass 3: re-implement the paper in your head with the authors' assumptions; about four or five hours for a beginner and about an hour for an experienced reader.

**Papers to start with:** Jouppi et al., the TPU (ISCA 2017); Williams, Waterman and Patterson, Roofline (CACM 2009); Parashar et al., Timeloop (ISPASS 2019); Genc et al., Gemmini (DAC 2021); Dao et al., FlashAttention (2022), an algorithm designed around the memory hierarchy; Sze et al., Efficient Processing of Deep Neural Networks (arXiv 1703.09039, 2017).

**Where they appear** (each conference's own site, read 27 November 2026):

| Conference | What appears there | Next |
|---|---|---|
| ISCA, MICRO, HPCA | Computer architecture research, including accelerators | ISCA 54, Atlanta, 2027; HPCA 2027, Salt Lake City |
| ASPLOS | Where architecture, languages and operating systems meet | Heraklion, Crete, 11 to 15 April 2027 |
| Hot Chips | Companies presenting chips that exist | Slides and videos on its site |
| ISSCC | Circuits and measured silicon | San Francisco, 14 to 18 February 2027 |
| DAC | Design tools and flows | San Jose, 11 to 14 July 2027 |

</details>

## Common mistakes

- **Collecting certificates instead of finishing projects.** A reviewer reads repositories.
- **Showing a design with no self-checking testbench.**
- **Reporting peak numbers.** Put the measurement next to the prediction and explain the gap.
- **Aiming at every role at once.** Pick one door and build toward it.
- **Trusting old lists.** Check a tool's last activity and a program's dates before you plan around them.
- **Repeating a number with no source,** whether a paper's headline, a benchmark or a claim about the job market.

## Check yourself

<details><summary>1. What does a design verification engineer take in, and what do they hand on?</summary>

They take in the spec to check against, from the architects, and the RTL to test, from the RTL designers. They hand bug reports back to the RTL designers, and in the end a coverage report: the evidence that the design is ready for tape-out.
</details>

<details><summary>2. Why is performance modelling a first door for an AI engineer while physical design is a later one?</summary>

Performance modelling starts from the workload, profiling and Python an AI engineer already has (3 of its 9 steps), and the rest is chapters you have read, such as the roofline and accelerator sizing. Physical design shares only scripting (1 of 8 steps): timing, synthesis, place and route and signoff are all new, and the work lives in flow reports rather than code you already write. That is a judgement, not a law: the open flows let you practise physical design too.
</details>

<details><summary>3. You target ML compilers. Which project proves it most strongly, and what would you show a reviewer?</summary>

A fast kernel, measured: a matrix-multiply or attention kernel in Triton, tuned, with a benchmark script anyone can run and a table of speed against problem size with the roofline limit and the library version beside it. A roofline study of a real model is a good second project.
</details>

<details><summary>4. A paper says its accelerator is "10× faster than a GPU". Name four questions you ask before repeating it.</summary>

Which workload, at which precision? Which GPU, on which process node, and was it tuned fairly? Peak or achieved, and what was the utilisation? Was it simulated or built, and does the energy figure include memory and data movement? Also: what is not said, such as workloads not run or costs not counted.
</details>

<details><summary>Challenge (uses More detail): 5. A friend says the NVDLA repositories are the best open accelerator project to contribute to. What do you reply?</summary>

Their last pushes were in March 2022 (`nvdla/hw`) and January 2021 (`nvdla/sw`), so nobody is likely to review a change. They are still worth reading as a reference design. To contribute, pick an active project close to your role, such as Gemmini, cocotb or Triton, and read its contribution guide first.
</details>

<details><summary>Challenge (uses More detail): 6. You publish a Tiny Tapeout chip as a portfolio item. What should the write-up contain so a stranger can check it?</summary>

The repository and the commit you submitted; the shuttle and process; the flow's reports (timing, area, design-rule and layout-versus-schematic checks); the board and firmware used for bring-up; measured results beside the simulated ones; and an account of anything that failed and how you diagnosed it. Expect the chip 6 to 9 months after the shuttle closes, per the FAQ.
</details>

## Go deeper

**This week:** pick a door and write down why; choose one project and write its acceptance test first; read one paper in three passes; open one tool's contribution guide.

**Books:** Hennessy, Patterson and Kozyrakis, *Computer Architecture* (7th edition, 2025), and Sze, Chen, Yang and Emer, *Efficient Processing of Deep Neural Networks* (2020).

There is no next chapter. The rest is the work: build things, check them against measurements, and read what others have built.

<details class="more"><summary>More detail: more books, courses, and a final checklist</summary>

**Books.** *Computer Organization and Design RISC-V Edition* (Patterson and Hennessy, 2nd edition, 2020), the entry-level companion. *Digital Design and Computer Architecture, RISC-V Edition* (Harris and Harris, 2021), logic design up to a RISC-V processor. *Programming Massively Parallel Processors* (Hwu, Kirk and El Hajj); Elsevier lists a 4th edition from 2022 and points to a newer one. The Sze book's abstract says it covers a taxonomy of DNN accelerators and the metrics for comparing them; a free excerpt is on the authors' site.

**Courses** (pages change each term). MIT 6.5930/1, Hardware Architecture for Deep Learning (Sze and Emer; Spring 2026 site). Stanford CS 217, Hardware Accelerators for Machine Learning (Tambe and Olukotun; Winter 2026), with C++/SystemC, high-level synthesis and cloud FPGAs. The Zero to ASIC Course (Matt Venn), digital and analog, ending in a chip through Tiny Tapeout; it is paid.

**Final checklist.** You have learned this course when, without looking anything up, you can:

- follow a PyTorch matrix multiply from the framework down to the transistor, naming what each layer decides;
- read a schematic, a datasheet, a timing diagram, a waveform, a floorplan and a roofline plot;
- write synthesizable RTL for a counter, a FIFO and a small processing element, with a self-checking testbench;
- compute setup and hold slack, and say how a violation is fixed;
- size a small accelerator with a roofline, an energy model and a memory budget;
- describe the flow from RTL to GDSII and name an open tool for each step;
- read a shuttle price list and plan a first tape-out;
- read an architecture paper and list what it does not say;
- explain what the analog blocks in a digital chip do and why they limit it.

If one is shaky, go back to its chapter, then build something that uses it.

</details>
