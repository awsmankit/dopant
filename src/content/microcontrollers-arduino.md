---
title: "Microcontrollers: programming a real chip (Arduino)"
summary: What a microcontroller is, how the Arduino Uno's ATmega328P is organised, and how to drive pins, time events, use interrupts and PWM, and see what the Arduino functions hide.
level: foundation
minutes: 50
prerequisites: [diodes-leds, reading-datasheets]
reviewed: 2026-11-27
sources:
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Arduino Uno Rev3 technical specifications (Arduino documentation source) | https://raw.githubusercontent.com/arduino/docs-content/main/content/hardware/uno/boards/uno-rev3/tech-specs.yml
  - ArduinoCore-avr, wiring.c (timer set-up, millis, delay, ADC prescaler) | https://raw.githubusercontent.com/arduino/ArduinoCore-avr/master/cores/arduino/wiring.c
  - ArduinoCore-avr, boards.txt (Uno clock, upload size, bootloader) | https://raw.githubusercontent.com/arduino/ArduinoCore-avr/master/boards.txt
  - Arduino reference, analogWrite (PWM pins and frequencies) | https://raw.githubusercontent.com/arduino/reference-en/master/Language/Functions/Analog%20IO/analogWrite.adoc
  - Arduino CLI, sketch build process | https://arduino.github.io/arduino-cli/1.6/sketch-build-process/
  - A Guide to Debouncing (Jack Ganssle) | https://my.eng.utah.edu/~cs5780/debouncing.pdf
---

## Why this matters

Everything so far in the course was passive: resistors, capacitors, diodes. A microcontroller is the first part where *you write a program and a physical pin changes voltage*. It is the cheapest way to see the whole loop that every digital system follows: software decides, a register bit changes, a transistor in an output driver switches, a voltage appears on a wire.

The link to AI hardware is direct. An accelerator is controlled the same way as the pins on this chip: a driver writes numbers to memory-mapped registers, and the hardware reacts. Learning to read a register map in the ATmega328P datasheet is practice for reading the register map of a PCIe device or a DMA engine. Small control processors that boot, monitor temperature and manage power are also a normal part of larger chips, so the microcontroller idea (a CPU with its memory and peripherals on one die) appears again inside the chips you will design. And the memory limits of a chip like this one, 2 KB of SRAM, show in a concrete way why "run a neural network on a microcontroller" forces you to think about every byte.

## What you will be able to do

- Say what a microcontroller is and how it differs from a microprocessor, an SoC, an FPGA and an ASIC.
- Read the ATmega328P block diagram and pin diagram, and map an Arduino pin number to a port bit.
- Wire an LED and a button to a pin safely, and size the series resistor from the datasheet limits.
- Write non-blocking timing code with `millis()`, and explain why `delay()` is usually the wrong tool.
- Explain what `pinMode`, `digitalWrite` and `analogWrite` really do, using DDRB, PORTB and timers.
- Choose between polling and an interrupt, and debounce a button.
- Describe what happens between pressing "Upload" and the board running your code.

## Core ideas

### What a microcontroller is

A **microcontroller** (MCU) puts a CPU, program memory, working memory and a set of peripherals on a single chip. A peripheral is a hardware block that does one job for the CPU: reading voltages (an ADC), generating pulses (a timer), sending bytes (a UART). The chip can run a program as soon as power is applied, because the program is stored on the chip itself in non-volatile flash memory, and the only things you add are power, a clock and whatever you want to control.

The neighbouring terms are easy to confuse, and the boundaries are fuzzy, so treat this as a map rather than a rule set.

| Term | What it is | Typical example |
|---|---|---|
| Microcontroller | CPU, memory and peripherals in one chip; runs a fixed program from on-chip flash | ATmega328P |
| Microprocessor | A CPU (often with caches) that needs external memory and support chips | A laptop or server CPU |
| SoC (system on chip) | Several blocks (CPUs, memory controllers, I/O, sometimes an accelerator) on one die; a large MCU is a small SoC | A phone application processor |
| FPGA | Chip of reconfigurable logic: you describe hardware and the device is configured to behave like it | Covered in a later chapter |
| ASIC | A chip designed and manufactured for one purpose; its logic is fixed | An AI accelerator |

