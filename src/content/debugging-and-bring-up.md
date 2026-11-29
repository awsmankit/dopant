---
title: "Debugging hardware and bringing up a new board"
summary: A systematic method for finding faults, a power-on checklist for a new board, what each bench tool reveals, the signatures of common assembly faults, and how first-silicon bring-up applies the same discipline.
level: intermediate
minutes: 25
format: lessons
prerequisites: [pcb-design-and-reading, signals-and-oscilloscope]
needs:
  - using an oscilloscope and probe | signals-and-oscilloscope
  - what a short circuit does | voltage-current-resistance
  - decoupling capacitors | power-supplies-regulators
  - logic levels | signals-and-oscilloscope
  - what a clock signal is | waves-and-frequency
  - a microcontroller and its pins | microcontrollers-arduino
reviewed: 2026-11-29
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

A new board often does not work the first time. What finishes hardware projects is method: measure, halve the problem, change one thing, write it down. An AI accelerator board, or a first chip back from the factory, is brought up the same way: rails, clocks, reset, debug port (the pins a programmer or debugger plugs into), first program.

## What you will be able to do

- Find a fault by measuring, halving the search each time.
- Bring up a new board in a safe order, from inspection to first firmware.
- Recognise common assembly faults and the step that catches each.

## Measure before you guess

Write down what you measured, with units, before you guess a cause. To find where a signal goes wrong, measure in the middle of the chain: each reading clears half the suspects.

```figure
id: signal-chain-half-split
kind: interactive
what: A signal chain of six stages from a microcontroller pin to a sensor (MCU pin, series resistor, connector, cable, connector, level shifter) with a clickable test point after each stage; the last one, at the sensor, is known to be wrong. One stage hides a fault. Clicking a test point shows a small scope trace there (the right 3.3 V or 1.8 V square wave, or a flat line), greys out the stages it clears and counts the measurements against the worst case of three.
teaches: Measuring halfway along the suspects halves the search each time, so six stages need at most three measurements, and only if you know what the right signal looks like at each point.
```

<details class="more"><summary>More detail: the method, the bench tools and lab habits</summary>

1. **Observe.** State exactly what happens and what you expected: "the LED never blinks" is weaker than "VCC is 5.0 V, the crystal pin shows no oscillation, the programmer cannot read the device signature". Write down measurements with units.
2. **Hypothesise.** List the possible causes, from most likely to least, with a cost for testing each. The most common causes are the boring ones: power, ground, reset, clock, a wrong connection, a part in backwards.
3. **Isolate.** Cut the problem down. Disconnect everything that is not needed. Test one block at a time.
4. **Test one thing.** Change one variable per experiment. If you change two things and it starts working, you have not learned which one mattered.
5. **Record.** Keep a log: date, board number, what you changed, what you measured, the result. A bug that comes back is much cheaper if the log shows what fixed it.

**Binary search along a signal path.** Measure in the middle. If the signal is right there, the fault is in the second half; if it is wrong, in the first half. Each measurement halves the search space, so eight stages need at most three measurements. The same idea applies to power (is the rail present at the regulator output, at the chip pin?), to clocks and to a boot sequence (does it reach step 5 of 10?). The method needs *known good* references: you need to know what the correct signal looks like, which is why the datasheet and the schematic are the first documents you open.

**Defects live where things changed.** Boards are made of things that worked in isolation (a verified reference design, a tested module). If an old design plus one change fails, suspect the change.

| Tool | Reveals | Watch out for |
|---|---|---|
| Multimeter | DC voltage, resistance and continuity (power off), diode drop, current (in series) | Resistance in-circuit is affected by parallel paths; never measure resistance on a powered board; the current range puts a resistance in series with the circuit |
| Bench supply with current limit | Supply current, fault resistance (from V and I in limit), a safe first power-up | A supply that is limited too high does not protect the board |
| Oscilloscope | Voltages versus time: rail ramps, noise, clocks, edges, reset timing | Probe grounding and loading (see the scope chapter); a crystal pin is sensitive to probe capacitance |
| Logic analyzer | Many digital lines at once, protocol decoding (UART, I²C, SPI), timing relationships | It shows logic levels, not analog quality: a slow or ringing edge may decode correctly or incorrectly depending on the threshold |
| Thermal camera | Where heat is produced: a short, a reversed or overloaded part, a regulator in trouble | Shiny metal surfaces reflect and read wrongly; use it as a map of hot spots, not for exact temperature |
| Debug probe (SWD, JTAG, ISP) | Chip identity, run control, breakpoints, memory and register access | The debug connector pinout and the target voltage must match |
| Serial console | The firmware's own account of what it is doing | It only works if the clock, baud rate and wiring are right |

