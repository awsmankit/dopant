---
title: "Debugging hardware and bringing up a new board"
summary: A systematic method for finding faults, a power-on checklist for a new board, what each bench tool reveals, the signatures of common assembly faults, and how first-silicon bring-up applies the same discipline.
level: intermediate
minutes: 50
prerequisites: [pcb-design-and-reading, signals-and-oscilloscope]
reviewed: 2026-11-27
sources:
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (Microchip, 2020): clock fuses, serial programming, signature bytes, supply current | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - OpenOCD documentation, Debug Adapter Configuration (JTAG and SWD signals, transports, adapter speed) | https://openocd.org/doc/html/Debug-Adapter-Configuration.html
  - OpenOCD documentation, TAP Declaration (scan chain and IDCODE) | https://openocd.org/doc/html/TAP-Declaration.html
  - JTAG (IEEE 1149.1: TAP signals, IDCODE, boundary scan) | https://en.wikipedia.org/wiki/JTAG
  - ESD Association, Part 3: Basic ESD Control Procedures and Materials | https://www.esda.org/esd-overview/esd-fundamentals/part-3-basic-esd-control-procedures-and-materials/
  - ANSI/ESD S20.20-2007 (human body model definition), copy hosted by Bystat | https://www.bystat.com/pdf/S2020-2007.pdf
  - Efabless caravel_board repository (bring-up of an open-source test chip on an evaluation board) | https://github.com/efabless/caravel_board
  - Soldering (cold joints and what a good joint looks like) | https://en.wikipedia.org/wiki/Soldering
---

## Why this matters

A newly built board does not work the first time as often as it does. The skill that separates people who finish hardware projects from people who stall is not cleverness but method: make the problem smaller, change one thing at a time, and write down what you saw. Software engineers already have a debugging habit. The hardware version differs in three ways. You often cannot see the state (there is no debugger until the chip runs), a fault can be physical (a solder bridge, a swapped part) and not logical, and a careless first power-up can destroy the thing you are debugging.

For AI hardware the link is direct. An accelerator board or a first-silicon chip goes through the same sequence: power rails, clocks, reset, a debug port, a first program, then the subsystems one by one. The people who bring up a new accelerator, from the board to the memory interfaces to the first matrix multiply, use the same discipline at a larger scale: checkpoints in order, one change at a time, and logs. If you are going to design chips, you will also need to design the hooks that make bring-up possible, such as test points on a board and debug access on a chip.

## What you will be able to do

- Apply a hypothesis-driven method, including a binary search along a signal path.
- Run a bring-up checklist on a new board and know what to measure at each step.
- Choose the right tool (meter, bench supply, scope, logic analyzer, thermal camera, debug probe, serial console) for a symptom.
- Recognise the symptoms of common assembly and design faults.
- Use a debug port (SWD or JTAG, or ISP on the ATmega328P) to confirm a chip is alive.
- Work safely: ESD and basic bench hazards.
- Read logs, captures and debug-port output, and diagnose a failure from its symptoms.

## Core ideas

### The method: observe, hypothesise, isolate, test, record

1. **Observe.** State exactly what happens and what you expected: "the LED never blinks" is weaker than "VCC is 5.0 V, the crystal pin shows no oscillation, the programmer cannot read the device signature". Write down measurements with units.
2. **Hypothesise.** List the possible causes, from most likely to least, with a cost for testing each. The most common causes are the boring ones: power, ground, reset, clock, a wrong connection, a part in backwards.
3. **Isolate.** Cut the problem down. Disconnect everything that is not needed. Test one block at a time.
4. **Test one thing.** Change one variable per experiment. If you change two things and it starts working, you have not learned which one mattered.
5. **Record.** Keep a log: date, board number, what you changed, what you measured, the result. A bug that comes back is much cheaper if the log shows what fixed it.

