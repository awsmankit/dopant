# Chapter briefs

One brief per chapter: the level, the prerequisites to put in the front matter, and the topics that
**must** be covered. A brief is a floor, not a ceiling: if something essential to the topic is
missing here, add it. If something here is wrong or you cannot verify it, leave it out and say so in
your report. "Source ideas" are leads for where to look, not citations: only cite what you opened.
Read `docs/content-guide.md` first.

Course order (earlier chapters can be prerequisites; later ones cannot): see `src/course/curriculum.js`.

---

## Part 1: Start here

### big-picture
Level: foundation. Prerequisites: none.
- The whole stack from a PyTorch operation to physical silicon: model, framework, compiler, runtime and driver, instruction set or command interface, microarchitecture, RTL, gates, layout, silicon, package, board, server, data centre. What each layer decides and what it hides.
- The lifecycle of a chip: market and workload requirements, architecture, RTL design, verification, physical design, design for test, tape-out, fabrication, packaging, bring-up, software enablement, production. Which steps overlap and which are strictly sequential. Give durations only if sourced; otherwise say qualitatively that it takes years from concept to volume.
- The roles and what each person actually does and needs to know: architect and performance modeller, RTL designer, verification engineer, physical design engineer, DFT engineer, analog/mixed-signal designer, packaging and thermal engineer, firmware and driver engineer, compiler and kernel engineer, product and test engineer, CAD/EDA engineer.
- Where an AI engineer's existing skills transfer directly (workload analysis, performance modelling, kernels, numerics, compilers) and what is new.
- Industry vocabulary the reader will meet constantly: ASIC, FPGA, SoC, IP block, PDK, foundry, fabless, IDM, EDA, tape-out, node, SKU, die, package, chiplet, TOPS, FLOPS.
- Why custom silicon exists: NRE versus unit cost, why specialization pays at scale, and the trade-off against flexibility.
- How to use this course: the parts, what is interactive, how reading and building fit together.
- Reading: none. Source ideas: the introduction of the Google TPU paper (Jouppi et al., ISCA 2017), semiconductor industry structure overviews from industry bodies, a foundry or EDA vendor's flow overview.

### reading-hardware-drawings
Level: foundation. Prerequisites: [big-picture].
- A field guide, not a deep dive: for each document type, what it shows, who uses it, how to read it in ten seconds, and which later chapter teaches it in depth.
- Types to cover: block diagram, schematic, datasheet (pinout, absolute maximum ratings, electrical characteristics, timing diagram, typical application circuit, package drawing and land pattern), PCB layout and assembly drawing, Gerber/BOM, timing and waveform diagrams, state diagram, microarchitecture block diagram, memory map and register map, floorplan, GDS layout, die photograph, process cross-section, power tree, clock tree, system topology diagram.
- A universal reading method: title and legend first, then inputs and outputs, then the main flow, then the exceptions. Conventions that repeat across documents: signal flow left to right, active-low notation (overbar, `n` or `_b` suffix), bus notation `[7:0]`, net names, reference designators (R, C, L, D, Q, U, J, SW, X/Y), units and prefixes.
- A table mapping each drawing type to the chapter that teaches it.
- Reading vendor marketing material critically: peak versus sustained figures, dense versus sparse numbers, which precision a figure is quoted at.
- Source ideas: IEEE/IEC symbol standards overviews, a vendor application note on reading datasheets, university lab guides.

---

## Part 2: Electronics

### series-parallel-dividers
Already written (exemplar). Do not rewrite.

### reading-schematics
Level: foundation. Prerequisites: [series-parallel-dividers].
- What a schematic is and is not (connectivity, not physical layout); nets and nodes; junction dots versus crossing wires; net labels and power symbols; buses and bus tap notation; hierarchical sheets; no-connect markers.
- Symbols: resistor (zig-zag US and rectangle IEC), capacitor (non-polarised and polarised), inductor, diode, LED, Zener, BJT, MOSFET, op-amp, switch, crystal, connector, fuse, ground variants (signal, chassis, earth), supply rails.
- Reference designators and values; IC pin numbering and pin-1 conventions; multi-unit parts; power pins often hidden or drawn separately.
- Conventions on layout of a good schematic: inputs left, outputs right, power up, ground down; why many drawings break this.
- A method to read an unfamiliar schematic: find power and ground, find inputs and outputs, identify the main IC, identify sub-circuits, trace one signal end to end.
- Common sub-circuits to recognise on sight: voltage divider, RC filter, pull-up and pull-down, decoupling capacitor, LED with series resistor, transistor switch, crystal oscillator circuit, reset circuit, level shifter.
- A worked read-through of a small schematic described in words (for example an Arduino-style LED and button circuit), plus how the same circuit looks as a netlist.
- Tools: KiCad and other EDA schematic editors; netlists as the schematic's machine-readable form.
- Source ideas: KiCad documentation, IEEE 315 / IEC 60617 overviews, a university lab manual.

### reading-datasheets
Level: foundation. Prerequisites: [reading-schematics].
- The anatomy of a datasheet in reading order: front page features, ordering information, pin configuration and description, absolute maximum ratings, recommended operating conditions, electrical characteristics, typical performance graphs, timing, application information, thermal data, package outline, revision history, errata.
- The crucial distinctions: absolute maximum (never exceed) versus recommended operating versus guaranteed (min/typ/max) versus typical-only graph values; test conditions are part of the number; temperature ranges and grades.
- Reading graphs (log axes, families of curves, typical versus guaranteed) and tables with footnotes.
- Part numbering and markings: how to decode a part number, date codes, SMD marking codes, resistor and capacitor value codes (including the colour code, using `docs/facts-research.md` and its corrections).
- Package types and footprints: through-hole (DIP, TO-92), SOIC, QFP, QFN, BGA; pitch; pin-1 identification; land pattern drawings.
- Derating, thermal parameters (θ<sub>JA</sub>, θ<sub>JC</sub>) and how to use them, ESD ratings.
- Worked read-throughs of real datasheet content from `docs/facts-research.md` (2N3904, 1N4148, ATmega328P): what you check first, what you check before powering a circuit.
- A checklist for selecting a part. Why datasheets disagree with each other and what to do.

### capacitors-inductors-rc
Level: foundation. Prerequisites: [series-parallel-dividers].
- Capacitance, Q = CV, energy ½CV², I = C dV/dt (intuition before calculus), series and parallel combinations (the reverse of resistors).
- RC charging and discharging: time constant τ = RC, the 63.2 % and 36.8 % points, how many time constants to settle; computed worked examples.
- Capacitor types and their real behaviour: ceramic (C0G/X7R and DC-bias loss, using `docs/facts-research.md`), electrolytic (polarity, ESR), tantalum; non-idealities: ESR, ESL, tolerance, leakage, voltage rating.
- Inductors: V = L dI/dt, energy ½LI², RL time constant, saturation, why inductors resist change in current; ideal versus real.
- RC low-pass and high-pass filters, cutoff frequency f = 1/(2πRC), the −3 dB point; debouncing and timing circuits.
- Capacitors as local energy stores: the idea of decoupling (full treatment in the next chapter), and capacitors as memory (the DRAM cell, pointing forward).
- Reading capacitor and inductor symbols, markings and datasheet tables.

