---
title: "Motors and motor drivers: DC, servo, stepper and brushless"
summary: Why a pin cannot run a motor, how an H-bridge and PWM set direction and speed, which driver chip to buy and how to wire it, and how servos, steppers and brushless motors are told where to go.
level: foundation
minutes: 20
format: lessons
prerequisites: [transistors-bjt-mosfet, microcontrollers-arduino]
needs:
  - a MOSFET as a switch | transistors-bjt-mosfet
  - a flyback diode across a coil | transistors-bjt-mosfet
  - an inductor resists changes in its current | capacitors-inductors-rc
  - a pin's 20 mA limit, PWM and analogWrite | microcontrollers-arduino
  - absolute maximum against recommended values | reading-datasheets
reviewed: 2026-11-30
sources:
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
  - Arduino Uno Rev3 technical specifications (Arduino documentation source) | https://raw.githubusercontent.com/arduino/docs-content/main/content/hardware/uno/boards/uno-rev3/tech-specs.yml
  - Arduino reference, analogWrite | https://raw.githubusercontent.com/arduino/reference-en/master/Language/Functions/Analog%20IO/analogWrite.adoc
  - DC Gearbox Motor, TT Motor, 200 RPM, 3 to 6 V DC (Adafruit product 3777) | https://www.adafruit.com/product/3777
  - AN905, Brushed DC Motor Fundamentals (Microchip, 2010) | https://ww1.microchip.com/downloads/en/AppNotes/00905B.pdf
  - TB6612FNG driver IC for dual DC motor, datasheet 2007-06-30 (Toshiba; SparkFun mirror) | https://www.sparkfun.com/datasheets/Robotics/TB6612FNG.pdf
  - DRV8833 dual H-bridge motor driver, SLVSAR1E (Texas Instruments, 2015) | https://www.ti.com/lit/ds/symlink/drv8833.pdf
  - L298 dual full-bridge driver, January 2000 (STMicroelectronics; SparkFun mirror) | https://www.sparkfun.com/datasheets/Robotics/L298_H_Bridge.pdf
  - Arduino Servo library API (attach, write, writeMicroseconds) | https://github.com/arduino-libraries/Servo/blob/master/docs/api.md
  - Arduino Servo library, Servo.h (pulse limits and 20 ms refresh) | https://raw.githubusercontent.com/arduino-libraries/Servo/master/src/Servo.h
  - Arduino documentation, Servo motors (power and wiring) | https://raw.githubusercontent.com/arduino/docs-content/main/content/learn/04.electronics/05.servo-motors/servo-motors.md
  - Stepper motor, NEMA-17, 200 steps/rev, 12 V 350 mA (Adafruit product 324) | https://www.adafruit.com/product/324
  - A4988 DMOS microstepping driver with translator, A4988-DS Rev. 8 (Allegro MicroSystems, 2022) | https://www.allegromicro.com/-/media/files/datasheets/a4988-datasheet.pdf
  - Pololu A4988 stepper motor driver carrier user's guide (Pololu; distributor mirror) | https://ecksteinimg.de/Datasheet/Pololu/PO1182.pdf
  - AN857, Brushless DC Motor Control Made Easy (Microchip) | https://ww1.microchip.com/downloads/en/AppNotes/00857B.pdf
  - ArduPilot, ESCs and motors (ESC protocols) | https://ardupilot.org/copter/docs/common-brushless-escs.html
  - ArduPilot, Electronic speed controller (ESC) calibration | https://ardupilot.org/copter/docs/esc-calibration.html
  - Wokwi documentation, wokwi-a4988 | https://docs.wokwi.com/parts/wokwi-a4988
---

## Why this matters

Wheels, arms, printers and drones all move by motors. A motor needs many times more current than a pin can give, kicks back when switched off, and comes in four kinds that are each told what to do differently. Here you learn which driver to buy for each, how to wire it, and what to type.

## What you will be able to do

- Explain why a motor needs a driver, a diode and its own supply.
- Wire a DC motor driver and set direction and speed from code.
- Move a servo, a stepper and a brushless motor the right way.

## A pin cannot drive a motor

A small DC motor (direct current: two wires, spins when powered) draws far more current than a pin's 20 mA, and much more when held still. So a MOSFET switches the motor, and the pin only drives its gate. A motor is also a coil, so it needs a flyback diode.