**Binary search along a signal path.** A signal that should travel from A to B goes through a series of stages, for example a microcontroller pin, a series resistor, a connector, a cable, another connector, a level shifter and a sensor. Measure in the middle. If the signal is right there, the fault is in the second half; if it is wrong, in the first half. Each measurement halves the search space, so eight stages need at most three measurements. The same idea applies to power (is the rail present at the regulator output, at the chip pin?), to clocks and to a boot sequence (does it reach step 5 of 10?). The method needs *known good* references: you need to know what the correct signal looks like, which is why the datasheet and the schematic are the first documents you open.

**Defects live where things changed.** Boards are made of things that worked in isolation (a verified reference design, a tested module). If an old design plus one change fails, suspect the change. This is also why bring-up is done in layers: confirm the lowest layer (power) before the next one (clock), so that when something fails you know which layer is responsible.

### A bring-up checklist for a new board

Practitioner guides generally follow this order, and each step has a reason: the cheap, safe checks come first, because a mistake in a later step can destroy the board and hide the evidence. It is a good practice, not a standard.

**0. Before the board arrives.** Check that the design has test points on every rail, on reset and on the clocks, and a way to cut power to sections. Have the schematic, the layout, the bill of materials and the datasheets of the main parts to hand. Prepare a log sheet.

**1. Visual inspection.** With magnification and good light, check each part against the layout: pin-1 orientation on every IC, polarity on every diode, LED and electrolytic capacitor, missing or misplaced parts, bridges between fine-pitch pins, and the quality of each joint. A good joint looks smooth, bright and shiny, with a concave fillet; a cold joint is dull and sometimes cracked or pock-marked, and "may conduct only intermittently", in the words of the soldering reference in the sources. Reversed ICs and polarised parts are the most common assembly errors, and the most destructive when power is applied.

**2. Unpowered checks.** Measure the resistance from each power rail to ground with the board unpowered. A reading near zero ohms on a rail that should not be a short means stop and find the short before power. Remember that other circuitry is in parallel with whatever you measure (the parallel rule from the dividers chapter), so a measured value is a lower bound on any single path. Check that nets which should be connected are connected (continuity) and that ones that should not be are not, especially adjacent pins on fine-pitch parts and the power rails to each other.

**3. First power with a current limit.** Use a bench supply with an adjustable current limit, set the voltage to the intended rail and the current limit just above what the board should draw. For the ATmega328P, for instance, the datasheet's Table 29-8 lists an active supply current of 5.2 mA typical and 9 mA maximum at 8 MHz and 5 V; with an LED or two a limit of 50 mA is generous and still protects the board. The limit tells you the resistance of any fault: a supply in constant-current mode with the voltage pulled down to V at I = 50 mA sees an effective resistance of V / 50 mA. A 5 V supply with a 50 mA limit goes into current limit if the load is below 5 V / 0.05 A = 100 Ω. If the voltage reads 0.9 V at 50 mA, something is pulling the rail down through about 18 Ω, which is a fault and not a load. Raise the voltage gradually if the supply allows it, watching the current. Touch nothing yet, but note if anything is getting warm.

**4. Rails.** With the board powered, measure each rail at the chip's pins, not at the regulator: a rail can be fine at one end and low at the pins because of resistance or a bad joint. Check that every supply pin of the chip is at the right voltage, including the analog supply pins (for the ATmega328P, VCC, AVCC and the grounds). Look at the rail with an oscilloscope, DC-coupled, for the ramp-up (monotonic, no large overshoot), noise and ripple. If there are several rails, check their sequence.

**5. Reset and clock.** Reset should be at its inactive level after power-up and should change when you press the button. The clock should be present with the right frequency and amplitude. For a crystal, use a low-capacitance probe or a high-impedance buffer on the output pin, because the probe's capacitance can stop the oscillation. When there is no oscillation, suspect the crystal's load capacitors, the fuse settings that choose the clock source and the parts' footprints.

