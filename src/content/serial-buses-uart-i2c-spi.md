---
title: "How chips talk: UART, I²C and SPI"
summary: How UART, I²C and SPI move bytes between chips, how to size pull-ups and baud rates from the specifications, and how to decode each protocol from a logic-analyzer capture.
level: intermediate
minutes: 55
prerequisites: [microcontrollers-arduino, signals-and-oscilloscope]
reviewed: 2026-11-27
sources:
  - I²C-bus specification and user manual, UM10204 Rev. 7.0 (NXP, 2021; read from a mirror copy because the nxp.com link returns 404) | https://www.pololu.com/file/0J435/UM10204.pdf
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (Microchip, 2020), sections 19, 20, 21 | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - MAX232 dual EIA-232 drivers and receivers datasheet (Texas Instruments, SLLS047N, 2024) | https://www.ti.com/lit/ds/symlink/max232.pdf
  - TMP117 digital temperature sensor datasheet (Texas Instruments) | https://www.ti.com/lit/ds/symlink/tmp117.pdf
  - Serial Peripheral Interface (signals, names and the lack of a formal standard) | https://en.wikipedia.org/wiki/Serial_Peripheral_Interface
  - ArduinoCore-avr Wire library, twi.c (internal pull-up handling) | https://raw.githubusercontent.com/arduino/ArduinoCore-avr/master/libraries/Wire/src/utility/twi.c
  - ArduinoCore-avr Wire library, twi.h (default bus clock and buffer size) | https://raw.githubusercontent.com/arduino/ArduinoCore-avr/master/libraries/Wire/src/utility/twi.h
---

## Why this matters

A chip has a few hundred to a few thousand pins, and every wire between two chips costs board area, package pins and routing effort. When two chips need to exchange data, the cheapest way is to send it one bit at a time over a few wires. Almost every chip-to-chip link you will meet is serial: a debug console, a sensor, a flash memory, and also the multi-gigabit links that connect GPUs to hosts and to each other. At the high end the physics is very different, but the vocabulary (frames, clocks, handshakes, controllers and targets) starts here.

The three protocols in this chapter are the ones you meet on every development board. They appear on AI hardware too, in the unglamorous role of management: reading temperature and voltage sensors, configuring regulators and clock chips, talking to a boot flash, and giving a console to the engineer who is bringing up a board. A chip designer who cannot read a UART or I²C capture will be slow at bring-up, and the later chapter on interconnect picks up the high-speed side of the story.

## What you will be able to do

- Draw the UART frame for any byte, compute the bit time and the throughput, and check a baud rate against the datasheet's error limits.
- Explain why I²C is open-drain, size its pull-up resistors from the NXP limits, and decode a transaction byte by byte.
- Describe the four SPI modes and match them to a device datasheet.
- Choose a protocol for a given job from the trade-offs.
- Read a logic-analyzer capture and recover the bytes.

## Core ideas

### Why serial links dominate

A **parallel bus** sends several bits at once on separate wires, with a clock wire beside them. As the clock rate rises, tiny differences in wire length and delay make the bits arrive at slightly different times (skew), and the neighbouring wires couple into each other. A **serial link** sends one bit at a time over one wire (or one differential pair), so there is nothing to skew against, and the wire count and connector size shrink. The cost is that the single wire must run faster to move the same amount of data. In the simple links of this chapter that is easy. In the fastest links it needs the signal-integrity techniques in a later chapter.

Two terms recur. A link is **synchronous** if a separate clock wire tells the receiver when to sample each bit (I²C and SPI), and **asynchronous** if there is no clock wire and the two ends agree on a rate in advance and re-synchronise on each frame (UART). A link is **point-to-point** if there are two ends and a **bus** if several devices share the wires. Newer I²C documents use the words **controller** and **target** for what older ones call master and slave, and this chapter follows the 2021 NXP specification.

### UART: asynchronous bytes on one wire per direction

A **UART** (universal asynchronous receiver-transmitter) sends bytes with no clock wire. A basic link uses two wires, TX and RX, crossed over so that one chip's TX meets the other's RX, plus a shared ground. Each direction works independently, so the link is full duplex.

**The frame.** The line idles HIGH. A frame is:

1. one **start bit**, always LOW, whose falling edge tells the receiver that a frame is starting;
2. 5 to 9 **data bits**, least significant bit first;
3. an optional **parity bit**;
4. 1 or 2 **stop bits**, always HIGH, which return the line to idle.

The ATmega328P datasheet lists exactly this set: 1 start bit, 5, 6, 7, 8 or 9 data bits, no, even or odd parity, and 1 or 2 stop bits. The most common choice is **8N1**: 8 data bits, no parity, 1 stop bit, which is 1 + 8 + 1 = 10 bit times per byte. Only 8 of the 10 bits carry data, so the maximum efficiency is 80 %.

