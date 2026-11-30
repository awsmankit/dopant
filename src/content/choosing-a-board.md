---
title: "Choosing a board: Arduino, ESP32, Raspberry Pi Pico, Raspberry Pi"
summary: How a microcontroller board differs from a Linux single-board computer, what the Uno, ESP32, Pico and Raspberry Pi each offer, how to join 5 V and 3.3 V parts safely, and how to pick a board from what a project needs.
level: foundation
minutes: 20
format: lessons
prerequisites: [microcontrollers-arduino, series-parallel-dividers, reading-datasheets]
needs:
  - pins, sketches and the Arduino Uno | microcontrollers-arduino
  - a voltage divider | series-parallel-dividers
  - absolute maximum against recommended values | reading-datasheets
  - the HIGH and LOW thresholds of a logic input | signals-and-oscilloscope
  - a MOSFET used as a switch | transistors-bjt-mosfet
reviewed: 2026-11-30
sources:
  - Arduino Uno Rev3 technical specifications (Arduino documentation source) | https://raw.githubusercontent.com/arduino/docs-content/main/content/hardware/uno/boards/uno-rev3/tech-specs.yml
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - ArduinoCore-avr, boards.txt (Uno fuses and bootloader) | https://raw.githubusercontent.com/arduino/ArduinoCore-avr/master/boards.txt
  - ArduinoCore-avr, Optiboot bootloader source | https://raw.githubusercontent.com/arduino/ArduinoCore-avr/master/bootloaders/optiboot/optiboot.c
  - ESP32 Series datasheet v5.3 (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf
  - ESP32-WROOM-32E and ESP32-WROOM-32UE datasheet v2.1 (Espressif) | https://www.espressif.com/sites/default/files/documentation/esp32-wroom-32e_esp32-wroom-32ue_datasheet_en.pdf
  - ESP32-DevKitC V4 user guide (Espressif) | https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html
  - ESP32-DevKitC V4 dimensions drawing (Espressif) | https://dl.espressif.com/dl/schematics/esp32_devkitc_v4_dimensions.pdf
  - RP2040 datasheet (Raspberry Pi) | https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf
  - Raspberry Pi Pico datasheet | https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf
  - Raspberry Pi Pico W datasheet | https://datasheets.raspberrypi.com/picow/pico-w-datasheet.pdf
  - RP2350 datasheet (Raspberry Pi) | https://datasheets.raspberrypi.com/rp2350/rp2350-datasheet.pdf
  - Raspberry Pi Pico 2 datasheet | https://datasheets.raspberrypi.com/pico/pico-2-datasheet.pdf
  - Raspberry Pi 5 product brief | https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-product-brief.pdf
  - Raspberry Pi 5 mechanical drawing | https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-mechanical-drawing.pdf
  - Raspberry Pi 4 Model B product brief | https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-product-brief.pdf
  - Raspberry Pi 4 mechanical drawing | https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-mechanical-drawing.pdf
  - Raspberry Pi documentation source, GPIO (voltages, not 5 V tolerant) | https://raw.githubusercontent.com/raspberrypi/documentation/master/documentation/asciidoc/computers/raspberry-pi/gpio-on-raspberry-pi.adoc
  - Raspberry Pi documentation source, GPIO pad controls (safe current) | https://raw.githubusercontent.com/raspberrypi/documentation/master/documentation/asciidoc/computers/raspberry-pi/gpio-pad-controls.adoc
  - Raspberry Pi documentation source, power supplies (current draw, storage corruption) | https://raw.githubusercontent.com/raspberrypi/documentation/master/documentation/asciidoc/computers/raspberry-pi/power-supplies.adoc
  - Raspberry Pi documentation source, power button | https://raw.githubusercontent.com/raspberrypi/documentation/master/documentation/asciidoc/computers/raspberry-pi/power-button.adoc
  - MicroPython quick reference for the RP2 (Pico) | https://docs.micropython.org/en/latest/rp2/quickref.html
  - GPIO Zero basic recipes (LED) | https://gpiozero.readthedocs.io/en/stable/recipes.html
  - Logic levels (SparkFun tutorial) | https://learn.sparkfun.com/tutorials/logic-levels/all
  - DC gearbox TT motor, product 3777 (Adafruit, measured currents) | https://www.adafruit.com/product/3777
  - Wokwi supported hardware | https://docs.wokwi.com/getting-started/supported-hardware
---

## Why this matters

Every project starts with a board to buy. Four families cover most of them: the Arduino Uno, the ESP32, the Raspberry Pi Pico and the Raspberry Pi. The wrong choice shows up late: no radio, a battery flat in a day, or a pin damaged by the wrong voltage.

## What you will be able to do

- Tell a microcontroller board from a single-board computer.
- Wire a 5 V part to a 3.3 V board without damaging it.
- Pick a board from a project's needs, using datasheet numbers.

## One program, or a whole computer

A **microcontroller board** (Uno, ESP32, Pico) runs one program directly on the chip, with no operating system: it starts in milliseconds and draws milliwatts. A **single-board computer** (SBC), the Raspberry Pi, runs Linux, a full operating system, from a microSD card: it takes seconds to boot and must be shut down properly.

```figure
id: mcu-vs-sbc-power
kind: interactive
what: An Arduino Uno and a Raspberry Pi 5 side by side, each with a USB cable whose plug the learner drags into and out of the board. The Uno shows a start-up delay of about 66 ms, then a blinking LED on pin 13. The Pi steps through four boot stages (firmware, Linux kernel from the SD card, system services, your Python program) and has a clickable power button. Pulling the Pi's plug while it runs shows a red SD card at risk warning; shutting down first makes it safe.
teaches: A microcontroller just runs and can lose power at any moment; a Linux computer boots in stages and needs a proper shutdown to protect its SD card.
```

<details class="more"><summary>More detail: where the numbers come from, and how to shut a Pi down</summary>

- **66 ms.** The Uno's fuse settings (low fuse 0xFF in `boards.txt`) select a start-up delay of 16K clock cycles plus 65 ms (ATmega328P datasheet, Table 9-4). At 16 MHz, 16,398 cycles take about 1 ms, so the total is about 66 ms. The Uno's bootloader, Optiboot, jumps straight to your sketch after a power-on; it only waits for an upload after a reset.
- **Milliwatts.** The ATmega328P draws 5.2 mA typical at 8 MHz and 5 V (datasheet Table 29-8): 5.2 mA × 5 V = 26 mW. The Uno board adds its USB chip, regulator and power LED; Arduino does not publish the board's total.
- **Watts.** Raspberry Pi lists a Pi 4 at about 0.6 A when idle on its 5 V supply, roughly 3 W, and a typical 0.8 A for a bare Pi 5. A Pi 5 still uses about 1 W to 1.4 W when turned off, unless you add `POWER_OFF_ON_HALT=1` to its bootloader settings.
- **Shutting down.** Raspberry Pi warns that power dropouts can cause storage corruption. On a Pi 5, press the power button once (twice on the desktop), or type the command below, and unplug only when it has halted.

```bash
sudo shutdown -h now
```

</details>

## Four boards side by side

The Uno has an 8-bit, 16 MHz chip with 2 KB of RAM (memory for variables), on 5 V. The ESP32 adds Wi-Fi and Bluetooth. The Pico adds **PIO** (programmable input/output): small extra processors that only drive pins, with exact timing. The Pi is a full computer with gigabytes of RAM.

```figure
id: board-lineup-to-scale
kind: interactive
what: The outlines of an Arduino Uno (53.4 × 68.6 mm), an ESP32-DevKitC V4 (27.94 × 48.26 mm plus its 6.04 mm antenna), a Raspberry Pi Pico (21 × 51 mm) and a Raspberry Pi (56 × 85 mm) drawn to one scale with a 10 mm scale bar. Clicking a board selects it; two log axes below place every board's clock (10 MHz to 10 GHz) and RAM (1 KB to 16 GB) and label the selected one. A panel lists the chip, cores, clock, RAM, storage, logic voltage, radio and languages, with a switch between Pico and Pico 2, and between Pi 4 and Pi 5.
teaches: How different the four families are in size, speed and memory, and that only the Uno uses 5 V logic.
```

<details class="more"><summary>More detail: the datasheet numbers, and the same blink on each board</summary>

| | Arduino Uno R3 | ESP32-DevKitC V4 | Pico / Pico 2 | Raspberry Pi 4 / 5 |
|---|---|---|---|---|
| Chip | ATmega328P, 8-bit AVR | ESP32, 2 × 32-bit Xtensa LX6 | RP2040, 2 × Cortex-M0+ / RP2350, 2 × Cortex-M33 or Hazard3 RISC-V | BCM2711, 4 × Cortex-A72 / BCM2712, 4 × Cortex-A76 |
| Clock | 16 MHz | up to 240 MHz | 133 / 150 MHz | 1.8 / 2.4 GHz |
| RAM | 2 KB | 520 KB | 264 / 520 KB | 1 to 8 GB / 1 to 16 GB |
| Program storage | 32 KB flash | 4 MB flash in the module | 2 / 4 MB flash | microSD card |
| Logic level | 5 V | 3.3 V | 3.3 V | 3.3 V |
| Radio | none | Wi-Fi 802.11 b/g/n, Bluetooth 4.2 and LE | none; the W versions add Wi-Fi 802.11n and Bluetooth 5.2 | Wi-Fi 802.11ac, Bluetooth 5.0 |
| You write | Arduino C++ | Arduino C++, MicroPython, ESP-IDF (Espressif's own C framework) | MicroPython, C/C++ SDK, Arduino C++ | Python, or anything Linux runs |

The RP2040's 133 MHz is its rating under all conditions; since 2025 its datasheet also allows 200 MHz with the core voltage raised to 1.15 V. The Pico has 8 PIO state machines and the Pico 2 has 12. The "ESP32" name now covers a family (S2, S3, C3 and more); the numbers here are for the original ESP32 on the ESP32-WROOM-32E module.

The same blink, with an LED and 330 Ω resistor on a pin. **Uno** (Arduino C++, pin 13 also lights the built-in LED; on an ESP32 use a pin such as 23):

```cpp
const int LED_PIN = 13;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay(500);
  digitalWrite(LED_PIN, LOW);
  delay(500);
}
```

**Pico or ESP32** (MicroPython, LED on GP15; the file is saved on the board as `main.py`):

```python
from machine import Pin
import time

led = Pin(15, Pin.OUT)
while True:
    led.on()
    time.sleep(0.5)
    led.off()
    time.sleep(0.5)
```

**Raspberry Pi** (Python with GPIO Zero, which comes with Raspberry Pi OS; LED on GPIO 17):

```python
from gpiozero import LED
from signal import pause

led = LED(17)
led.blink()
pause()
```

</details>

## Mixing 5 V and 3.3 V boards

The Uno's pins work at 5 V; the ESP32, Pico and Pi at 3.3 V. Their datasheets allow at most 3.6 V on an input (3.3 V on the Pi), so a 5 V output can damage them. A voltage divider brings it down: Vout = Vin × R2 / (R1 + R2).

```figure
id: logic-level-divider
kind: interactive
what: A 5 V Uno output wired to the input pin of a 3.3 V board through R1, with R2 from the junction to ground and an orange jumper wire across R1. With the jumper in place the full 5 V reaches the pin. Clicking the jumper removes it; R1 and R2 are dragged along tracks through the E12 values from 1 kΩ to 82 kΩ. Tabs pick the receiving board (ESP32, Pico, Pico 2, Pi 5). A gauge shows the pin voltage against that chip's LOW, unsure, HIGH and too-high zones from its datasheet. A direction switch sends 3.3 V the other way, into the Uno, whose HIGH starts at 3.0 V.
teaches: 5 V straight into a 3.3 V pin is over its limit; a divider fixes it only with the right ratio; 3.3 V into a 5 V Uno already reads HIGH.
```

<details class="more"><summary>More detail: each chip's limits, the other direction, and level shifters</summary>

| Input | Reads LOW up to | Reads HIGH from | Highest allowed input |
|---|---|---|---|
| ESP32 (3.3 V) | 0.25 × 3.3 = 0.83 V | 0.75 × 3.3 = 2.48 V | 3.3 + 0.3 = 3.6 V |
| Pico, RP2040 | 0.8 V | 2.0 V | 3.3 + 0.3 = 3.6 V |
| Pico 2, RP2350 | 0.8 V | 2.0 V | 5.5 V on the digital pins, only while the board is powered |
| Raspberry Pi 5 | 0.8 V | 2.0 V | 3.3 V; Raspberry Pi says its GPIO "aren't 5 V tolerant" |
| Uno, ATmega328P at 5 V | 0.3 × 5 = 1.5 V | 0.6 × 5 = 3.0 V | 5.5 V |

**5 V tolerant** means a pin accepts 5 V without harm. Of these boards only the Pico 2's digital pins are, and not its ADC pins GP26 to GP28. A 1 kΩ and 2.2 kΩ divider gives 5 × 2.2 / 3.2 = 3.44 V: fine for the ESP32 and Pico, over the Pi's 3.3 V. For the Pi, 2.2 kΩ and 3.3 kΩ give 5 × 3.3 / 5.5 = 3.0 V.

**The other way.** A 3.3 V output into an Uno input reads HIGH, with only 0.3 V to spare. The ESP32 and Pico datasheets guarantee a HIGH output of only about 2.6 V when a pin supplies its full rated current, which would not clear 3.0 V, so keep that line lightly loaded or shift it.

**Limits of a divider.** It works in one direction only, and its resistors with the input's capacitance form an RC circuit that slows fast edges. For two-way lines such as I²C, or fast ones such as SPI, use a **level shifter**: a small board that translates logic levels both ways, such as SparkFun's BSS138-based bi-directional converter.

</details>

## A pin is a signal, not a power supply

Output pins supply milliamps: an Uno pin is rated 20 mA, a Pico pin 12 mA at most. A small gear motor needs about 150 mA running and over 1 A to start. Never power a motor from a pin: the pin switches a driver, and the motor gets its own supply.

```figure
id: pin-current-limits
kind: interactive
what: A board with one gold output pin and four load cards: an LED with 330 Ω, a TT gear motor spinning (150 mA), the same motor starting (1.1 A) and the motor through a MOSFET driver. Clicking a card wires it to the pin; tabs switch between Uno, ESP32, Pico and Pi 5. A logarithmic bar from 0.1 mA to 3 A shows the current needed, green or red, against a dashed line at the board's limit (20 mA per pin, about 40 mA per pin, 12 mA per pin, or 50 mA for all pins).
teaches: Pins can light an LED but are tens to hundreds of times too weak for a motor; a driver lets a pin control a motor while drawing almost nothing.
```

<details class="more"><summary>More detail: each board's current limits, and why motors are worse than their current</summary>

- **Uno:** 20 mA per pin recommended, 40 mA absolute maximum; groups of pins also have totals of 100 to 150 mA (ATmega328P datasheet).
- **ESP32:** about 40 mA per pin typical at the strongest drive setting, falling to about 29 mA as more pins source current; 1200 mA absolute maximum for all pins together.
- **Pico (RP2040):** drive strength 2, 4, 8 or 12 mA, 4 mA by default; 50 mA for all pins together. The Pico 2's RP2350 allows 100 mA in total.
- **Raspberry Pi 4 and 5:** no per-pin figure; 50 mA for all GPIO (general-purpose input/output) pins together. The drive setting is not a limit: on a Pi 5 the 12 mA setting can sink up to 40.5 mA.

Adafruit measured its TT gear motor at 150 mA running free and 1.1 A stalled at 3 V (1.5 A at 6 V). A motor draws close to its stall current for an instant every time it starts, and when it is switched off its coil throws back a voltage spike, which is why drivers include a flyback diode. Motors and motor drivers, two chapters on, builds that driver.

</details>

## Start from what the project needs

Write down what the project must do, then match a board. Wi-Fi points to an ESP32 or a Pico W; months on a battery to a sleeping microcontroller; a camera, a screen or Linux to a Raspberry Pi; exact pin timing to a microcontroller.

```figure
id: board-requirements-picker
kind: interactive
what: Six need buttons (Wi-Fi or Bluetooth; camera, screen or Linux; months on a battery; exact pin timing; 5 V sensors and shields; code in Python) above four board cards (Arduino Uno, ESP32, Pico / Pico 2, Raspberry Pi 5). Each card turns green (fits), amber (fits, with a catch) or grey (does not fit) and lists a one-line datasheet reason for each picked need. A line below names the clean fits, or suggests splitting the job between a Pi and a microcontroller.
teaches: Choosing a board is a matter of matching needs to facts, and some projects need two boards.
```

<details class="more"><summary>More detail: the sleep numbers, and three example projects</summary>

- **Sleep.** The ESP32 chip draws 10 µA in deep sleep (datasheet); a dev board's regulator and USB chip add to that. A whole Pico board draws 0.8 mA in its dormant mode (Pico datasheet, 25 °C). A Raspberry Pi 4 draws about 600 mA idle: 750 times the sleeping Pico.
- **Timing.** The RP2040 datasheet describes microcontrollers as working with the physical world "in the same deterministic, cycle-accurate manner as digital logic". Linux runs many programs and decides when yours gets the processor, so a Python loop on a Pi can be paused at any moment.

Three examples:

1. **A garden sensor that reports over Wi-Fi every hour, on batteries.** An ESP32, asleep between readings.
2. **A line-following robot car.** An Uno (simplest, 5 V sensors) or a Pico (faster, MicroPython), each with a motor driver.
3. **A camera that recognises objects and steers a robot.** A Raspberry Pi 5 for the camera and the model, sending commands over a serial link to a Pico that drives the motors.

</details>

## Common mistakes

- **Wiring a 5 V output straight into an ESP32, Pico or Pi pin.** Check both logic levels first; use a divider or a level shifter.
- **Running a motor from a pin.** A pin carries a signal. A motor needs a driver and its own supply.
- **Pulling the plug on a running Raspberry Pi.** Shut it down first, or the SD card can be corrupted.
- **Buying the most powerful board by default.** A Pi for a simple sensor boots slowly and empties a battery fast.
- **Designing to the 40 mA absolute maximum on an Uno.** Design to the 20 mA rating.

## Check yourself

<details><summary>1. A soil sensor in a garden runs on batteries and sends one reading over Wi-Fi each hour. Which board would you pick, and why not a Raspberry Pi?</summary>

An ESP32: it has Wi-Fi built in and sleeps on microamps between readings. A Raspberry Pi has Wi-Fi too, but it draws hundreds of milliamps even when idle, so the batteries would last days instead of months, and every time they ran flat its SD card would be at risk.
</details>

<details><summary>2. A 5 V Uno output drives a Raspberry Pi 5 input through R1 = 1 kΩ and R2 = 2.2 kΩ. What voltage reaches the pin, and is it safe?</summary>

Vout = 5 × 2.2 / (1 + 2.2) = 3.44 V. That reads HIGH but is above the 3.3 V the Pi allows, so it is not safe. Raising R1 or lowering R2 fixes it: 2.2 kΩ over 3.3 kΩ gives 5 × 3.3 / 5.5 = 3.0 V, above the Pi's 2.0 V HIGH threshold and below 3.3 V.
</details>

<details><summary>3. Why can you light an LED from a Pico pin but not run a small gear motor, even for a moment?</summary>

The LED with 330 Ω needs (3.3 − 2.0) / 330 ≈ 3.9 mA, inside the pin's limit. The motor needs about 150 mA running and over 1 A for an instant as it starts, many times what any pin can supply. The pin should switch a driver, and the motor should take its current from its own supply.
</details>

<details><summary>4. You pull the power from an Uno and from a Raspberry Pi in the middle of their programs. What happens to each when power comes back?</summary>

The Uno restarts its sketch from flash about 66 ms after power returns; nothing is lost except the values in its variables. The Pi boots Linux again, which takes seconds, and any file being written to its SD card when the power went may be corrupted. Shut a Pi down before unplugging it.
</details>

<details><summary>5. A 3.3 V ESP32 output is wired straight to an Uno input. Does the Uno read HIGH, and do you need a divider?</summary>

Yes, it reads HIGH: 3.3 V is above the Uno's 3.0 V threshold (0.6 × 5 V), and 3.3 V cannot harm a 5 V pin. No divider: it would lower the voltage below 3.0 V. The margin is only 0.3 V, so for long wires or important signals a level shifter is safer.
</details>

<details><summary>Challenge (uses More detail): 6. Your Pico 2 reads a 5 V sensor output on GP4 and another on GP26. Which connection is safe without a divider, and under what condition?</summary>

GP4 is a digital, fault-tolerant pin on the RP2350: it accepts up to 5.5 V, but only while the Pico 2 is powered at 3.3 V. GP26 is an ADC pin, which is not 5 V tolerant, so it needs a divider or a level shifter. If the sensor can be powered while the Pico 2 is off, divide both.
</details>

## Go deeper

**Buy:** an Arduino Uno R3 for 5 V parts and the most tutorials, an ESP32-DevKitC for Wi-Fi projects, and a Raspberry Pi Pico 2 W for MicroPython. Add a bi-directional logic level converter (BSS138) for mixing 5 V and 3.3 V.

**Try it free:** [Wokwi](https://wokwi.com) simulates the Uno, the ESP32 and the Pico in a browser. Wire the divider from this chapter and measure it.

**Read:** the GPIO pages of the Raspberry Pi documentation and the electrical chapter of the Pico 2 datasheet.

**Next chapter:** power for projects, batteries, LiPo safety and a power budget.