### power-supplies-regulators
Level: foundation. Prerequisites: [capacitors-inductors-rc, reading-datasheets].
- Where power comes from: batteries (chemistry basics, nominal versus real voltage, internal resistance and why voltage sags under load), USB power, wall adapters; a brief AC-to-DC chain (transformer, rectifier, filter) without mains-safety how-to.
- Linear regulators: how they work, dropout voltage, efficiency ≈ V<sub>out</sub>/V<sub>in</sub>, heat as a design constraint, a computed example.
- Switching regulators: buck, boost, buck-boost, the role of the inductor, duty cycle, efficiency, ripple, switching noise, when to use which versus a linear regulator.
- Decoupling and bypass capacitors: why every chip needs them, placement, loop inductance, bulk versus high-frequency capacitors.
- Power trees: sequencing, enable and power-good signals, ripple and noise measurement, protection (fuse, reverse-polarity, TVS).
- Why it matters for AI hardware: low voltage and very high current, multi-phase voltage regulator modules, power delivery as a primary limit on accelerators; keep numbers sourced and dated.
- How to read a regulator datasheet and a typical-application schematic.
- Source ideas: TI/Analog Devices/onsemi power-supply design notes, a power electronics course text.

### signals-and-oscilloscope
Level: foundation. Prerequisites: [capacitors-inductors-rc].
- Signals over time: period, frequency, amplitude, peak-to-peak, RMS, duty cycle, rise and fall time; sine, square, pulse, noise.
- Frequency-domain intuition: any signal as a sum of sines, harmonics of a square wave, why fast edges contain high frequencies (qualitative, with the rise-time and bandwidth relation sourced).
- The oscilloscope: how to read the screen, vertical and horizontal scales, coupling, triggering, bandwidth and sample rate (Nyquist), probing (10× probes, compensation, ground-lead inductance), measurement pitfalls.
- Digital signals are analog: thresholds, overshoot, ringing, noise margin; measuring a clock.
- Logic analyzers versus oscilloscopes; protocol decoding (pointing forward).
- How to read a scope screenshot, and what a good measurement setup looks like.
- Source ideas: scope vendor primers (Tektronix, Keysight, Rigol application notes).

### diodes-leds
Level: foundation. Prerequisites: [signals-and-oscilloscope, reading-datasheets, series-parallel-dividers].
- Semiconductors from first principles: conductors, insulators, silicon, doping (n and p), the PN junction, depletion region, built-in potential.
- The diode I–V curve: exponential forward region, reverse leakage, breakdown; why "0.7 V" is a rule of thumb and what actually varies (current, temperature, material); temperature coefficient from `docs/facts-research.md`.
- Diode types: signal (1N4148), rectifier (1N4007), Schottky, Zener, LED, photodiode; where each is used. LED colour and forward voltage; current-limiting resistor design (ties to chapter 1).
- Circuits: rectifier, clamp, reverse-polarity protection, flyback diode, logic with diodes.
- Diodes inside chips: ESD protection, body diodes, the PN junction as the building block of transistors.
- Reading a diode datasheet using the verified values in `docs/facts-research.md`; LED and diode symbols and polarity markings (cathode band, flat edge, short leg).

### transistors-bjt-mosfet
Level: foundation → intermediate. Prerequisites: [diodes-leds, power-supplies-regulators].
- The idea: a transistor is a voltage- or current-controlled switch/valve. BJT operation (NPN/PNP, base current controls collector current, β, regions: cutoff, active, saturation), switch design with base resistor (computed example using verified 2N3904 data from `docs/facts-research.md`).
- MOSFET operation: gate, source, drain, field effect, N-channel and P-channel, enhancement mode, threshold voltage, regions (triode/linear, saturation), R<sub>DS(on)</sub>, gate charge and capacitance, logic-level devices (and the corrections in `docs/facts-research.md`), body diode.
- Using transistors: low-side and high-side switching, driving LEDs and relays/motors with a flyback diode, why gates draw no steady current but need charge to switch.
- Complementary pairs: the CMOS inverter (a first look: pull-up PMOS, pull-down NMOS, why static current is nearly zero, voltage transfer curve). This is the atom of digital chips.
- Switching energy ~ CV² intuition; why billions of these switching cost power.
- Reading BJT and MOSFET symbols (arrow direction conventions), pinouts, and datasheet tables.
- Source ideas: onsemi/Vishay datasheets, a university electronics course.

### op-amps-analog-basics
Level: intermediate. Prerequisites: [transistors-bjt-mosfet].
- The op-amp as a very-high-gain differential amplifier; the two golden rules of negative feedback (inputs at the same voltage, no input current) and when they hold.
- Core circuits with derivations and computed examples: voltage follower (buffer, and why it solves loading), non-inverting amplifier, inverting amplifier, summing amplifier, difference amplifier, comparator (and hysteresis).
- Real limits: finite gain–bandwidth product, slew rate, input offset, input bias current, output swing and rail-to-rail, stability and capacitive loads, noise.
- Active filters (first-order), instrumentation amplifier idea, sensor front ends feeding an ADC.
- How analog ideas reappear inside AI chips: PLLs, SerDes, regulators, ADCs (pointing forward).
- Reading op-amp datasheet tables and a typical-application circuit.

---

## Part 3: Boards and microcontrollers

### microcontrollers-arduino
Level: foundation. Prerequisites: [diodes-leds, reading-datasheets].
- What a microcontroller is (CPU, memory, peripherals, one chip) and how it differs from a microprocessor, an FPGA, an SoC and an ASIC.
- The Arduino Uno R3 and the ATmega328P: block diagram reading, pinout, memory sizes, clock, using the verified numbers in `docs/facts-research.md` (including its corrections about pin current and the clock).
- GPIO: output, input, pull-up resistors, current limits and how to drive an LED safely, digital input with a button.
- Code that controls hardware: setup/loop, pinMode/digitalWrite/digitalRead, timing with millis versus delay, a blink example; registers and memory-mapped I/O (DDRB/PORTB) as what the Arduino functions hide.
- Timers and PWM, interrupts versus polling, debouncing.
- The toolchain: compile, link, bootloader, upload.
- How to read the ATmega328P block diagram and pin diagram.
- Code is not compiled here: keep snippets minimal and standard.

