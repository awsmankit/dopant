---
title: "How chips talk: UART, I²C and SPI"
summary: How UART, I²C and SPI move bytes between chips, how to size pull-ups and baud rates from the specifications, and how to decode each protocol from a logic-analyzer capture.
level: intermediate
minutes: 20
format: lessons
prerequisites: [microcontrollers-arduino, signals-and-oscilloscope]
needs:
  - bits, bytes and hex | programming-from-zero
  - pins and pull-up resistors | microcontrollers-arduino
  - frequency and square waves | waves-and-frequency
  - the RC charging curve | capacitors-rc-timing
  - logic levels | signals-and-oscilloscope
reviewed: 2026-11-29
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

Every board you bring up has a console (a text link to a computer), sensors and a boot flash (the memory chip holding its program), talking over UART, I²C and SPI. On AI boards these buses read temperatures, configure regulators and clocks, and give you a console. Reading their wires is a bring-up skill.

## What you will be able to do

- Draw the UART frame for a byte and spot a baud-rate mismatch.
- Read an I²C transaction: START, address, ACK, data, STOP.
- Pick a bus for a job, and match an SPI mode to a datasheet.

## Three buses, three trade-offs

All three send one bit at a time. They differ in what one more device costs: a UART has no room, I²C gives it an address on the same two wires, SPI gives it its own chip-select wire.

```figure
id: serial-bus-board-map
kind: interactive
what: A microcontroller on the left drives three buses, each in its own lane. UART: TX and RX crossed over to a USB-serial chip. I²C: SDA and SCL with pull-up resistors to the supply, shared by up to three devices (sensors at 0x48 and 0x49, a memory at 0x50). SPI: SCLK, MOSI and MISO shared by up to three devices (flash, display, ADC) plus one chip-select line CS1 to CS3 per device. Each lane has "+ device" and "− device" buttons and counts the controller pins it uses; clicking a lane shows its wires, clock, direction, acknowledge and typical uses.
teaches: UART is point to point, I²C adds devices for free by address, and SPI costs one more pin per device.
```

<details class="more"><summary>More detail: why serial, and the full comparison</summary>

A **parallel bus** sends several bits at once on separate wires beside a clock. As the clock rate rises, small differences in wire delay make the bits arrive at different times (skew), and neighbouring wires couple into each other. A **serial link** sends one bit at a time over one wire (or one differential pair), so there is nothing to skew against and the connector shrinks. The cost is that the one wire must run faster.

A link is **synchronous** if a clock wire tells the receiver when to sample (I²C, SPI), and **asynchronous** if the two ends agree on a rate in advance and re-synchronise on each frame (UART). It is **point to point** with two ends and a **bus** if several devices share the wires. Newer I²C documents say **controller** and **target** for what older ones call master and slave; this chapter follows the 2021 NXP specification.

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

The speed row is a typical range, not a limit of the protocol; each device's datasheet sets the real maximum. A rule of thumb: I²C for several slow devices and few pins, SPI for speed or streaming data, UART for point-to-point text and debugging.

**Larger protocols, one sentence each.** **CAN** is a two-wire differential multi-node bus with message arbitration, for vehicles and industrial systems. **USB** is a host-controlled differential serial bus that also supplies power. **Ethernet** is a packet network over twisted pair or fibre. **PCIe** is a point-to-point link built from differential lanes, one pair per direction per lane, connecting a host to accelerators. The links between a GPU and its host, and between accelerators, are serial lanes with embedded clocks; the chapter on chip-to-chip links picks them up. They add what the small buses lack: error detection and retry, flow control and equalisation.

</details>

## A UART frame

No clock wire: the line idles high, and a frame is a low start bit, eight data bits least significant first, and a high stop bit. At 9600 baud a bit lasts 1 / 9600 = 104.2 µs. Text travels as ASCII codes, one byte per character: 'K' is 0x4B.

```figure
id: uart-frame-timing
kind: timing
what: One UART 8N1 frame at 9600 baud, starting with the byte 0x4B ('K'). A row of eight bit boxes (D7 to D0) can be clicked, or a character typed, and curved links show each bit landing in its slot on the wire, least significant first. The trace idles high, falls for the start bit, carries D0 to D7 and returns high for the stop bit; edge times are labelled in µs, with a 104.2 µs bit and a 10 bit times = 1.04 ms bracket. Blue dots mark the receiver's sample in the middle of each bit; dragging the last sample mistunes the receiver's clock and shows what it reads.
teaches: How a byte becomes a UART frame, that data goes least significant bit first, and how edge times map to bits.
```

