---
title: "Project: a line-following robot car"
summary: Build a car that follows a black line - what to buy, how an infrared sensor sees the line, steering by wheel speed, turning five readings into one error, and a proportional steering loop for an Arduino.
level: intermediate
minutes: 25
format: lessons
prerequisites: [microcontrollers-arduino, sensors-adc-dac, motors-and-drivers]
needs:
  - analogWrite and PWM set a speed | microcontrollers-arduino
  - analogRead turns 0 to 5 V into 0 to 1023 | sensors-adc-dac
  - a transistor passes more current when driven harder | transistors-bjt-mosfet
  - an H-bridge runs a motor both ways | motors-and-drivers
  - separate supplies joined at one ground | power-for-projects
  - test one part at a time | debugging-and-bring-up
reviewed: 2026-11-30
sources:
  - TCRT5000 reflective optical sensor datasheet, document 83760 rev 1.7 (Vishay) | https://www.vishay.com/docs/83760/tcrt5000.pdf
  - TB6612FNG driver IC for dual DC motor, datasheet 2007-06-30 (Toshiba; copy hosted by SparkFun) | https://cdn.sparkfun.com/datasheets/Robotics/TB6612FNG.pdf
  - DRV8833 dual H-bridge motor driver datasheet SLVSAR1E (Texas Instruments) | https://www.ti.com/lit/ds/symlink/drv8833.pdf
  - TB6612FNG hookup guide (SparkFun) | https://learn.sparkfun.com/tutorials/tb6612fng-hookup-guide/all
  - Adafruit TB6612 motor driver breakout, pinouts (Adafruit) | https://learn.adafruit.com/adafruit-tb6612-h-bridge-dc-stepper-motor-driver-breakout/pinouts
  - DC gearbox TT motor, product 3777 with measured currents (Adafruit) | https://www.adafruit.com/product/3777
  - QTRSensors library usage notes, calibration and line position (Pololu) | https://pololu.github.io/qtr-sensors-arduino/md_usage.html
  - QTRSensors library source, readLineBlack and readCalibrated (Pololu) | https://github.com/pololu/qtr-sensors-arduino/blob/master/QTRSensors.cpp
  - Arduino language reference, analogRead (Arduino documentation source) | https://raw.githubusercontent.com/arduino/reference-en/master/Language/Functions/Analog%20IO/analogRead.adoc
  - Arduino language reference, analogWrite (Arduino documentation source) | https://raw.githubusercontent.com/arduino/reference-en/master/Language/Functions/Analog%20IO/analogWrite.adoc
  - Arduino Uno Rev3 technical specifications (Arduino documentation source) | https://raw.githubusercontent.com/arduino/docs-content/main/content/hardware/uno/boards/uno-rev3/tech-specs.yml
  - CS W4733 notes, differential drive robots, after Dudek and Jenkin (Columbia University) | https://www.cs.columbia.edu/~allen/F17/NOTES/icckinematics.pdf
---

## Why this matters

A line follower is the classic first robot, and the smallest real **control loop**: measure how far you are off, correct a little, measure again, hundreds of times a second. Drones, balancing robots and the circuits that hold a chip's clock steady all run the same loop.

## What you will be able to do

- Choose the parts and wire them with one shared ground.
- Turn five sensor readings into one number: how far the line is from the middle.
- Write a proportional steering loop, and say why it beats bang-bang.

## Six parts and a chassis

A **chassis** (the base plate) carries two geared motors and a **caster**, a swivelling wheel for the third corner. Five infrared sensors watch the floor, the Arduino decides, and a **motor driver** lets its weak pins switch the battery's current into the motors.

```figure
id: line-follower-parts
kind: interactive
what: The car from above, front at the top, over a black line on a white floor. The chassis plate carries an infrared sensor bar at the front, a small red motor driver board, an Arduino Uno in the middle, two yellow geared motors with black wheels at the sides, a 4 × AA battery pack at the back and a caster underneath. Every part is a button; the panel below gives what it does and its key datasheet number.
teaches: What each part of a line follower is for, and which numbers to check when buying it.
```