### sensors-adc-dac
Level: foundation → intermediate. Prerequisites: [microcontrollers-arduino, op-amps-analog-basics].
- Sensors as transducers: thermistor, LDR, potentiometer, thermocouple basics, digital temperature ICs; signal conditioning with dividers and amplifiers.
- ADC fundamentals: sampling, quantisation, resolution and LSB size (computed for the Uno 10-bit ADC and 5 V reference), reference voltage, SAR operation, sample rate, Nyquist and aliasing, anti-alias filters, source impedance requirements (use the verified ATmega328P data), noise and effective resolution.
- DACs: R-2R ladder, PWM plus RC filter as a cheap DAC.
- The link to AI: quantisation error in an ADC is the same idea as quantising a neural network's weights; draw the parallel carefully without overstating it.
- Reading an ADC specification: resolution, INL/DNL, ENOB, sampling rate; reading a sensor datasheet's transfer-function graph.

### serial-buses-uart-i2c-spi
Level: intermediate. Prerequisites: [microcontrollers-arduino, signals-and-oscilloscope].
- Why serial links dominate: fewer wires, longer distance, higher speed per wire.
- UART: framing (start, data, parity, stop, 8N1), baud rate, idle level, TTL versus RS-232 levels, timing tolerance (verified in `docs/facts-research.md`).
- I²C: two wires, open-drain with pull-up resistors, addressing, ACK/NACK, start and stop conditions, clock stretching, speed modes, bus-capacitance limits (using the verified NXP specification values and its corrections).
- SPI: four wires, chip select, clock polarity and phase (modes 0–3), full duplex, no formal standard (use the verified statements only).
- Comparison table; when to choose which; larger protocols as a map (CAN, USB, Ethernet, PCIe) with one sentence each.
- How to read timing diagrams for each protocol and decode a capture from a logic analyzer; include a worked decode of a byte on the wire.
- Link forward: chip-to-chip links in AI systems are serial links (PCIe, NVLink class), pointing to the interconnect chapter.

### pcb-design-and-reading
Level: intermediate. Prerequisites: [reading-schematics, serial-buses-uart-i2c-spi, power-supplies-regulators].
- What a PCB is: substrate (FR-4 and others), copper layers and weight, traces, pads, vias (through, blind, buried, micro), solder mask, silkscreen, stack-ups (2, 4, 6 layers), ground and power planes.
- From schematic to board: footprints and land patterns, netlist import, placement, routing, design-rule checks, outputs (Gerber, drill, BOM, pick-and-place), fabrication and assembly (SMT reflow, through-hole).
- Trace width and current, clearances, thermal reliefs: use only the verified, caveated IPC-2221 constants from `docs/facts-research.md`.
- Placement and routing principles at beginner level: decoupling next to pins, short loops, keep analog and noisy digital apart, return paths.
- Reading a real board: how to identify the power section, the main chip, the crystal, connectors, test points, and follow a trace; reading a PCB layout screenshot, layer colours, silkscreen, reference designators, how to find pin 1.
- DFM basics (minimum trace/space, drill sizes, panelisation), cost drivers. A KiCad workflow overview.

### high-speed-signal-integrity
Level: advanced. Prerequisites: [pcb-design-and-reading, signals-and-oscilloscope].
- When a wire is not just a wire: edge rate versus trace length, transmission lines, characteristic impedance, reflections, termination, microstrip versus stripline, controlled impedance stack-ups.
- Differential signalling (LVDS, PCIe-class), return paths, crosstalk, via and connector discontinuities, skin effect and dielectric loss, equalisation concept, jitter.
- Eye diagrams: how to read them (opening, jitter, margin) and what they tell you.
- Power integrity: PDN impedance, decoupling hierarchy, ground bounce and simultaneous switching noise, IR drop, target impedance idea.
- EMI/EMC at an introductory level.
- Where this shows up in AI systems: HBM, DDR, PCIe, die-to-die links, board and package routing; keep numbers sourced.
- Only teach formulas you can verify from a textbook or application note; mark rules of thumb as such.
- Source ideas: Bogatin "Signal and Power Integrity — Simplified", Howard Johnson "High-Speed Digital Design", vendor application notes.

### debugging-and-bring-up
Level: intermediate. Prerequisites: [pcb-design-and-reading, signals-and-oscilloscope].
- A systematic method: observe, hypothesise, isolate, test one thing, record. Binary search through a signal path.
- A bring-up checklist for a new board: visual inspection, shorts check, first power-up with a current-limited supply, rail voltages, clocks, reset, programming/debug port (JTAG, SWD), first "hello world".
- Tools and what each reveals: multimeter, bench supply, oscilloscope, logic analyzer, thermal camera, debug probe, serial console.
- Common faults and their signatures: cold joints, bridging, tombstoning, reversed parts, missing decoupling, floating inputs, wrong pull-ups, ground loops.
- Safety and ESD; lab habits (notebook, labelled test points, version control).
- How "first silicon bring-up" of a chip is the same discipline at a larger scale.
- Reading logs, scope captures and debug-port output; worked example of diagnosing a failure from symptoms.

---

## Part 4: Digital logic

### cmos-logic-gates
Level: foundation → intermediate. Prerequisites: [transistors-bjt-mosfet].
- Digital abstraction: logic levels, noise margins, thresholds; why digital is robust.
- The CMOS inverter in depth (pull-up/pull-down, transfer curve), NAND and NOR gate transistor circuits, why NAND/NOR are the natural CMOS gates, complex gates (AOI/OAI), pass-transistor and transmission gates, tri-state and open-drain outputs.
- Delay and power: propagation delay, load capacitance, fan-out, dynamic power ≈ αCV²f, short-circuit and leakage power (definitions only; numbers sourced).
- NAND (and NOR) universality; deriving AND, OR, XOR from NANDs.
- Standard cells: a gate as a reusable layout block (pointing forward).
- Reading transistor-level gate schematics and gate-level logic diagrams, and truth tables.
- A short, sourced note on logic families (TTL versus CMOS) and why CMOS won.

### boolean-algebra-combinational
Level: foundation. Prerequisites: [cmos-logic-gates].
- Boolean algebra laws, De Morgan, sum-of-products and product-of-sums, Karnaugh maps (up to 4 variables), don't-cares, minimisation.
- Building blocks: multiplexer, demultiplexer, decoder, encoder, priority encoder, comparators, parity; building bigger blocks from smaller ones.
- From a truth table to gates: a repeatable method; verification by exhaustive testing.
- Timing of combinational logic: propagation delay, critical path, glitches and static hazards.
- Reading logic diagrams: ANSI/IEEE and IEC symbols, inversion bubbles, bus notation.
- Combinational loops are bugs (and the difference from sequential feedback, next chapters).