**Lab habits.**

- **Keep a notebook,** paper or digital, with a page per board: serial number, date, changes, measurements, photos of rework.
- **Label test points** on the board and on the schematic with the same name.
- **Version everything.** Keep schematics, layout, firmware and bring-up scripts in version control, and tag the version that was built. A board that you cannot link to a commit cannot be debugged reliably later.
- **Photograph before you rework.** Rework (cut traces, jumper wires, swapped parts) should be recorded as a numbered change list that feeds the next revision.
- **Change one thing at a time**, and put it back if it did not help.
- **Prefer reversible steps.** A jumper wire can be removed; a cut trace cannot easily be restored.

</details>

## Bring-up is a ladder

Check a new board in a fixed order: look, measure with the power off, power up through a current limit, check the rails, then reset and clock, then talk to the chip, then firmware. Each rung must pass before you climb to the next.

```figure
id: bring-up-flowchart
kind: interactive
what: A drawn ATmega328P board (J1 5 V header, C1 decoupling capacitor, U1 in a 28-pin package with its notch, Y1 16 MHz crystal with C2 and C3, R1 reset pull-up, SW1 reset button, J2 ISP header, D1 LED with R2) beside a ladder of seven steps joined by "OK, go on" gates - 1 Look, 2 Ohms with the power off, 3 Power with a 50 mA limit, 4 Rail at the chip pins (pins 7, 20, 8 and 22), 5 Reset and clock, 6 Read the ID (signature 0x1E 0x95 0x0F), 7 Hello world. Running a step lights the parts and pins it checks and shows the reading. Each new board may hide one fault (a reversed LED, a capacitor failed short, a cold joint on the crystal, MOSI and MISO swapped on the ISP header); a failing step locks the ladder until the learner clicks the faulty part.
teaches: The order of bring-up checks, what each one measures, and that each stage must pass before the next starts, so a failure points at one layer.
```

<details class="more"><summary>More detail: every step of the checklist, and first silicon</summary>

Practitioner guides generally follow this order, and each step has a reason: the cheap, safe checks come first, because a mistake in a later step can destroy the board and hide the evidence. It is a good practice, not a standard.

**0. Before the board arrives.** Check that the design has test points on every rail, on reset and on the clocks, and a way to cut power to sections. Have the schematic, the layout, the bill of materials and the datasheets of the main parts to hand. Prepare a log sheet.

**1. Visual inspection.** With magnification and good light, check each part against the layout: pin-1 orientation on every IC, polarity on every diode, LED and electrolytic capacitor, missing or misplaced parts, bridges between fine-pitch pins, and the quality of each joint.

**2. Unpowered checks.** Measure the resistance from each power rail to ground with the board unpowered. A reading near zero ohms means stop and find the short before power. Other circuitry is in parallel with whatever you measure, so a measured value is a lower bound on any single path. Check that nets which should be connected are connected, and that ones that should not be are not.

**3. First power with a current limit.** A bench supply at the rail voltage, its current limit just above what the board should draw (see "First power through a current limit").

**4. Rails.** Measure each rail at the chip's pins, and look at it with a scope (see "Rails, then reset and clock").

**5. Reset and clock.** Reset at its inactive level after power-up; the clock present at the right frequency and amplitude.

**6. Programming and debug port.** Read the chip's identity. A successful read proves that power, ground, clock, reset and the debug wiring are all working, which is why it is the first real success. If it fails, go back to steps 4 and 5.

**7. Hello world.** Load the smallest program that proves the processor runs: toggle one pin that you can see with a scope or an LED, and send one message from the serial port. Do not start with the complicated firmware.