<details class="more"><summary>More detail: the shopping list, with the numbers that matter</summary>

| Part | Example | What its datasheet or maker says |
|---|---|---|
| Two geared DC motors and wheels | "TT" gearbox motor, 1:48 gears | 3 to 6 V. Adafruit measured 160 mA running freely and 1.5 A stalled (held still) at 6 V |
| Motor driver | TB6612FNG on a breakout board | Two H-bridges. Motor supply VM 4.5 to 13.5 V; up to 1.0 A per motor in normal use (1.2 A absolute maximum, 3.2 A for a single 10 ms pulse); logic supply VCC 2.7 to 5.5 V; PWM up to 100 kHz |
| or | DRV8833 | Motor supply 2.7 to 10.8 V; 1.5 A RMS per H-bridge in its larger packages, 0.5 A in the smallest (check which one your board uses) |
| Board | Arduino Uno | 5 V logic, analog inputs A0 to A5, PWM on pins 3, 5, 6, 9, 10, 11 |
| Sensors | Five TCRT5000 modules, or a Pololu QTR analog sensor array | Infrared LED (950 nm) and phototransistor in one package |
| Motor battery | 4 × AA holder | 6 V with alkaline cells (1.5 V each), 4.8 V with NiMH rechargeables (1.2 V each) |
| Arduino power | USB power bank | Keeps the Arduino off the motor supply |
| Chassis | Two-wheel-drive kit | Usually includes the motors, wheels and caster |

An **H-bridge** is four switches around a motor, closed in pairs so current flows through it one way or the other. A stalled TT motor at 6 V (1.5 A) draws more than the TB6612FNG's 1.0 A rating, so do not hold the wheels still at full power; the chip has a thermal shutdown, but do not rely on it. With NiMH cells (4.8 V) the TB6612FNG's datasheet allows only 0.4 A per motor; Adafruit recommends the DRV8833 for TT motors because it works well down to 3 V.

</details>

## How a sensor sees a black line

Each sensor shines an **infrared** LED (light just beyond red, invisible to you) at the floor, and a **phototransistor** beside it passes more current the more light comes back. White paper reflects far more than black tape. Every sensor reads differently, so you **calibrate**: sweep across the line, record each sensor's lowest and highest reading, and rescale them to 0 (floor) to 1000 (line).

```figure
id: reflectance-sensor-sweep
kind: interactive
what: Side view of one sensor (an infrared LED and a phototransistor) above white paper with a 19 mm strip of black tape. The learner drags the sensor across the tape; the reflected beam fades over black. Beside it, the sensor's circuit (5 V, resistor, output to A0, phototransistor to ground) shows the output voltage, a bar shows analogRead from 0 to 1023 with markers for the lowest and highest values seen, and a second bar shows the calibrated value from 0 (floor) to 1000 (line). A switch picks a second sensor with different raw numbers.
teaches: Black reflects less infrared, so in this circuit analogRead rises over the line; calibration maps each sensor's own range onto the same 0 to 1000 scale.
```

<details class="more"><summary>More detail: the circuit, the distance, and which way your module reads</summary>

**The part.** Vishay's TCRT5000 puts a 950 nm infrared emitter and a phototransistor side by side in a package that blocks visible light. It works best 2.5 mm from the surface, and gives at least 20 % of its best signal from 0.2 to 15 mm. Mount the bar a few millimetres above the floor.

**The circuit.** With a resistor from 5 V to the phototransistor's collector, the output is 5 V minus the resistor's voltage drop (current × resistance). More reflected light means more current, a bigger drop and a lower output. Over white the output is low; over black it is high. `analogRead` reports 0 to 1023 for 0 to 5 V, about 4.9 mV per count.