**Baud rate.** The **baud rate** is the number of symbols (here, bits) per second on the line. Both ends must be set to the same value. At 9600 baud one bit lasts 1 / 9600 = 104.2 µs, a byte takes 10 × 104.2 µs = 1.04 ms, and the peak throughput is 9600 / 10 = 960 bytes per second. Standard rates such as 9600 and 115 200 are a convention, not a requirement.

**Parity** is a crude error check: the transmitter sets the parity bit so that the total number of 1s in the data plus parity is even (even parity) or odd (odd parity). It detects any single flipped bit and misses two. For the byte 0x4B = 0100 1011 (four 1s), even parity sets the bit to 0, and odd parity sets it to 1.

**How the receiver finds the bits.** With no clock, the receiver runs its own faster clock, 16 times the baud rate in the AVR's normal mode. When it sees the line fall from idle, it counts 16-sample bit periods from that edge and decides each bit by a majority vote of three samples near the middle of the bit (samples 8, 9 and 10). If the stop bit is not HIGH when sampled, the receiver sets a **framing error** flag. Notice what this implies: the receiver realigns on every start bit, so a small rate mismatch does not accumulate over a stream, but it does accumulate over the ten bits of one frame.

**How much mismatch is tolerable.** A simplified estimate: the last bit, the stop bit, is sampled about 9.5 bit times after the start edge. If the clocks differ by a fraction ε, the sample point drifts by 9.5 × ε bit times, and it must stay inside the half-bit on either side of the centre, so ε must be below 0.5 / 9.5 = 5.3 %. The datasheet does the full calculation including the 16-sample granularity and gives Table 20-2: for 8 data bits and no parity the maximum total error is about +4.6 % / −4.5 %, and it recommends that the receiver's error not exceed ±2 %, on the assumption that the transmitter and receiver share the budget equally. The error you meet most often comes from the baud-rate generator itself, which divides the system clock by an integer.

On the ATmega328P at 16 MHz the datasheet formula is baud = f<sub>osc</sub> / (16 × (UBRR + 1)) in normal mode (and f<sub>osc</sub> / (8 × (UBRR + 1)) with the double-speed bit set). Computing the closest settings:

| Target | Mode | UBRR | Actual rate | Error |
|---|---|---|---|---|
| 9600 | normal | 103 | 9615.4 | +0.16 % |
| 115 200 | normal | 8 | 111 111 | −3.55 % |
| 115 200 | double speed | 16 | 117 647 | +2.12 % |
| 250 000 | normal | 3 | 250 000 | 0 % |

These match the datasheet's Table 20-7 (9600: UBRR = 103, 0.2 %; 115.2 k: UBRR = 8 with −3.5 %, or UBRR = 16 with +2.1 % at double speed). The lesson: at 16 MHz, 115 200 baud is wrong by 3.5 % in normal mode, which consumes most of the total error budget even against a perfect partner, and why a 16 MHz AVR at 115 200 baud sometimes produces garbage. A crystal frequency that is an integer multiple of the baud rate (such as 1.8432 MHz or 3.6864 MHz, which appear in the datasheet's tables with 0.0 % errors) removes the problem.

**Voltage levels.** On a microcontroller the UART signals are logic levels: 0 V and 5 V on an Uno, called **TTL levels** (or CMOS levels at 3.3 V). The older **RS-232** standard uses a different electrical convention: the receiver accepts inputs up to ±30 V, the drivers swing to a negative voltage for the idle and logic 1 state and a positive voltage for logic 0, so the polarity is inverted relative to TTL. The Texas Instruments MAX232 datasheet shows both facts: the driver's function table has TIN high giving TOUT low, its output voltage is at least ±5 V into a 3 kΩ load (typically ±7 V), it runs from a single 5 V supply by using an internal charge pump, and its receivers tolerate ±30 V inputs. Connecting a real RS-232 port straight to an Uno pin would overdrive the pin and give inverted data. You need a level converter such as the MAX232. Modern boards usually avoid the problem with a USB-to-serial chip, which is what the Uno's second microcontroller does, and presents the UART as a USB serial port on your computer.

```figure
id: uart-frame-timing
kind: timing
what: Timing diagram of one UART 8N1 frame for the byte 0x4B ('K') at 9600 baud, time axis in microseconds with bit boundaries every 104.2 µs. The line is HIGH (idle), falls for the start bit (bit time 0), then shows the data bits LSB first as 1,1,0,1,0,0,1,0 (labelled D0 to D7), then the stop bit HIGH, then idle. Edges are labelled at 0, 104.2, 312.5, 416.7, 520.8, 729.2, 833.3 and 937.5 µs. Above the trace, a bracket shows the 10 bit times = 1.04 ms. Sampling points at the middle of each bit are marked with ticks.
teaches: How a UART frame looks on the wire, that data goes least significant bit first, and how edge times map to bits.
```

