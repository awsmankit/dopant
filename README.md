# Dopant

**Learn hardware by moving it.** A free, hands-on course that starts with a battery, climbs through
circuits, microcontrollers, logic, CPUs and AI accelerators, and ends with how a chip is designed,
made and taped out. Written for software and AI engineers, and for anyone who wants to learn
hardware from zero.

**Live site: <https://awsmankit.github.io/dopant/>**

[![Dopant home page: a 3D chip package you can pull apart](docs/images/home.jpg)](https://awsmankit.github.io/dopant/)

- **74 chapters in 8 parts**, each a handful of short lessons with a live drawing you drag, click
  or pull apart (about 490 drawings in all).
- **Beginner friendly:** every chapter says what to know first, new words are explained where they
  first appear (about 470 glossary terms, shown on hover), and each part ends with a project.
- **Every number is sourced** to a datasheet, a paper or a specification, or is marked as an
  illustrative assumption on its drawing.
- **Runs in the browser.** Progress is saved in your browser; there is no account.

## What you can do in it

| | |
|---|---|
| [![Chapter 1: a breadboard with a battery, switch, resistor and multimeter](docs/images/bench.jpg)](https://awsmankit.github.io/dopant/#/chapter/voltage-current-resistance) | **Build a circuit.** Chapter 2 is a simulated bench: close a switch, change a resistor and read the current on a multimeter. The numbers come from a real circuit solver. |
| [![A pipeline chart where you reorder instructions and switch forwarding on and off](docs/images/chapter.jpg)](https://awsmankit.github.io/dopant/#/chapter/pipelining-hazards) | **Play with the idea.** Each lesson has one drawing built around its point: reorder instructions and watch the stalls appear, drag a gate length, resize a matrix. |
| [![Four development boards in 3D: Uno, ESP32, Pico and Raspberry Pi 5](docs/images/boards-3d.jpg)](https://awsmankit.github.io/dopant/#/chapter/choosing-a-board) | **Look at real hardware.** Orbit and click 3D models of the Arduino Uno, ESP32, Pico and Raspberry Pi, built at real size from the makers' own drawings. |
| [![A 2.5D AI chip package pulled apart: lid, HBM stacks, processor, interposer, substrate](docs/images/package-3d.jpg)](https://awsmankit.github.io/dopant/#/chapter/advanced-packaging-chiplets) | **Pull a chip apart.** Packages, transistors, metal layers and floorplans are 3D scenes with realistic materials. |
| [![The TPU roofline: drag the memory slope and see which networks are limited by memory](docs/images/roofline.jpg)](https://awsmankit.github.io/dopant/#/chapter/roofline-bottleneck-analysis) | **Reason like a chip architect.** Place workloads on a roofline, size a systolic array, estimate an accelerator's speed and power. |

## The course

[![The roadmap: a stack of eight parts and a pace planner](docs/images/roadmap.jpg)](https://awsmankit.github.io/dopant/#/roadmap)

| # | Part | Chapters | You can then |
|---|---|---|---|
| 1 | Start here | 1 | Explain, one layer at a time, how the push of a battery ends up running an AI model. |
| 2 | Electronics | 13 | Read a simple schematic, choose a resistor for an LED, and measure voltage and current. |
| 3 | Boards and microcontrollers | 8 | Program an Arduino, read sensors, talk over UART, I²C and SPI, and debug a board. |
| 4 | Build real things | 9 | Choose a board, power it safely, drive motors, tune a control loop and run a small model on a device. |
| 5 | Digital logic | 10 | Design counters and state machines in Verilog, simulate them and run them on an FPGA. |
| 6 | Computer architecture | 9 | Read RISC-V assembly, build a small CPU, and explain how pipelines and caches make CPUs fast. |
| 7 | Parallel and AI hardware | 11 | Place a workload on a roofline, size a systolic array, estimate an accelerator's speed and power. |
| 8 | From design to silicon | 13 | Take a design from RTL through synthesis, layout and sign-off, and know what a tape-out takes. |

The whole path is about 200 hours at a working pace (the roadmap page turns that into a finish date
for the hours a week you have).

## Run it locally

```sh
npm install
npm run dev                  # local dev server
npm run build                # production build into dist/
npm test                     # node:test, about 1,370 tests: simulators, models and every drawing's maths
npm run lint
```

Checks that keep the course honest:

```sh
npm run check:content        # quality gate for every chapter (STRICT_CONTENT=1 for the CI version)
npm run check:verilog        # compiles every Verilog block (needs iverilog, verilator and yosys)
npm run check:arduino        # compiles every Arduino sketch (needs arduino-cli; runs in CI)
npm run check:abbreviations   # lists abbreviations no glossary entry or chapter explains (needs the dev server on :5199)
npm run figures              # rebuild docs/figure-worklist.md
```

Every push to `main` is tested and deployed to GitHub Pages by
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). A second workflow,
[`arduino.yml`](.github/workflows/arduino.yml), compiles the chapters' Arduino sketches for the Uno
and the ESP32.

## Layout

| Path | What it is |
|---|---|
| `src/content/` | The chapters, one Markdown file each, plus the parser, renderer, quality gate (`validate.js`), lesson limits (`lessons.js`) and the glossary (`glossary.js`). |
| `src/course/curriculum.js` | The course map: 8 parts, 74 chapters, permanent ids, numbers derived from order, each part's milestone and project. |
| `src/figures/<chapter>/` | The live drawings of each chapter: a pure model (`*Model.js`) with its tests, plus one component per drawing. Registered by id in each folder's `index.js`. |
| `src/figures/kit/` | Shared drawing parts: the frame, drag handles, controls, scales; `boards/` and `parts/` (real board and breadboard artwork), `boards3d/` (3D boards). |
| `src/figures/hardware3d/`, `silicon3d/` | 3D scenes with a shared realistic look (`realism.jsx`): packages, PCBs, transistors, metal stacks, floorplans. |
| `src/sim/`, `src/bench/`, `src/pad/` | The chapter 2 simulator and bench: circuit solvers with tests, the breadboard and multimeter, the lesson pad. |
| `src/roadmap/`, `src/landing/`, `src/three/` | The roadmap and pace planner, the home page, and the home page's 3D chip. |
| `src/data/numbers.js` | Numbers used in more than one place, each with its source; written `{{num:key}}` in chapters. |
| `docs/` | `content-guide.md` (how to write a chapter), `figure-guide.md` (how to build a drawing), `chapter-briefs.md` (what every chapter covers), `review-backlog.md` (open questions), `asset-credits.md` (third-party artwork). |
| `scripts/` | The check scripts above. |

## Writing and accuracy rules

- Chapters use the **lessons format**: a short intro, 4 to 7 lessons of a few sentences, each with a
  live drawing, then common mistakes, check questions and "go deeper". Sourced detail goes in
  fold-outs. `npm run check:content` enforces the limits.
- Every physical number traces to a primary source (datasheet, specification, paper) or is marked
  `illustrative` on its drawing. Every simplification is stated to the learner.
- Every drawing's maths lives in a pure model with a test against hand-worked values.
- Abbreviations, units and symbols are explained where a learner first meets them: hover definitions in
  the text, and a "Words in this drawing" list under every drawing, both from `src/content/glossary*.js`.
- Code in chapters is compiled: Verilog with Icarus, Verilator and Yosys, Arduino with `arduino-cli`.
- Prices, programmes and dates are dated where they appear ("as of November 2026").

## 3D rules

- 3D is for things that are physically 3D: packages, boards, dies, transistors, metal layers. Bench
  circuits, waveforms, plots and flow charts stay flat.
- Every 3D scene has a plain 2D or text equivalent for keyboard and screen-reader users, no WebGL
  and reduced motion, and loads lazily.
- Geometry comes from real dimensions (datasheets, mechanical drawings) or is marked illustrative.
  Nothing invented is presented as a specific real chip.

## Credits

Board and part artwork comes from the open Fritzing parts library (CC-BY-SA 3.0), Raspberry Pi Ltd's
reusable Fritzing parts, and public-domain die photographs by Fritzchens Fritz (CC0). Every asset's
source, licence and our changes are listed in [`docs/asset-credits.md`](docs/asset-credits.md).
Arduino, Raspberry Pi, ESP32 and the other names shown belong to their owners and appear only to
describe the real boards.