**Check yours.** Some modules are wired the other way round, and many also have a comparator that gives a digital on or off output. Print the raw readings over the floor and over the line. If black reads lower, swap the ends in the sketch's `map()` call: `map(raw, hi[i], lo[i], 0, 1000)`.

**Calibration.** Pololu's QTRSensors library does the same: call `calibrate()` repeatedly for about 5 seconds while you slide the sensors across the line, then read values from 0 (lightest seen) to 1000 (darkest seen). If a sensor's lowest and highest readings come out equal, it never saw the line: sweep again.

</details>

## Steer by making one wheel slower

The car has no steering wheel. Both wheels at the same speed drive it straight; slow one down and it curves toward the slower side. Opposite speeds spin it on the spot. This is **differential drive**.

```figure
id: differential-drive-arc
kind: interactive
what: The car from above at the bottom of a grid marked in quarter metres, with a speed arrow beside each wheel (an analogWrite value from −255 to 255). Dragging an arrow's tip changes that wheel's speed. A blue path shows where the car goes in the next 1.5 s, a faded car marks where it ends up, and an orange dot marks the point it turns about. Read-outs give forward speed, turn rate and radius; buttons set straight, one wheel stopped and spin.
teaches: Equal wheel speeds go straight, a slower wheel makes the car curve toward it, a bigger difference gives a tighter turn, and opposite speeds spin it in place.
```

<details class="more"><summary>More detail: the equations, and a worked turn</summary>

With wheel speeds v<sub>L</sub> and v<sub>R</sub> (along the ground) and the wheels a distance l apart, the car moves forward at v = (v<sub>R</sub> + v<sub>L</sub>) ÷ 2 and turns at ω = (v<sub>R</sub> − v<sub>L</sub>) ÷ l radians per second (positive = to the left). It turns about a point on the axle line, a distance R = (l ÷ 2) × (v<sub>L</sub> + v<sub>R</sub>) ÷ (v<sub>R</sub> − v<sub>L</sub>) from the middle.

Example: l = 0.13 m, v<sub>L</sub> = 0.2 m/s, v<sub>R</sub> = 0.3 m/s. Then v = 0.25 m/s, ω = 0.1 ÷ 0.13 = 0.77 rad/s (44 degrees per second, to the left), and R = 0.065 × 0.5 ÷ 0.1 = 0.325 m. With one wheel stopped, R = l ÷ 2: the car pivots about that wheel.

The Columbia notes warn that this drive is very sensitive to small speed differences between the wheels, and two motors given the same PWM value never turn at exactly the same speed. That is one more reason to steer from the sensors rather than trust fixed speeds.

</details>

## Five readings become one error

Multiply each calibrated reading by its sensor's number × 1000, add them up, and divide by the sum of the readings. This **weighted average** says where the line is: 0 under the left sensor, 4000 under the right one. Subtract the middle, 2000, to get the **error**.

```figure
id: line-position-error
kind: interactive
what: The sensor bar from above over the black line, sensors numbered 0 (left) to 4 (right). The learner drags the line sideways. A bar under each sensor shows its calibrated reading (0 to 1000) and its weight (×0 to ×4000). Below, the weighted average is written out with the live numbers, marked on a 0 to 4000 scale drawn to line up with the sensors, with an arrow from the centre (2000) for the error. At the bottom, turn = 0.05 × error sets the left and right wheel speeds around a base of 120.
teaches: The weighted average turns five readings into one smooth position, error = position − 2000, and its sign says which wheel to speed up.
```

<details class="more"><summary>More detail: a worked example, noise and a lost line</summary>

Readings 0, 0, 500, 1000, 0 give (2000 × 500 + 3000 × 1000) ÷ (500 + 1000) = 4,000,000 ÷ 1500 = 2667. The error is +667: the line is two-thirds of the way from sensor 2 to sensor 3, to the right of the middle.

Pololu's library computes exactly this, `(0 × v0 + 1000 × v1 + 2000 × v2 + …) ÷ (v0 + v1 + v2 + …)`, ignores readings of 50 or less as noise, and when no sensor sees the line it keeps reporting the side where it last saw it. The sketch in the next lesson does the same by keeping the last error.