### binary-arithmetic-number-formats
Level: intermediate. Prerequisites: [boolean-algebra-combinational].
- Binary, hexadecimal; unsigned and two's-complement; sign extension; overflow and carry, flags.
- Adders: half, full, ripple-carry, carry-lookahead (idea), delay growth with width; subtraction using addition; comparators; shifters; multipliers (shift-and-add, array, Booth and Wallace-tree ideas).
- Fixed-point representation, scaling, rounding.
- IEEE 754: field layout of FP32, FP16 and BF16, special values (zero, subnormal, infinity, NaN), rounding, why floating-point addition and multiplication cost more hardware than integer; worked decoding of numbers computed with a script.
- Why numeric formats set hardware cost (pointing forward to AI numerics); sourced energy-per-operation figures with their process-node caveat (for example the widely cited Horowitz ISSCC 2014 data; verify before use).
- Endianness.
- Reading number-format diagrams (bit-field layouts).

### latches-flip-flops
Level: intermediate. Prerequisites: [boolean-algebra-combinational].
- How feedback makes memory: SR latch from NOR/NAND gates, forbidden input, gated D latch, master–slave D flip-flop, edge-triggered behaviour; latch versus flip-flop.
- Registers, enables, synchronous and asynchronous reset/set, shift registers, T and JK flip-flops (briefly).
- Timing parameters first introduced: clock-to-Q, setup, hold (full treatment next chapter).
- Metastability: what it is, why it happens, why you cannot eliminate it, only make it rare.
- Reading timing diagrams of a flip-flop and a register: edge, data, output; worked trace.
- Registers as the unit of state in every processor and accelerator.

### clocks-and-timing
Level: intermediate. Prerequisites: [latches-flip-flops].
- Synchronous design and why it works; clock period and frequency.
- Timing paths: clock-to-Q + combinational delay + setup ≤ period; maximum frequency; critical path; worked computed example; hold-time violations and how they are fixed; clock skew and jitter; duty cycle.
- Clock distribution: clock trees (idea), clock gating, multiple clock domains, clock-domain crossing, two-flop synchronisers, MTBF idea, asynchronous FIFOs and Gray-code pointers.
- PLLs as clock multipliers (conceptual; details later), reset distribution and reset synchronisation.
- Pipelining preview: splitting logic to raise frequency (with its cost).
- Reading timing diagrams with setup/hold windows; reading a simple static timing report (full treatment in the physical-design part).

### state-machines-counters
Level: intermediate. Prerequisites: [clocks-and-timing].
- Finite state machines: Moore versus Mealy, state diagrams and tables, state encoding (binary, Gray, one-hot), turning a diagram into registers plus logic.
- Counters: ripple versus synchronous, up/down, modulo-N, ring and Johnson counters, LFSRs (what they are, common uses).
- Worked designs: a traffic-light controller, a sequence detector, with full derivations.
- Handshake protocols as FSMs; reset and unreachable states; safe encodings.
- Control units in processors are FSMs (pointing forward).
- Reading and drawing state diagrams.

### memory-sram-dram
Level: intermediate. Prerequisites: [latches-flip-flops, cmos-logic-gates].
- The memory taxonomy: registers, SRAM, DRAM, ROM, flash (NOR/NAND), and what distinguishes them (volatility, density, speed, cost).
- The 6T SRAM cell: structure, how read and write work, why stability and sizing matter; the 1T1C DRAM cell: charge storage, why it leaks, refresh, the sense amplifier.
- Memory arrays: word lines, bit lines, address decoding, rows and columns, banks, width × depth, register files; DRAM row activate/read/precharge and basic timing parameters (sourced).
- Bandwidth versus latency; why DRAM is slower than SRAM; sourced qualitative density and cost relationships.
- SRAM macros are compiled blocks in chip design (pointing forward); why on-chip SRAM is so valuable for AI.
- Reading memory block diagrams and read/write timing diagrams from a datasheet.

### verilog-systemverilog-basics
Level: intermediate. Prerequisites: [state-machines-counters, memory-sram-dram].
- The hardware-description mindset: describing structure and concurrent behaviour, not sequential instructions; module, ports, wires and registers; the synthesizable subset versus testbench-only constructs.
- Core constructs with correct examples: `assign`, `always_comb`, `always_ff`, blocking versus non-blocking assignment and why it matters, `if`/`case`, vectors, concatenation, parameters, `generate`, sized literals, operators.
- Worked examples: a multiplexer, an adder, a register with reset, a counter, a small FSM, a register file; how each maps to hardware.
- Classic bugs: inferred latches, incomplete cases, mixing assignment styles, width mismatches, X-propagation.
- SystemVerilog additions: `logic`, `enum`, `struct`, `typedef`, interfaces (brief); other languages (VHDL, Chisel, SpinalHDL, Amaranth, HLS) and when each is used.
- The open toolchain: Icarus Verilog, Verilator, Yosys; linting.
- Code could not be compiled here: keep snippets short and conventional, and list them in the report.

### simulation-testbenches-waveforms
Level: intermediate. Prerequisites: [verilog-systemverilog-basics].
- How simulation works: event-driven simulation, delta cycles, races; cycle-based simulation (Verilator).
- Testbench structure: clock and reset generation, stimulus, checking; `$display`, `$monitor`, `$finish`; self-checking tests with a reference model; why you never trust a design you have only looked at in a waveform.
- Reading waveforms: clocks, buses in hex, X and Z, glitches, hierarchy and signal grouping, how to debug from a failing waveform; a worked trace of a small design.
- Randomised stimulus, assertions and coverage as an introduction; cocotb (Python testbenches, friendly to an AI engineer).
- Waveform viewers (GTKWave, Surfer); simulators (Icarus, Verilator, commercial ones).
- Difference between RTL simulation, gate-level simulation and timing simulation.
- A full testbench example (not compiled here; flag it).

### fpga-architecture-and-flow
Level: intermediate. Prerequisites: [simulation-testbenches-waveforms, clocks-and-timing].
- FPGA architecture: LUTs (a 4-input LUT is a 16-bit memory), flip-flops, logic blocks, programmable routing, block RAM, DSP slices, I/O blocks, clock management, hard IP; SRAM-based configuration and the bitstream.
- The toolflow: synthesis, place and route, timing analysis, bitstream generation, programming; open toolchains (Yosys + nextpnr and the per-family projects) versus vendor tools (Vivado, Quartus); constraint files for pins and clocks.
- Reading the reports: utilisation, timing summary, critical path; worked reading of an example report described in text.
- FPGA versus ASIC: cost, performance, power, flexibility, when each wins; FPGAs in AI (prototyping, low-latency inference).
- Real boards a learner can buy (verify specs and current availability from vendor pages before naming), and a first project path: blink, counter, UART.
- Reading an FPGA block diagram and a board schematic.

---

## Part 5: Computer architecture, build a CPU