### I²C: two wires, many devices, addresses

**I²C** (inter-integrated circuit, written I²C or I2C) was introduced by Philips; the specification is now maintained by NXP as UM10204 (Rev. 7.0, 2021, the revision used here; older documents number their tables differently). It uses two wires shared by every device: **SDA** (serial data) and **SCL** (serial clock). One or more controllers generate the clock and start transfers, and up to 112 targets each respond to their own 7-bit address (128 addresses minus 16 reserved), although the 400 pF capacitance limit usually caps the count first.

**Open-drain and pull-ups.** Both lines are **open-drain**: a device can only pull a line to ground, or let go of it. It never drives it high. The specification says the lines are "connected to a positive supply voltage via a current-source or pull-up resistor" and that the output stages "must have an open-drain or open-collector to perform the wired-AND function". When nobody pulls, the pull-up resistor R<sub>p</sub> takes the line high. If two devices try to talk at once, nothing is damaged, because no one is fighting a high driver, and the result is the logical AND of what they send (LOW wins). That property is what makes multiple controllers, clock stretching and acknowledgement possible. The price is speed: a rising edge is the line capacitance charging through R<sub>p</sub>, an RC curve, much slower than a driven edge.

```figure
id: i2c-open-drain-schematic
kind: schematic
what: One controller and two targets on a shared bus. Two horizontal lines, SDA and SCL, each connected through a pull-up resistor Rp (4.7 kΩ) to a +5 V rail at the left. Each device's SDA and SCL pins connect to a transistor symbol drawn as an open-drain NMOS pulling the line to ground, with a small capacitor symbol Cb (100 pF total) from each line to ground. Labels show the controller, a target at address 0x48 and a target at address 0x50 (example addresses).
teaches: That I²C devices can only pull a line low, the pull-up resistor makes it high, and the bus capacitance forms an RC with the pull-up.
```

**Logic levels and speeds.** Inputs switch at 30 % and 70 % of V<sub>DD</sub> (V<sub>IL</sub> = 0.3 V<sub>DD</sub>, V<sub>IH</sub> = 0.7 V<sub>DD</sub>), and an output must pull below V<sub>OL</sub> = 0.4 V when sinking 3 mA in Standard and Fast modes. The speed modes, from Table 11 of UM10204 and its text:

| Mode | Max SCL | Max rise time | Max bus capacitance |
|---|---|---|---|
| Standard-mode | 100 kHz | 1000 ns | 400 pF |
| Fast-mode | 400 kHz | 300 ns | 400 pF |
| Fast-mode Plus | 1 MHz | 120 ns | 550 pF |
| High-speed mode | 3.4 Mbit/s | (separate specification) | (separate) |
| Ultra Fast-mode | 5 Mbit/s, one direction only, push-pull | n/a | n/a |

The Arduino Wire library defaults to 100 kHz (`TWI_FREQ` is 100000 in its source) and the ATmega328P supports up to 400 kHz.

**Sizing the pull-up.** The specification gives two limits, with the derivation shown in its section 7.1. The rise time from 30 % to 70 % of V<sub>DD</sub> in an RC charging curve is 0.8473 × R<sub>p</sub> × C<sub>b</sub>, which must not exceed the mode's maximum rise time t<sub>r</sub>. That bounds the pull-up from above (Equation 1): R<sub>p(max)</sub> = t<sub>r</sub> / (0.8473 × C<sub>b</sub>). The pull-up must also be small enough that a device can still pull the line to V<sub>OL</sub> with its guaranteed sink current I<sub>OL</sub> (Equation 2): R<sub>p(min)</sub> = (V<sub>DD</sub> − V<sub>OL(max)</sub>) / I<sub>OL</sub>. The numbers:

- Standard-mode, C<sub>b</sub> = 100 pF: R<sub>p(max)</sub> = 1000 ns / (0.8473 × 100 pF) = 11.8 kΩ.
- Fast-mode, C<sub>b</sub> = 100 pF: 300 ns / (0.8473 × 100 pF) = 3.54 kΩ.
- Fast-mode, the full 400 pF: 300 ns / (0.8473 × 400 pF) = 885 Ω.
- At 5 V: R<sub>p(min)</sub> = (5 − 0.4) V / 3 mA = 1.53 kΩ. At 3.3 V it is 0.97 kΩ.

