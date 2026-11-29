---
title: "Microcontrollers: programming a real chip (Arduino)"
summary: What a microcontroller is, how the Arduino Uno's ATmega328P is organised, and how to drive pins, time events, use interrupts and PWM, and see what the Arduino functions hide.
level: foundation
minutes: 25
format: lessons
prerequisites: [programming-from-zero, reading-datasheets]
needs:
  - functions, variables and if/else | programming-from-zero
  - binary, hex and bits in a register | programming-from-zero
  - an LED with its resistor | diodes-leds
  - square waves and duty cycle | waves-and-frequency
  - absolute maximum against recommended values | reading-datasheets
  - switch bounce and debouncing | capacitors-rc-timing
reviewed: 2026-11-29
sources:
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Arduino Uno Rev3 technical specifications (Arduino documentation source) | https://raw.githubusercontent.com/arduino/docs-content/main/content/hardware/uno/boards/uno-rev3/tech-specs.yml
  - Arduino UNO Rev3 schematic (A000066, file UNO-TH_Rev3e) | https://docs.arduino.cc/resources/schematics/A000066-schematics.pdf
  - ArduinoCore-avr, wiring.c (timer set-up, millis, delay, ADC prescaler) | https://raw.githubusercontent.com/arduino/ArduinoCore-avr/master/cores/arduino/wiring.c
  - ArduinoCore-avr, boards.txt (Uno clock, upload size, bootloader) | https://raw.githubusercontent.com/arduino/ArduinoCore-avr/master/boards.txt
  - Arduino reference, analogWrite (PWM pins and frequencies) | https://raw.githubusercontent.com/arduino/reference-en/master/Language/Functions/Analog%20IO/analogWrite.adoc
  - Arduino CLI, sketch build process | https://arduino.github.io/arduino-cli/1.6/sketch-build-process/
  - A Guide to Debouncing (Jack Ganssle) | https://my.eng.utah.edu/~cs5780/debouncing.pdf
---

## Why this matters

A microcontroller is where your code first moves a real voltage: a program writes a register bit, and a pin switches. An AI accelerator is driven the same way: its driver, the code that controls it, writes to registers that sit at memory addresses. And with 2 KB of memory, every byte counts.

## What you will be able to do

- Find the parts of an Arduino Uno and of its ATmega328P chip.
- Wire an LED and a button to a pin safely.
- Write a sketch that blinks and still reacts at once, using `millis()`.

## A board built around one chip

The Arduino Uno is a board that serves one microcontroller, the **ATmega328P**: it runs at 16 MHz from 5 V, with 32 KB of flash for the program and 2 KB of SRAM for variables. The rest brings in power, a clock and a USB link.

```figure
id: uno-board-explorer
kind: interactive
what: A top view of the Arduino Uno R3 in its 68.6 × 53.4 mm outline with twelve clickable parts: USB-B connector, power jack, voltage regulators, USB-serial chip (ATmega16U2), reset button, pin 13 LED, 16 MHz resonator, the ATmega328P, the ICSP header, the digital pins 0 to 13, the power pins and the analog inputs A0 to A5. The selected part is ringed in orange and a panel says what it does, with its key number.
teaches: The board is support for one chip, and which part does what: power, clock, USB and uploads, and the pins you wire to.
```

<details class="more"><summary>More detail: the Uno's numbers, and which ones confuse people</summary>

| Item | Value | Where it comes from |
|---|---|---|
| I/O voltage | 5 V | Uno technical specifications |
| Clock | 16 MHz | Uno specs; `boards.txt` sets `f_cpu=16000000L` |
| Flash / SRAM / EEPROM | 32 KB / 2 KB / 1 KB | Uno specs; datasheet feature list |
| Flash available to a sketch | 32256 bytes | `boards.txt` `maximum_size` |
| Digital I/O pins, analog inputs, PWM pins | 14, 6, 6 | Uno specs |
| Input voltage at the jack | 7 V to 12 V (nominal) | Uno specs |
| Recommended DC current per I/O pin | 20 mA | Uno specs |
| Absolute-maximum current per I/O pin | 40 mA | Datasheet, absolute maximum ratings |
| Chip supply range | 1.8 V to 5.5 V (20 MHz needs 4.5 V to 5.5 V) | Datasheet |

**40 mA is not a design value.** Many web pages say a pin "can supply 40 mA". That is the datasheet's absolute maximum, a stress limit that may damage the part. Design to the 20 mA Arduino lists, which matches the chip's own DC test condition at 5 V.