### instruction-sets-riscv
Level: intermediate. Prerequisites: [binary-arithmetic-number-formats, microcontrollers-arduino].
- What an ISA is: the contract between software and hardware; ISA versus microarchitecture; RISC versus CISC (accurate and fair); why RISC-V (open, modular) matters for custom AI chips.
- RV32I in depth: 32 registers (x0 is always zero), the six instruction formats and their bit fields, loads and stores, arithmetic and logic, branches and jumps, immediates, pseudo-instructions, the calling convention and stack at an introductory level.
- Encode and decode instructions by hand: compute every example's bit fields with a script and present them in a table.
- Reading assembly produced by a compiler for a small C function; reading the RISC-V instruction-set tables.
- Standard extensions (M, A, F, D, C, V) and custom extensions as the way accelerators plug in.
- Brief comparison with x86 and Arm without unsupported claims.
- Source ideas: the RISC-V specification, Patterson and Hennessy RISC-V edition.

### datapath-alu
Level: intermediate. Prerequisites: [instruction-sets-riscv, binary-arithmetic-number-formats, state-machines-counters].
- The components of a processor datapath: program counter, instruction memory, register file, ALU, immediate generator, data memory, multiplexers; the control unit and its signals.
- ALU design: operations, flags, shifting, how subtract and compare reuse the adder.
- A single-cycle datapath, built instruction type by instruction type (R, I, load, store, branch); the control-signal table; worked cycle-by-cycle traces of `add`, `lw`, `sw`, `beq` with real encodings (computed).
- Critical path of a single-cycle design and why it is slow.
- Reading a datapath diagram (Patterson and Hennessy style): wires, buses, multiplexers, control lines.

### build-a-cpu-verilog
Level: intermediate → advanced. Prerequisites: [datapath-alu, verilog-systemverilog-basics, fpga-architecture-and-flow].
- Build a single-cycle RV32I CPU in Verilog step by step: register file, ALU, immediate generator, decoder and control, program counter, memories; wiring them.
- Running a program: loading machine code into memory, a test program (for example summing 1 to 10), a testbench that checks the result, reading the waveform when it fails.
- Putting it on an FPGA: memory-mapped output (LEDs or UART), clocking.
- Verification: how to know it is right (directed tests, official riscv-tests, formal ideas: describe what exists; do not invent details).
- Common bugs and how to find them.
- Code could not be compiled here: keep it modular and conventional, double-check every width and signal name, compute encodings with a script, and list all code under "code not compiled".

### pipelining-hazards
Level: intermediate. Prerequisites: [build-a-cpu-verilog].
- Pipelining for throughput: the five stages (fetch, decode, execute, memory, write-back), pipeline registers, latency versus throughput, ideal speedup, why it is not ideal.
- Hazards: structural, data (RAW, and why WAR/WAW do not occur in a simple in-order pipeline), control; forwarding/bypassing paths, the load-use hazard and stalls, branch handling (stall, predict-not-taken, flush).
- Computing CPI with stalls: worked examples with a script; multi-cycle pipeline diagrams, how to read and draw them.
- Frequency versus pipeline depth trade-offs.
- Link: the same pipelining idea appears inside every accelerator datapath.

### caches-memory-hierarchy
Level: intermediate → advanced. Prerequisites: [pipelining-hazards, memory-sram-dram].
- Locality (temporal, spatial) and the memory hierarchy; why it exists.
- Cache organisation: lines, tags, index, offset; direct-mapped, set-associative, fully associative; worked address-breakdown examples; hit and miss, the three Cs of misses, replacement policies, write-through versus write-back, write-allocate.
- Performance: AMAT formula with computed examples; multi-level caches; prefetching; effect of access patterns (row-major loops).
- Orders of magnitude of latency at each level (cite sources and years, or keep qualitative).
- Reading a cache block diagram; reading a cache-miss profile.
- Link to AI: accelerators often use software-managed scratchpads instead of caches, and tiling is how software creates locality.

### virtual-memory-interrupts-io-buses
Level: advanced. Prerequisites: [caches-memory-hierarchy, serial-buses-uart-i2c-spi].
- Virtual memory: address spaces, pages, page tables, the TLB, protection, page faults; privilege levels.
- Exceptions and interrupts: causes, vectoring, saving state, interrupt controllers, latency; DMA; memory-mapped I/O.
- On-chip buses and interconnect: the valid/ready handshake, AMBA APB/AHB/AXI at the concept level (channels, bursts), network-on-chip idea; how peripherals are integrated.
- Boot flow overview.
- Link to accelerators: DMA engines, command queues, doorbell registers, IOMMUs and how a driver talks to an accelerator over PCIe.
- Reading a memory map and a register map; how to read a bus timing diagram.

### modern-cpu-microarchitecture
Level: advanced. Prerequisites: [pipelining-hazards, caches-memory-hierarchy].
- Instruction-level parallelism and superscalar issue; out-of-order execution (reservation stations, reorder buffer, register renaming: explain the problem each solves); speculative execution; branch prediction (static, bimodal two-bit counters, history-based predictors; BTB; return stack).
- Memory-level techniques: load/store queues, memory disambiguation, non-blocking caches, prefetchers.
- SIMD and vector extensions (SSE/AVX, NEON, RISC-V V), simultaneous multithreading.
- Front-end realities (instruction decode, micro-op caches) without unsupported specifics.
- Security consequences of speculation at the concept level (Spectre/Meltdown class).
- Why AI accelerators drop most of this machinery: area and power versus throughput, with a sourced argument.
- Reading a CPU microarchitecture block diagram from a vendor.

### multicore-coherence-consistency
Level: advanced. Prerequisites: [modern-cpu-microarchitecture].
- Why multicore: the power and ILP walls (sourced).
- Shared memory, cache coherence: the problem, snooping versus directory protocols, the MESI protocol (states, transitions, a worked two-core example), false sharing.
- Memory consistency: sequential consistency, TSO, relaxed models, fences; atomics and locks (test-and-set, compare-and-swap), synchronisation cost.
- Interconnects for cores (bus, ring, mesh), NUMA.
- Link to GPUs and accelerators (generally not hardware-coherent), and to coherent chip-to-chip links.
- Reading a coherence state-transition diagram.

### performance-analysis
Level: intermediate → advanced. Prerequisites: [caches-memory-hierarchy].
- The processor performance equation (time = instructions × CPI × cycle time), why MIPS and clock rate mislead; Amdahl's law and Gustafson's law with computed examples.
- Measuring: microbenchmarks versus real workloads, benchmark suites (what SPEC and MLPerf measure and do not), warm-up, variance, statistics; latency, throughput and tail latency.
- Profiling: sampling versus tracing, performance counters, flame graphs, tools (perf, VTune, Nsight), simulators (gem5) and analytical models.
- Energy-aware metrics (energy per task, energy–delay product).
- How to read performance charts honestly (log axes, normalisation, geometric means) and how to spot misleading claims (peak versus sustained, cherry-picked workloads, missing baselines).
- A method for bottleneck analysis.

---

## Part 6: Parallel and AI hardware

