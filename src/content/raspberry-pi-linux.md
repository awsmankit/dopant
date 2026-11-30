---
title: "Raspberry Pi: a Linux computer you can wire up"
summary: What a Raspberry Pi is, how to set one up without a screen, what each of its 40 pins does, how to blink an LED and read a button in Python, and when to hand timing work to a microcontroller.
level: foundation
minutes: 20
format: lessons
prerequisites: [microcontrollers-arduino, serial-buses-uart-i2c-spi]
needs:
  - an LED with its resistor | diodes-leds
  - pull-up resistors and reading a button | microcontrollers-arduino
  - functions, variables and loops | programming-from-zero
  - square waves and duty cycle | waves-and-frequency
  - UART, I²C and SPI | serial-buses-uart-i2c-spi
reviewed: 2026-11-30
sources:
  - Raspberry Pi 5 product brief (Raspberry Pi Ltd) | https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-product-brief.pdf
  - Raspberry Pi 4 Model B product brief (Raspberry Pi Ltd) | https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-product-brief.pdf
  - Raspberry Pi hardware documentation, 40-pin GPIO header and power supply | https://www.raspberrypi.com/documentation/computers/raspberry-pi.html
  - Raspberry Pi 27W USB-C power supply product brief | https://datasheets.raspberrypi.com/power-supply/27w-usb-c-power-supply-product-brief.pdf
  - Raspberry Pi 15W USB-C power supply product brief | https://datasheets.raspberrypi.com/power-supply/usb-c-power-supply-product-brief.pdf
  - Raspberry Pi documentation, getting started (Imager, first boot, shutdown) | https://www.raspberrypi.com/documentation/computers/getting-started.html
  - Raspberry Pi documentation, remote access (SSH, finding the Pi by name) | https://www.raspberrypi.com/documentation/computers/remote-access.html
  - Raspberry Pi documentation, configuration (interfaces, UART, LED behaviour) | https://www.raspberrypi.com/documentation/computers/configuration.html
  - Raspberry Pi documentation, Raspberry Pi OS (updating, GPIO from Python) | https://www.raspberrypi.com/documentation/computers/os.html
  - GPIO Zero documentation, basic recipes | https://gpiozero.readthedocs.io/en/latest/recipes.html
  - GPIO Zero documentation, pin factories (Raspberry Pi 5 support) | https://gpiozero.readthedocs.io/en/latest/api_pins.html
  - GPIO Zero documentation, input devices (Button) | https://gpiozero.readthedocs.io/en/latest/api_input.html
  - GPIO Zero documentation, output devices (LED) | https://gpiozero.readthedocs.io/en/latest/api_output.html
  - lgpio Python documentation (software-timed pulses) | https://abyz.me.uk/lg/py_lgpio.html
  - Raspberry Pi Pico datasheet (Raspberry Pi Ltd) | https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf
  - pySerial short introduction | https://pyserial.readthedocs.io/en/latest/shortintro.html
  - Raspberry Pi documentation, the Linux kernel (building a PREEMPT_RT kernel) | https://www.raspberrypi.com/documentation/computers/linux_kernel.html
---

## Why this matters

An Arduino runs one program. A Raspberry Pi runs Linux, so it can show a desktop, stream a camera, serve a web page and run a Python AI model, and it still has 40 pins for LEDs, buttons and sensors. Knowing what it does badly matters as much: it can lose a pin to 5 V, and its timing wobbles.

## What you will be able to do

- Set up a Pi without a screen and log in to it from your laptop.
- Find any pin by its physical number and its GPIO number.
- Blink an LED and read a button in Python, and know when a microcontroller should do the timing.

## A whole computer with pins

A **Raspberry Pi** is a computer on a card-sized board: an Arm processor (the design inside most phones), gigabytes of memory, and **Linux**, an operating system (the software that runs and shares out all the others), loaded from a microSD card. A Pi 5 wants a 5 V, 5 A USB-C supply.