**16 MHz, not 20.** The chip can run at 20 MHz from 4.5 V to 5.5 V, and one part of Arduino's Uno PDF says 20 MHz, but the board runs at 16 MHz. On the Uno Rev3 schematic the ATmega328P is clocked by a 16 MHz ceramic resonator; the separate 16 MHz crystal belongs to the USB chip. One cycle lasts 1 / 16 000 000 s = 62.5 ns, and the datasheet says "most single clock cycle execution" for this 8-bit CPU with 32 registers of 8 bits.

**512 bytes for the bootloader.** Flash is 32768 bytes and sketches are limited to 32256, so 512 bytes are kept for the bootloader, the small resident program that accepts uploads.

</details>

## Inside the chip: CPU, memory and peripherals

A **microcontroller** puts a CPU, its memories and **peripherals** (blocks that each do one job: timers, an ADC, serial ports) on one chip. Click the blocks: the peripherals are controlled through registers at ordinary memory addresses.

```figure
id: atmega328p-block-diagram
kind: diagram
what: A simplified block diagram of the ATmega328P in the style of datasheet Figure 7-1. Left, flash program memory feeding program counter, instruction register and instruction decoder. Centre, the 32 x 8 general-purpose register file connected to the ALU and the status register. Lower right, data SRAM and EEPROM. Along one 8-bit data bus, labelled peripheral blocks: interrupt unit, ports B, C and D, timers 0, 1 and 2, ADC, USART, SPI, TWI (I2C), watchdog and analog comparator. The separate program bus and data bus are drawn in different colours.
teaches: A microcontroller is a CPU plus memory plus peripherals sharing a bus, and the program and data memories are separate in this chip.
```

<details class="more"><summary>More detail: how to read the block diagram, and the neighbouring terms</summary>

Read datasheet Figure 7-1 in this order.

1. **Find the memories.** Flash program memory feeds the program counter, instruction register and decoder. SRAM and EEPROM sit on the data side. Program and data memories have separate buses, which the datasheet calls a Harvard architecture, so the chip can fetch the next instruction while it executes the current one.
2. **Find the CPU datapath.** The 32 × 8 registers feed the ALU, and the status register records the result flags.
3. **Find the peripherals.** Interrupt unit, SPI, watchdog, analog comparator and the numbered I/O modules (timers, ports, ADC, UART, I²C) hang off the 8-bit data bus.

The registers that control peripherals sit in the same address space as data. PORTB is at I/O address 0x05, which is data-space address 0x25 (the I/O space is offset by 0x20). That is **memory-mapped I/O**: controlling hardware means writing particular addresses.

| Term | What it is | Typical example |
|---|---|---|
| Microcontroller | CPU, memory and peripherals in one chip; runs a fixed program from on-chip flash | ATmega328P |
| Microprocessor | A CPU that needs external memory and support chips | A laptop or server CPU |
| SoC (system on chip) | Several blocks (CPUs, memory controllers, I/O, sometimes an accelerator) on one die | A phone application processor |
| FPGA | Reconfigurable logic: you describe hardware and the device is configured to behave like it | Covered in a later chapter |
| ASIC | A chip designed and made for one purpose; its logic is fixed | An AI accelerator |

An MCU is hardware you program, an FPGA hardware you configure, an ASIC hardware you design. The boundaries are fuzzy, so treat this as a map.

**Why AI does not run here.** With 8-bit weights at 1 byte each, at most about 32 000 fit in flash beside the program, and every intermediate value must fit in 2048 bytes of SRAM: thousands of weights, not millions. The habit it teaches (count bytes, count cycles) carries straight to accelerators.

</details>

## Every pin has three names

Pin 13 on the board is **PB5** in the datasheet (port B, bit 5) and pin 19 on the chip package. Each port has three registers: **DDR** sets direction, **PORT** sets the output level (on an input, a 1 turns on the pull-up), **PIN** reads the pin.

```figure
id: atmega328p-pinout-uno-map
kind: diagram
what: The 28-pin DIP package of the ATmega328P drawn with pin 1 at the top-left notch. Each pin shows its port name (PD0 to PD7, PB0 to PB7, PC0 to PC6), its alternate functions (RXD, TXD, INT0, INT1, OC0A, OC0B, OC1A, OC1B, OC2A, OC2B, SCK, MISO, MOSI, SS, SDA, SCL, ADC0 to ADC5), and, in a coloured box, the Arduino Uno pin label (D0 to D13, A0 to A5). VCC, AVCC, AREF, GND and RESET are marked.
teaches: How to translate between a physical chip pin, its port bit in the datasheet, and the Arduino pin number printed on the board.
```