<details class="more"><summary>More detail: parity, voltage levels, a decode by hand</summary>

The ATmega328P datasheet lists the frame options: 1 start bit, 5 to 9 data bits, no, even or odd parity, and 1 or 2 stop bits. The common choice is **8N1**: 1 + 8 + 1 = 10 bit times per byte, so at most 80 % of the bits carry data, and 9600 baud moves at most 9600 / 10 = 960 bytes per second. The **baud rate** is the number of symbols (here bits) per second; 9600 and 115 200 are conventions, not requirements.

**Parity** makes the number of 1s in data plus parity even (even parity) or odd (odd parity). It catches one flipped bit and misses two. For 0x4B = 0100 1011 (four 1s), even parity adds a 0 and odd parity a 1.

**How the receiver finds the bits.** The AVR receiver runs a clock 16 times the baud rate in normal mode. On the falling start edge it counts 16-sample bit periods and decides each bit by a majority vote of samples 8, 9 and 10. If the stop bit is not high, it flags a **framing error**.

**Voltage levels.** A microcontroller UART uses logic levels (0 V and 5 V on an Uno). **RS-232** is different: idle and logic 1 are a negative voltage, logic 0 positive, and receivers accept up to ±30 V. The TI MAX232 shows both: its driver inverts (TIN high gives TOUT low), swings at least ±5 V into 3 kΩ (typically ±7 V) from a single 5 V supply using a charge pump, and its receivers tolerate ±30 V. An RS-232 port wired straight to an Uno pin would overdrive it and give inverted data. Modern boards use a USB-to-serial chip instead, which is what the Uno's second microcontroller does.

**Decode a capture.** A logic analyzer shows, in µs from the first falling edge: fall 0, rise 104, fall 312, rise 417, fall 521, rise 729, fall 833, rise 937, idle high after.

1. The shortest interval is about 104 µs, so the bit time is 104 µs: 9600 baud (exactly 104.17 µs).
2. Slots of 104.17 µs: 0 low (start), 1 high, 2 high, 3 low, 4 high, 5 low, 6 low, 7 high, 8 low, 9 high (stop).
3. Slots 1 to 8 are D0 to D7: 1, 1, 0, 1, 0, 0, 1, 0.
4. Written D7 first: 0100 1011 = 0x4B = 75, ASCII 'K'. The stop bit is high, so no framing error; the frame took 10 × 104.17 = 1042 µs.

```cpp
// UART: send 'K' (0x4B) at 9600 baud, 8N1 by default
void setup() {
  Serial.begin(9600);
  Serial.write('K');
}
void loop() {}
```

</details>

## Both ends must agree on the baud rate

The receiver times each bit with its own clock from the start edge. A few percent off still works; twice the rate prints garbage.

```figure
id: uart-baud-mismatch
kind: interactive
what: The text "Hi" sent at 9600 baud as two 8N1 frames with one idle bit between, drawn as a TX trace on a bit grid with a time axis in ms. Below it, the receiver's frames as blue bands of ten of its own bit times starting at each falling edge it detects, with its sample points as dots on the trace (red where a stop bit reads low). Under each band, the character the terminal prints. Chips set the receiver to 4800, 9600 or 19 200 baud, and an orange handle at the end of its first frame drags the rate between 4800 and 21 000 baud. At 19 200 the receiver prints four wrong bytes for two sent.
teaches: Bit time is 1 / baud and the receiver keeps time on its own, so a small mismatch is tolerated but a wrong baud rate garbles every character.
```

<details class="more"><summary>More detail: the error budget, and 115 200 baud on an Uno</summary>

The receiver realigns on every start bit, so a small error does not build up over a stream, but it does build up over the ten bits of one frame. A simplified estimate: the stop bit is sampled about 9.5 bit times after the start edge. If the clocks differ by a fraction ε, that sample drifts by 9.5 × ε bit times and must stay within half a bit, so ε < 0.5 / 9.5 = 5.3 %. The ATmega328P datasheet does the full calculation (Table 20-2): for 8 data bits and no parity the maximum total error is about +4.6 % / −4.5 %, and it recommends keeping the receiver's error within ±2 %, sharing the budget between the two ends.

The error you meet most often comes from the baud-rate generator, which divides the system clock by an integer: baud = f<sub>osc</sub> / (16 × (UBRR + 1)) in normal mode, f<sub>osc</sub> / (8 × (UBRR + 1)) with double speed. At 16 MHz:

| Target | Mode | UBRR | Actual rate | Error |
|---|---|---|---|---|
| 9600 | normal | 103 | 9615.4 | +0.16 % |
| 115 200 | normal | 8 | 111 111 | −3.55 % |
| 115 200 | double speed | 16 | 117 647 | +2.12 % |
| 250 000 | normal | 3 | 250 000 | 0 % |

These match the datasheet's Table 20-7. At 16 MHz, 115 200 baud in normal mode is off by 3.5 %, most of the total budget, which is why a 16 MHz AVR at 115 200 baud sometimes produces garbage. A crystal that is an integer multiple of the baud rate, such as 1.8432 MHz or 3.6864 MHz (0.0 % in the datasheet's tables), removes the problem.

</details>

## I²C: two shared wires and an address

Devices can only pull SDA and SCL low; pull-up resistors make them high. The controller sends a 7-bit address and a read/write bit; only the matching device answers, by pulling SDA low (ACK).

```figure
id: i2c-bus-who-answers
kind: interactive
what: An I²C bus with SDA and SCL, each with a 4.7 kΩ pull-up to +5 V, a controller and three targets: TMP117 sensors at 0x48 (ADD0 to ground) and 0x49 (ADD0 to V+) and a memory at an example address 0x50. Each device's SDA output is drawn as a switch to ground. Below, nine cells on an SDA trace show the address bits A6 to A0, the R/W bit and the 9th clock. Clicking a device calls its address; clicking a bit changes it. The matching device closes its switch and SDA turns low (ACK); with no match SDA stays high (NACK). The address byte is shown as address << 1 | R/W, and reserved addresses are flagged.
teaches: Every device hears the same address, only the matching one answers, and it answers by pulling the shared line low, because nobody drives it high.
```

<details class="more"><summary>More detail: open drain, addresses, clock stretching, arbitration</summary>

I²C was introduced by Philips; NXP maintains the specification as UM10204 (Rev. 7.0, 2021, used here). The lines are "connected to a positive supply voltage via a current-source or pull-up resistor", and output stages "must have an open-drain or open-collector to perform the wired-AND function". If two devices talk at once nothing is damaged, and the line is the logical AND of what they send: low wins. That is what makes acknowledgement, clock stretching and several controllers possible.

**Addresses.** The first byte after START is (address << 1) | R/W, where R/W = 0 means the controller writes and 1 means it reads: 0x48 becomes 0x90 to write and 0x91 to read. Two groups of eight addresses, 0000 XXX and 1111 XXX, are reserved (for example for the general call and 10-bit addressing), leaving 128 − 16 = 112 for targets, although the 400 pF capacitance limit usually caps the count first. The TMP117 answers at 0x48 with ADD0 grounded and 0x49 with ADD0 tied to V+.

**Levels.** Inputs switch at V<sub>IL</sub> = 0.3 V<sub>DD</sub> and V<sub>IH</sub> = 0.7 V<sub>DD</sub>. An output must pull below V<sub>OL</sub> = 0.4 V while sinking 3 mA in Standard and Fast modes.

**Clock stretching.** A target that needs time can hold SCL low after a byte, and the controller must wait. It is optional, and the specification notes that "most target devices do not include an SCL driver so they are unable to stretch the clock".

**Several controllers.** If two start at once, they arbitrate bit by bit: a controller that sends a 1 but sees a 0 has lost and backs off, with no data lost. The same wired-AND is why one line stuck low hangs the whole bus.

</details>

## Pull-ups set the speed

Nothing drives an I²C line high: each rising edge is the bus capacitance charging through the pull-up. Too weak is too slow; too strong and chips cannot pull the line low.

```figure
id: i2c-pullup-rise-plot
kind: plot
what: SDA voltage against time for a rising edge on a 5 V bus, as V = 5 (1 − exp(−t / RC)), with reference curves for 2.2 kΩ, 4.7 kΩ and 20 kΩ at 100 pF. Lines mark 30 % and 70 % of VDD (1.5 V and 3.5 V), and the rise time between them is labelled. A draggable orange dot picks the pull-up value; the rise-time limit of the chosen speed mode (1000 ns at 100 kHz, 300 ns at 400 kHz) is a dashed line, and a strip shows the allowed pull-up range between Rp(min) and Rp(max). Buttons choose the bus capacitance (50 to 400 pF) and the speed mode.
teaches: How the pull-up and bus capacitance set the rise time, and why a weak pull-up fails the specification.
```