An MCU is a fixed piece of hardware that you program. An FPGA is hardware that you *configure*. An ASIC is hardware you *design*, which is where this course is heading.

### The Arduino Uno and its chip

The Arduino Uno Rev3 is a board: a printed circuit board that carries one ATmega328P microcontroller, a 16 MHz clock, a USB interface, a power regulator, a reset button, a built-in LED on pin 13 and sockets for wires. The board's specifications from Arduino's own documentation, and the matching figures from the chip's datasheet:

| Item | Value | Where it comes from |
|---|---|---|
| I/O voltage | 5 V | Uno technical specifications |
| Clock | 16 MHz | Uno specs; `boards.txt` sets `f_cpu=16000000L` |
| Flash / SRAM / EEPROM | 32 KB / 2 KB / 1 KB | Uno specs; datasheet feature list |
| Flash available to a sketch | 32256 bytes | `boards.txt` `maximum_size` |
| Digital I/O pins, analog inputs, PWM pins | 14, 6, 6 | Uno specs |
| Recommended DC current per I/O pin | 20 mA | Uno specs |
| Absolute-maximum current per I/O pin | 40 mA | Datasheet, absolute maximum ratings |
| Chip supply range | 1.8 V to 5.5 V (20 MHz needs 4.5 V to 5.5 V) | Datasheet |

Two of these numbers cause real confusion. The **40 mA** figure that many web pages quote as "what a pin can supply" is the datasheet's *absolute maximum* rating: a stress limit that may damage the part if exceeded, not a current to design around. The figure to design around is the **20 mA** that Arduino lists and that matches the chip's own DC test condition at 5 V. And the **16 MHz** clock is the board's crystal. The chip itself can run at 20 MHz at 4.5 V to 5.5 V, and one part of Arduino's Uno PDF says 20 MHz, but the board runs at 16 MHz. The 32 KB of flash is 32768 bytes; sketches are limited to 32256, so 32768 − 32256 = 512 bytes are set aside for the bootloader, the small resident program that accepts uploads.

At 16 MHz one clock cycle lasts 1 / 16 000 000 s = 62.5 ns, and most instructions of this CPU take one cycle (the datasheet says "most single clock cycle execution"). The CPU is an 8-bit design with 32 general-purpose registers, each 8 bits wide.

### Reading the block diagram

Datasheet Figure 7-1 is the block diagram of the CPU core, and it is a good first diagram to practise on. Read it in this order.

1. **Find the memories.** Flash program memory is on the left, wired to the program counter and the instruction register and decoder. SRAM and EEPROM sit lower down on the data side. The program and data memories have separate buses, which the datasheet calls a Harvard architecture. That is why the chip can fetch the next instruction while it executes the current one.
2. **Find the CPU datapath.** The 32 × 8 general-purpose registers feed the ALU, and the status register records the result flags. This is the same register file and ALU you will build in the CPU chapters.
3. **Find the peripherals.** Everything else (interrupt unit, SPI, watchdog timer, analog comparator, and the numbered "I/O modules") hangs off the 8-bit data bus. Timers, ports, the ADC, the UART and the I²C interface are in this group.

The datasheet's I/O memory map is the point to carry forward: the registers that control peripherals sit at addresses in the same space as data. PORTB, for example, is at I/O address 0x05, which is data-space address 0x25 (the I/O space is offset by 0x20 in the data space). That is memory-mapped I/O: controlling hardware means reading and writing particular addresses.

```figure
id: atmega328p-block-diagram
kind: diagram
what: A simplified block diagram of the ATmega328P in the style of datasheet Figure 7-1. Left, flash program memory feeding program counter, instruction register and instruction decoder. Centre, the 32 x 8 general-purpose register file connected to the ALU and the status register. Lower right, data SRAM and EEPROM. Along one 8-bit data bus, labelled peripheral blocks: interrupt unit, ports B, C and D, timers 0, 1 and 2, ADC, USART, SPI, TWI (I2C), watchdog and analog comparator. The separate program bus and data bus are drawn in different colours.
teaches: A microcontroller is a CPU plus memory plus peripherals sharing a bus, and the program and data memories are separate in this chip.
```

### Reading the pin diagram