```figure
id: motor-pin-and-kick
kind: interactive
what: A 6 V supply, a small DC gearbox motor and a low-side n-channel MOSFET whose gate is driven by Arduino pin 9, with a flyback diode across the motor. Dragging the load on the wheel from free to stalled moves the motor current from 0.16 A to 1.5 A, shown on a bar against the pin's 20 mA recommended and 40 mA absolute-maximum lines. Clicking the pin switches the MOSFET; clicking the diode removes it. At switch-off, the voltage at the MOSFET is drawn over time: one diode drop above 6 V with the diode, a red spike off the scale without it.
teaches: A motor's current is many times a pin's limit, so a transistor carries it, and the coil's current at switch-off needs the diode's path or it makes a damaging spike.
```

<details class="more"><summary>More detail: the numbers behind the drawing</summary>

The ATmega328P on an Arduino Uno allows **40 mA** per pin as an absolute maximum (a stress limit, not a working value), and Arduino recommends **20 mA**. Adafruit measured its yellow TT gearbox motor at 6 V drawing **160 mA** spinning freely and **1.5 A** stalled (held still), and at 3 V 150 mA and 1.1 A. So even the free-running motor is 8 times the recommended pin current; stalled, it is 75 times. A motor draws its stall current for a moment every time it starts, because it is not yet turning.

The current in between rises with the load on the shaft. The drawing joins the two measured points with a straight line, which is how a simple DC motor behaves (its current follows the torque it must give).

When the switch opens, the coil keeps its current flowing for a moment (an inductor resists changes in its current). Microchip's AN905 puts a diode across the motor for exactly this reason. With the diode, the current goes round through it and dies away. Without it, the voltage at the switch climbs until something breaks down, usually the transistor.

</details>

## An H-bridge turns the motor both ways

To reverse a motor you reverse its current. An **H-bridge** does it with four switches around the motor, drawn like the letter H. Close two diagonal ones and the motor spins; close both switches on one side and you short the supply.

```figure
id: h-bridge-switches
kind: interactive
what: An H-bridge with four switches, Q1 top left, Q2 bottom left, Q3 top right and Q4 bottom right, around a DC motor between a 6 V rail and ground. Clicking a switch opens or closes it. Q1 and Q4 make current flow left to right and the motor turns forward; Q3 and Q2 reverse it; Q2 and Q4 (or Q1 and Q3) brake; none closed lets it coast. Closing both switches on one side draws a red short from the supply to ground, labelled shoot-through. Buttons set the four named states.
teaches: Which switch pairs give forward, reverse, brake and coast, and that both switches on one side is a short circuit across the supply.
```

<details class="more"><summary>More detail: brake, coast and shoot-through</summary>

| Q1 | Q2 | Q3 | Q4 | What happens |
|---|---|---|---|---|
| on | off | off | on | Forward |
| off | on | on | off | Reverse |
| off | on | off | on | Brake |
| off | off | off | off | Coast |

(Table 1 of Microchip AN905.) A spinning motor works as a generator. **Brake** ties both of its leads to the same rail, so that generated current flows through the motor itself and stops it quickly. **Coast** leaves both leads unconnected, so it slows by friction alone.

Turning on both switches of one side at once is called **shoot-through**: a short from the supply to ground that destroys the switches. AN905 adds pull-down resistors so every switch stays off while the microcontroller starts up. Driver chips add a short **dead time** (a pause with both switches off) at every change; the TB6612FNG's is 50 to 230 ns.

</details>

## PWM sets the speed

Speed follows the average voltage across the motor. PWM (pulse-width modulation) switches the full supply on and off fast, and the share of time on sets the average: average = duty cycle × supply. The coil smooths the current, so the motor feels the average.

```figure
id: motor-pwm-speed
kind: interactive
what: The voltage across a motor switched between 0 V and 6 V at 490 Hz (an Arduino Uno's analogWrite on pin 9), three periods long. Dragging the falling edge of the pulse changes the duty cycle; a dashed line shows the average voltage, and a wheel and gauge show the ideal speed, from 0 to 250 rpm. A read-out gives the analogWrite value (0 to 255), the duty cycle and the average voltage.
teaches: With PWM, the average voltage is the duty cycle times the supply, and a DC motor's speed follows it.
```

<details class="more"><summary>More detail: the formula, real motors, and the whine</summary>

AN905 gives V<sub>average</sub> = D × V<sub>supply</sub>, where D is the duty cycle, and says speed is (ideally) proportional to it. `analogWrite(9, 128)` gives D = 128 ÷ 255 = 50.2 %, so 3.01 V average from 6 V. Adafruit's measurements agree with the idea: the TT motor ran at 120 rpm on 3 V and 250 rpm on 6 V, with no load.

Real motors are not ideal: below some duty cycle friction stops them turning at all, and heat and load change the speed. For exact speed you measure it and correct it in a loop, which the chapter on PID control covers.