<details class="more"><summary>More detail: the pin map, and what digitalWrite hides</summary>

| Arduino pin | Port bit | Other roles on the Uno |
|---|---|---|
| 0 to 7 | PD0 to PD7 | 0 = RX and 1 = TX of the serial link to the USB chip; 2 = INT0; 3 = INT1 and PWM |
| 8 to 13 | PB0 to PB5 | 9, 10, 11 are PWM; 10 to 13 are SPI (SS, MOSI, MISO, SCK); 13 also drives the built-in LED |
| A0 to A5 (pins 14 to 19) | PC0 to PC5 | Analog inputs; A4 and A5 are SDA and SCL for I²C |

A name such as `PB5 (SCK/PCINT5)` means the pin is a plain digital pin, or the SPI clock, and can raise a pin-change interrupt. **DDRx** sets each pin as input (0) or output (1); **PORTx** sets the output level, and on an input pin switches the pull-up on; **PINx** reads the voltage on the pin.

`pinMode(13, OUTPUT)` and `digitalWrite(13, HIGH)` look up that pin 13 is port B, bit 5, and change bits in DDRB and PORTB. The same blink written directly:

```cpp
void setup() {
  DDRB |= (1 << PB5);      // PB5 (Arduino pin 13) becomes an output
}

void loop() {
  PORTB |= (1 << PB5);     // drive PB5 high
  delay(500);
  PORTB &= ~(1 << PB5);    // drive PB5 low
  delay(500);
}
```

`1 << PB5` is a mask with only bit 5 set (0b00100000, 0x20). OR-ing it in sets that bit; AND-ing with its complement clears only that bit. Writing a 1 to a bit of PINB *toggles* the matching PORTB bit, so `PINB = (1 << PB5);` flips the LED. A set-bit or clear-bit instruction on a port takes 2 clock cycles (125 ns at 16 MHz), according to the instruction set summary.

The Arduino functions are slower, because they look up tables and check whether PWM is active on the pin. You buy portability and lose speed and visibility. When something misbehaves, the register bits tell you what the chip was actually told.

</details>

## A pin can only give so much current

A HIGH output connects the pin to 5 V through a small transistor. An LED has no current limit of its own, so it always needs a series resistor. Aim for 20 mA or less per pin. The datasheet also caps the total for groups of pins, as low as 100 mA, so watch the sum.

```figure
id: led-pin-current
kind: interactive
what: A schematic of the ATmega328P's pin 8 driven HIGH (5 V) feeding a series resistor and a red LED (2 V) to ground, with a current arrow and the LED glowing in proportion to the current. A draggable knob under the resistor steps through E12 values from 68 Ω to 1 kΩ. Beside it, a vertical current gauge from 0 to 50 mA shaded green up to 20 mA (recommended), amber to 40 mA and red above 40 mA (absolute maximum), with a bar at the present current. 330 Ω gives 9.1 mA.
teaches: The resistor sets the current, (5 V − 2 V) ÷ R; design to 20 mA or less per pin, and 40 mA is a damage limit, not a target.
```

<details class="more"><summary>More detail: sizing the resistor, totals, and PWM</summary>

**The driver.** At 5 V and 85 °C the datasheet guarantees at least 4.2 V when sourcing 20 mA and at most 0.9 V when sinking 20 mA. Working back, 5 V − 4.2 V = 0.8 V at 20 mA means the pin acts like at most 0.8 V / 20 mA = 40 Ω, small next to the series resistor.