**6. Programming and debug port.** Connect a programmer or debug probe and read the chip's identity. For the ATmega328P over ISP, that is the three signature bytes 0x1E, 0x95, 0x0F. For an ARM-based chip over SWD or JTAG, it is the IDCODE. A successful read proves that power, ground, clock, reset and the debug wiring are all working, which is why it is the first real success. If it fails, go back to steps 4 and 5.

**7. Hello world.** Load the smallest program that proves the processor runs: toggle one pin that you can see with a scope or an LED, and send one message from the serial port. A blink with a measured period also confirms the clock frequency. Do not start with the complicated firmware.

**8. Peripherals one at a time.** Bring up each peripheral and each bus with its own minimal test, in order of dependency: memory before things that use memory, the serial console before the rest, each sensor on its bus with a logic analyzer connected. Change one thing at a time.

**9. Stress and soak.** Run the board hot, cold (within its ratings), under load, with the supply at the minimum and maximum of the specification, and for long enough to see intermittent faults. A board that works only when cold or only when freshly powered has not passed.

```figure
id: bring-up-flowchart
kind: diagram
what: A vertical flowchart of the bring-up sequence with decision diamonds. Boxes in order - 1 Visual inspection, 2 Unpowered resistance checks (rail to ground), 3 First power with current limit, 4 Rails at chip pins, 5 Reset and clock, 6 Read device ID over debug port (ATmega328P signature 0x1E 0x95 0x0F, or JTAG/SWD IDCODE), 7 Hello world (blink and serial message), 8 Peripherals one at a time, 9 Stress and soak. After each of steps 2 to 6, a diamond asks "OK?" with the No branch going to a box "Stop, find the cause, log it, fix, repeat this step". A side note on step 3 reads "Short if V/I is low: 0.9 V at 50 mA is 18 ohm".
teaches: The order of bring-up checks and the rule that each stage must pass before the next starts.
```

### The bench tools and what each reveals

| Tool | Reveals | Watch out for |
|---|---|---|
| Multimeter | DC voltage, resistance and continuity (power off), diode drop, current (in series) | Resistance in-circuit is affected by parallel paths; never measure resistance on a powered board; the current range puts a resistance in series with the circuit |
| Bench supply with current limit | Supply current, fault resistance (from V and I in limit), a safe first power-up | A supply that is limited too high does not protect the board |
| Oscilloscope | Voltages versus time: rail ramps, noise, clocks, edges, reset timing | Probe grounding and loading (see the scope chapter); a crystal pin is sensitive to probe capacitance |
| Logic analyzer | Many digital lines at once, protocol decoding (UART, I²C, SPI), timing relationships | It shows logic levels, not analog quality: a slow or ringing edge may decode correctly or incorrectly depending on the threshold |
| Thermal camera | Where heat is produced: a short, a reversed or overloaded part, a regulator in trouble | Shiny metal surfaces reflect and read wrongly; use it as a map of hot spots, not for exact temperature |
| Debug probe (SWD, JTAG, ISP) | Chip identity, run control, breakpoints, memory and register access | The debug connector pinout and the target voltage must match |
| Serial console | The firmware's own account of what it is doing | It only works if the clock, baud rate and wiring are right |

**Debug ports.** A **debug probe** is a small adapter that connects a computer to the chip's debug interface. **JTAG** (IEEE 1149.1) uses a test access port (TAP) with TCK (clock), TMS (mode select, which steps a state machine), TDI (data in) and TDO (data out), and an optional TRST (reset). Several chips can be daisy-chained on the same port, forming a scan chain. Besides debugging, JTAG supports **boundary scan**, access to the pins of a chip so that board-level shorts and opens can be tested. **SWD** (Serial Wire Debug) is an ARM-specific two-wire alternative using SWDIO and SWCLK; OpenOCD describes it as a transport that exposes one debug access point. The chip's **IDCODE**, an optional 32-bit register, carries a manufacturer code, a part number and a version. Reading it is the standard first test: OpenOCD's documentation lets you declare the IDCODE you expect, "since it lets OpenOCD tell when the scan chain it sees isn't right". A tool that reports an all-ones or all-zeros chain typically means that TDO is stuck or floating: check power, ground and wiring first. The probe's clock speed is a setting: OpenOCD treats the value as a ceiling, in kHz, and a slower speed is the first thing to try on a marginal connection.