Two conclusions follow. First, the commonly used 4.7 kΩ works at 100 kHz and 100 pF: its rise time is 0.8473 × 4.7 kΩ × 100 pF = 398 ns, inside the 1000 ns limit, and its sink current at 5 V is 4.6 V / 4.7 kΩ = 0.98 mA, well under 3 mA. Second, a Fast-mode bus at the full 400 pF has no valid pull-up at 5 V with a 3 mA driver, because the 885 Ω maximum is below the 1.53 kΩ minimum, so the capacitance must be reduced or a stronger driver used. The Uno's built-in pull-ups are not enough: the Wire library turns on the chip's internal pull-ups (20 kΩ to 50 kΩ per the datasheet), and with 20 kΩ and 100 pF the rise time is 1.7 µs, longer than the 1 µs limit. Add external pull-ups, and keep only one set of them on the bus: parallel pull-up resistors from several breakout boards add in parallel and can fall below the minimum.

```figure
id: i2c-pullup-rise-plot
kind: plot
what: Plot of SDA voltage against time (0 to 2 µs) for a rising edge on a 5 V bus with Cb = 100 pF, for three pull-ups: 2.2 kΩ, 4.7 kΩ and 20 kΩ, each an exponential V = 5 (1 - exp(-t/RC)). Horizontal lines mark 0.3 VDD (1.5 V) and 0.7 VDD (3.5 V); vertical markers show where each curve crosses them and the time between, labelled 186 ns, 398 ns and 1695 ns. A dashed vertical line at 1000 ns marks the Standard-mode rise-time limit.
teaches: How the pull-up value and bus capacitance set the rise time, and why a weak pull-up fails the specification.
```

**The transaction.** Every I²C transfer follows the same pattern, defined by four rules in UM10204:

1. **START and STOP.** The bus is idle with both lines high. The controller starts a transfer by pulling SDA LOW while SCL is HIGH (a START), and ends it by releasing SDA to HIGH while SCL is HIGH (a STOP). These are the only times SDA is allowed to change while SCL is HIGH.
2. **Data validity.** For every data bit, SDA must be stable while SCL is HIGH, and may change only while SCL is LOW. One clock pulse carries one bit, most significant bit first.
3. **Byte and ACK.** Every byte is 8 bits followed by a ninth clock pulse used for acknowledgement. The receiver pulls SDA LOW during that ninth pulse to signal ACK. If SDA stays HIGH (nobody pulled it down), that is a NACK. The standard lists five causes of a NACK, among them that no device has the address, or the receiver cannot take more data. A controller reading from a target also ends the transfer by sending a NACK after the last byte it wants.
4. **Address byte.** After the START, the first byte is the 7-bit target address followed by one direction bit R/W: 0 means the controller writes, 1 means it reads. So the address byte is (address << 1) | R/W. Two groups of eight addresses (0000 XXX and 1111 XXX) are reserved, for example for the general call and for 10-bit addressing. After the data, the controller can end with a STOP, or issue a **repeated START** (Sr) instead, which keeps the bus busy and lets it switch direction without releasing the bus.

**Clock stretching.** A target that needs more time can hold SCL LOW after a byte, and the controller must wait until the line is released. The specification says clock stretching is optional and "most target devices do not include an SCL driver so they are unable to stretch the clock". A controller that ignores stretching will corrupt transfers with targets that use it.

**Multiple controllers.** If two controllers start at once, they arbitrate bit by bit: each watches SDA while it sends, and a controller that sends a 1 but sees a 0 has lost and backs off, with no data lost. This works because of the wired-AND, and it is why a single bit stuck low can hang a whole bus.

### SPI: four wires, fast, no addresses

**SPI** (Serial Peripheral Interface) is a synchronous link with one controller and one or more peripherals. It has four signals: **SCLK** (clock), **MOSI** (controller out, peripheral in), **MISO** (controller in, peripheral out) and **CS** or **SS** (chip select, active low, one per peripheral). Some documents now rename MOSI and MISO as COPI and CIPO, and many datasheets call the pins SDI and SDO from the device's own point of view, so check each pin's direction before wiring.

SPI has no formal standard; Wikipedia describes it as a de facto standard with many variants, which is why the datasheet of each device is the authority. The ATmega328P datasheet (section 19) describes the hardware the way most chips do: two shift registers, one in the controller and one in the peripheral, connected in a ring. The controller pulls CS low to select a peripheral and then generates eight clock pulses; on each pulse one bit shifts out of the controller's register on MOSI and, at the same time, one bit shifts out of the peripheral's register on MISO. After eight pulses the registers have swapped contents. SPI is therefore **full duplex**: every byte sent also receives a byte, and a "read" is a transfer in which the controller sends a dummy byte to generate the clock.

A peripheral drives MISO only while its CS is low; otherwise MISO is high impedance, so several peripherals can share the MISO wire. When CS is driven high, the datasheet notes, the peripheral resets its send and receive logic and discards any partly received data, so CS also frames the transfer. There is no acknowledgement: with no device connected, the controller just reads whatever level MISO floats or is pulled to.