**The resistor.** For a red LED of about 2 V at 10 mA (typical for red; the LED's own datasheet is the authority): R = (5 V − 2 V) / 10 mA = 300 Ω. The nearest E12 value, 330 Ω, gives 3 V / 330 Ω = 9.1 mA, and the resistor dissipates 9.1 mA × 3 V = 27 mW.

**Totals.** The datasheet also limits the sum over groups of pins (150 mA source for pins in one group, 100 mA sink for pins in a group), so keep the total across all pins well under 100 mA. Eight LEDs at 10 mA is already 80 mA. A motor or relay needs a transistor to switch it.

**PWM, or "analogWrite".** A **timer** counts clock ticks in hardware; the ATmega328P has three (timers 0 and 2 are 8-bit, timer 1 is 16-bit). With **PWM** (pulse-width modulation) a timer switches a pin between 0 V and 5 V at a fixed rate, and the fraction of time HIGH, the duty cycle, sets the average. `analogWrite(pin, value)` takes 0 to 255: value 128 gives 128/255 = 50.2 % duty and an average of 2.51 V, though the pin is never at 2.51 V. It works on pins 3, 5, 6, 9, 10 and 11. The Arduino reference gives 490 Hz, or 980 Hz on pins 5 and 6. Timer 0 (pins 5, 6) runs fast PWM: 16 MHz / (64 × 256) = 976.6 Hz. Timers 1 and 2 run phase-correct PWM, counting up then down: 16 MHz / (64 × 510) = 490.2 Hz.

</details>

## A button needs a pull-up

An input connected to nothing **floats** and reads at random. Turn on the chip's internal **pull-up** and wire the button to ground: released reads HIGH, pressed reads LOW.

```figure
id: button-pullup-wiring
kind: interactive
what: An Arduino header with 5V, GND and D2 sockets, a push button with two wires, one plugged into D2 and one loose, and a dashed box showing inside pin 2 an optional 20 to 50 kΩ pull-up to 5 V feeding digitalRead(2). The learner drags the loose wire end into a socket, clicks the button to press it and clicks the line pinMode(2, INPUT) to change it to INPUT_PULLUP. A badge shows HIGH, LOW, random or short, and a panel explains, including the short circuit when the button joins 5 V to GND.
teaches: A pin must always be driven to a level; with the pull-up on and the button to ground, the input is HIGH when released and LOW when pressed (active low).
```

<details class="more"><summary>More detail: pull-up values, interrupts, and switch bounce</summary>

**Numbers.** The datasheet gives the internal pull-up as 20 kΩ to 50 kΩ. When the button is pressed, 5 V / 50 kΩ = 0.10 mA to 5 V / 20 kΩ = 0.25 mA flows. At 5 V the input reads LOW below 0.3 × VCC = 1.5 V and HIGH above 0.6 × VCC = 3.0 V; between them the reading is not defined.

**Polling or an interrupt.** **Polling** checks the input on every pass of `loop()`, so one slow function slows the response. An **interrupt** makes the hardware stop the program and run a short function, the **ISR**. The datasheet gives at least 4 clock cycles (250 ns at 16 MHz) before the vector runs, plus 3 for the jump there. On the Uno, `attachInterrupt` works on pins 2 and 3 (INT0, INT1).

```cpp
volatile bool pressed = false;       // volatile: changed inside an ISR

void onPress() {                     // keep ISRs very short
  pressed = true;
}

void setup() {
  pinMode(2, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(2), onPress, FALLING);
}

void loop() {
  if (pressed) {
    pressed = false;
    // react here, in normal code
  }
}
```

Set a flag in the ISR and do the work in `loop()`. `volatile` tells the compiler the variable can change behind its back.

**Bounce.** Switch contacts bounce, so one press can look like several. Jack Ganssle measured 18 switches: apart from two outliers, the other 16 averaged about 1.56 ms of bounce, the worst 6.2 ms; one outlier once bounced for 157 ms. He advised 20 ms as a conservative debounce time, found a 50 ms response still felt instantaneous, and argued against wiring a raw switch to an interrupt. Accept a new state only after it has been stable for 20 ms:

```cpp
const unsigned long DEBOUNCE_MS = 20;
bool stable = HIGH;                   // debounced state (HIGH = released)
bool lastRead = HIGH;
unsigned long changedAt = 0;

void setup() {
  pinMode(2, INPUT_PULLUP);
}

void loop() {
  bool now = digitalRead(2);
  if (now != lastRead) {              // reading changed: restart the timer
    lastRead = now;
    changedAt = millis();
  }
  if (now != stable && millis() - changedAt >= DEBOUNCE_MS) {
    stable = now;                     // stable for 20 ms: accept it
    if (stable == LOW) {
      // one clean button press
    }
  }
}
```

A hardware RC filter, from the capacitors chapter, is the other common fix.

</details>

## One setup, then a loop that never ends

A sketch has two functions. `setup()` runs once after reset; `loop()` then runs again and again. `digitalWrite` sets a pin HIGH or LOW in microseconds, and `delay(500)` waits 500 milliseconds.

```figure
id: blink-sketch-trace
kind: animation
what: The blink sketch (setup with pinMode(13, OUTPUT); loop with digitalWrite HIGH, delay(500), digitalWrite LOW, delay(500)) beside a plot of pin 13 from 0 to 3000 ms between 0 V and 5 V. A draggable time cursor under the plot, or Play and Next, moves through three passes of loop(); the line running at that moment is highlighted, the trace is drawn up to the cursor, and counters show setup() has run once and which loop() pass is running.
teaches: setup() runs once and loop() repeats forever; each write makes an edge, and nearly all the time is spent waiting in delay().
```

<details class="more"><summary>More detail: from Upload to a running chip</summary>

When you press Upload, the Arduino build: joins the sketch's `.ino` files into one C++ file and adds `#include <Arduino.h>` and missing prototypes; compiles it and the Arduino core with `avr-gcc`; links them, keeping only what the sketch uses; and writes an Intel hex file, a text list of bytes and their addresses. `avrdude` (set in `boards.txt`) then sends it to the board.

On the Uno the **bootloader** writes it into flash. It runs first after every reset and listens on the serial port for a moment: if the upload tool is talking, it writes the bytes into the application area; otherwise it jumps to your program. `boards.txt` lists an Optiboot bootloader at 115200 baud. With 10 bit times per byte, 32256 bytes cannot upload in less than 32256 × 10 / 115200 = 2.8 s. A programmer on the ICSP header can write flash directly, without the bootloader.

</details>

## Waiting without freezing: millis()

During `delay(500)` the CPU does nothing else for 8 million clock cycles, so a button press can be missed. Instead, ask `millis()` how long it has been and act only when the time is up.

```figure
id: delay-vs-millis-timeline
kind: interactive
what: Two timelines from 0 to 3000 ms. Top, a draggable button press (orange bar; drag the start and the right end). Below it, the delay() sketch as six grey delay(500) blocks with diamonds where it reads the button (0, 1000, 2000, 3000 ms), and the millis() sketch as a lane of dense ticks, one per pass of loop(). Dashed green lines show when each sketch notices the press; the delay() sketch shows how late, or "missed" if no read falls inside the press.
teaches: delay() blocks the whole program, so inputs are checked rarely; a millis() check on every pass keeps the sketch responsive while it blinks.
```

<details class="more"><summary>More detail: the millis() pattern, the wrap, and where the time comes from</summary>

```cpp
unsigned long last = 0;
bool ledOn = false;

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  if (millis() - last >= 500) {   // 500 ms elapsed since the last toggle?
    last += 500;
    ledOn = !ledOn;
    digitalWrite(LED_BUILTIN, ledOn ? HIGH : LOW);
  }
  // other work can run here on every pass
}
```

`millis()` returns milliseconds since start as a 32-bit `unsigned long`, so it wraps to zero after 2<sup>32</sup> ms = 49.7 days (the reference says "approximately 50 days"). Unsigned subtraction wraps the same way, so `millis() - last >= 500` stays correct across the wrap; `millis() > last + 500` does not.

In `wiring.c`, `delay()` is a loop that watches `micros()`. The time comes from timer 0, set to a prescaler of 64: it ticks every 64 / 16 MHz = 4 µs and overflows every 256 ticks, 1.024 ms. Its interrupt adds 1 ms plus a fraction (3/125 ms) per overflow, so the count keeps real time. Changing timer 0's settings breaks `millis()` and `delay()`.

**Worked example: a button toggles an LED.** LED on pin 8 (PB0) through 330 Ω (9.1 mA); button from pin 2 (PD2) to ground with the pull-up on. A press every few seconds is slow, so poll with the debounce code above, and in its "one clean button press" branch write `ledOn = !ledOn; digitalWrite(8, ledOn ? HIGH : LOW);`, with `pinMode(8, OUTPUT);` in `setup()`. In registers: `pinMode(8, OUTPUT)` sets DDRB bit 0, `digitalWrite(8, HIGH)` sets PORTB bit 0, and `pinMode(2, INPUT_PULLUP)` clears DDRD bit 2 and sets PORTD bit 2. If the LED never lights, read those three registers first.

</details>

## Common mistakes

- **Designing for 40 mA.** That is the absolute maximum; use 20 mA or less per pin.
- **No series resistor on an LED.** Nothing else limits current.
- **A floating input.** Use `INPUT_PULLUP` or an external resistor.
- **`delay()` in code that must react.** Check `millis()` on every pass instead.
- **Slow work in an interrupt** (a short function the hardware runs at once, pausing the program). Just set a `volatile` flag (one that can change at any moment) and work in `loop()`.
- **Wiring pins 0 and 1.** They carry USB uploads.
- **Changing timer 0.** This hardware counter keeps time for `millis()` and `delay()`.
- **Treating `analogWrite` as a steady voltage.** It is **PWM** (pulse-width modulation): a fast on-off wave whose on-share sets the average.

## Check yourself

<details><summary>1. A green LED has a forward voltage of about 2.2 V at 10 mA (take that as given). You want about 10 mA from a 5 V pin. What resistor do you pick from E12, and what current and resistor power result?</summary>

R = (5 − 2.2) / 0.010 = 280 Ω. The E12 values near it are 270 Ω and 330 Ω. 270 Ω gives 2.8 / 270 = 10.4 mA, and 330 Ω gives 8.5 mA. Either is fine; 270 Ω is closer to the target. With 270 Ω the resistor dissipates 10.4 mA × 2.8 V = 29 mW, far below a typical quarter-watt resistor. The current is well under the 20 mA design limit.
</details>

<details><summary>2. You connect 12 LEDs, each drawing 10 mA from its own Uno pin. Each pin is within the recommended limit, but is the design safe?</summary>

Not necessarily. 12 × 10 mA = 120 mA. The datasheet limits the sum within groups of pins (for example 100 mA of sink current across a group, 150 mA of source current across a group), and 120 mA is over 100 mA if all LEDs are driven from one sink group. Even where it is inside a limit, it is high for a design margin. Per-pin limits do not guarantee the total is safe. Spread the LEDs across groups, use a driver chip, or reduce the current per LED.
</details>

<details><summary>Challenge (uses More detail): 3. At what rate does the PWM on Arduino pin 9 run, and why is it half of what a simple 16 MHz / (64 × 256) calculation gives?</summary>

Pin 9 is on timer 1, which the Arduino core sets to phase-correct PWM. In this mode the counter counts up from 0 to 255 and then down to 0, a total of 510 steps per period, so f = 16 MHz / (64 × 510) = 490.2 Hz. Fast PWM (timer 0, pins 5 and 6) counts up only, 256 steps per period, giving 976.6 Hz. The ratio is 510 / 256 = 1.99, close to 2.
</details>

<details><summary>4. A sketch checks a button with `delay(100)` inside loop() to "debounce". It also toggles an LED every pass. Describe two problems with this design.</summary>

First, the whole program is frozen for 100 ms on every pass, so the LED and anything else can update at most every 100 ms, and a press shorter than that between reads may be missed completely. Second, the fixed delay only handles bounce by luck: it ignores the button's behaviour for a while but does not check that the state is stable afterwards, so a press that begins just before the next read can still count twice. The better design samples every few milliseconds with `millis()` and accepts a change after it has been stable for 20 ms or so.
</details>

<details><summary>5. What do DDRB = 0b00100000 and PORTB = 0b00100000 do to the pin on Arduino pin 13, and what does the pin do if you set only PORTB and leave DDRB at 0?</summary>

DDRB bit 5 = 1 makes PB5 (pin 13) an output, and PORTB bit 5 = 1 drives it HIGH (5 V), lighting the built-in LED. If DDRB bit 5 stays 0, the pin is an input and a 1 in PORTB turns on the internal pull-up of 20 kΩ to 50 kΩ. The pin sits at about 5 V but can supply at most about 0.25 mA, so an LED on it would glow faintly if at all.
</details>

<details><summary>Challenge (uses More detail): 6. millis() reads 4 294 967 000 and 500 ms later wraps past zero. Show that `millis() - last >= 500` still works.</summary>

The wrap point is 2<sup>32</sup> = 4 294 967 296. If last = 4 294 967 000 and millis() has wrapped to 204 (500 ms later: 4 294 967 000 + 500 = 4 294 967 500, minus 4 294 967 296 = 204), then 204 − 4 294 967 000 computed in 32-bit unsigned arithmetic is 204 − 4 294 967 000 + 4 294 967 296 = 500. The unsigned subtraction wraps the same way as the counter, so the difference is the correct elapsed time.
</details>

## Go deeper

**Build it.** With an Uno and a USB cable, run the blink sketch, then the `millis()` version, then the register version, and check the 500 ms half-period on the oscilloscope. Measure `analogWrite(9, 128)` and `analogWrite(5, 128)` against 490 Hz and 976 Hz.

**Read the real documents.** In the ATmega328P datasheet, read the I/O ports section (DDRB, PORTB, PINB) and the timer 0 fast-PWM equation. Then read `wiring.c` in ArduinoCore-avr: it shows how `millis()` and the timers are set up.

**Next:** the sensors chapter uses this chip's ADC and PWM; the serial-buses chapter its USART, SPI and I²C.