The ATmega328P has no JTAG, but it has two other ways in. **ISP** (in-system programming) uses the SPI pins (MOSI on PB3, MISO on PB4, SCK on PB5) and RESET: the programmer holds RESET low and sends the four-byte Programming Enable instruction 0xAC 0x53 0x00 0x00. If the chip is in sync, it echoes the second byte, 0x53, back on MISO while the third byte is sent. The device signature is then read with the Read Signature Byte instruction, and the three bytes for the ATmega328P are 0x1E, 0x95 and 0x0F. **debugWIRE** gives on-chip debugging over the RESET pin. The Arduino Uno exposes ISP on its ICSP headers.

```figure
id: debug-port-connections
kind: schematic
what: Three small connection diagrams side by side. (a) JTAG - a probe block with pins TCK, TMS, TDI, TDO, optional TRST, optional SRST, GND and VTref wired to the same-named pins of a target chip, with two chips daisy-chained TDO to TDI to show a scan chain. (b) SWD - a probe with SWDIO, SWCLK, GND, VTref and nRESET wired to a target. (c) AVR ISP - a programmer with MOSI, MISO, SCK, RESET, VCC and GND wired to the ATmega328P pins PB3, PB4, PB5, RESET (pin 1), VCC and GND, with a note "RESET low, then 0xAC 0x53 0x00 0x00, expect 0x53 echoed".
teaches: Which signals each debug interface needs, how to wire them, and how a scan chain is formed.
```

### Common faults and their signatures

| Fault | What it is | Typical signature |
|---|---|---|
| Cold joint | A solder joint that never properly wetted; dull, cracked or lumpy | Intermittent behaviour that changes when the board is tapped, flexed or warmed; a pin that reads open on a continuity test |
| Solder bridge | Excess solder joining adjacent pads or pins | Two nets that should differ behave identically; a rail-to-ground short; a pair of pins with near-zero resistance between them |
| Tombstoning | During reflow one end of a small chip component lifts and the part stands on one pad, because the solder on its two pads does not melt and pull equally | One side open: a missing resistor or capacitor in the circuit, visible on inspection |
| Reversed or rotated part | A diode, electrolytic capacitor, LED or IC mounted the wrong way | A hot IC, a rail that collapses, a part that heats immediately or no function; capacitors can fail violently |
| Missing decoupling | A bypass capacitor not fitted or too far from the pin | Resets and crashes under load, noisy rails on the scope, bit errors that depend on activity |
| Floating input | An input pin with nothing defining its level | Random readings, extra supply current, behaviour that changes when you touch the board |
| Wrong pull-up or pull-down | A value that is too large, too small, or the wrong polarity | I²C edges too slow or too weak (see the buses chapter), a button that reads inverted, a device that does not respond |
| Ground loop or measurement ground problem | Two ground connections forming a loop that picks up current or noise; a scope clip lead forming an antenna | A mains-frequency component on a measurement, a signal that looks different when a probe ground is moved |
| Wrong clock source | Fuse or register set for a clock that is not present | The chip does not respond to the programmer and the clock pin shows nothing |

The ground-loop row deserves one more sentence: if a measurement changes when you move the probe's ground clip or connect another instrument, suspect the measurement before suspecting the circuit.

**Finding a short.** A short between a rail and ground is hard to see. One method, with a current-limited supply, is to inject a known current through the shorted rail (for example 1 A with the supply voltage turned low) and measure the voltage along the copper with a sensitive meter. A 1 oz copper layer has a sheet resistance of 0.48 mΩ per square (computed in the PCB chapter), so 1 A produces 0.48 mV per square of trace: the voltage falls towards the short, and the point with the lowest voltage is where the current goes. A thermal camera on the injected board gives the same answer, since the short dissipates the power. Common culprits are a failed ceramic bypass capacitor or a solder bridge under a part.