```figure
id: pi-board-explorer
kind: interactive
what: A simplified top view of a Raspberry Pi board with clickable parts: the processor (system on chip), the memory, the RP1 input/output chip (Pi 5 only), the microSD slot on the underside, the USB-C power input, two micro HDMI ports, the camera and display connectors, the 40-pin GPIO header, the USB ports, Ethernet with Wi-Fi and Bluetooth, and the power button (Pi 5 only). A Pi 4 / Pi 5 switch changes the numbers; a panel says what the selected part does.
teaches: A Pi is a full computer, with a processor about 150 times the Uno's clock and gigabytes of memory, and it needs a proper power supply.
```

<details class="more"><summary>More detail: Pi 4 against Pi 5, and the power supply</summary>

| | Raspberry Pi 4 Model B | Raspberry Pi 5 |
|---|---|---|
| Processor | Broadcom BCM2711, 4 × Arm Cortex-A72, 1.8 GHz | Broadcom BCM2712, 4 × Arm Cortex-A76, 2.4 GHz |
| Memory | 1, 2, 3, 4 or 8 GB LPDDR4 | 1, 2, 4, 8 or 16 GB LPDDR4X |
| Pins driven by | the main chip | RP1, Raspberry Pi's own input/output chip |
| Power input | USB-C, 5 V, at least 3 A | USB-C, 5 V, 5 A, with USB Power Delivery |
| Official supply | 5.1 V, 3 A | 27 W: 5.1 V, 5 A |
| Bare board, typical | 0.6 A | 0.8 A |
| USB ports may draw in total | 1.2 A | 1.6 A (0.6 A on any supply that cannot give 5 A) |

An Arduino Uno has a 16 MHz clock and 2 KB of memory: 2.4 GHz ÷ 16 MHz = 150.

Every Pi since the B+ (2014), except the Zero range, logs a warning if its supply drops below 4.63 V (±5 %). Raspberry Pi's documentation warns that low-quality supplies "can corrupt storage or cause unpredictable behaviour". A Pi 4 can run from a good 2.5 A supply if its USB devices draw under 500 mA in total.

For the desktop version of Raspberry Pi OS the documentation recommends a microSD card of at least 32 GB (8 GB for Lite). A Pi 5 can also start from an SSD (solid-state drive) through its PCIe connector with an M.2 adapter board.

</details>

## Set it up from your laptop

You do not need a screen. **Raspberry Pi Imager**, on your laptop, writes Raspberry Pi OS to the card and can switch on **SSH** (secure shell: typing commands on the Pi from another computer). Before you unplug, always shut down with `sudo poweroff`.

```figure
id: pi-headless-setup
kind: animation
what: A laptop, a microSD card and a Raspberry Pi, with a terminal strip below. Eight steps (choose, customise, write, boot, log in, update, run, shut down) move the card from the laptop to the Pi and show the command typed at each step. A power plug on the Pi's cable can be clicked at any step; a panel says whether unplugging now is safe.
teaches: The whole set-up happens from a laptop, and the only safe moment to cut the power is after the shutdown has finished.
```

<details class="more"><summary>More detail: the exact steps and commands</summary>

1. Install Raspberry Pi Imager on your computer. Choose your Pi model, the operating system and the card. Imager erases the card, so keep **Exclude system drives** ticked.
2. In **Customisation**, set the hostname, username and password, Wi-Fi and remote access (SSH). Without a screen, choose **Raspberry Pi OS Lite**, which has no desktop.
3. Put the card in the Pi and connect power.
4. Log in from a terminal on your computer. If your computer supports mDNS (name lookup on the local network), the Pi answers to its hostname plus `.local`:

```bash
ssh you@mypi.local
sudo apt update
sudo apt full-upgrade
```

If the name does not work, find the Pi's IP address (your router lists the devices on your network) and use it instead, for example `ssh you@192.168.1.42`.