<details class="more"><summary>More detail: speed modes and sizing the pull-up</summary>

| Mode | Max SCL | Max rise time | Max bus capacitance |
|---|---|---|---|
| Standard-mode | 100 kHz | 1000 ns | 400 pF |
| Fast-mode | 400 kHz | 300 ns | 400 pF |
| Fast-mode Plus | 1 MHz | 120 ns | 550 pF |
| High-speed mode | 3.4 Mbit/s | (separate specification) | (separate) |
| Ultra Fast-mode | 5 Mbit/s, one direction only, push-pull | n/a | n/a |

(UM10204 Table 11 and text.) The Arduino Wire library defaults to 100 kHz (`TWI_FREQ` is 100000) and the ATmega328P supports up to 400 kHz.

The rise time from 30 % to 70 % of an RC curve is 0.8473 × R<sub>p</sub> × C<sub>b</sub>, so R<sub>p(max)</sub> = t<sub>r</sub> / (0.8473 × C<sub>b</sub>). A device must still pull the line to V<sub>OL</sub> with its 3 mA, so R<sub>p(min)</sub> = (V<sub>DD</sub> − V<sub>OL(max)</sub>) / I<sub>OL</sub> (UM10204 section 7.1).

- Standard-mode, 100 pF: R<sub>p(max)</sub> = 1000 ns / (0.8473 × 100 pF) = 11.8 kΩ.
- Fast-mode, 100 pF: 300 ns / (0.8473 × 100 pF) = 3.54 kΩ. At the full 400 pF: 885 Ω.
- R<sub>p(min)</sub> at 5 V: (5 − 0.4) V / 3 mA = 1.53 kΩ. At 3.3 V: 0.97 kΩ.

So 4.7 kΩ works at 100 kHz and 100 pF: rise time 0.8473 × 4.7 kΩ × 100 pF = 398 ns, and sink current 4.6 V / 4.7 kΩ = 0.98 mA. A Fast-mode bus at 400 pF has no valid pull-up at 5 V with a 3 mA driver, because 885 Ω is below 1.53 kΩ. The Uno's internal pull-ups (20 kΩ to 50 kΩ, which the Wire library turns on) are too weak: 20 kΩ at 100 pF gives 1.7 µs. Add external pull-ups, and only one set per bus, since pull-ups on several breakout boards add in parallel.

</details>

## An I²C read, edge by edge

SDA changes only while SCL is low, except at START (SDA falls while SCL is high) and STOP (SDA rises while SCL is high). Each byte, most significant bit first, gets a 9th clock for the ACK.

```figure
id: i2c-write-read-timing
kind: timing
what: SCL and SDA for reading a TMP117 temperature: START, address byte 0x90 and ACK, pointer 0x00 and ACK, repeated START, 0x91 and ACK, data 0x0C and ACK from the controller, 0x80 and NACK, then STOP. Bytes are labelled in hex and can be picked to zoom in; SDA driven by the sensor is drawn in blue. Clicking the first ACK unplugs the sensor, and clicking data bits changes the temperature.
teaches: The structure of an I²C register read, which edges are START, STOP and ACK, and how bytes map to waveform positions.
```

<details class="more"><summary>More detail: reading any capture, and the TMP117 decode</summary>