**8. Peripherals one at a time.** Bring up each peripheral and each bus with its own minimal test, in order of dependency: memory before things that use memory, the serial console before the rest, each sensor on its bus with a logic analyzer connected.

**9. Stress and soak.** Run the board hot, cold (within its ratings), under load, with the supply at the minimum and maximum of the specification, and for long enough to see intermittent faults. A board that works only when cold or only when freshly powered has not passed.

**First silicon is the same ladder.** When a chip comes back from the fab, engineers mount it on a test or evaluation board, apply power with a current limit and in the right order, confirm the clock and reset, reach the debug port, run a first program and bring up the subsystems one by one. The Efabless `caravel_board` repository, which documents the bring-up of open-source test chips on an evaluation board, shows the pattern at small scale: a 10 MHz clock supplied by an oscillator, 1.8 V and 3.3 V rails from two regulators (with board traces that must be cut if you supply those rails externally), and a Python flash tool that programs the board's flash through the chip's housekeeping SPI interface, followed by a blink firmware example. For a large chip the sequence is the same with more steps: power rails in the specified order, PLL lock, reset release, debug access (JTAG with an IDCODE read), on-chip SRAM before external memory, then memory interfaces and high-speed links. Practitioner accounts describe it this way; there is no single standard.

What changes is what you can do about a fault. A board can be reworked with a soldering iron; a chip cannot. A fix often means a new mask revision, or a workaround in firmware. The tools available are the ones designed into the chip in advance: scan chains, built-in self-test, on-chip monitors, configurable clocks and voltages, boot modes and debug access. That is why the design-for-test chapter, later in the course, matters for the people who will do the bring-up.

</details>

## Look before you power

Most faults on a new board are physical: a bridge, a part the wrong way round, a small part standing up on one pad (tombstoned), pads that do not fit the part. A magnifier finds them before power makes them worse. A meter from each rail to ground finds the shorts you cannot see.

```figure
id: assembly-faults-gallery
kind: interactive
what: Six magnified sketches as clickable tiles - a cold joint (dull, lumpy solder against a shiny concave fillet), a solder bridge between two chip pins, a tombstoned resistor standing on one pad, a diode fitted with its band at the wrong end of the silkscreen outline, a part on pads spaced too far apart (wrong footprint), and an I²C line with its pull-up resistor not fitted and a flat line on a scope. Picking a tile shows what the fault is, its signature and which bring-up step catches it; a toggle draws the same spot done right.
teaches: What common assembly and design faults look like, what each does to the circuit, and that most are caught by inspection or by the unpowered resistance check.
```

<details class="more"><summary>More detail: the fault table, and ESD and bench safety</summary>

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

A good joint looks smooth, bright and shiny, with a concave fillet; a cold joint is dull and sometimes cracked or pock-marked, and "may conduct only intermittently", in the words of the soldering reference in the sources. Reversed ICs and polarised parts are the most common assembly errors, and the most destructive when power is applied. If a measurement changes when you move the probe's ground clip or connect another instrument, suspect the measurement before suspecting the circuit.

**Electrostatic discharge.** Static charge on a person or tool can destroy a chip without any visible mark. The standard model for a charged person, the **human body model** in ANSI/ESD S20.20, is a 100 pF capacitor discharged through a 1500 Ω resistor. For a 2 kV charge the model gives a peak current of 2000 / 1500 = 1.33 A, an energy of ½ × 100 pF × (2000 V)<sup>2</sup> = 200 µJ and a time constant of 1500 × 100 pF = 150 ns, which matches the roughly 150 ns pulse the standard describes. The ESD Association's basic rules: work in an ESD-protected area, ground personnel (seated people with a wrist strap, normally with a 1 MΩ series resistor), keep parts in shielding bags until they are needed, and keep ordinary insulators away. The Association states plainly that wrist straps must not be used if the operator is exposed to circuits of 250 V or more. On a bench with mains-powered or high-voltage circuits, safety trumps ESD protection.

**Other hazards.** A hot soldering iron and flux fumes (use ventilation); electrolytic capacitors and diodes connected backwards can fail violently, so check polarity before power; lithium cells can ignite when shorted or damaged, so use proper chargers and current limits; and anything connected to mains is outside the scope of this course. Do not probe mains-connected circuits without proper training, isolation and equipment.