5. To stop: `sudo poweroff` (`sudo reboot` restarts). On a Pi 4 the green light gives a few short flashes when it is safe to pull the cable. A Pi 5 also has a power button: one press opens the shutdown options on the desktop (twice shuts down), one press shuts down Lite, and a long press forces it off.

Raspberry Pi's documentation warns that power dropouts can corrupt storage: the shutdown options close all programs first.

</details>

## The 40-pin header

Most of the 40 pins are **GPIO** (general-purpose input/output) pins. They work at 3.3 V and are **not 5 V tolerant**: 5 V on one can destroy the chip. Code uses the GPIO number, not the position: GPIO 17 is physical pin 11.

```figure
id: pi-gpio-header
kind: interactive
what: The 40-pin header as two columns of 20 pins, pin 1 at the top left, coloured by type (3.3 V, 5 V, ground, GPIO, reserved ID pins) and labelled as on the official pinout (GPIO 2 (SDA), GPIO 14 (TXD), GPIO 10 (MOSI) and so on). Clicking a pin, or moving along the header with the arrow keys, shows its physical number, GPIO number, what it can do and the names gpiozero accepts for it. Buttons light up the power, ground, I²C, SPI, UART and PWM pins.
teaches: Physical pin numbers and GPIO numbers are different, the power pins are fixed, and the bus pins (I²C, SPI, UART) are worth keeping free.
```

<details class="more"><summary>More detail: current limits, pull resistors and the reserved pins</summary>

- **Current.** One GPIO pin can supply up to 16 mA, and all GPIO pins together at most 50 mA. Use a resistor for every LED and a driver for every motor.
- **Pull resistors.** Each GPIO pin has an internal pull-up and pull-down you switch on from code: 33 to 73 kΩ on a Pi 4, 37 to 86 kΩ (55 kΩ typical) on a Pi 5. GPIO 2 and 3 also have fixed 1.8 kΩ pull-ups to 3.3 V, for I²C.
- **Input levels.** On a Pi 4 and a Pi 5, an input reads low at 0.8 V or less and high at 2.0 V or more.
- **GPIO 0 and 1** (pins 27 and 28) are reserved for the memory chip on a **HAT** (Hardware Attached on Top: an add-on board that plugs onto the header).
- **The 5 V pins** connect to the Pi's supply. They can also take 5 V in to power the Pi, for example from a HAT.
- Type `pinout` on the Pi to print this map. Many pins have further alternative functions (more SPI buses and UARTs); the official pinout shows the usual ones. Switch I²C, SPI or the serial port on in `sudo raspi-config`, under Interface Options.

</details>

## Blink an LED and read a button

**gpiozero**, the Python library that comes with Raspberry Pi OS, gives you `LED` and `Button`. `Button` switches on the pin's pull-up, so the button goes between the pin and ground. A red LED drops about 2 V, so from 3.3 V a 330 Ω resistor gives about 4 mA.

```figure
id: pi-led-button-wiring
kind: interactive
what: Pins 1 to 16 of the header. A red LED and a 330 Ω resistor run from GPIO 17 (pin 11) to ground (pin 9); a push button runs from GPIO 27 (pin 13) to ground (pin 14). The button_led.py program sits beside it. Pressing the button lights the LED and highlights the line that ran; the LED's wire can be dragged to another pin, and the LED(…) number in the code changes to that pin's GPIO number, or the panel explains why a power or ground pin cannot be switched.
teaches: Each line of Python drives one physical pin, the number in the code is the GPIO number, and only GPIO pins can be switched from code.
```

```python
from gpiozero import LED, Button
from signal import pause

led = LED(17)        # GPIO 17 = physical pin 11
button = Button(27)  # GPIO 27 = physical pin 13, pull-up on

button.when_pressed = led.on
button.when_released = led.off

pause()              # keep the program running
```