Pololu notes that the position only moves steadily one way as the line moves (it is monotonic) if the sensors are not too far apart compared with the line. In the drawing they are 15 mm apart on a 19 mm line, so between two sensors both still see part of it.

</details>

## Bang-bang wobbles; proportional steers smoothly

**Bang-bang** control turns hard whenever the line is off centre, so it always overshoots and zig-zags. **Proportional** control turns by an amount that grows with the error: turn = Kp × error, then left = base + turn and right = base − turn. **Kp** is the gain you tune.

```figure
id: bang-bang-vs-proportional
kind: interactive
what: Two strips, each a straight black line with the simulated 4 s path of a car's sensor bar. Top, bang-bang (stop the wheel on the line's side whenever the line is off centre) zig-zags across the line for the whole run. Bottom, proportional control (turn = Kp × error) settles onto it. The learner drags either car up or down to set its starting offset, and drags a Kp dot along a scale from 0.005 to 0.5: below about 0.015 the car drifts back slowly in wide swings, above about 0.15 it wobbles like bang-bang. Read-outs give the swing in the last 2 s and the number of crossings.
teaches: All-or-nothing steering overshoots and keeps wobbling; steering in proportion to the error settles, and a Kp that is too big brings the wobble back.
```

```cpp
// The steering loop. Pins, setMotor() and setup() with calibration are in the full sketch below.
const int BASE = 120;      // straight-ahead speed, analogWrite 0 to 255
const float KP = 0.05;     // how hard to turn per unit of error
long error = 0;            // kept when no sensor sees the line

void loop() {
  long sum = 0, weighted = 0;
  for (int i = 0; i < 5; i++) {
    long v = map(analogRead(SENSOR[i]), lo[i], hi[i], 0, 1000);
    v = constrain(v, 0, 1000);              // 0 = floor, 1000 = line
    if (v > 50) {                           // ignore small readings (noise)
      weighted += v * i * 1000;
      sum += v;
    }
  }
  if (sum > 0) error = weighted / sum - 2000;  // + means the line is to the right
  int turn = KP * error;
  setMotor(PWMA, AIN1, AIN2, BASE + turn);     // left wheel
  setMotor(PWMB, BIN1, BIN2, BASE - turn);     // right wheel
}
```

<details class="more"><summary>More detail: the full sketch, tuning, and the next terms</summary>

```cpp
// Line follower: Arduino Uno, TB6612FNG breakout, five analog sensors on A0 (left) to A4 (right).
const byte PWMA = 5, AIN1 = 7, AIN2 = 8;      // left motor
const byte PWMB = 6, BIN1 = 9, BIN2 = 10;     // right motor
const byte STBY = 4;                          // HIGH = driver on
const byte SENSOR[5] = {A0, A1, A2, A3, A4};
int lo[5], hi[5];                             // lowest and highest reading of each sensor
const int BASE = 120;
const float KP = 0.05;
long error = 0;

void setMotor(byte pwm, byte in1, byte in2, int speed) {
  speed = constrain(speed, 0, 255);
  digitalWrite(in1, HIGH);                    // IN1 HIGH, IN2 LOW: forward
  digitalWrite(in2, LOW);                     // (swap the motor's wires if it runs backwards)
  analogWrite(pwm, speed);
}

void setup() {
  const byte outputs[] = {PWMA, AIN1, AIN2, PWMB, BIN1, BIN2, STBY};
  for (byte p : outputs) pinMode(p, OUTPUT);
  digitalWrite(STBY, HIGH);
  for (int i = 0; i < 5; i++) { lo[i] = 1023; hi[i] = 0; }
  unsigned long start = millis();
  while (millis() - start < 5000) {           // 5 s: slide the car across the line by hand
    for (int i = 0; i < 5; i++) {
      int r = analogRead(SENSOR[i]);
      if (r < lo[i]) lo[i] = r;
      if (r > hi[i]) hi[i] = r;
    }
  }
}

void loop() {
  long sum = 0, weighted = 0;
  for (int i = 0; i < 5; i++) {
    long v = map(analogRead(SENSOR[i]), lo[i], hi[i], 0, 1000);
    v = constrain(v, 0, 1000);
    if (v > 50) {
      weighted += v * i * 1000;
      sum += v;
    }
  }
  if (sum > 0) error = weighted / sum - 2000;
  int turn = KP * error;
  setMotor(PWMA, AIN1, AIN2, BASE + turn);
  setMotor(PWMB, BIN1, BIN2, BASE - turn);
}
```