### Safety, ESD and lab habits

**Electrostatic discharge.** Static charge on a person or tool can destroy a chip without any visible mark. The standard model for a charged person, the **human body model** in ANSI/ESD S20.20, is a 100 pF capacitor discharged through a 1500 Ω resistor. For a 2 kV charge the model gives a peak current of 2000 / 1500 = 1.33 A, an energy of ½ × 100 pF × (2000 V)<sup>2</sup> = 200 µJ and a time constant of 1500 × 100 pF = 150 ns, which matches the roughly 150 ns pulse the standard describes. The ESD Association's basic rules: work in an ESD-protected area, ground personnel (seated people with a wrist strap, normally with a 1 MΩ series resistor), keep parts in shielding bags until they are needed, and keep ordinary insulators away. The Association states plainly that wrist straps must not be used if the operator is exposed to circuits of 250 V or more. On a bench with mains-powered or high-voltage circuits, safety trumps ESD protection.

**Other hazards.** A hot soldering iron and flux fumes (use ventilation); electrolytic capacitors and diodes connected backwards can fail violently, so check polarity before power; lithium cells can ignite when shorted or damaged, so use proper chargers and current limits; and anything connected to mains is outside the scope of this course. Do not probe mains-connected circuits without proper training, isolation and equipment.

**Lab habits.**

- **Keep a notebook,** paper or digital, with a page per board: serial number, date, changes, measurements, photos of rework.
- **Label test points** on the board and on the schematic with the same name.
- **Version everything.** Keep schematics, layout, firmware and bring-up scripts in version control, and tag the version that was built. A board that you cannot link to a commit cannot be debugged reliably later.
- **Photograph before you rework.** Rework (cut traces, jumper wires, swapped parts) should be recorded as a numbered change list that feeds the next revision.
- **Change one thing at a time**, and put it back if it did not help.
- **Prefer reversible steps.** A jumper wire can be removed; a cut trace cannot easily be restored.

### First silicon: the same discipline at a larger scale

When a chip comes back from the fab (**first silicon**), the engineers do what you do with a board: mount it on a test or evaluation board, apply power with a current limit and in the right order, confirm the clock and reset, reach the debug port, run a first program and bring up the subsystems one by one. The Efabless `caravel_board` repository, which documents the bring-up of open-source test chips on an evaluation board, shows the pattern at small scale: a 10 MHz clock supplied by an oscillator, 1.8 V and 3.3 V rails from two regulators (with board traces that must be cut if you supply those rails externally), and a Python flash tool that programs the board's flash through the chip's housekeeping SPI interface, followed by a blink firmware example. The sequence for a large chip is the same with more steps: power rails in the specified order, PLL lock, reset release, debug access (JTAG with an IDCODE read), on-chip SRAM before external memory, then memory interfaces and high-speed links. Practitioner accounts describe it this way; there is no single standard.

What changes is what you can do about a fault. A board can be reworked with a soldering iron; a chip cannot. There is no probe point inside, and a fix often means a new mask revision, which is slow and costly, or a workaround in firmware. The tools available are the ones designed into the chip in advance: scan chains, built-in self-test, on-chip monitors, configurable clocks and voltages, boot modes and debug access. Which is why the design-for-test chapter, later in the course, matters for the people who will do the bring-up. The habits carry over: checkpoints in order, one change at a time, a log, and known-good references.

## How to read logs, captures and debug-port output