The ATmega328P datasheet's pin diagram lists each physical pin with its port name and every alternate function. Pin names follow a pattern: **PB5** is port B, bit 5. A port is a group of up to 8 pins controlled together by three registers. Pins carry extra names in brackets, such as `PB5 (SCK/PCINT5)`: the pin can be a plain digital pin or the SPI clock, and it can raise a pin-change interrupt.

Arduino then gives each pin a number of its own. For the Uno the core's `pins_arduino.h` maps them like this:

| Arduino pin | Port bit | Other roles on the Uno |
|---|---|---|
| 0 to 7 | PD0 to PD7 | 0 = RX and 1 = TX of the serial port that talks to the USB chip; 2 = INT0; 3 = INT1 and PWM |
| 8 to 13 | PB0 to PB5 | 9, 10, 11 are PWM; 10 to 13 are SPI (SS, MOSI, MISO, SCK); 13 also drives the built-in LED |
| A0 to A5 (pins 14 to 19) | PC0 to PC5 | Analog inputs; A4 and A5 are SDA and SCL for I²C |

Each of the three registers for a port does one job: **DDRx** (data direction) sets each pin as input (0) or output (1); **PORTx** sets the output level, and for an input pin it switches the pull-up resistor on; **PINx** reads the voltage actually present on the pin.

```figure
id: atmega328p-pinout-uno-map
kind: diagram
what: The 28-pin DIP package of the ATmega328P drawn with pin 1 at the top-left notch. Each pin shows its port name (PD0 to PD7, PB0 to PB7, PC0 to PC6), its alternate functions (RXD, TXD, INT0, INT1, OC0A, OC0B, OC1A, OC1B, OC2A, OC2B, SCK, MISO, MOSI, SS, SDA, SCL, ADC0 to ADC5), and, in a coloured box, the Arduino Uno pin label (D0 to D13, A0 to A5). VCC, AVCC, AREF, GND and RESET are marked.
teaches: How to translate between a physical chip pin, its port bit in the datasheet, and the Arduino pin number printed on the board.
```

### GPIO: driving an LED safely

A pin used as a digital output is a **GPIO** (general-purpose input/output) pin. When it outputs HIGH, the chip connects the pin to the supply (5 V on the Uno) through a driver transistor; when LOW, to ground. The datasheet specifies the driver at its test condition of 20 mA: at 5 V and 85 °C the output is guaranteed to be at least 4.2 V when sourcing 20 mA and at most 0.9 V when sinking 20 mA. Working back, 5 V − 4.2 V = 0.8 V at 20 mA means the pin behaves like a resistance of at most 0.8 V / 20 mA = 40 Ω. That is small next to the series resistor you will add, so you can ignore it in a first calculation.