**Why these numbers.** The error runs from −2000 to +2000, so Kp = 0.05 gives a turn of at most ±100 around a base of 120: the outer wheel never exceeds 220 and the inner never goes below 20. They are starting values, not tuned ones. Five `analogRead` calls take about half a millisecond (about 100 µs each on an Uno), so the loop runs well over a thousand times a second.

**Tuning.** Start slow (BASE around 80 to 100). If the car leaves the line on bends, raise Kp; if it wobbles on straights, lower it. Raise BASE only once it follows cleanly.

**The next terms.** Pololu's notes add a derivative term, Kd × (error − last error), which reacts to how fast the error is changing and damps the wobble, and say the integral term is usually not needed for line following. The chapter on control loops explains both.

</details>

## Wire it, then wake it up one part at a time

Run the motors from their own batteries and the Arduino from USB, and join every **ground**: the driver judges HIGH and LOW against its own ground, so the two must be shared. Then bring the car up in order: power, each motor, the sensors, and only then the loop.

```figure
id: line-follower-wiring
kind: interactive
what: A block diagram of the wiring. A USB supply feeds the Arduino Uno; a 4 × AA pack feeds VM on the TB6612FNG. Pins D4, D5, D7, D8, D6, D9 and D10 run straight across to STBY, PWMA, AIN1, AIN2, PWMB, BIN1 and BIN2. Outputs A and B go to the left and right motors. A 5 V rail from the Arduino feeds the driver's VCC and the sensor bar; one shared ground rail joins the battery's minus, the driver, the Arduino and the sensors; a bus carries the five sensor outputs to A0 to A4. Every wire is a button with a description, and five bring-up steps light up the wires to connect and test at each stage.
teaches: Two supplies with one shared ground, which pin goes where, and an order of testing that leaves only one new suspect at each step.
```

<details class="more"><summary>More detail: the pin table and the bring-up checks</summary>

| Arduino | Driver (TB6612FNG breakout) | Job |
|---|---|---|
| D4 | STBY | HIGH turns the driver on |
| D5 (PWM) | PWMA | Left motor speed |
| D7, D8 | AIN1, AIN2 | Left motor direction |
| D6 (PWM) | PWMB | Right motor speed |
| D9, D10 | BIN1, BIN2 | Right motor direction |
| 5V | VCC, sensors' supply | Logic power |
| GND | GND, battery minus, sensors' ground | The shared ground |
| A0 to A4 | (sensor outputs, left to right) | Readings |

The battery's plus goes to VM, and the driver's A and B outputs go to the motors. In the TB6612FNG's truth table, IN1 HIGH and IN2 LOW drive one way, LOW and HIGH the other, both LOW lets the motor coast and both HIGH brakes it; the PWM input sets the speed. Check STBY on your board: SparkFun's breakout pulls it down (so it must be driven HIGH), Adafruit's pulls it up.

**Why separate supplies.** Adafruit warns that the motor supply gets electrically noisy, which can upset analog readings. USB for the Arduino and AA cells for the motors keep the two apart; only the ground is shared.