</details>

## First power through a current limit

Set the bench supply to the rail voltage and its current limit just above what the board should draw. A short then gets only the limited current (the CC, constant-current, lamp lights), and the display diagnoses it: volts divided by amps is the resistance of the fault.

```figure
id: current-limit-short
kind: interactive
what: A bench supply front panel set to 5 V, with a voltage display, a current display, CV and CC lamps and a CURRENT LIMIT knob (10 mA to 1 A), wired to a board. The board is either healthy (3 mA) or has a capacitor failed short that behaves like 18 Ω and glows brighter as more power goes into it. A small plot shows the power into the board against the limit setting: 45 mW at 50 mA, rising to 1.39 W once the limit passes 5 V ÷ 18 Ω = 278 mA. Read-outs give V ÷ I and the power.
teaches: A current limit set just above the expected draw keeps a short from receiving full power, and V ÷ I in current limit tells a fault (18 Ω) from a normal load.
```

<details class="more"><summary>More detail: choosing the limit, and finding a short</summary>

For the ATmega328P, the datasheet's Table 29-8 lists an active supply current of 5.2 mA typical and 9 mA maximum at 8 MHz and 5 V; with an LED or two a limit of 50 mA is generous and still protects the board. A supply in constant-current mode with the voltage pulled down to V at I sees an effective resistance of V / I. A 5 V supply with a 50 mA limit goes into current limit if the load is below 5 V / 0.05 A = 100 Ω. If the voltage reads 0.9 V at 50 mA, something is pulling the rail down through about 18 Ω, which is a fault and not a load. Raise the voltage gradually if the supply allows it, watching the current, and note if anything gets warm. Do not raise the limit to make a board start.

**Finding a short.** A short between a rail and ground is hard to see. One method, with a current-limited supply, is to inject a known current through the shorted rail (for example 1 A with the supply voltage turned low) and measure the voltage along the copper with a sensitive meter. A 1 oz copper layer has a sheet resistance of 0.48 mΩ per square (computed in the PCB chapter), so 1 A produces 0.48 mV per square of trace: the voltage falls towards the short, and the point with the lowest voltage is where the current goes. A thermal camera on the injected board gives the same answer, since the short dissipates the power. Common culprits are a failed ceramic bypass capacitor or a solder bridge under a part.

</details>

## Rails, then reset and clock

Measure each rail at the chip's pins, not at the regulator. Then check that reset stays low until the rails are valid and the clock is running. A four-channel scope capture shows the whole power-up at once.

```figure
id: power-up-scope-capture
kind: interactive
what: A four-channel capture over 50 ms with illustrative timing - Ch1 5 V input rising in 1 ms; Ch2 3.3 V regulator output rising from 2 ms and valid at 3 ms; Ch3 reset low until 20 ms after the rail is valid; Ch4 a 16 MHz crystal starting 4 ms after the rail, its amplitude growing over about 2 ms (drawn as an envelope). Dashed markers show "rail valid" and "clock running". The rising edge of reset can be dragged; the panel says whether releasing it there is safe. A second board shows the 3.3 V rail rising to 1.2 V then collapsing while the 5 V input sags, labelled "current limit hit".
teaches: How to read a power-up in order, that reset must wait for valid rails and a running clock, and what a rail collapsing into a current limit looks like.
```

<details class="more"><summary>More detail: rails, reset, clocks and how to read the capture</summary>

**Rails.** Measure each rail at the chip's pins, not at the regulator: a rail can be fine at one end and low at the pins because of resistance or a bad joint. Check that every supply pin of the chip is at the right voltage, including the analog supply pins (for the ATmega328P, VCC, AVCC and the grounds). Look at the rail with an oscilloscope, DC-coupled, for the ramp-up (monotonic, no large overshoot), noise and ripple. If there are several rails, check their sequence.

**Reset and clock.** Reset should be at its inactive level after power-up and should change when you press the button. The clock should be present with the right frequency and amplitude. For a crystal, use a low-capacitance probe or a high-impedance buffer on the output pin, because the probe's capacitance can stop the oscillation. When there is no oscillation, suspect the crystal's load capacitors, the fuse settings that choose the clock source and the parts' footprints.