**A scope capture of a power-up.** Read it in order: which trace is which (name every channel and its scale), what is the trigger, then the sequence. A healthy power-up shows each rail rising monotonically in a few milliseconds without overshoot, rails in the intended order, the reset line staying low until all rails are valid and then going high, and the clock starting before reset is released. Check the numbers against the specifications: rail voltage within its tolerance, rise time within the regulator's range, reset pulse longer than the chip's minimum. A rail that rises then collapses is a short or an overload; a rail that rings is a decoupling or layout problem (see the previous chapters).

```figure
id: power-up-scope-capture
kind: waveform
what: An oscilloscope-style capture over 50 ms with four channels, illustrative values. Ch1 5 V input rising in 1 ms; Ch2 3.3 V LDO output rising 2 ms after Ch1 and settling at 3.3 V with no overshoot; Ch3 reset line low until 20 ms after Ch2 is valid, then rising high; Ch4 16 MHz crystal oscillation starting 4 ms after Ch2 with amplitude growing over about 2 ms. Cursors mark the 20 ms reset delay. A second panel shows a faulty case - the 3.3 V rail rising to 1.2 V then collapsing, with the 5 V input sagging, labelled "current limit hit".
teaches: How to read a power-up sequence on a scope and what a healthy and a faulty ramp look like.
```

**A logic-analyzer capture or a serial log.** Identify the protocol and its settings, then check framing before content. A UART log full of the wrong characters at the right length usually means a baud-rate mismatch (the buses chapter lists the errors to expect); a log that never appears means a wiring, power or clock fault. An I²C decode that shows NACK at the address byte points to wiring, address or pull-ups, as the buses chapter explains.

**Debug-port output.** A probe tool normally reports the chain it found: the number of TAPs and their IDCODEs. Compare the IDCODE with the datasheet or the vendor's configuration file. All ones or all zeros usually means no response (power, wiring or reset). A different but plausible IDCODE usually means a different chip revision or part than expected. For the AVR ISP, a signature of 0x1E950F is an ATmega328P; anything else means either no communication or a different part.

## Worked example: an ATmega328P board that the programmer cannot find

A new board has an ATmega328P in the 28-pin package, a 16 MHz crystal and a 6-pin ISP header. The programmer reports that it cannot read the device signature (expected 0x1E, 0x95, 0x0F). These steps follow the method and the numbers are from the datasheet. The board is illustrative.