**Bring-up checks.** (1) Wheels off the table; measure about 6 V on VM and 5 V on VCC. (2) Left motor alone with a test sketch, `analogWrite(5, 100)`: it should turn forward. (3) The same for the right motor on pin 6. (4) Print the five readings to the Serial Monitor and slide the bar across the line. (5) Calibrate, put the car on the line with a low BASE, and only then speed up.

</details>

## Common mistakes

- **No shared ground.** Join the battery's minus, the driver's GND and the Arduino's GND.
- **Motors on the Arduino's 5 V pin.** Give them their own batteries; their current and noise upset the board.
- **Skipping calibration.** Raw readings differ between sensors and change with room light.
- **A wrong sign.** If the car turns away from the line, swap + and − in the turn, not the sensors' order.
- **Kp too big.** The car wobbles like bang-bang. Halve it.
- **Testing everything at once.** Bring the car up one part at a time.

## Check yourself

<details><summary>1. The five calibrated readings are 0, 0, 0, 1000, 1000. What is the line position, what is the error, and where is the line?</summary>

Position = (3000 × 1000 + 4000 × 1000) ÷ (1000 + 1000) = 7,000,000 ÷ 2000 = 3500. Error = 3500 − 2000 = +1500. The line is to the right, halfway between sensors 3 and 4.
</details>

<details><summary>2. With base 120 and Kp 0.05, the error is −800. What speeds do the two wheels get, and which way does the car turn? Is that the right way?</summary>

Turn = 0.05 × −800 = −40. Left = 120 − 40 = 80, right = 120 + 40 = 160. The left wheel is slower, so the car curves to the left. A negative error means the line is to the left, so the car turns toward it: correct.
</details>

<details><summary>3. You run both motors at analogWrite 150 and the car slowly curves to the right. Which wheel is turning slower? Why does the line follower still work?</summary>

The car curves toward the slower wheel, so the right wheel is slower. Two motors never match exactly. The steering loop does not rely on them matching: as soon as the car drifts, the error grows and the loop speeds up or slows down a wheel to correct it.
</details>

<details><summary>4. Why does bang-bang control keep zig-zagging, even on a straight line?</summary>

It turns just as hard for a tiny error as for a big one. By the time the car is back over the line it is still turning hard, so it overshoots to the other side, then turns hard back. Proportional control turns gently when the error is small, so it can settle.
</details>

<details><summary>5. Your car runs well on a laptop's USB cable, but on the table the Arduino keeps restarting whenever the motors start. Everything runs from one battery. What is the likely cause and the fix?</summary>

The motors' starting current and electrical noise can pull the shared supply down far enough to reset the Arduino. Give the motors their own battery pack (to VM) and power the Arduino from its own supply, such as a USB power bank, joining only the grounds.
</details>

<details><summary>Challenge (uses More detail): 6. Wheels 0.13 m apart, left wheel 0.1 m/s, right wheel 0.3 m/s. Find the forward speed, the turn rate and the turning radius.</summary>

v = (0.3 + 0.1) ÷ 2 = 0.2 m/s. ω = (0.3 − 0.1) ÷ 0.13 = 1.54 rad/s, to the left (about 88 degrees per second). R = 0.065 × (0.1 + 0.3) ÷ (0.3 − 0.1) = 0.13 m. Check: v ÷ ω = 0.2 ÷ 1.54 = 0.13 m.
</details>

## Go deeper

**Build it.** Buy a two-wheel-drive chassis kit with TT motors, a TB6612FNG or DRV8833 breakout, five TCRT5000 modules (or a Pololu QTR analog array), a 4 × AA holder and a USB power bank. Make a track with black electrical tape on white card or a pale floor, with gentle curves first.

**Try the code first.** In [Wokwi](https://wokwi.com), a free online simulator, wire an Uno to five potentiometers in place of the sensors and two LEDs on pins 5 and 6 in place of the motors, then turn the knobs and watch the speeds.

**Next:** Control loops: how PID keeps things steady. PID stands for proportional, integral, derivative; the chapter adds the terms that stop the wobble at higher speed.