AN905's rule of thumb is a PWM frequency of 4 to 20 kHz, high enough to keep the motor quiet. The Uno's `analogWrite` runs at 490 Hz (980 Hz on pins 5 and 6), so a motor driven by it whines. That is harmless for a first robot.

</details>

## Buy a driver chip, not four transistors

A **motor driver** chip holds two H-bridges, dead time and diodes. Two pins per motor set the direction and a PWM pin sets the speed. Prefer a MOSFET driver such as the TB6612FNG or DRV8833: the old bipolar L298N loses several volts as heat.

```figure
id: motor-driver-chips
kind: interactive
what: Three bars, one each for the TB6612FNG, DRV8833 and L298N, driving a motor that draws 1 A. Each bar is the supply voltage, split into what reaches the motor and what the chip loses, with the datasheet range drawn hatched. Dragging the battery's voltage from 5 V to 12 V moves all three; a chip whose supply range is exceeded turns red. Clicking a chip shows its supply range, current rating, control pins and whether the flyback diodes are built in.
teaches: At the same current, the bipolar L298N loses 1.8 to 3.2 V and that many watts of heat, the MOSFET chips under 1 V, and each chip has a supply range to respect.
```

<details class="more"><summary>More detail: the datasheet numbers, the wiring and a sketch</summary>

| Chip | Motor supply | Current per motor | Lost at 1 A | Diodes |
|---|---|---|---|---|
| TB6612FNG (Toshiba) | 4.5 to 13.5 V | 1 A (VM ≥ 5 V); 3.2 A for one 10 ms pulse | 0.5 V typical, 0.7 V max | built in |
| DRV8833 (TI) | 2.7 to 10.8 V | 1.5 A RMS, 2 A peak (PWP and RTY packages) | 0.36 Ω typical at 25 °C | body diodes |
| L298N (ST) | up to 46 V | 2 A DC | 1.8 V min, 3.2 V max | add four fast diodes |

Heat in the chip is the voltage it loses times the current: up to 3.2 W for the L298N at 1 A, 0.7 W for the TB6612FNG. The L298's supply must also be at least its input-high voltage plus 2.5 V, so 7.5 V when a 5 V board drives its inputs. Adafruit recommends the DRV8833 for its TT motor because it works down to 3 V; the TB6612FNG needs at least 4.5 V.

**Wiring a TB6612FNG to an Uno** (one motor): VM to the motor battery, VCC to the Uno's 5 V, all grounds joined, motor to AO1 and AO2. AIN1 to pin 7, AIN2 to pin 8, PWMA to pin 9 (a PWM pin), STBY to pin 6. With STBY high: AIN1 high and AIN2 low turns one way (the datasheet's CW), AIN1 low and AIN2 high the other, both high brakes, both low coasts, and PWMA low also brakes.

```cpp
const int AIN1 = 7, AIN2 = 8, PWMA = 9, STBY = 6;

void setup() {
  pinMode(AIN1, OUTPUT);
  pinMode(AIN2, OUTPUT);
  pinMode(PWMA, OUTPUT);
  pinMode(STBY, OUTPUT);
  digitalWrite(STBY, HIGH);   // wake the driver
}

void loop() {
  digitalWrite(AIN1, HIGH);   // one way
  digitalWrite(AIN2, LOW);
  analogWrite(PWMA, 128);     // about half speed
  delay(2000);
  digitalWrite(AIN1, LOW);    // the other way
  digitalWrite(AIN2, HIGH);
  delay(2000);
  analogWrite(PWMA, 0);       // PWM low: brake
  delay(1000);
}
```

The DRV8833 has no separate speed pin: hold one input low and PWM the other (forward with fast decay), or hold one high and PWM the other (slow decay, where a longer high time means slower), per TI's Table 2.

</details>

## A servo goes to an angle

A hobby **servo** is a motor, gearbox and control circuit in one box, with three wires: power, ground and signal. About 50 times a second the board sends a pulse, and the pulse's width sets the angle. Power it from its own supply, not the board.

```figure
id: servo-pulse-angle
kind: interactive
what: One 20 ms frame of a servo signal (50 Hz), with the first 3 ms enlarged. Dragging the pulse's falling edge sets its width from 544 to 2400 µs, the Arduino Servo library's default range, with marks at 1000, 1500 and 2000 µs. A servo horn drawn below turns from 0° to 180° in proportion. A read-out gives the pulse width, the angle and the matching writeMicroseconds call.
teaches: A servo's angle is set by the pulse width, not the duty cycle or the voltage, through a straight-line map over the servo's range.
```