**Clock polarity and phase.** Two settings, **CPOL** (clock polarity: whether SCLK idles LOW or HIGH) and **CPHA** (clock phase: which clock edge samples the data) give four modes. The ATmega328P datasheet's Table 19-2 is a clear statement of them:

| Mode | CPOL | CPHA | Leading edge | Trailing edge |
|---|---|---|---|---|
| 0 | 0 | 0 | sample (rising) | setup (falling) |
| 1 | 0 | 1 | setup (rising) | sample (falling) |
| 2 | 1 | 0 | sample (falling) | setup (rising) |
| 3 | 1 | 1 | setup (falling) | sample (rising) |

"Setup" is the edge on which the transmitter changes its output; "sample" is the edge on which the receiver reads it. Data changes at one edge and is read at the opposite edge, so it has half a clock period to settle. The mode must match the peripheral's datasheet, which usually says which one (or two) it supports. A mismatch gives data that is shifted by a bit or inverted, a common symptom of a wrong SPI mode.

**Speed.** The SPI hardware on the ATmega328P, as a controller, divides the system clock by 2, 4, 8, 16, 32, 64 or 128 (Table 19-5). At 16 MHz the fastest is 16 MHz / 2 = 8 MHz, so a byte takes 8 / 8 MHz = 1 µs. The limit usually comes from the peripheral and the wiring. SPI uses push-pull drivers, which is why it is faster than I²C, and each additional peripheral costs one more chip-select pin.

```figure
id: spi-mode0-timing
kind: timing
what: Timing diagram of an 8-bit SPI transfer in mode 0 (CPOL = 0, CPHA = 0), MSB first. Four traces: CS (goes low, stays low for the byte, then high), SCLK (idles low, eight pulses), MOSI carrying 0xA5 = 1,0,1,0,0,1,0,1, and MISO carrying 0x3C = 0,0,1,1,1,1,0,0. Rising edges of SCLK are marked as sample points, falling edges as the points where data changes. Bit numbers 7 to 0 labelled. A second small panel shows mode 3 for comparison with SCLK idling high.
teaches: In mode 0, data is set up on the falling edge and sampled on the rising edge, both lines carry data at once, and CS frames the byte.
```

### Choosing between them

| | UART | I²C | SPI |
|---|---|---|---|
| Wires | 2 (TX, RX) plus ground | 2 (SDA, SCL) plus ground, shared | 3 plus one CS per peripheral |
| Clock | None, agreed baud rate | Controller supplies it | Controller supplies it |
| Topology | Point to point | Multi-device bus, addressed | One controller, selected by CS |
| Direction | Full duplex | Half duplex | Full duplex |
| Typical speed | 115 200 baud is common; the ATmega328P datasheet lists up to 1 Mbit/s at 16 MHz | 100 kHz, 400 kHz, 1 MHz | Often several to tens of MHz (device dependent) |
| Acknowledge | None (parity and framing error only) | Per byte | None |
| Output stage | Push-pull | Open-drain with pull-up | Push-pull |
| Good for | Consoles, GPS and radio modules | Sensors, configuration, EEPROMs, power management | Flash, displays, fast ADCs and DACs |

The speed row is a typical range, not a limit of the protocol: each device's datasheet sets the real maximum. A practical rule of thumb: use I²C when you have several slow devices and few pins, SPI when you need speed or have a device that streams data, and UART for point-to-point text and debugging.

**A map of larger protocols**, one sentence each. **CAN** is a two-wire differential multi-node bus with message arbitration, designed for vehicles and industrial systems. **USB** is a host-controlled differential serial bus that also supplies power. **Ethernet** is a packet network over twisted-pair or fibre. **PCIe** is a point-to-point link built from differential lanes, each lane having one differential pair per direction, that connects a host to accelerators and other devices. The last is the one that matters most for AI hardware: the links between a GPU and its host, and between accelerators, are serial lanes with embedded clocks, and the interconnect chapter treats them. A caution for later: these bigger links add what the small ones lack, such as error detection and retry, flow control and equalisation.

## How to read a protocol timing diagram and a logic-analyzer capture

A **logic analyzer** samples several digital signals at a fixed rate and shows them as waveforms, and most can decode protocols into bytes. It does not show voltage detail, which is the oscilloscope's job; you use it to see logical sequence. For all three protocols, read a diagram or capture in this order:

1. **Identify the lines** and their idle states (UART TX idle HIGH; I²C both HIGH; SPI CS HIGH and SCLK at the CPOL level).
2. **Find the framing event.** UART: the falling edge of the start bit. I²C: SDA falling while SCL is HIGH. SPI: CS falling.
3. **Find the sampling instant** for each bit. UART: the middle of each bit time. I²C: the SCL HIGH period. SPI: the sample edge for the mode.
4. **Read the bits in the right order and assemble the byte.** A UART sends the least significant bit first. I²C sends the most significant bit first, and so do most SPI devices by default (the ATmega328P can do either).
5. **Check the handshake or end.** UART: the stop bit is HIGH. I²C: the ninth clock, ACK or NACK. SPI: CS rising.
6. **Check timing** against the specification, such as rise times, the baud rate and the clock frequency.

### Worked example 1: decode a UART capture

A logic analyzer sampling at 1 MHz shows the following falling and rising edges on the TX line, in µs from the first falling edge, with the line idle HIGH before and after: fall at 0, rise at 104, fall at 312, rise at 417, fall at 521, rise at 729, fall at 833, rise at 937. Find the baud rate and the byte.

1. The first falling edge is the start bit. The shortest interval between edges is about 104 µs, so the bit time is 104 µs and the baud rate is 1 / 104 µs ≈ 9600. (Real measurements round, since the exact bit time is 104.17 µs.)
2. Divide the timeline into bit slots of 104.17 µs. Slot 0, 0 to 104: LOW (start bit). Slot 1, 104 to 208: HIGH (rise at 104). Slot 2, 208 to 312: HIGH (no edge). Slot 3, 312 to 417: LOW (fall at 312). Slot 4, 417 to 521: HIGH. Slot 5, 521 to 625: LOW. Slot 6, 625 to 729: LOW. Slot 7, 729 to 833: HIGH. Slot 8, 833 to 937: LOW. Slot 9, 937 on: HIGH, the stop bit, and the line stays idle.
3. The data bits are slots 1 to 8, and they come least significant bit first: 1, 1, 0, 1, 0, 0, 1, 0 for D0 to D7.
4. Reverse the order to write the byte with D7 first: 0, 1, 0, 0, 1, 0, 1, 1 = 0100 1011 = 0x4B = 75, which is ASCII 'K'.
5. The stop bit is HIGH, so there is no framing error. The frame took 10 × 104.17 = 1042 µs.

### Worked example 2: decode an I²C capture from a TMP117

The TMP117 digital temperature sensor in the previous chapter answers at address 1001000 (0x48) when its ADD0 pin is grounded, and holds its latest temperature in register 00h, which is a 16-bit two's-complement number in units of 7.8125 m°C, most significant byte first. To read it, the datasheet's procedure is to write the pointer register and then read with a repeated START. A logic-analyzer's protocol decoder would show:

| Event | Bits on SDA (sampled while SCL HIGH) | Meaning |
|---|---|---|
| START | SDA falls while SCL high | Controller takes the bus |
| Address + W | 1001000 0 = 0x90 | Address 0x48, write |
| ACK | SDA low on 9th clock | TMP117 present |
| Data | 0000 0000 = 0x00 | Pointer register = 00h, the temperature result |
| ACK | low | Pointer accepted |
| Sr | SDA falls while SCL high (no STOP before) | Repeated START |
| Address + R | 1001000 1 = 0x91 | Address 0x48, read |
| ACK | low | |
| Data 1 | 0000 1100 = 0x0C | MSB, sent by the TMP117 |
| ACK | low (from controller) | More wanted |
| Data 2 | 1000 0000 = 0x80 | LSB |
| NACK | high (from controller) | No more wanted |
| STOP | SDA rises while SCL high | Done |

Assemble the result: 0x0C80 = 3200, and 3200 × 0.0078125 °C = 25.0 °C. Count the clocks: three address-or-pointer bytes and two data bytes make 9 × 5 = 45 SCL periods, about 450 µs at 100 kHz or 112.5 µs at 400 kHz, plus the START, repeated START and STOP conditions. If the first byte had been NACKed, you would know that nothing answered at 0x48: check the wiring, the address and the pull-ups before suspecting software.

```figure
id: i2c-write-read-timing
kind: timing
what: Timing diagram for the TMP117 read: SCL and SDA traces over about 45 clock periods with the START, address byte 0x90 and ACK, pointer byte 0x00 and ACK, repeated START, address byte 0x91 and ACK, data byte 0x0C and ACK (controller pulls low), data byte 0x80 and NACK (SDA left high), then STOP. Each byte is bracketed and labelled in hex, bits 7 to 0 numbered over the first byte, and the 9th clock of each byte highlighted. SDA changes only while SCL is low is marked at several points, with the START, Sr and STOP exceptions circled.
teaches: The structure of an I2C register read, which edges are START, STOP and ACK, and how bytes map to waveform positions.
```

### Worked example 3: an SPI byte exchange