**Reading the capture.** Read it in order: which trace is which (name every channel and its scale), what is the trigger, then the sequence. A healthy power-up shows each rail rising monotonically in a few milliseconds without overshoot, rails in the intended order, the reset line staying low until all rails are valid and then going high, and the clock starting before reset is released. Check the numbers against the specifications: rail voltage within its tolerance, rise time within the regulator's range, reset pulse longer than the chip's minimum. A rail that rises then collapses is a short or an overload; a rail that rings is a decoupling or layout problem.

**Logic-analyzer captures and serial logs.** Identify the protocol and its settings, then check framing before content. A UART log full of the wrong characters at the right length usually means a baud-rate mismatch; a log that never appears means a wiring, power or clock fault. An I²C decode that shows NACK at the address byte points to wiring, address or pull-ups, as the buses chapter explains.

</details>

## Then talk to the chip

Before any real firmware, read the chip's identity (a few signature bytes) through its programming or debug port. On this chip that is ISP (in-system programming) over its SPI pins, and stored setting bits called fuses choose its clock. One good read proves power, ground, clock, reset and wiring. Only then load the smallest program that blinks a pin.

```figure
id: debug-port-connections
kind: interactive
what: An ISP programmer wired to an ATmega328P - MOSI to PB3 (pin 17), MISO from PB4 (pin 18), SCK to PB5 (pin 19), RESET to pin 1 (held low while programming), VCC to pin 7 and GND to pin 8 - sending the Programming Enable bytes 0xAC 0x53 0x00 0x00. The programmer has an SCK dial (50 kHz to 4 MHz); the chip's clock fuses can be set to the factory 1 MHz, internal 8 MHz, a 16 MHz crystal, or a crystal that is not running. Below, one SCK period is drawn over the chip's clock ticks, with the CPU cycles per SCK half counted against the datasheet's minimum. The chip echoes 0x53 and returns 0x1E 0x95 0x0F only when the rule is met.
teaches: Which wires ISP needs, that a signature read is the first proof the chip is alive, and why a factory-fresh 1 MHz chip needs SCK below 250 kHz while a chip with no clock never answers.
```

<details class="more"><summary>More detail: JTAG, SWD and ISP, reading debug output, and a worked example</summary>

**Debug ports.** A **debug probe** is a small adapter that connects a computer to the chip's debug interface. **JTAG** (IEEE 1149.1) uses a test access port (TAP) with TCK (clock), TMS (mode select, which steps a state machine), TDI (data in) and TDO (data out), and an optional TRST (reset). Several chips can be daisy-chained on the same port, forming a scan chain. Besides debugging, JTAG supports **boundary scan**, access to the pins of a chip so that board-level shorts and opens can be tested. **SWD** (Serial Wire Debug) is an ARM-specific two-wire alternative using SWDIO and SWCLK; OpenOCD describes it as a transport that exposes one debug access point. Both need ground and a target-voltage reference wired too. The chip's **IDCODE**, an optional 32-bit register, carries a manufacturer code, a part number and a version. Reading it is the standard first test: OpenOCD's documentation lets you declare the IDCODE you expect, "since it lets OpenOCD tell when the scan chain it sees isn't right". The probe's clock speed is a setting: OpenOCD treats the value as a ceiling, in kHz, and a slower speed is the first thing to try on a marginal connection.

The ATmega328P has no JTAG, but it has two other ways in. **ISP** (in-system programming) uses the SPI pins (MOSI on PB3, MISO on PB4, SCK on PB5) and RESET: the programmer holds RESET low and sends the four-byte Programming Enable instruction 0xAC 0x53 0x00 0x00. If the chip is in sync, it echoes the second byte, 0x53, back on MISO while the third byte is sent. The device signature is then read with the Read Signature Byte instruction: 0x1E, 0x95 and 0x0F for the ATmega328P. **debugWIRE** gives on-chip debugging over the RESET pin. The Arduino Uno exposes ISP on its ICSP headers.

**Reading debug-port output.** A probe tool normally reports the chain it found: the number of TAPs and their IDCODEs. Compare the IDCODE with the datasheet or the vendor's configuration file. All ones or all zeros usually means no response (TDO stuck or floating): check power, ground, reset and wiring first. A different but plausible IDCODE usually means a different chip revision or part than expected. For the AVR ISP, a signature of 0x1E950F is an ATmega328P; anything else means either no communication or a different part.