<details class="more"><summary>More detail: ranges, power and code</summary>

The Arduino Servo library maps 0° to **544 µs** and 180° to **2400 µs** by default (you can pass your own limits to `attach`) and repeats the pulse every **20 ms**. Its documentation also says that on standard servos 1000 µs is fully counter-clockwise, 2000 µs fully clockwise and 1500 µs the middle, but that makers vary and many servos respond from 700 to 2300 µs. Find your servo's ends by trying; pushing past them makes it growl and draw a high current.

Arduino's servo guide gives a small Feetech servo 5 to 6 mA idle, rising to as much as 800 mA when blocked, which is too much for the board. Power servos from a separate 5 V supply with a 100 µF capacitor across it, and join its ground to the board's.

```cpp
#include <Servo.h>
Servo arm;

void setup() {
  arm.attach(9);                  // signal wire on pin 9
}

void loop() {
  arm.writeMicroseconds(1000);    // one end
  delay(1000);
  arm.writeMicroseconds(1500);    // middle
  delay(1000);
  arm.write(180);                 // or give an angle
  delay(1000);
}
```

</details>

## A stepper moves in exact steps

A **stepper motor** turns a fixed angle each time its two coils are switched in turn, so the board knows the position by counting. A common one moves 1.8° per step, 200 steps per turn. A **STEP/DIR driver** such as the A4988 moves it one step per pulse on STEP, in the direction set by DIR.

```figure
id: stepper-step-dir
kind: interactive
what: An A4988 driver beside a simplified stepper with two coils. Clicking the STEP pin sends one pulse; clicking DIR flips the direction; clicking the MS pins cycles full, half, quarter, eighth and sixteenth steps. The rotor arrow follows the field of the two coils, whose currents are drawn as bars from the A4988's table. A read-out gives the steps sent, the shaft angle (steps × 1.8° ÷ microsteps) and the steps per turn.
teaches: Shaft angle = steps × step angle ÷ microsteps, and microstepping sets the two coil currents in between to make smaller steps.
```

<details class="more"><summary>More detail: microsteps, the current limit and code</summary>

**Microstepping** splits a step by giving the two coils in-between currents. The A4988's MS1, MS2 and MS3 pins choose full, 1/2, 1/4, 1/8 or 1/16 steps; at 1/16, a 200-step motor needs 3200 pulses per turn and each moves 0.1125°.

The driver limits the coil current itself, so you can run a motor from a higher voltage than its rating for more speed. Set the limit with the small potentiometer: I<sub>max</sub> = VREF ÷ (8 × R<sub>sense</sub>). Pololu's carrier uses 0.068 Ω sense resistors (since January 2017), so 1 A needs VREF = 8 × 0.068 × 1 = 0.544 V. For Adafruit's NEMA-17 stepper (350 mA), VREF = 8 × 0.068 × 0.35 = 0.19 V. The motor supply must be 8 to 35 V, with at least 47 µF across it near the board. Pololu warns that connecting or disconnecting a motor while powered can destroy the driver.

The drawing shows one turn of the coils' field. A real 200-step motor's shaft turns 7.2° (four full steps) for each such turn.

```cpp
const int STEP = 3, DIR = 4;

void setup() {
  pinMode(STEP, OUTPUT);
  pinMode(DIR, OUTPUT);
  digitalWrite(DIR, HIGH);
}

void loop() {
  for (int i = 0; i < 200; i++) {   // one turn in full steps
    digitalWrite(STEP, HIGH);
    delayMicroseconds(1000);        // the A4988 needs at least 1 µs high
    digitalWrite(STEP, LOW);
    delayMicroseconds(1000);
  }
  delay(1000);
}
```

</details>

## A brushless motor needs an ESC

A brushed motor switches its own coils with sliding brushes. A **brushless** (BLDC) motor has none, so an **ESC** (electronic speed controller) switches its three wires in turn: current in on one, out on another, the third left off. Six steps make the field go round once.

```figure
id: bldc-six-step
kind: interactive
what: A brushless motor drawn as three coils, A, B and C, joined in the middle, with a two-pole magnet rotor, beside an ESC drawn as three pairs of switches. Clicking the ESC (or Next) moves to the next of six steps; each step connects one wire to the supply, one to ground and leaves one floating, and the rotor turns 60° to follow the field. Play runs the steps in a loop.
teaches: An ESC is three half-bridges that switch the motor's three wires in a six-step sequence, two at a time, and the rotor follows the turning field.
```

<details class="more"><summary>More detail: the six steps, sensing, and what drones send</summary>