A peripheral (hypothetical, for illustration) needs mode 0, MSB first. The controller sends 0xA5 while the peripheral returns 0x3C. In mode 0, SCLK idles LOW and data is sampled on rising edges. Pull CS LOW, then for each of the eight clock cycles the controller's MOSI carries one bit of 1010 0101 in order from bit 7 and the peripheral's MISO carries one bit of 0011 1100 from bit 7. At each rising edge the receiver samples: the peripheral sees 1,0,1,0,0,1,0,1 on MOSI and rebuilds 0xA5, and the controller sees 0,0,1,1,1,1,0,0 on MISO and rebuilds 0x3C. After the eighth pulse the controller drives CS HIGH. If the peripheral actually needed mode 1, it would sample on the falling edge, which is exactly where a mode 0 controller changes its data, so it would read each bit at the moment it is changing. The result is unreliable or off by one bit, which is the usual symptom of a mode error.

## Code on the Uno

These snippets use the standard Arduino libraries and are not compiled in this environment.

```cpp
// UART: send 'K' (0x4B) at 9600 baud, 8N1 by default
void setup() {
  Serial.begin(9600);
  Serial.write('K');
}
void loop() {}
```

```cpp
// I2C: read the TMP117 temperature (address 0x48, pointer register 0x00)
#include <Wire.h>
const uint8_t TMP117_ADDR = 0x48;

void setup() {
  Serial.begin(9600);
  Wire.begin();                          // Uno: SDA = A4, SCL = A5, 100 kHz default
}

void loop() {
  Wire.beginTransmission(TMP117_ADDR);
  Wire.write((uint8_t)0x00);             // pointer register = Temp_Result
  Wire.endTransmission(false);           // false: send a repeated START, not a STOP
  Wire.requestFrom((uint8_t)TMP117_ADDR, (uint8_t)2);
  if (Wire.available() >= 2) {
    uint8_t hi = Wire.read();
    uint8_t lo = Wire.read();
    int16_t raw = (int16_t)((hi << 8) | lo);
    Serial.println(raw * 0.0078125);     // degrees C
  }
  delay(1000);
}
```

```cpp
// SPI: exchange one byte with a mode 0, MSB-first peripheral, CS on pin 10
#include <SPI.h>
const uint8_t CS_PIN = 10;

void setup() {
  pinMode(CS_PIN, OUTPUT);
  digitalWrite(CS_PIN, HIGH);            // deselected
  SPI.begin();
}

uint8_t exchange(uint8_t out) {
  SPI.beginTransaction(SPISettings(1000000, MSBFIRST, SPI_MODE0));
  digitalWrite(CS_PIN, LOW);
  uint8_t in = SPI.transfer(out);
  digitalWrite(CS_PIN, HIGH);
  SPI.endTransaction();
  return in;
}

void loop() {}
```

## Common mistakes

- **Wiring TX to TX.** Two UARTs wired TX to TX and RX to RX see nothing. TX goes to RX, and the grounds must be joined.
- **Mismatched baud, frame format or voltage levels.** A wrong baud rate gives garbage; a wrong frame format gives framing errors; RS-232 levels on a 5 V pin can destroy it. Check the baud error against the datasheet for your clock.
- **No pull-ups on I²C, or too many.** With none, nothing works. With internal ones only, the rise time is too slow. With several breakout boards each carrying 10 kΩ pull-ups, the parallel resistance may fall below R<sub>p(min)</sub>.
- **Mixing 3.3 V and 5 V parts without a plan.** An open-drain bus can be shared across voltages only with a proper level-shifting arrangement; a 5 V pull-up on a 3.3 V-only chip can damage it.
- **Writing the address as 8 bits.** I²C addresses are 7 bits. Some datasheets quote the 8-bit write address (0x90), and others the 7-bit one (0x48), and a library wants the 7-bit form.
- **Forgetting the repeated START** when a device requires pointer-then-read in one transaction.
- **SPI mode wrong, or CS not toggled.** Check CPOL and CPHA in the datasheet, and give the CS pin a defined HIGH level before the first transfer so that the peripheral is not accidentally selected.
- **Sharing MISO with a peripheral that does not release it** when CS is high.
- **Trusting the code instead of the wire.** When a link fails, capture the lines first and decode them; it takes five minutes and ends the guessing.

## Check yourself

<details><summary>1. A UART is set to 19 200 baud, 8E1 (8 data bits, even parity, 1 stop bit). How long is one frame, and what is the maximum number of data bytes per second?</summary>

The frame is 1 start + 8 data + 1 parity + 1 stop = 11 bits. One bit lasts 1 / 19 200 = 52.1 µs, so a frame lasts 11 × 52.1 = 573 µs. The maximum is 19 200 / 11 = 1745 bytes per second, which is less than the 1920 of an 8N1 link at the same baud, because of the parity bit.
</details>