### gpu-architecture
Level: advanced. Prerequisites: [multicore-coherence-consistency, performance-analysis].
- Latency-oriented CPUs versus throughput-oriented GPUs; SIMT execution model: threads, warps, blocks, grids; the streaming multiprocessor structure (execution units, register file, shared memory/L1, schedulers).
- Latency hiding by massive multithreading; occupancy; divergence; memory coalescing; bank conflicts; the memory hierarchy (registers, shared, L2, HBM/GDDR).
- Tensor cores: what operation they perform (small matrix multiply-accumulate per instruction), why they exist.
- The CUDA programming model mapped to hardware; a worked kernel walk-through (vector add, then tiled matrix multiply) described in text; mention of AMD and other GPU families at a high level.
- Computing peak throughput from a published spec sheet (formula, computed example with a real published chip: cite and date it).
- Reading a GPU block diagram and an SM diagram; reading a GPU specification table critically.
- Source ideas: NVIDIA architecture whitepapers, Hennessy and Patterson, "Programming Massively Parallel Processors".

### ai-workloads-on-hardware
Level: advanced. Prerequisites: [gpu-architecture, binary-arithmetic-number-formats].
- Linear layers as matrix multiplication (GEMM); counting FLOPs (2·M·N·K) and bytes moved; convolution as GEMM (im2col) and direct forms; attention (QKᵀ, softmax, ·V: FLOPs, memory, quadratic dependence on sequence length); MLP blocks, normalisation, activations (element-wise, memory-bound), embeddings.
- Training versus inference: forward and backward cost, optimiser state memory, mixed precision; inference prefill versus decode; the KV cache; batch size effects.
- Model size to memory: parameters × bytes; worked, computed examples for a transformer layer (FLOPs and bytes).
- Arithmetic intensity introduced as the key quantity; which operations are compute-bound and which memory-bound.
- What hardware features each operation wants.
- Reading a model's profile table (per-op time, FLOPs, bytes).

### roofline-bottleneck-analysis
Level: advanced. Prerequisites: [ai-workloads-on-hardware].
- The roofline model (Williams, Waterman, Patterson 2009): peak compute, peak bandwidth, arithmetic intensity, the ridge point, compute-bound versus memory-bound regions.
- Constructing a roofline for a real published chip (computed with sourced, dated specs); placing GEMM, attention, element-wise and decode-phase kernels on it.
- Ceilings and hierarchical rooflines, latency-bound and parallelism-bound regimes the basic model misses.
- Optimisation moves read from the plot: fuse operations, tile for reuse, raise batch size, quantise; computed worked example showing the effect.
- Using profilers to measure achieved FLOPs and bandwidth; system-level extension to network bandwidth.
- Reading a roofline plot.

### systolic-arrays-dataflow
Level: advanced. Prerequisites: [ai-workloads-on-hardware, datapath-alu].
- Why systolic arrays: data reuse, short local wires, energy; matrix multiplication on a grid of multiply-accumulate processing elements; the wavefront timing and skew.
- A cycle-by-cycle walk through a small array (2×2 and 3×3) with computed values; pipeline fill and drain; utilisation; tiling larger matrices.
- Dataflow taxonomy: weight-stationary, output-stationary, input-stationary, row-stationary (from the published literature); what each keeps still and what moves.
- Energy of data movement: the relationship between register, SRAM and DRAM access energy (use a sourced paper and give its process node and year).
- Case: the matrix unit of the first-generation Google TPU (use the published paper only).
- Sparsity and its hardware cost (brief); preview of building a mini systolic array in Verilog.
- Reading a systolic-array diagram and a dataflow diagram.

### numerics-for-ai
Level: advanced. Prerequisites: [binary-arithmetic-number-formats, ai-workloads-on-hardware].
- Formats: FP32, TF32, FP16, BF16, FP8 (E4M3, E5M2), INT8, INT4, and block-scaled microscaling formats: bit layouts, dynamic range and precision (computed), special values; use the formats' defining documents.
- Why accumulate in higher precision; overflow, underflow, rounding (including stochastic rounding).
- Quantisation: affine scale and zero-point, symmetric versus asymmetric, per-tensor, per-channel and block scaling, post-training quantisation versus quantisation-aware training, the outlier problem in large models; loss scaling in FP16 training.
- Hardware cost by format: multiplier area and energy scaling (sourced); what changes in a MAC unit.
- Reading precision tables in vendor specs (which precision a TFLOPS or TOPS figure refers to; dense versus sparse).
- Worked examples: quantise a small tensor by hand, compute error; compare ranges of FP16 and BF16.

### memory-systems-for-ai
Level: advanced. Prerequisites: [roofline-bottleneck-analysis, memory-sram-dram].
- The memory wall; DRAM families (DDR, LPDDR, GDDR, HBM): width, rate, capacity and bandwidth (use JEDEC and vendor sources); computing bandwidth from interface width and data rate with computed examples.
- HBM structure: stacked dies, through-silicon vias, base die, interposer, why it is wide and slow-per-pin.
- On-chip SRAM: caches versus scratchpads, capacity and bandwidth, how accelerators use them.
- LLM inference as a memory problem: weights and KV cache capacity, the bandwidth bound on decode speed (computed, with a published chip), batching as the remedy.
- Memory controllers and utilisation; data movement energy; CXL and memory expansion; near- and in-memory computing (what is real and what is research).
- Reading a memory specification and a memory hierarchy diagram of an accelerator.

### interconnect-and-scale-out
Level: advanced. Prerequisites: [memory-systems-for-ai, performance-analysis].
- Why one chip is not enough; link technologies: PCIe (generations and per-lane rates, sourced), proprietary GPU links, Ethernet/RoCE, InfiniBand, TPU-style inter-chip interconnect, optical links (qualitative).
- Topologies: ring, mesh, torus, fat-tree, dragonfly; bisection bandwidth.
- Collective communication: all-reduce, all-gather, reduce-scatter, all-to-all; ring all-reduce time formula derived and computed; the latency–bandwidth (α–β) model.
- Parallelism strategies and what they communicate: data, tensor, pipeline, expert, sequence parallelism, ZeRO/FSDP-style sharding; communication volume per step.
- Overlapping compute and communication; scaling efficiency; reliability at scale.
- Reading a cluster topology diagram.

### power-thermals-efficiency
Level: advanced. Prerequisites: [cmos-logic-gates, memory-systems-for-ai].
- Power components: dynamic (αCV²f), short-circuit, leakage; the V–f relationship and why power rises faster than frequency; DVFS; clock and power gating.
- Thermal design: the thermal resistance chain from junction to ambient, ΔT = P × θ, computed examples; TDP and what it means; throttling; cooling (air, liquid, immersion) at a qualitative level.
- Efficiency metrics: TOPS/W and FLOPS/J, energy per operation, why data movement dominates (sourced); data-centre efficiency (PUE) basics.
- Power delivery to the chip and its losses; dark silicon (sourced explanation).
- Why efficiency decides AI-chip competitiveness; how to read a power and thermal specification and an efficiency chart.