**Worked example: an ATmega328P board that the programmer cannot find.** A new board has an ATmega328P in the 28-pin package, a 16 MHz crystal and a 6-pin ISP header. The programmer cannot read the signature. The board is illustrative; the numbers are from the datasheet.

1. **Observe.** The supply (5 V, 50 mA limit) shows 5.00 V and 3 mA: the chip is powered and not shorted, but 3 mA is not decisive.
2. **Check the cheap things first.** Pin 1 of the chip is at the notch, the crystal and its capacitors are present, ISP header pin 1 matches the cable. VCC (pin 7), AVCC (pin 20) and the two grounds (pins 8 and 22) read 5.0 V or 0 V at the chip.
3. **Check reset.** RESET (pin 1) idles high through a pull-up and the programmer must pull it low. If a scope shows it staying high, the programmer is not reaching the pin: probe the header, then the trace.
4. **Check the programming clock.** The ISP instruction needs SCK high and low periods longer than 2 CPU clock cycles when the CPU clock is below 12 MHz (3 cycles at 12 MHz or more). So SCK must be slower than f<sub>CK</sub> / 4 for a slow chip clock: at the factory default of 1 MHz (internal 8 MHz RC with the CKDIV8 fuse programmed) SCK must stay below 250 kHz, at 8 MHz below 2 MHz, at 16 MHz below 2.67 MHz. If the programmer defaults to a faster SCK, programming fails on a factory-fresh chip. Measure SCK with a logic analyzer and slow the programmer if needed.
5. **Look at MISO.** With the clock slow enough, 0xAC 0x53 0x00 0x00 should return 0x53 during the third byte. No echo: check that MOSI, MISO and SCK are not swapped and that MISO is not shorted.
6. **The clock source.** If the CKSEL fuses select an external crystal and the crystal circuit is dead, the chip has no clock and cannot be programmed. Fit or repair the crystal circuit or, as a recovery method widely used with AVR chips, drive XTAL1 from an external oscillator (check the External Clock section of the datasheet), then reprogram the fuses.
7. **Record.** Log the cause, the fix and the setting for the next board. Add test points on RESET, SCK and the crystal to the next revision.

The same process, with different numbers, is how you debug an accelerator board that fails to enumerate on PCIe: power rails, reference clock, reset timing, then link training.

**Hello world.** A first sketch once programming works:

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

Measure the LED pin period with a scope: it should be 1.000 s per cycle if the clock is as configured. If the chip is running from the 1 MHz default while `F_CPU` in the build is 16 MHz, the real period is 16 times longer (16 s), which is itself a diagnostic: the clock is not what the software assumes.

</details>

## Common mistakes

- **Powering up without a current limit,** or with the limit far above the expected draw.
- **Skipping the unpowered resistance check,** then finding the short with smoke.
- **Measuring rails at the regulator** and not at the chip pins.
- **Changing several things at once,** so the fix cannot be attributed.
- **Starting with the whole firmware** before a minimal blink works.
- **Probing a crystal with an ordinary probe,** whose capacitance can stop a working clock.
- **Believing the schematic, not the board:** check footprint, marking and orientation.
- **Calling a fault that comes and goes fixed** because it went away.
- **Blaming software when the identity reads as all ones** (usually no answer at all). It is almost always power, reset, clock or wiring.

## Check yourself

<details><summary>1. A bench supply set to 3.3 V with a 100 mA limit shows 0.40 V and 100 mA when a board is connected. What is the effective resistance of the fault, and what is your next step?</summary>

The supply is in current limit and the rail is pulled down to 0.40 V at 100 mA, so the effective resistance is 0.40 V / 0.100 A = 4 Ω. A healthy 3.3 V rail should not look like 4 Ω, so something is shorting or heavily loading it: a failed bypass capacitor (another name for a decoupling capacitor), a solder bridge, a reversed part. Turn the supply off and measure rail to ground resistance with the meter, and inspect the parts on that rail. To find the exact spot, More detail describes injecting a current and a thermal camera. Do not raise the current limit to get the board to start.
</details>