Microchip's AN857 drives current from A to B, then C to B, then C to A, B to A, B to C and A to C. Each step turns the field 60°. To switch at the right moment the controller must know where the rotor is, from three Hall-effect sensors (small magnetic-field sensors) or, in sensorless ESCs, from the voltage the spinning magnet induces in the floating wire. Real motors have many magnet poles, so one turn of the field moves the shaft only part of a turn.

A drone's flight controller tells each ESC how fast to spin. ArduPilot describes the classic signal as a pulse from about 1000 µs (zero) to 2000 µs (full power), sent 50 to 490 times a second; newer ESCs also take digital protocols such as DShot. Brushless motors and propellers are dangerous: ArduPilot's calibration steps start with no propellers fitted and the battery unplugged. The chapter on how a drone flies picks this up.

</details>

## Common mistakes

- **Running a motor from a pin.** Even a small one draws 8 to 75 times the 20 mA a pin allows.
- **No flyback diode** when switching a motor with your own transistor.
- **Closing both switches on one side** of an H-bridge: a short across the supply.
- **Powering motors and servos from the board's 5 V.** Use a separate supply and join the grounds.
- **Choosing an L298N for a low-voltage battery.** It loses up to 3.2 V at 1 A.
- **Skipping the stepper current limit**, or unplugging a stepper while the driver is powered.

## Check yourself

<details><summary>1. A motor draws 160 mA running and 1.5 A stalled. How many times the Uno's recommended 20 mA per pin is each, and what do you put between the pin and the motor?</summary>

160 ÷ 20 = 8 times running, 1500 ÷ 20 = 75 times stalled. A transistor (or a driver chip) carries the motor current, the pin only switches it, and a flyback diode goes across the motor.
</details>

<details><summary>2. In an H-bridge with switches Q1 (top left), Q2 (bottom left), Q3 (top right) and Q4 (bottom right), what happens with Q1 and Q4 closed? With Q2 and Q4? With Q3 and Q4?</summary>

Q1 and Q4: current flows through the motor one way, so it turns forward. Q2 and Q4: both motor leads go to ground, so it brakes. Q3 and Q4: both switches on the right side are on, which shorts the supply to ground (shoot-through) and can destroy them.
</details>

<details><summary>3. A motor driver switches a 9 V battery with PWM at a duty cycle of 40 %. What average voltage does the motor see, and roughly what fraction of its full speed does it run at?</summary>

0.4 × 9 V = 3.6 V average, so ideally about 40 % of its full speed. A real motor runs a little slower under load and may not start at very low duty cycles.
</details>

<details><summary>4. A servo's pulse goes from 1000 µs to 2000 µs. Does it turn faster, go to a different angle, or get more power?</summary>

It goes to a different angle. The pulse width tells the servo where to point; on a standard servo, 1000 µs is one end and 2000 µs the other.
</details>

<details><summary>5. A stepper moves 1.8° per full step and the driver is set to 1/8 microsteps. How many STEP pulses turn the shaft 90°?</summary>

Angle = steps × 1.8° ÷ 8, so steps = 90 × 8 ÷ 1.8 = 400 pulses. One full turn would be 200 × 8 = 1600.
</details>

<details><summary>6. How many of a brushless motor's three wires carry current during each step of the six-step sequence, and what happens to the other one?</summary>

Two: current goes in on one and out on the other. The third is left floating (connected to neither side).
</details>

<details><summary>Challenge (uses More detail): 7. You want a 6 V battery to drive a motor at 1 A. Compare the voltage left for the motor and the heat in the chip with an L298N and with a TB6612FNG.</summary>

L298N: it loses 1.8 to 3.2 V, leaving 2.8 to 4.2 V and making 1.8 to 3.2 W of heat. Its supply should also be at least 7.5 V with 5 V inputs, so 6 V is out of range. TB6612FNG: it loses about 0.5 V (0.7 V at most), leaving about 5.3 to 5.5 V and making 0.5 to 0.7 W.
</details>

## Go deeper

**Try it free:** in the [Wokwi simulator](https://docs.wokwi.com/parts/wokwi-a4988), wire an Arduino to an A4988 and a stepper, or to a servo, and run the sketches from the folds.

**Buy:** a TT gearbox motor pair, a DRV8833 or TB6612FNG breakout, a small servo, and later a NEMA-17 stepper with an A4988 carrier. Make a car that drives forward, turns and stops.

**Read:** Microchip's AN905 (four pages on brushed motors and H-bridges) and the TB6612FNG truth table.

**Next:** the line-following robot car puts this driver to work.