### ai-compilers-and-software-stack
Level: advanced. Prerequisites: [ai-workloads-on-hardware, gpu-architecture].
- The stack from a PyTorch model to hardware kernels: eager versus graph capture; graph-level optimisation (fusion, constant folding, layout); intermediate representations (HLO/StableHLO, MLIR, TorchInductor, TVM, ONNX); kernel languages and libraries (CUDA, Triton, cuBLAS/cuDNN/CUTLASS).
- Loop tiling, scheduling and autotuning as the central compiler problem for accelerators; memory planning; code generation; runtime, streams, command queues.
- Hardware–software co-design: what an accelerator must expose to be programmable and compiler-friendly; why a chip without a good compiler fails; FlashAttention as a hardware-aware algorithm (use the paper).
- Reading a snippet of an IR (HLO or MLIR) and a profiler trace.
- Mark which tools and version-specific behaviours you verified.

### real-ai-chips-case-studies
Level: expert. Prerequisites: [systolic-arrays-dataflow, memory-systems-for-ai, interconnect-and-scale-out, numerics-for-ai, ai-compilers-and-software-stack].
- Use only primary public sources: conference papers, architecture whitepapers, Hot Chips and ISSCC material. Pick three to four chips with the strongest public documentation (for example the first-generation Google TPU paper, an NVIDIA data-centre GPU whitepaper, and one or two wafer-scale or dataflow designs with published papers). Never state a figure you have not seen in a source you opened; put the source and year beside each number.
- For each: the design goal, compute organisation, memory system, interconnect, numerics, software model, and the trade-offs that follow from them.
- A comparison along shared axes, and what the differences teach about design choices.
- How to read a Hot Chips talk or a whitepaper critically; how to turn a spec sheet into a roofline; why marketing numbers need translation.
- Explicitly state what is not publicly known.

### designing-an-ai-accelerator
Level: expert. Prerequisites: [real-ai-chips-case-studies, roofline-bottleneck-analysis, power-thermals-efficiency].
- The design process: define workloads and targets (latency, throughput, power, area, cost, time-to-market), analytical modelling (roofline, energy model), architecture choices (PE array size, dataflow, SRAM hierarchy and sizes, memory bandwidth, numerics, sparsity support, interconnect, host interface), design-space exploration and the real tools used for it (verify each tool exists and what it does: for example Timeloop/Accelergy, SCALE-Sim, MAESTRO).
- Early area, power and performance estimation methods and their error bars.
- The hardware–software interface (ISA versus command queue), compiler co-design, programming model.
- Build versus buy: IP blocks, RISC-V cores, interconnect, memory PHYs.
- A worked end-to-end sizing exercise for a small inference accelerator with every number computed.
- Evaluating against a GPU baseline fairly; typical failure modes (low utilisation, memory bottleneck, missing software).
- A design review checklist.

---

## Part 7: From design to silicon

### chip-design-flow-overview
Level: intermediate → advanced. Prerequisites: [fpga-architecture-and-flow, clocks-and-timing, designing-an-ai-accelerator].
- The digital ASIC flow end to end: specification, RTL, lint and CDC checks, verification, synthesis, DFT insertion, floorplan, placement, clock-tree synthesis, routing, static timing, power analysis, physical verification (DRC, LVS), signoff, tape-out (GDSII/OASIS), mask making, fabrication, wafer test, packaging, final test.
- Front end versus back end; what is iterated and why.
- The PDK: what it contains (device models, standard-cell libraries, technology files, design-rule decks); foundries and EDA vendors; open-source tools and PDKs (Yosys, OpenROAD, OpenLane, Magic, KLayout, SkyWater, GF, IHP: verify each).
- A table of file formats and what each holds (.v, .sdc, .lib, .lef, .def, .spef, .gds).
- IP reuse; scripts and automation; version control and continuous integration for hardware.
- How to read a flow diagram and a flow's log output.

### rtl-design-for-synthesis
Level: advanced. Prerequisites: [chip-design-flow-overview, verilog-systemverilog-basics].
- Writing RTL that synthesises predictably: separating combinational and sequential logic, avoiding latches, reset strategy (synchronous versus asynchronous, reset-domain issues), parameterisation, lint and coding standards.
- Pipelining and retiming; resource sharing versus unrolling; area–timing trade-offs.
- Handshakes: the valid/ready protocol and its rules, skid buffers, FIFOs (synchronous and asynchronous), arbiters; clock-domain-crossing practice.
- Datapath structures: MAC unit, adder trees, multipliers; fixed-point scaling.
- Low-power RTL: clock gating, operand isolation.
- RTL for an AI accelerator: processing element, buffers, DMA; high-level synthesis versus hand-written RTL.
- Correct short code examples (not compiled: flag them); X-optimism and simulation/synthesis mismatches.

### verification-uvm-formal
Level: advanced. Prerequisites: [rtl-design-for-synthesis, simulation-testbenches-waveforms].
- Why verification dominates project effort (cite a survey study only if you can read it; otherwise say it is widely reported and stay qualitative).
- Verification planning; directed versus constrained-random testing; testbench architecture (driver, monitor, scoreboard, reference model); functional and code coverage; assertions (SystemVerilog Assertions); UVM at the concept level (agents, sequences, phases, factory); formal verification (property checking, equivalence checking); emulation and FPGA prototyping; gate-level simulation; regressions and bug tracking.
- Verifying an AI accelerator: bit-exact reference models in Python, numerics corner cases, random layer shapes, performance checks.
- Open-source verification (cocotb, Verilator, formal tools: verify names and roles).
- How to read a coverage report and a failing assertion trace.

### synthesis-standard-cells
Level: advanced. Prerequisites: [chip-design-flow-overview, clocks-and-timing].
- What logic synthesis does: RTL to generic gates, optimisation, technology mapping to a standard-cell library; area, timing and power trade-offs; compile strategies.
- Standard cells: height and tracks, pin access, drive strengths, threshold-voltage flavours, special cells (clock-gating, level shifters, isolation, tap, filler); memories as macros.
- Reading a Liberty (.lib) file: timing arcs, delay as a table of input slew and output load, how to interpolate one entry (computed worked example), area, leakage and switching power.
- Constraints (SDC): clock definition, input/output delays, false and multicycle paths.
- Reading synthesis reports and a gate-level netlist; an open-flow example (Yosys with an open PDK: verify the tool and PDK names and what they report).

### physical-design-reading-layouts
Level: advanced. Prerequisites: [synthesis-standard-cells].
- Floorplanning (die and core size, aspect ratio, I/O pins, macro placement, power-grid planning), placement (global and detailed, utilisation, congestion), clock-tree synthesis (skew, insertion delay), routing (global and detailed, metal layers, preferred directions, vias), power distribution (rails, straps), antenna effects, design rules.
- The back-end-of-line metal stack: lower layers thin and local, upper layers thick and global (sourced), and why.
- How to read layouts: floorplan diagrams, a layout viewer (KLayout), layer colours, standard-cell rows, macro and I/O ring identification, congestion and timing maps; identifying blocks on a die photograph or floorplan of a real chip (cores, caches, memory macros, PHYs, I/O).
- Hierarchical design and partitioning for large AI chips.
- An open-flow (OpenLane/OpenROAD) results walk-through (verify steps and outputs).