**Read any capture in this order:** (1) the lines and their idle states (UART TX high; I²C both high; SPI CS high, SCLK at its CPOL level); (2) the framing event (UART start edge; I²C SDA falling while SCL high; SPI CS falling); (3) the sampling instant (UART mid-bit; I²C SCL high; SPI the mode's sample edge); (4) bit order (UART LSB first; I²C MSB first; most SPI devices MSB first); (5) the end or handshake (stop bit; ACK or NACK; CS rising); (6) timing against the specification.

**The TMP117 read.** Register 00h holds the temperature as a 16-bit two's-complement number in units of 7.8125 m°C, most significant byte first. The datasheet's procedure writes the pointer, then reads after a **repeated START** (Sr), which switches direction without releasing the bus.

| Event | Bits on SDA | Meaning |
|---|---|---|
| START | SDA falls while SCL high | Controller takes the bus |
| Address + W | 1001000 0 = 0x90 | Address 0x48, write |
| ACK | low on 9th clock | TMP117 present |
| Data | 0000 0000 = 0x00 | Pointer = 00h, temperature |
| ACK | low | Pointer accepted |
| Sr | SDA falls while SCL high | Repeated START |
| Address + R | 1001000 1 = 0x91 | Address 0x48, read |
| ACK | low | |
| Data 1 | 0000 1100 = 0x0C | MSB, from the TMP117 |
| ACK | low (from controller) | More wanted |
| Data 2 | 1000 0000 = 0x80 | LSB |
| NACK | high (from controller) | No more wanted |
| STOP | SDA rises while SCL high | Done |

0x0C80 = 3200, and 3200 × 0.0078125 °C = 25.0 °C. Five bytes of 9 clocks are 45 SCL periods: about 450 µs at 100 kHz or 112.5 µs at 400 kHz, plus START, Sr and STOP. A NACK after the first byte means nothing answered at 0x48: check wiring, address and pull-ups before software. The standard lists five causes of a NACK, including no device at the address and a receiver that cannot take more data.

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

</details>

## SPI: a select line and a clock mode

No addresses: the controller pulls one device's chip select (CS) low and clocks a byte out on MOSI while one comes back on MISO. The clock mode sets which edge samples; it must match the device.

```figure
id: spi-mode0-timing
kind: timing
what: An 8-bit SPI transfer, MSB first, on four traces: CS (low for the byte), SCLK (eight pulses), MOSI carrying 0xA5 and MISO carrying 0x3C, with bit numbers 7 to 0, sample edges and change edges marked. The bits on MOSI and MISO can be clicked to change the bytes. Buttons pick mode 0 to 3, which moves the idle level of SCLK and the sample edge; a toggle gives the peripheral mode 1 while the controller uses mode 0, and the bytes it reads become unreliable.
teaches: In mode 0, data changes on the falling edge and is sampled on the rising edge, both lines carry data at once, and CS frames the byte.
```

<details class="more"><summary>More detail: the shift-register ring and the four modes</summary>

The four signals are **SCLK** (clock), **MOSI** (controller out, peripheral in), **MISO** (controller in, peripheral out) and **CS** or **SS** (chip select, active low, one per peripheral). Some documents say COPI and CIPO, and many datasheets say SDI and SDO from the device's own point of view, so check each pin's direction. SPI has no formal standard; it is a de facto standard with variants, so each device's datasheet is the authority.

The ATmega328P datasheet (section 19) describes two shift registers, one in each chip, connected in a ring. Eight clock pulses swap their contents, so every byte sent also receives a byte, and a "read" sends a dummy byte. A peripheral drives MISO only while its CS is low (otherwise it is high impedance), so peripherals can share MISO. CS going high resets its send and receive logic. There is no acknowledgement: with nothing connected, the controller reads whatever MISO floats to.

**CPOL** sets whether SCLK idles low or high, **CPHA** which edge samples (ATmega328P Table 19-2):

| Mode | CPOL | CPHA | Leading edge | Trailing edge |
|---|---|---|---|---|
| 0 | 0 | 0 | sample (rising) | setup (falling) |
| 1 | 0 | 1 | setup (rising) | sample (falling) |
| 2 | 1 | 0 | sample (falling) | setup (rising) |
| 3 | 1 | 1 | setup (falling) | sample (rising) |

Data changes on one edge and is read on the other, half a clock later. If a mode 0 controller talks to a mode 1 peripheral, the peripheral samples on the falling edge, exactly when the controller changes the data, so it reads bits mid-change: unreliable or shifted by one bit.

**Speed.** As a controller, the ATmega328P divides its clock by 2 to 128 (Table 19-5), so at 16 MHz the fastest is 8 MHz and a byte takes 1 µs. SPI drivers are push-pull, which is why it is faster than I²C; the peripheral and wiring usually set the limit.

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

</details>

## Common mistakes

- **TX wired to TX.** TX (transmit) goes to RX (receive), and the grounds are joined.
- **Mismatched baud rate.** The terminal prints garbage.
- **No I²C pull-ups, or too many.** The microcontroller's internal ones are too weak; every small sensor board adding its own set in parallel is too strong.
- **The 8-bit address.** 0x90 is address 0x48 shifted left with the write bit added; libraries want 0x48.
- **Wrong SPI mode, or CS floating.** Match the clock's idle level and sample edge to the datasheet; drive CS high first.
- **Guessing.** Capture the wires and decode them first.

## Check yourself

<details><summary>1. A UART is set to 19 200 baud, 8E1 (8 data bits, one even-parity bit for error checking, 1 stop bit). How long is one frame, and what is the maximum number of data bytes per second?</summary>

The frame is 1 start + 8 data + 1 parity + 1 stop = 11 bits. One bit lasts 1 / 19 200 = 52.1 µs, so a frame lasts 11 × 52.1 = 573 µs. The maximum is 19 200 / 11 = 1745 bytes per second, which is less than the 1920 of an 8N1 link at the same baud, because of the parity bit.
</details>

<details><summary>Challenge (uses More detail): 2. You wire a 16 MHz Uno to a PC through a USB-serial adapter running exactly 115 200 baud. The Uno uses normal speed mode. What baud rate does the Uno actually produce and is the link inside the datasheet's error limits?</summary>

UBRR = round(16 MHz / (16 × 115 200)) − 1 = round(8.68) − 1 = 8, giving 16 MHz / (16 × 9) = 111 111 baud, an error of −3.55 %. The recommended receiver error for 8 data bits is ±2 %, and the maximum total error about ±4.5 %. The Uno's −3.55 % is outside the recommended receiver error and uses most of the total budget, leaving about 1 % for the other end. It may work, but it has little margin, and errors appear with long frames or a slightly off partner. Double-speed mode (UBRR = 16) gives 117 647 baud, +2.12 %, which is better.
</details>

<details><summary>Challenge (uses More detail): 3. An I²C bus at 3.3 V with 150 pF of total capacitance must run in Fast-mode. What is the allowed range of pull-up resistance?</summary>

R<sub>p(max)</sub> = 300 ns / (0.8473 × 150 pF) = 2.36 kΩ. R<sub>p(min)</sub> = (3.3 − 0.4) V / 3 mA = 967 Ω. So any value from about 970 Ω to 2.36 kΩ works, and 1.5 kΩ to 2.2 kΩ sits comfortably inside it. A 4.7 kΩ pull-up would have a rise time of 0.8473 × 4.7 kΩ × 150 pF = 597 ns, twice the 300 ns limit.
</details>

<details><summary>4. A logic analyzer's I²C decoder shows "START, 0x90 W, NACK, STOP" when you try to read a sensor you expect at 0x48. List three possible causes in order of what you would check first.</summary>

NACK on the address means no device acknowledged 0x90 (address 0x48 write). Check first the wiring and power: SDA and SCL swapped, the sensor unpowered, a missing ground. Second, the address: the decoder reports 0x90 as an 8-bit write address, so the sensor must be at 7-bit address 0x48, but its ADD0 pin might be strapped to V+ or SDA, which would give 0x49 (0x92 write) or 0x4A. Third, the bus electricals: no pull-ups (with SDA stuck high, every byte reads as NACK) or pull-ups too weak for the speed. Use a scan of all 112 usable addresses to find where the device actually answers.
</details>

<details><summary>Challenge (uses More detail): 5. A device's datasheet says "data is latched on the falling edge of SCLK and the clock idles high". Which SPI mode is that?</summary>

SCLK idling high means CPOL = 1. Sampling on the falling edge: with CPOL = 1 the first (leading) edge is falling, so sampling on the leading edge means CPHA = 0. That is mode 2 in Table 19-2 (leading edge: sample, falling). The other combination, CPOL = 1 and CPHA = 1, samples on the rising trailing edge and is mode 3.
</details>

<details><summary>6. Why can I²C devices from different manufacturers, with different internal logic and sometimes different supply voltages, share one pair of wires, while a bus whose chips each drive the line both high and low (push-pull) could not?</summary>

Every device only pulls the line low or releases it, and the pull-up resistor makes the high level. No two devices ever drive opposite levels, so nothing fights and no output stage is damaged. The result is a wired-AND that all devices can read. The same property is the basis for acknowledgement (the receiver pulls SDA low on the ninth clock), clock stretching (a target holds SCL low) and multi-controller arbitration. The cost is a slower rising edge: the RC time of the pull-up and the bus capacitance limits the speed.
</details>

## Go deeper

**Build it.** Send 'K' at 9600 baud from an Arduino and capture TX with a USB logic analyzer (PulseView is free): check the 104 µs bit. Then read a TMP117 with 4.7 kΩ pull-ups and decode it by hand.

**Read:** NXP UM10204 sections 3.1 and 7.1, and ATmega328P sections 19 and 20.

**Next:** printed circuit boards, where these wires get routed.