<details class="more"><summary>More detail: a plain blink, and libraries on the Pi 5</summary>

Save the program as `button_led.py` and run `python3 button_led.py`; Ctrl+C stops it. gpiozero numbers pins by GPIO number; `LED("BOARD11")` uses the physical number instead. The wiring follows the gpiozero documentation: LED cathode (short leg) to ground, anode through the resistor to the GPIO pin; button between the GPIO pin and ground.

A blink with no button:

```python
from gpiozero import LED
from time import sleep

led = LED(17)

while True:
    led.on()
    sleep(1)
    led.off()
    sleep(1)
```

`led.blink()` does the same in the background. Without `pause()` or a loop, the script ends and the pins may be reset.

On a Pi 5 the pins hang off the RP1 chip. gpiozero's documentation says only its lgpio back end works there, and gpiozero picks it first. Older libraries that many tutorials use, such as RPi.GPIO and pigpio, do not work on a Pi 5.

</details>

## Linux is not real-time

Linux shares the processor among many programs and can pause yours at any moment. A pin your Python code switches then changes a little late, by a different amount each time: **jitter**. A microcontroller's timer is **real-time**: every edge on time. A servo fed jittery pulses twitches.

```figure
id: pi-timing-jitter
kind: interactive
what: Two square waves meant to switch on the same beat. The top one comes from a microcontroller's hardware timer and every edge sits on its dashed target line. The bottom one comes from a Python loop on the Pi; each edge is a little late, by a different amount. A meter for how busy the rest of the Pi is can be dragged up; the Pi's edges then arrive later and more unevenly, and an overlay of many edges smears into a band. A read-out gives the latest edge as a share of the half period.
teaches: Software timing on Linux jitters, more under load, while a hardware timer does not.
illustrative: the lateness values are invented to show the pattern; real ones depend on the load, the kernel and the library.
```

<details class="more"><summary>More detail: what jitters and what does not</summary>

Only timing done by your program jitters. The Pi's hardware blocks, such as the UART, SPI, I²C and the hardware PWM channels on GPIO 12 and 13 (pins 32 and 33), keep their own time once started. Software-timed pulses do not: the lgpio documentation says of its software-timed servo pulses, "The timing jitter will cause the servo to fidget."

A fully pre-emptible ("real-time") Linux kernel, PREEMPT_RT, reduces the delays. Raspberry Pi's documentation shows how to build one, but it is a project of its own; a microcontroller is the simple answer.

</details>

## Give each board the job it is good at

Let the Pi do the big jobs: a camera, a desktop, the network, an AI model. Give anything that needs exact timing to a Pico or an Arduino. They talk over UART: Pi pin 8 (TX) to the board's RX, pin 10 (RX) to its TX, and ground to ground.

```figure
id: pi-job-split
kind: interactive
what: A Raspberry Pi and a microcontroller board joined by three UART wires (Pi pin 8 TX to RX, pin 10 RX to TX, ground to ground), and nine job cards between them, such as record a camera, run a Python AI model, steady servo pulses and months on a small battery. Each card is dragged onto the board that should do it; it turns green or red and a panel explains why. A score counts the right placements.
teaches: The Pi suits jobs that need memory, Linux and networking; jobs that need exact timing or tiny power belong on a microcontroller, and a UART link joins the two.
```

<details class="more"><summary>More detail: the UART link in Python, and 5 V boards</summary>

A Raspberry Pi Pico has 3.3 V pins like the Pi, so the wires connect directly. An Arduino Uno works at 5 V: its TX would put 5 V on the Pi's RX pin, so it needs a **level shifter** (a small board that converts signals between 5 V and 3.3 V) or a divider on that wire.

On the Pi, run `sudo raspi-config`, choose Interface Options, then Serial Port: answer No to the login shell and Yes to the serial port hardware, then reboot. On a Pi 4 the header UART is `/dev/serial0`. On a Pi 5, `/dev/serial0` is the separate three-pin debug connector by default; pins 8 and 10 are `/dev/ttyAMA0`. With pySerial (`sudo apt install python3-serial`):