<details><summary>Challenge (uses More detail): 2. An ISP programmer works on one new ATmega328P board and fails on another that is built the same way. The first runs from the internal oscillator; the second has the CKSEL fuses set for an external crystal that is not populated. Explain the failure using the datasheet.</summary>

Serial programming requires a valid CPU clock, which depends on the CKSEL fuses. On the second board the chip is waiting for an oscillation that never starts, so it never responds to the Programming Enable instruction (no 0x53 echo). The fix is to make a valid clock available (fit the crystal and its load capacitors, or drive XTAL1 from an external oscillator as a recovery method) and then program the fuses back to the internal oscillator.
</details>

<details><summary>3. You send a signal through six stages and it is wrong at the output. You have a scope and may measure at any stage boundary. How many measurements does the binary search need at most, and where do you measure first?</summary>

Measure at the boundary after stage 3 (halfway). If it is right there, the fault is in stages 4 to 6; if wrong, in stages 1 to 3. Then halve again. With six stages, at most three measurements identify the stage: 6 → 3 → 2 → 1 suspects. In general, count how many times you must halve the number of stages to reach 1, rounding up (written ⌈log<sub>2</sub> 6⌉ = 3). This assumes only one fault and that you know what the correct signal looks like at each boundary.
</details>

<details><summary>Challenge (uses More detail): 4. A new ATmega328P is at its factory-default fuses. Your programmer's SCK is 500 kHz. Will serial programming work? What is the highest SCK frequency allowed and why?</summary>

At the factory default the CPU clock is 1 MHz (8 MHz internal RC with CKDIV8 programmed). Serial programming requires both the low and high SCK periods to be longer than 2 CPU clock cycles (for f<sub>CK</sub> below 12 MHz), so the SCK period must exceed 4 CPU cycles: f<sub>SCK</sub> < 1 MHz / 4 = 250 kHz. At 500 kHz the SCK period is 2 µs, only 2 CPU cycles, with 1 µs (1 cycle) per phase, which violates the requirement, so programming will not work reliably. Slow the programmer to below 250 kHz; exactly 250 kHz gives exactly 2 cycles per phase, which is not "longer than 2", so pick a lower setting with margin.
</details>

<details><summary>5. A standard model of a charged person (the human body model) is a 100 pF capacitor discharging through 1500 Ω. A technician charged to 4 kV touches a board. What are the peak current and the energy delivered (energy = ½ × C × V²)?</summary>

Peak current = 4000 V / 1500 Ω = 2.67 A. Energy = ½ × 100 × 10<sup>−12</sup> × 4000<sup>2</sup> = 800 µJ. The discharge lasts about 150 ns (R × C). The energy is small in absolute terms but the current and the speed are enough to damage the oxide in a chip, which is why you ground yourself, use shielding bags and follow ESD practice.
</details>

<details><summary>6. A debug tool reads "all ones" when you ask a chip on a new board for its identity. Give three hardware causes in the order you would check, and say what you would measure.</summary>

All ones usually means nothing answered. (1) Power: measure the chip's supply pins and the probe's target-voltage pin; a chip with no power cannot answer. (2) Wiring: check continuity for every debug wire and ground between the probe connector and the chip pins (for JTAG, TCK, TMS, TDI and TDO), and the pin numbering of the connector (a swapped or mirrored header is common); look at the debug clock on the scope to see that the probe is clocking. (3) Reset and clock: measure the reset line (it may be held low by a supervisor or a stuck button) and the chip's clock; some chips need a clock for the debug logic. Then try a slower adapter speed.
</details>

## Go deeper

**Practice.** Build a small ATmega328P board from the datasheet's pin diagram and bring it up with the ladder above. Then add one fault at a time (a missing decoupling capacitor, a reversed LED, the crystal removed) and log each signature.

**Tools worth learning.** OpenOCD for JTAG and SWD, a USB logic analyzer with PulseView, and a current-limited bench supply.

**Read real bring-up material.** The Efabless caravel_board repository (in the sources) brings up a custom chip on an evaluation board. Compare its steps with this ladder.

**Next.** The digital logic part moves debugging from a probe on a wire to waveforms in a simulator.
