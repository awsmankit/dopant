# Review backlog

Things the chapter writers or the independent checks flagged for an expert or a follow-up pass.
Nothing here is known to be wrong; each item is either unverified, sourced second-hand, or inconsistent
between chapters.

## Consistency across chapters
- Resolved 2026-11-30: every AI chapter now uses the H100 datasheet values (989.5 TFLOPS FP16 dense,
  3.35 TB/s) through the `h100.*` keys; the case-studies chapter explains the preliminary whitepaper once.
- Chapters are 3,200 to 6,400 words, well over the 1,800 to 3,500 target. The diagram-first rewrite will
  move most detail into fold-out sections.

## Figure specs that disagree with their figures (figures follow the correct version)
- `high-speed-signal-integrity` eye-diagram spec: a 60 ps eye width with 20 ps jitter at a 100 ps UI is
  inconsistent; the figure's model gives 80 ps clean.
- `sensors-adc-dac`: the error range is 0 to −1 LSB under the chapter's rounding-down rule, or ±0.5 LSB if
  each code stands for the middle of its step; say which.
- `serial-buses-uart-i2c-spi`: the I²C 1000 ns rise-time limit is measured from the 30 % crossing.

## Sources read through mirrors or summaries (primary link blocked)
- JEDEC pages (HBM3, HBM4, LPDDR5X, JESD47): Wikipedia or press-release copies.
- PCI-SIG PCIe 6.0/7.0 rates: Wikipedia.
- NXP I²C specification UM10204: mirror (nxp.com returned 404).
- NVIDIA H100 whitepaper and datasheet: mirror and reseller copies.
- Analog Devices MT-001 / MT-087 / MT-101, Kester tutorials: mirrors or unreachable.
- TSMC CoWoS pages: not reachable; the chapter stays generic.

## Items writers asked an expert to double-check
- `cmos-logic-gates`, `latches-flip-flops`: unit-delay hazard and SR-latch oscillation descriptions.
- `capacitors-inductors-rc`: debounce thresholds (assumed 3.0 V / 1.5 V Schmitt levels).
- `power-supplies-regulators`: buck efficiency assumed 90 % in the linear-versus-buck comparison.
- `signals-and-oscilloscope`: assumed 10 pF probe capacitance in the ground-lead example.
- `high-speed-signal-integrity`: the "one half to one sixth of rise time" transmission-line rule of
  thumb; IPC-2221 constants quoted via a TI note.
- CPU part (rebuilt 2026-11-30): all Verilog now compiles with Icarus, lints with Verilator and passes
  Yosys (`npm run check:verilog`); the `build-a-cpu-verilog` testbench was run in Icarus and prints its
  PASS line. Not yet run on an FPGA. RISC-V assembly and encodings are checked by the chapters' JS models
  only (no RISC-V toolchain installed). Earlier claims of CXXRTL runs and random-program tests were
  removed because they could not be reproduced.
- Resolved 2026-11-30: RVWMO does permit the message-passing outcome (r1=1, r2=0) without fences; checked
  against the RISC-V unprivileged specification's memory-model chapter.
- Resolved 2026-11-30: the TPU v1 paper's x axis counts a multiply-accumulate once (ridge 1,349 MACs per
  byte, 2,699 as operations); 92 TOPS / 34 GB/s = 2,706 shows the y axis counts two. The roofline chapter
  states this as a reading of the paper's numbers.
- Resolved 2026-11-30: SRAM bit-cell areas in `transistor-scaling-devices` now come from the papers' IEEE records and IRDS Table MM-10; the 2025 N2/18A figure is cited to IEEE Spectrum.
- `dft-test-yield`, `advanced-packaging-chiplets`: defect densities and the harvesting split are illustrative
  and labelled so. Resolved 2026-11-30: UCIe GB/s-per-mm figures count both directions (Das Sharma et al.
  2022; 2 × 256 GB/s ÷ 0.3888 mm = 1,317).
- `tapeout-economics-open-silicon`: prices and programmes rechecked and dated 30 November 2026; they
  change often, so recheck before relying on them.
- `designing-an-ai-accelerator`: thermal resistance, usable bandwidth, utilisation and clock are assumed
  design-exercise numbers, labelled as such in the chapter (2026-11-30).

## Code never run in a real toolchain
Verilog and SystemVerilog in the logic, CPU, verification and RTL chapters; Arduino C in the board
chapters; CUDA in the GPU chapter. Installing `icarus-verilog`, `verilator` and `yosys` would let all
of it be compiled and simulated.