### timing-closure-signoff
Level: advanced. Prerequisites: [physical-design-reading-layouts, clocks-and-timing].
- Static timing analysis: arrival and required times, slack, setup and hold, path groups, clock uncertainty; why STA replaces dynamic timing simulation.
- Variation: process–voltage–temperature corners, on-chip variation, multi-mode multi-corner analysis, crosstalk-induced delay.
- The closure loop: fixing setup (sizing, buffering, restructuring) and hold (delay insertion); engineering change orders.
- Reading a timing report line by line (computed worked example of slack).
- Other signoffs: static and dynamic IR drop, electromigration, DRC, LVS, ERC, density, logic-equivalence checking, reliability and ESD.
- A signoff checklist and what "meeting timing" means for a frequency target.

### dft-test-yield
Level: advanced. Prerequisites: [timing-closure-signoff].
- Why chips must be testable; defect types and fault models (stuck-at, transition); scan chains and scan flip-flops; ATPG and test compression; built-in self-test for logic and memory; boundary scan (IEEE 1149.1 JTAG).
- Test flow: wafer sort, final test, burn-in; automatic test equipment; test cost.
- Yield: defect density, the Poisson and Murphy yield models with computed examples of how yield falls with die area; binning and harvesting (redundant rows, disabled cores and SKU segmentation); wafer maps and how to read a bin map.
- Why yield and the reticle limit shape large AI chips and motivate chiplets (pointing forward).

### transistor-scaling-devices
Level: advanced. Prerequisites: [transistors-bjt-mosfet, cmos-logic-gates, power-thermals-efficiency].
- Moore's law and Dennard scaling: what each says, and why Dennard scaling ended; short-channel effects and leakage in planar MOSFETs.
- FinFET structure and why it improved gate control; gate-all-around nanosheet transistors; high-k metal gates and strain; backside power delivery; the research direction beyond (stay qualitative where uncertain).
- Process-node names versus real dimensions: why the names are marketing, with sourced explanation.
- Variability, SRAM scaling, cost per transistor trends (sourced and dated), energy per operation trends.
- How to read a device cross-section and a roadmap chart (IRDS and foundry material).

### manufacturing-lithography
Level: advanced. Prerequisites: [transistor-scaling-devices].
- From sand to wafer: silicon purification and crystal growth, wafer sizes; front-end process steps (oxidation, deposition, lithography, etch, ion implantation, CMP, annealing); back-end (copper damascene interconnect).
- Photolithography: resist, masks (reticles), scanners; resolution (Rayleigh criterion with numerical aperture and wavelength, computed); DUV immersion, multi-patterning; EUV at 13.5 nm: reflective optics and masks, vacuum (verify every claim from a primary or manufacturer source).
- Metrology, process control, cleanrooms, yield; fab cycle time and cost (sourced or qualitative); the foundry business model; the reticle limit and its effect on die size (sourced).
- How to read a process flow and a cross-section sequence.

### advanced-packaging-chiplets
Level: advanced. Prerequisites: [manufacturing-lithography, high-speed-signal-integrity, dft-test-yield].
- Package types: wire-bond, flip-chip, BGA, fan-out; thermal and mechanical roles of the package.
- 2.5D integration (silicon interposers, bridges), 3D stacking (TSVs, hybrid bonding), HBM integration; chiplets and die-to-die standards (UCIe: verify scope); why chiplets (yield, reticle limit, mixed process nodes, reuse) and their costs (latency, power, test, known-good-die).
- Mechanical and thermal issues: warpage, coefficient-of-thermal-expansion mismatch, underfill, heat removal from stacks.
- Power delivery to the package.
- How to read a package cross-section drawing and an interposer floorplan.
- Tie back to the 3D chip package preview already in the site.

### analog-mixed-signal-blocks
Level: advanced. Prerequisites: [op-amps-analog-basics, sensors-adc-dac, clocks-and-timing, high-speed-signal-integrity].
- The analog blocks inside a digital AI chip: PLLs and DLLs (phase detector, charge pump or digital loop, VCO, divider; jitter), SerDes (serialiser, clock recovery, equalisation, PAM4 signalling), memory and PCIe PHYs, ADCs/DACs, regulators and bandgap references, temperature sensors, I/O cells and ESD protection, eFuse.
- Why they limit system bandwidth and clocking.
- How analog design differs from digital: schematic and simulation driven (SPICE), manual layout, PVT and Monte Carlo analysis, matching and noise.
- How to read block diagrams of a PLL and a SerDes link.
- Guidance on how much analog knowledge an AI chip designer needs.

### tapeout-economics-open-silicon
Level: advanced. Prerequisites: [chip-design-flow-overview, physical-design-reading-layouts, timing-closure-signoff].
- What tape-out means; the non-recurring costs (masks, EDA licences, IP, team time) versus unit costs (use sourced estimates or stay qualitative); schedules; what happens after tape-out (first silicon, bring-up, qualification, production).
- Multi-project wafer shuttles and the ecosystem for small designs: verify current programs (for example Tiny Tapeout, Europractice, and any open-silicon shuttle services) and their current status before describing them; verify which open PDKs exist and their processes.
- The open-source toolchain for a small design end to end (Yosys, OpenROAD/OpenLane, Magic, KLayout, Verilator): what a learner can actually build.
- Business models: fabless, IDM, foundry, IP licensing (proprietary versus RISC-V).
- A concrete roadmap for a learner's first tape-out.

### career-path-ai-chip-designer
Level: advanced. Prerequisites: [big-picture, designing-an-ai-accelerator, tapeout-economics-open-silicon].
- A map of roles (architecture and performance modelling, RTL design, verification, physical design, DFT, analog/mixed-signal, compiler and runtime, performance engineering, packaging, product/test) and how an AI/ML engineer's background maps onto each.
- Skill ladders from foundation to expert, and learning paths by target role.
- Portfolio projects that demonstrate real skill, in order: a RISC-V CPU on an FPGA, a small systolic-array accelerator, running a design through an open ASIC flow, a Tiny-Tapeout-class submission, a quantisation or roofline study of a real model, contributions to open hardware projects (verify each project exists and is active before naming).
- Resources: books, courses, papers, conferences (ISCA, MICRO, HPCA, ASPLOS, ISSCC, Hot Chips, DAC), communities; how to read an architecture paper.
- Interview preparation by role; honest, sourced remarks on the job landscape (no salary numbers unless sourced).
- A final checklist: what the learner should now be able to do.