1. **Observe.** Nothing blinks. The programmer says it cannot enable programming. Note the board's current: 0 mA would mean no power, a big current would mean a fault. Suppose the supply (set to 5 V, 50 mA limit) shows 5.00 V and 3 mA: the chip is powered and not shorted, but a 3 mA draw is not decisive.
2. **Check the cheap things first.** Visual: pin 1 of the chip is at the notch, the crystal and its capacitors are present, ISP header pin 1 matches the programmer's cable. Measure VCC (pin 7), AVCC (pin 20) and the two grounds (pins 8 and 22) at the chip: all 5.0 V or 0 V. Power is fine.
3. **Check reset.** RESET (pin 1) idles high through a pull-up. During a programming attempt, the programmer must pull it low. A scope shows it staying high, so the programmer is not reaching the pin: probe the ISP header, then the trace. Suppose RESET does go low: the next step.
4. **Check the programming clock against the datasheet.** The ISP instruction needs SCK with high and low periods longer than 2 CPU clock cycles when the CPU clock is below 12 MHz (3 cycles at 12 MHz or more). So SCK must be slower than f<sub>CK</sub> / 4 for a slow chip clock: at the factory default of 1 MHz (internal 8 MHz RC with the CKDIV8 fuse programmed, the datasheet's default) the limit is 250 kHz, at 8 MHz it is 2 MHz, at 16 MHz it is 2.67 MHz. If the programmer defaults to a faster SCK (many do), programming fails on a factory-fresh chip. Capture SCK, MOSI and MISO with a logic analyzer: measure the SCK period, and slow the programmer's clock if it is too fast (every ISP programmer and avrdude has a setting for this; look it up for yours).
5. **Look at MISO.** With the clock slow enough, the 4-byte instruction 0xAC 0x53 0x00 0x00 should return 0x53 on MISO during the third byte. No echo means the chip is not in sync: check that the three wires are not swapped (MOSI is PB3, MISO is PB4, SCK is PB5) and that MISO is not shorted. An echo, then a signature of 0x1E950F, would complete the task.
6. **The clock source.** Suppose the board was built with the crystal fuses set by a previous experiment, and the crystal is not oscillating. The datasheet says that, depending on the CKSEL fuses, a valid clock must be present for serial programming. A chip configured for an external crystal with a dead crystal circuit cannot be programmed. The fix is to make a valid clock available and then reprogram the fuses: fit or repair the crystal circuit or, as a recovery method widely used with AVR chips, drive XTAL1 from an external oscillator (check the External Clock section of the datasheet for the requirements). Check the crystal pin with a low-capacitance probe: a sine wave at the crystal frequency means it is running; a flat line means it is not.
7. **Record.** Log the cause (SCK too fast for a 1 MHz chip; fuses for the wrong clock), the fix and the setting for the next board. Add test points on RESET, SCK and the crystal to the next revision.

The same process, with different numbers, is how you debug an accelerator board that fails to enumerate on PCIe: power rails, reference clock, reset timing, then link training.

For a first sketch to prove the processor runs once programming works:

```cpp
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(500);
  digitalWrite(LED_BUILTIN, LOW);
  delay(500);
  Serial.println("alive");      // one line per second
}
```

Measure the LED pin period with a scope: it should be 1.000 s per cycle if the clock is as configured. If the chip is running from the 1 MHz default, `F_CPU` in the build is still 16 MHz, and the real period would be 16 times longer (16 s), which is itself a diagnostic: it tells you the clock is not what the software assumes.

## Common mistakes

- **Powering up without a current limit,** or with the limit set far above the expected current.
- **Skipping the unpowered resistance check,** then discovering the short with smoke.
- **Measuring rails at the regulator** and not at the chip pins.
- **Changing several things at once,** so that the fix cannot be attributed.
- **Starting with the whole firmware.** If it does not work, you do not know whether the hardware or the software is at fault. Use a minimal test first.
- **Probing a crystal with a heavy probe,** which stops it and makes a working clock look dead.
- **Believing the schematic instead of the board.** Check the footprint, the part marking and the orientation, not only the drawing.
- **Treating an intermittent fault as fixed because it went away.** Without a cause that you have identified and tested, it is likely to return.
- **No log and no version control,** so the same bug is debugged again on the next board.
- **Using an ESD wrist strap around hazardous voltages.**
- **Assuming that all-ones or all-zeros from a debug port is a software problem.** It is almost always a power, reset, clock or wiring problem.

## Check yourself

<details><summary>1. A bench supply set to 3.3 V with a 100 mA limit shows 0.40 V and 100 mA when a board is connected. What is the effective resistance of the fault, and what is your next step?</summary>

The supply is in current limit and the rail is pulled down to 0.40 V at 100 mA, so the effective resistance is 0.40 V / 0.100 A = 4 Ω. A healthy 3.3 V rail should not look like 4 Ω, so something is shorting or heavily loading it: a failed bypass capacitor, a solder bridge, a reversed part. Turn the supply off and measure rail to ground resistance with the meter, inspect the parts on that rail, and use the current-injection or thermal-camera method to find the location. Do not raise the current limit to get the board to start.
</details>

<details><summary>2. An ISP programmer works on one new ATmega328P board and fails on another that is built the same way. The first runs from the internal oscillator; the second has the CKSEL fuses set for an external crystal that is not populated. Explain the failure using the datasheet.</summary>

Serial programming requires a valid CPU clock, which depends on the CKSEL fuses. On the second board the chip is waiting for an oscillation that never starts, so it never responds to the Programming Enable instruction (no 0x53 echo). The fix is to make a valid clock available (fit the crystal and its load capacitors, or drive XTAL1 from an external oscillator as a recovery method) and then program the fuses back to the internal oscillator.
</details>

<details><summary>3. You send a signal through six stages and it is wrong at the output. You have a scope and may measure at any stage boundary. How many measurements does the binary search need at most, and where do you measure first?</summary>

Measure at the boundary after stage 3 (halfway). If it is right there, the fault is in stages 4 to 6; if wrong, in stages 1 to 3. Then halve again. With six stages, at most three measurements (⌈log<sub>2</sub> 6⌉ = 3) identify the stage. This assumes only one fault and that you know what the correct signal looks like at each boundary.
</details>

<details><summary>4. A new ATmega328P is at its factory-default fuses. Your programmer's SCK is 500 kHz. Will serial programming work? What is the highest SCK frequency allowed and why?</summary>

At the factory default the CPU clock is 1 MHz (8 MHz internal RC with CKDIV8 programmed). Serial programming requires both the low and high SCK periods to be longer than 2 CPU clock cycles (for f<sub>CK</sub> below 12 MHz), so the SCK period must exceed 4 CPU cycles: f<sub>SCK</sub> < 1 MHz / 4 = 250 kHz. At 500 kHz the SCK period is 2 µs, only 2 CPU cycles, with 1 µs (1 cycle) per phase, which violates the requirement, so programming will not work reliably. Slow the programmer to 250 kHz or less (or lower for margin).
</details>

<details><summary>5. A technician touches a board with a 4 kV static charge. Using the human body model, what is the peak current and energy delivered?</summary>

The model is 100 pF through 1500 Ω. Peak current = 4000 V / 1500 Ω = 2.67 A. Energy = ½ × 100 × 10<sup>−12</sup> × 4000<sup>2</sup> = 800 µJ. The discharge lasts about 150 ns (R × C). The energy is small in absolute terms but the current and the speed are enough to damage the oxide in a chip, which is why you ground yourself, use shielding bags and follow ESD practice.
</details>

<details><summary>6. A debug tool reports "all ones" when you try to read the IDCODE of a chip on a new board. Give three hardware causes in the order you would check, and say what you would measure.</summary>

(1) Power: measure the chip's supply pins and the probe's VTref pin; a chip with no power cannot drive TDO. (2) Wiring: check continuity for TCK, TMS, TDI, TDO and ground between the probe connector and the chip pins, and the pin numbering of the connector (a swapped or mirrored header is common); look at TCK on the scope to see that the probe is clocking. (3) Reset and clock: measure the reset line (it may be held low by a supervisor or a stuck button) and the chip's clock; some chips need a clock for the debug logic. Then try a slower adapter speed.
</details>

## Go deeper

**Practice.** Build a small ATmega328P board on a breadboard or a prototyping board from the datasheet's pin diagram and the Uno reference, and bring it up following the checklist: unpowered resistance checks, a current-limited first power-up, reset and crystal, ISP signature read, the blink sketch. Deliberately introduce one fault at a time (a missing decoupling capacitor, a reversed LED, a crystal removed, the fuses set for a missing crystal on a spare chip) and write down the signature of each. This is the quickest way to learn what faults look like.

**Tools worth learning.** OpenOCD (open source) for JTAG and SWD debugging, with its documentation (listed in the sources); a USB logic analyzer with PulseView or similar free software; and a current-limited bench supply. If you work with ARM-based boards, a low-cost SWD probe and the vendor's debug connector pinout are the first things to buy.

**Read real bring-up material.** The Efabless caravel_board repository (in the sources) is an open example of bring-up of a custom chip on an evaluation board. Compare its checklist with the one above.

**Where this goes next.** The digital logic part starts with CMOS logic gates and builds up to Verilog and FPGAs, where debugging moves from a probe on a wire to waveforms in a simulator, in the chapter on simulation, testbenches and waveforms. The silicon chapters on design for test and on the chip design flow show the test and debug hooks that make first-silicon bring-up possible.