```python
import serial

PORT = "/dev/serial0"  # "/dev/ttyAMA0" on a Pi 5

with serial.Serial(PORT, 115200, timeout=1) as link:
    link.write(b"speed 50\n")    # a command for the microcontroller
    reply = link.readline()      # its answer, up to the newline
    print(reply)
```

I²C works too: the Pi is the controller on pins 3 and 5, and the microcontroller answers at its own address.

The chapter "AI on small devices" runs models on a Pi and on a microcontroller.

</details>

## Common mistakes

- **5 V into a GPIO pin.** The pins are 3.3 V only. A 5 V sensor or an Arduino's TX needs a level shifter.
- **Counting pins for the code.** `LED(17)` means GPIO 17, which is physical pin 11.
- **Pulling the plug.** Run `sudo poweroff` and let it finish first, or the card can be corrupted.
- **A weak supply.** A phone charger can starve a Pi 5 and limit its USB ports; use the official supply.
- **Servo pulses from a Python loop.** They jitter; use a hardware PWM pin or a microcontroller.
- **Old tutorials on a Pi 5.** RPi.GPIO does not work there; use gpiozero.

## Check yourself

<details><summary>1. A tutorial's code says LED(17). Which physical pin does the LED's wire go to?</summary>

Pin 11. gpiozero uses GPIO numbers, and GPIO 17 sits at physical pin 11. Physical pin 17 is a 3.3 V power pin, which code cannot switch.
</details>

<details><summary>2. A sensor powered from 5 V has an output that goes up to 5 V. Can it go straight to GPIO 24? What would you do instead?</summary>

No. The GPIO pins work at 3.3 V and are not 5 V tolerant, so 5 V can permanently damage the chip. Put a level shifter (or a voltage divider) between the sensor's output and the pin, or power the sensor from 3.3 V if it allows that.
</details>

<details><summary>3. A servo driven by a Python loop on the Pi twitches even though the code looks right. Why, and what are two fixes?</summary>

Linux pauses the program at random moments to run other programs, so each pulse comes out a slightly different width: jitter. Fixes: let a microcontroller (a Pico or an Arduino) make the pulses and send it commands over UART, or use a hardware PWM pin, which the hardware times.
</details>

<details><summary>4. Why must you run sudo poweroff instead of just pulling the power cable?</summary>

While Linux runs it may be writing files to the microSD card. Cutting the power mid-write can corrupt files or the whole card. After the shutdown has finished, nothing is being written and unplugging is safe.
</details>

<details><summary>5. You want a camera feed, a web page and a motor that must be updated exactly 1,000 times a second. How do you split the work?</summary>

The Pi runs the camera and the web page: they need memory, Linux and networking. A microcontroller runs the motor loop on a timer, and the Pi sends it commands, such as a new speed, over UART or I²C.
</details>

<details><summary>Challenge (uses More detail): 6. You swap the 330 Ω resistor for 150 Ω. What current flows through the red LED from a GPIO pin, and is it within the pin's limit?</summary>

(3.3 − 2.0) V ÷ 150 Ω = 8.7 mA. One pin may supply up to 16 mA, so this is within the limit, but it uses a big share of the 50 mA all the pins may supply together.
</details>

## Go deeper

**Buy:** a Raspberry Pi 4 or 5 with its official power supply, a 32 GB microSD card, a breadboard, a red LED, a 330 Ω resistor, a push button and jumper wires (female to male, to plug onto the header).

**Try:** wire the LED and button above, then work through the gpiozero basic recipes (under Sources). Type `pinout` on the Pi and compare it with the header drawing.

**Then:** add a Raspberry Pi Pico, make it blink on a timer, and send it a new blink rate from the Pi over UART.

**Next chapter:** how a drone flies.