<details><summary>2. You wire a 16 MHz Uno to a PC through a USB-serial adapter running exactly 115 200 baud. The Uno uses normal speed mode. What baud rate does the Uno actually produce and is the link inside the datasheet's error limits?</summary>

UBRR = round(16 MHz / (16 × 115 200)) − 1 = round(8.68) − 1 = 8, giving 16 MHz / (16 × 9) = 111 111 baud, an error of −3.55 %. The recommended receiver error for 8 data bits is ±2 %, and the maximum total error about ±4.5 %. The Uno's −3.55 % is outside the recommended receiver error and uses most of the total budget, leaving about 1 % for the other end. It may work, but it has little margin, and errors appear with long frames or a slightly off partner. Double-speed mode (UBRR = 16) gives 117 647 baud, +2.12 %, which is better.
</details>

<details><summary>3. An I²C bus at 3.3 V with 150 pF of total capacitance must run in Fast-mode. What is the allowed range of pull-up resistance?</summary>

R<sub>p(max)</sub> = 300 ns / (0.8473 × 150 pF) = 2.36 kΩ. R<sub>p(min)</sub> = (3.3 − 0.4) V / 3 mA = 967 Ω. So any value from about 970 Ω to 2.36 kΩ works, and 1.5 kΩ to 2.2 kΩ sits comfortably inside it. A 4.7 kΩ pull-up would have a rise time of 0.8473 × 4.7 kΩ × 150 pF = 597 ns, twice the 300 ns limit.
</details>

<details><summary>4. A logic analyzer's I²C decoder shows "START, 0x90 W, NACK, STOP" when you try to read a sensor you expect at 0x48. List three possible causes in order of what you would check first.</summary>

NACK on the address means no device acknowledged 0x90 (address 0x48 write). Check first the wiring and power: SDA and SCL swapped, the sensor unpowered, a missing ground. Second, the address: the decoder reports 0x90 as an 8-bit write address, so the sensor must be at 7-bit address 0x48, but its ADD0 pin might be strapped to V+ or SDA, which would give 0x49 (0x92 write) or 0x4A. Third, the bus electricals: no pull-ups (with SDA stuck high, every byte reads as NACK) or pull-ups too weak for the speed. Use a scan of all 112 usable addresses to find where the device actually answers.
</details>

<details><summary>5. A device's datasheet says "data is latched on the falling edge of SCLK and the clock idles high". Which SPI mode is that?</summary>

SCLK idling high means CPOL = 1. Sampling on the falling edge: with CPOL = 1 the first (leading) edge is falling, so sampling on the leading edge means CPHA = 0. That is mode 2 in Table 19-2 (leading edge: sample, falling). The other combination, CPOL = 1 and CPHA = 1, samples on the rising trailing edge and is mode 3.
</details>

<details><summary>6. Why can I²C devices from different manufacturers, with different internal logic and sometimes different supply voltages, share one pair of wires, while a push-pull bus could not?</summary>

Every device only pulls the line low or releases it, and the pull-up resistor makes the high level. No two devices ever drive opposite levels, so nothing fights and no output stage is damaged. The result is a wired-AND that all devices can read. The same property is the basis for acknowledgement (the receiver pulls SDA low on the ninth clock), clock stretching (a target holds SCL low) and multi-controller arbitration. The cost is a slower rising edge: the RC time of the pull-up and the bus capacitance limits the speed.
</details>

## Go deeper

**Build it.** Connect two Arduinos, or one Arduino and a USB-serial adapter, and send a byte at 9600 baud. Look at the TX wire with an oscilloscope or a cheap logic analyzer (a USB logic analyzer with free software such as PulseView or Saleae's software is enough) and verify the 104 µs bit time and the bit pattern of 'K'. Then connect a TMP117 breakout (or any I²C sensor) to an Uno with external 4.7 kΩ pull-ups, capture the transaction and decode it by hand before you let the decoder do it. Finally measure the SDA rising edge and compare its rise time with 0.8473 × R<sub>p</sub> × C<sub>b</sub>.

**Read the real documents.** Read sections 3.1 (data transfer on the I²C bus) and 7.1 (pull-up sizing) of NXP UM10204, section 20 (USART) and section 19 (SPI) of the ATmega328P datasheet, and the "Digital interface" part of the TMP117 datasheet to see how a device describes its bus protocol. Compare the register-read procedure there with the capture you made.

**Where this goes next.** The next chapter on printed circuit boards covers how these wires are routed on a real board and why pull-ups and decoupling placement matter. Later, the chapter on virtual memory, interrupts, I/O and on-chip buses shows how a CPU controls a UART or SPI peripheral through memory-mapped registers, and the chapter on chip-to-chip links and scaling out describes PCIe-class serial links.