A pin can drive an LED directly, but only through a series resistor, because an LED has no current limit of its own. Suppose a red LED with a forward voltage of about 2 V at 10 mA (a typical figure for red; the LED's own datasheet is the authority):

- Resistor = (5 V − 2 V) / 10 mA = 3 V / 0.010 A = 300 Ω.
- The nearest standard value is 330 Ω (E12), which gives 3 V / 330 Ω = 9.1 mA, and the resistor dissipates 9.1 mA × 3 V = 27 mW.

That is well under the 20 mA design limit. There are also limits on the *total* current. The datasheet restricts the sum over groups of pins (for example, 150 mA source for pins in one group, 100 mA sink for pins in a group), so a rule of thumb is to keep the total across all pins well under 100 mA. Eight LEDs at 10 mA is 80 mA, which is already near the edge of what you should try. Anything bigger, such as a motor or a relay, needs a transistor to switch it, as the transistor chapter showed.

### GPIO: reading a button

An input pin should never be left unconnected (floating), because a floating input picks up noise and reads randomly. A button between a pin and ground needs something to hold the pin HIGH while the button is open. The ATmega328P has an internal **pull-up resistor** on each pin that you can enable. The datasheet specifies it as between 20 kΩ and 50 kΩ, and the Arduino mode `INPUT_PULLUP` turns it on. The button then reads HIGH when released and LOW when pressed (active low). When pressed, the current through the pull-up into ground is at most 5 V / 20 kΩ = 0.25 mA, and at least 5 V / 50 kΩ = 0.10 mA. The chip's input thresholds are VIL ≤ 0.3 × VCC = 1.5 V for a LOW and VIH ≥ 0.6 × VCC = 3.0 V for a HIGH at a 5 V supply; between them the reading is not defined.

### Code that controls hardware

An Arduino program is called a **sketch**. It must define two functions: `setup()`, which runs once after reset, and `loop()`, which the runtime calls over and over. A first sketch to blink the built-in LED:

```cpp
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);   // LED_BUILTIN is pin 13 on the Uno
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(500);
  digitalWrite(LED_BUILTIN, LOW);
  delay(500);
}
```

`delay(500)` waits 500 ms. In Arduino's AVR core it is implemented as a loop that watches `micros()` and counts down milliseconds. The processor does nothing else during that time, apart from interrupt handlers: 500 ms at 16 MHz is 8 000 000 clock cycles in which the program cannot read a button or update anything. For a blinking LED that does not matter. For a system that must react to a button while blinking, it does.

The alternative is to ask what time it is and decide. `millis()` returns the number of milliseconds since the program started, as an `unsigned long` (32 bits). It counts to 2<sup>32</sup> ms, which is 49.7 days, before wrapping to zero (the Arduino reference says "approximately 50 days"). Subtracting unsigned numbers still gives the right elapsed time across a wrap, so the pattern below is safe:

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

Where does `millis()` get its time? In `wiring.c`, the core sets timer 0 to count with a prescaler of 64, so it ticks every 64 / 16 MHz = 4 µs and overflows every 256 ticks, which is 64 × 256 / 16 MHz = 1.024 ms. An interrupt service routine runs at each overflow and adds 1 ms plus a fractional part (3 / 125 ms, kept in a small counter) to a variable, so on average it adds 1 + 3/125 = 1.024 ms per overflow, which matches the real time. The "timekeeping" you take for granted is a hardware timer, an interrupt and a few lines of C.

### What the Arduino functions hide: registers

`pinMode(13, OUTPUT)` and `digitalWrite(13, HIGH)` look up which port and which bit pin 13 is (port B, bit 5) and then change bits in DDRB and PORTB. You can do the same directly:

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

`1 << PB5` builds a mask with only bit 5 set (0b00100000, which is 0x20). OR-ing it in sets that bit and leaves the others alone; AND-ing with its complement clears only that bit. The datasheet adds a convenience: writing a 1 to a bit of PINB *toggles* the matching PORTB bit, so `PINB = (1 << PB5);` flips the LED. A single set-bit or clear-bit instruction on a port takes 2 clock cycles (125 ns at 16 MHz), according to the instruction set summary.

The Arduino functions are slower than that, because they also check whether the pin has PWM active and look up tables. What you buy is portability: the same `digitalWrite` works on other boards. What you lose is speed and visibility. When something behaves strangely, reading the register bits tells you what the chip was actually told to do.

### Timers and PWM

A **timer/counter** is a peripheral that counts clock ticks in hardware and can raise a flag, interrupt the CPU or change a pin when the count reaches a chosen value. The ATmega328P has three: timers 0 and 2 are 8-bit, timer 1 is 16-bit.

**PWM** (pulse-width modulation) produces an average voltage from a digital pin. The pin switches between 0 V and 5 V at a fixed frequency, and the fraction of each period spent HIGH, the duty cycle, sets the average. `analogWrite(pin, value)` takes a value from 0 to 255, so the duty cycle is about value / 255 and the average voltage is about 5 V × value / 255. For value 128 the duty is 128/255 = 50.2 % and the average is 2.51 V. The name `analogWrite` misleads: the pin is never at 2.51 V; it is switching, and an LED or a motor responds to the average only because it reacts slowly. The sensors chapter shows how a resistor and capacitor can smooth a PWM signal into a real analog voltage.

On the Uno, `analogWrite` works on pins 3, 5, 6, 9, 10 and 11. The Arduino reference gives the frequency as 490 Hz, except pins 5 and 6 at 980 Hz. The hardware explains both numbers. The core configures timer 0 (pins 5 and 6) for fast PWM with prescaler 64, and the datasheet gives f = f<sub>clk</sub> / (N × 256) = 16 MHz / (64 × 256) = 976.6 Hz, which Arduino rounds to 980 Hz. Timers 1 and 2 (pins 9, 10, 11, 3) run in phase-correct PWM, where the counter counts up and then down, and the datasheet gives f = f<sub>clk</sub> / (N × 510) = 16 MHz / (64 × 510) = 490.2 Hz. Note that timer 0 is also the one that keeps `millis()`, so changing its settings breaks timekeeping.

### Interrupts versus polling

**Polling** means the program checks an input repeatedly: `if (digitalRead(2) == LOW)` on every pass through `loop()`. It is simple, and the response time is bounded by how long one pass of `loop()` takes, so one slow function ruins it.

An **interrupt** makes hardware stop the CPU and run a function, the **interrupt service routine** (ISR), when an event happens. The CPU saves where it was, runs the ISR and resumes. The datasheet gives the response as at least 4 clock cycles (250 ns at 16 MHz) before the vector executes, plus 3 more cycles for the jump normally placed there. On the Uno, `attachInterrupt` works on pins 2 and 3 (the INT0 and INT1 pins).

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

The rules for an ISR: make it short, set a flag or copy a value, and do the work in `loop()`. `volatile` tells the compiler the variable can change behind its back, so it must read it from memory every time. Interrupts are the right choice for short, rare, time-critical events, such as an edge from an encoder. They are not a replacement for good structure: an ISR that runs too long or too often starves the rest of the program.

### Debouncing

A mechanical switch does not change state cleanly. The contacts bounce, producing several fast transitions before settling, and a program that counts edges will count one press as several. Jack Ganssle measured 18 switches in a published guide: apart from two outliers, the other 16 averaged about 1.56 ms of bounce, and the worst of those 16 was 6.2 ms. One of the two outliers, a pushbutton, once bounced for 157 ms when opening, and another took 11.3 ms to settle once when closing. He concluded that most switches settle in well under 10 ms and advised 20 ms as a conservative debounce time. In his own test, a 50 ms delay between pressing a button and the LED responding seemed instantaneous, while 100 ms was noticeable, so there is room to wait.

The simple and robust software method is to sample the button at a steady interval and accept a new state only after it has been stable for a set time. With `millis()`:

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

Ganssle argues against attaching a raw switch to an interrupt line, since each bounce would trigger the ISR. A hardware RC filter (from the capacitors chapter) is the other common fix.

```figure
id: switch-bounce-waveform
kind: waveform
what: Oscilloscope-style plot over 20 ms of a button pin using INPUT_PULLUP. The raw signal sits at 5 V, drops to 0 V at t = 2 ms with four short spikes back up to 5 V in the next 2 ms, then settles at 0 V. Below it, the debounced signal stays high until t = 22 ms (20 ms after the last raw change at about 2 ms) and then falls cleanly. A bracket marks the 20 ms debounce interval.
teaches: What bounce looks like, why a program that counts edges overcounts, and how waiting for a stable interval removes it.
```

### The toolchain: from sketch to running chip

When you press Upload, a chain of tools runs. According to the Arduino build documentation: all `.ino` files in the sketch folder are joined into one C++ file; `#include <Arduino.h>` and function prototypes are added if they are missing; the compiler for the target (for AVR, `avr-gcc`) compiles your code and the Arduino core into object files; the linker combines them, keeping only what the sketch uses; and the result is a single Intel hex file, a text format listing bytes and the addresses they go to. An upload tool (for the Uno, `avrdude`, set in `boards.txt`) then sends the hex file to the board.

How does it get into flash? On the Uno, the **bootloader** does it. A bootloader is a small program stored in a protected area of flash that runs first after every reset. It listens on the serial port for a short time; if the upload tool is talking to it, it writes the incoming bytes into the application area of flash, and otherwise it jumps to your program. This is why the sketch size limit is 512 bytes smaller than the flash. `boards.txt` lists the Uno's bootloader as an Optiboot build and the upload speed as 115200 baud. At 8N1 framing each byte takes 10 bit times, so the full 32256 bytes could not upload in less than 32256 × 10 / 115200 = 2.8 s even with no protocol overhead. The alternative, which you meet in later chapters, is to bypass the bootloader and write flash through the chip's programming interface directly.

```figure
id: arduino-build-chain
kind: diagram
what: A left-to-right flow with five boxes. Sketch (.ino) joined into a .cpp file with Arduino.h and prototypes added, compiler avr-gcc producing object files, linker combining them with the Arduino core into an ELF file, conversion to a hex file, then avrdude sending bytes over USB serial at 115200 baud to the bootloader on the ATmega328P, which writes the application area of flash. The flash is drawn as a 32 KB bar with the top 512 bytes shaded as the bootloader.
teaches: Each step between the source text and the running chip, and where the bootloader sits in flash.
```

### What a microcontroller is not good at

An 8-bit, 16 MHz, 2 KB RAM chip does not have an operating system, memory protection, a floating-point unit or fast arithmetic. It is excellent where you need precise timing, low power and a few wires to the world. It is not suited for heavy computing. Consider the neural-network case: weights stored as 8-bit integers take 1 byte each, so at most about 32 000 weights would fit in flash alongside the program, and every intermediate value has to fit in 2048 bytes of SRAM. That is a model with thousands of weights, not millions, which is why AI workloads run on far larger chips, and why the same style of thinking (count bytes, count cycles) carries to accelerators.

## Worked example: a button-controlled LED, from wiring to registers

The task: an LED on Arduino pin 8 toggles each time a button on pin 2 is pressed.

1. **Pick the pins and look them up.** Pin 8 is PB0, pin 2 is PD2 (also INT0).
2. **Wire the LED.** From pin 8 through a 330 Ω resistor to the LED anode, cathode to ground. Current is (5 V − 2 V) / 330 Ω = 9.1 mA, under the 20 mA design limit.
3. **Wire the button.** One side to pin 2, the other to ground. No external resistor is needed because the sketch enables the internal pull-up (20 kΩ to 50 kΩ), so the pin reads HIGH when open and LOW when pressed.
4. **Choose polling with debounce.** A press every few seconds is slow, so polling every pass of `loop()` is fine, and it avoids the ISR problem of bounce.
5. **Write the sketch.** Reuse the debounce code above. When it accepts a LOW, flip the LED:

```cpp
bool ledOn = false;
// ... debounce variables as above ...
// inside the "one clean button press" branch:
ledOn = !ledOn;
digitalWrite(8, ledOn ? HIGH : LOW);
```

   and in `setup()` add `pinMode(8, OUTPUT);`.
6. **Check against the hardware.** In register terms, `pinMode(8, OUTPUT)` sets bit 0 of DDRB, `digitalWrite(8, HIGH)` sets bit 0 of PORTB, and `pinMode(2, INPUT_PULLUP)` clears bit 2 of DDRD and sets bit 2 of PORTD (an input with PORTD bit set means pull-up on). If the LED never lights, those three registers are the first place to look with a debugger or by reading them back.

## Common mistakes

- **Quoting 40 mA as the pin's current.** That is the absolute maximum. Design for 20 mA or less per pin, and keep the total well below the datasheet's group limits.
- **No series resistor on an LED.** An LED connected straight to a pin has nothing limiting the current except the pin's own small resistance, which may destroy the LED, the pin, or both.
- **A floating input.** An input with no pull-up or pull-down reads random values. Use `INPUT_PULLUP` or an external resistor.
- **Using `delay()` in anything that must stay responsive.** Use `millis()` and check elapsed time.
- **Comparing times with `>` instead of subtracting.** Write `millis() - last >= interval`, not `millis() > last + interval`, which fails when the 32-bit counter wraps at about 49.7 days.
- **Long code in an ISR, or a shared variable without `volatile`.** Set a flag and handle it in `loop()`.
- **Forgetting that pins have shared jobs.** Pins 0 and 1 are the serial port used by the USB chip and the bootloader, so wiring something there can break uploads. Pin 13's LED loads whatever else you connect to it.
- **Changing timer 0 and then wondering why `delay()` and `millis()` are wrong.** The Arduino core uses it for timekeeping.
- **Treating `analogWrite` output as a steady voltage.** It is a fast square wave.

## Check yourself

<details><summary>1. A green LED has a forward voltage of about 2.2 V at 10 mA (take that as given). You want about 10 mA from a 5 V pin. What resistor do you pick from E12, and what current and resistor power result?</summary>

R = (5 − 2.2) / 0.010 = 280 Ω. The E12 values near it are 270 Ω and 330 Ω. 270 Ω gives 2.8 / 270 = 10.4 mA, and 330 Ω gives 8.5 mA. Either is fine; 270 Ω is closer to the target. With 270 Ω the resistor dissipates 10.4 mA × 2.8 V = 29 mW, far below a typical quarter-watt resistor. The current is well under the 20 mA design limit.
</details>

<details><summary>2. You connect 12 LEDs, each drawing 10 mA from its own Uno pin. Each pin is within the recommended limit, but is the design safe?</summary>

Not necessarily. 12 × 10 mA = 120 mA. The datasheet limits the sum within groups of pins (for example 100 mA of sink current across a group, 150 mA of source current across a group), and 120 mA is over 100 mA if all LEDs are driven from one sink group. Even where it is inside a limit, it is high for a design margin. Per-pin limits do not guarantee the total is safe. Spread the LEDs across groups, use a driver chip, or reduce the current per LED.
</details>

<details><summary>3. At what rate does the PWM on Arduino pin 9 run, and why is it half of what a simple 16 MHz / (64 × 256) calculation gives?</summary>

Pin 9 is on timer 1, which the Arduino core sets to phase-correct PWM. In this mode the counter counts up from 0 to 255 and then down to 0, a total of 510 steps per period, so f = 16 MHz / (64 × 510) = 490.2 Hz. Fast PWM (timer 0, pins 5 and 6) counts up only, 256 steps per period, giving 976.6 Hz. The ratio is 510 / 256 = 1.99, close to 2.
</details>

<details><summary>4. A sketch checks a button with `delay(100)` inside loop() to "debounce". It also toggles an LED every pass. Describe two problems with this design.</summary>

First, the whole program is frozen for 100 ms on every pass, so the LED and anything else can update at most every 100 ms, and a press shorter than that between reads may be missed completely. Second, the fixed delay only handles bounce by luck: it ignores the button's behaviour for a while but does not check that the state is stable afterwards, so a press that begins just before the next read can still count twice. The better design samples every few milliseconds with `millis()` and accepts a change after it has been stable for 20 ms or so.
</details>

<details><summary>5. What do DDRB = 0b00100000 and PORTB = 0b00100000 do to the pin on Arduino pin 13, and what does the pin do if you set only PORTB and leave DDRB at 0?</summary>

DDRB bit 5 = 1 makes PB5 (pin 13) an output, and PORTB bit 5 = 1 drives it HIGH (5 V), lighting the built-in LED. If DDRB bit 5 stays 0, the pin is an input and a 1 in PORTB turns on the internal pull-up of 20 kΩ to 50 kΩ. The pin sits at about 5 V but can supply at most about 0.25 mA, so an LED on it would glow faintly if at all.
</details>

<details><summary>6. millis() reads 4 294 967 000 and 500 ms later wraps past zero. Show that `millis() - last >= 500` still works.</summary>

The wrap point is 2<sup>32</sup> = 4 294 967 296. If last = 4 294 967 000 and millis() has wrapped to 204 (500 ms later: 4 294 967 000 + 500 = 4 294 967 500, minus 4 294 967 296 = 204), then 204 − 4 294 967 000 computed in 32-bit unsigned arithmetic is 204 − 4 294 967 000 + 4 294 967 296 = 500. The unsigned subtraction wraps the same way as the counter, so the difference is the correct elapsed time.
</details>

## Go deeper

**Build it.** An Arduino Uno Rev3 (or a clone) costs a few tens of dollars and needs a USB cable. Do the blink sketch, then the millis version, then the register version, and measure the pin on the oscilloscope from the signals chapter: you should see a clean 500 ms half-period. Then run `analogWrite(9, 128)` and `analogWrite(5, 128)` and measure the two PWM frequencies against 490 Hz and 976 Hz.

**Read the real documents.** Open the ATmega328P datasheet to section 14 (I/O ports) and read the register descriptions for DDRB, PORTB, PINB, then to the timer/counter 0 section to see the fast-PWM equation behind `analogWrite`. Then read `wiring.c` in the ArduinoCore-avr repository, which is short and shows exactly how `millis()` and the timers are set up.

**Where this goes next.** The next chapter uses the ADC and PWM from this chip to read sensors and make analog voltages. The serial-buses chapter uses the USART, SPI and TWI peripherals you saw on the block diagram. In the CPU chapters, the 32-register, single-cycle design of this 8-bit core is a small version of the machine you will build in Verilog.
