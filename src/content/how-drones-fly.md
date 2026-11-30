---
title: "How a drone flies: sensors, PID and motor control"
summary: The parts of a quadcopter, why two props spin each way, how four stick commands become four motor speeds, how a gyro and an accelerometer are blended into a tilt angle, and the two PID loops that keep it level.
level: intermediate
minutes: 20
format: lessons
prerequisites: [microcontrollers-arduino, serial-buses-uart-i2c-spi, power-for-projects, motors-and-drivers, pid-control-loops]
needs:
  - PWM, a pulse whose width carries a value | microcontrollers-arduino
  - reading a sensor chip over SPI or I²C | serial-buses-uart-i2c-spi
  - LiPo cells and safe charging | power-for-projects
  - brushless motors and their speed controllers | motors-and-drivers
  - a PID loop with its P, I and D terms | pid-control-loops
reviewed: 2026-11-30
sources:
  - Betaflight firmware, mixer_init.c (the mixerQuadX table) | https://github.com/betaflight/betaflight/blob/master/src/main/flight/mixer_init.c
  - Betaflight firmware, mixer.c (yaw sign for props in) | https://github.com/betaflight/betaflight/blob/master/src/main/flight/mixer.c
  - Betaflight firmware, rc.c (yaw stick sign) | https://github.com/betaflight/betaflight/blob/master/src/main/fc/rc.c
  - Betaflight docs, Running with reversed motors (motor order, props in) | https://betaflight.com/docs/wiki/guides/current/Reversed-motor-direction
  - Betaflight docs, Motors tab (remove props before testing) | https://betaflight.com/docs/wiki/app/motors-tab
  - Betaflight docs, Configuration tab (gyro and PID loop frequency) | https://betaflight.com/docs/wiki/app/configuration-tab
  - Betaflight docs, Modes (Rate and Angle modes) | https://betaflight.com/docs/wiki/guides/current/Modes
  - ArduPilot dev docs, Copter attitude control | https://ardupilot.org/dev/docs/apmcopter-programming-attitude-control-2.html
  - ArduPilot Copter docs, Aggressive rate loop tuning (loop rates) | https://ardupilot.org/copter/docs/high-loop-rate-tuning.html
  - ArduPilot Copter docs, Connect ESCs and motors | https://ardupilot.org/copter/docs/connect-escs-and-motors.html
  - ArduPilot Copter docs, PWM, OneShot and OneShot125 ESCs | https://ardupilot.org/copter/docs/common-brushless-escs.html
  - ArduPilot Copter docs, DShot ESCs | https://ardupilot.org/copter/docs/common-dshot-escs.html
  - PX4 docs, Controller diagrams (multicopter cascade) | https://docs.px4.io/main/en/flight_stack/controller_diagrams.html
  - The Balance Filter (Shane Colton, MIT, 2007) | https://scolton-www.s3.amazonaws.com/docs/filter.pdf
  - MIT 16.485 Visual Navigation, Lecture 6 Quadrotor dynamics (Carlone, 2023) | https://vnav.mit.edu/material/06-Control1-notes.pdf
  - Gens Ace / Tattu lithium polymer battery operating instructions | https://www.genstattu.com/content/instock/Lipo-Manual.pdf
  - Bosch Sensortec BMI270 IMU product page | https://www.bosch-sensortec.com/products/motion-sensors/imus/bmi270/
  - Wokwi docs, MPU6050 simulated sensor | https://docs.wokwi.com/parts/wokwi-mpu6050
  - Quadcopter (flight dynamics) | https://en.wikipedia.org/wiki/Quadcopter
---

## Why this matters

A quadcopter cannot stay level by itself for even a second. A small computer measures its tilt and corrects four motors hundreds or thousands of times a second. Everything so far meets here: a sensor on SPI, pulses to motor controllers, a LiPo battery and a PID loop.

## What you will be able to do

- Trace a stick movement from the radio to the motors.
- Say which motors speed up for a roll, pitch or yaw.
- Explain how a drone measures its tilt, and why it runs two loops.

## A quadcopter is six kinds of part

The **flight controller** is a microcontroller board with an **IMU** (inertial measurement unit: a gyroscope and an accelerometer in one chip). It reads the radio receiver and sends a speed to four **ESCs** (electronic speed controllers). Each ESC drives one **brushless motor** from the **LiPo** (lithium polymer) battery.

```figure
id: drone-parts-map
kind: interactive
what: A top view of a quad-X drone, nose at the top, with the frame, four props, four brushless motors, four ESCs on the arms, the flight controller with its IMU in the middle, the LiPo pack and the radio receiver. Thick red lines show battery power to the ESCs and a thin line to the flight controller; blue arrows show commands from the receiver to the flight controller and on to each ESC. Clicking a part highlights it and a panel says what it does and what it connects to.
teaches: What each part of a quadcopter does, and the path a command takes from the radio to the motors.
```

<details class="more"><summary>More detail: how the flight controller talks to the ESCs</summary>

An ESC turns a speed command into the three switched currents a brushless motor needs. Swapping any two of the three motor wires reverses the motor (ArduPilot docs).

- **PWM ESCs** read a repeating pulse "of width typically between 1000uS and 2000uS for zero to full power", sent 50 to 490 times a second (ArduPilot docs).
- **DShot** is a digital protocol: the speed is sent as a number, at 150, 300, 600 or 1200 kbaud (DShot150 to DShot1200). ArduPilot recommends DShot600 for most vehicles.

The IMU sits on the SPI or I²C bus. Betaflight names two common chips, the MPU6000 and the BMI270; Bosch lists the BMI270's gyroscope output rate as 25 Hz to 6.4 kHz.

</details>

## Two props spin each way

A spinning prop drags on the air, so its motor twists the frame the opposite way. Two props spin each way, on the diagonals, so the twists cancel. Speed up one diagonal pair and the frame turns: that turn is **yaw**.

```figure
id: drone-torque-balance
kind: interactive
what: A top view of the quad with a coloured arrow on each prop showing its spin and a black arrow at each motor showing the opposite twist it puts on the frame. A speed bar beside each motor is dragged up and down, and clicking a motor reverses its prop. A meter below shows the total twist on the frame and a red arrow in the middle shows which way the frame turns. Buttons set two each way, all clockwise, or the anticlockwise pair faster.
teaches: Reaction twists cancel when two props spin each way at the same speed; making one diagonal pair faster turns the drone without changing the total lift much.
```

<details class="more"><summary>More detail: why the square of the speed matters</summary>

A prop's thrust and its drag torque both grow roughly with the square of its speed (MIT 16.485 notes, a first approximation). Clockwise props are sometimes called pushers and anticlockwise ones pullers; the thicker edge of a blade leads (ArduPilot docs).

Worked example: four props at speed 10, two each way, each twisting the frame by 10² = 100 units. The twists cancel: 100 + 100 − 100 − 100 = 0. Speed the anticlockwise pair up to 11: they twist the frame clockwise by 2 × 121 = 242 against 200 the other way, a net 42 units clockwise. The nose turns right.

</details>

## Four commands, four motors: the mixer

Your sticks give four commands: **throttle** (climb), **roll** (tilt sideways), **pitch** (tilt the nose down or up) and **yaw** (turn). The **mixer** adds them into four motor speeds. To roll right, the left motors speed up and the right ones slow down.

```figure
id: drone-motor-mixer
kind: interactive
what: A top view of the quad with Betaflight's motor numbers (1 rear right, 2 front right, 3 rear left, 4 front left) and spin directions, and a bar at each motor showing its command from 0 to 100 %. Two transmitter sticks are drawn below: the left stick is dragged up and down for throttle and sideways for yaw, the right stick sideways for roll and up and down for pitch. Arrows on the drone and a sentence show the tilt or turn that results, and a bar turns red when its motor hits 0 or 100 %.
teaches: Every command is a plus or minus on each motor: roll uses left against right, pitch front against back, yaw one diagonal against the other.
```

<details class="more"><summary>More detail: the quad-X mixer table</summary>

Each motor's command = throttle + its row's signs × roll, pitch and yaw. Motor numbers and spin directions are Betaflight's defaults ("props in": the front props spin in towards the camera).

| Motor | Position | Spins (from above) | Throttle | Roll right | Nose down | Nose right |
|---|---|---|---|---|---|---|
| 1 | rear right | clockwise | + | − | + | − |
| 2 | front right | anticlockwise | + | − | − | + |
| 3 | rear left | anticlockwise | + | + | + | + |
| 4 | front left | clockwise | + | + | − | − |

Worked example: throttle 50 %, roll right 10 % gives motors 1 and 2 at 40 % and motors 3 and 4 at 60 %. Every column except throttle has two pluses and two minuses, so roll, pitch and yaw do not change the total.

These are the signs in Betaflight's `mixerQuadX` table. Betaflight counts yaw the other way round and flips its sign twice in code (in mixer.c and rc.c), so a right yaw stick moves the motors exactly as the last column says. If a motor goes past 0 or 100 %, the mix can no longer be done exactly; the drawing simply clips it.

</details>

## The gyro drifts, the accelerometer shakes

The **gyroscope** measures how fast the drone rotates. Adding that up gives the angle, but any tiny error keeps growing: **drift**. The **accelerometer** feels which way gravity pulls, but vibration and every push make it noisy. A **complementary filter** blends them: angle = α × (angle + rate × dt) + (1 − α) × accel angle.

```figure
id: drone-attitude-filter
kind: interactive
what: A plot of tilt angle against time over 6 seconds while the drone tilts to 20° and back. Four lines share the axes, the true angle, the gyro-only angle drifting away at 2° per second, the noisy accelerometer angle, and the blended angle. A draggable dot on an α scale beside the plot sets α from 0 to 0.999; read-outs give the filter's time constant and how far the blend is from the truth.
teaches: The gyro is right over short times and the accelerometer over long ones; a value of α near 0.98 takes the best of each.
```

<details class="more"><summary>More detail: choosing α, and the code</summary>

Here dt is the time between loop runs in seconds, and α sets the split. Colton's note gives the filter's **time constant**, the boundary between trusting the gyro and trusting the accelerometer: τ = α × dt ÷ (1 − α). With α = 0.98 at 100 Hz (dt = 0.01 s), τ = 0.98 × 0.01 ÷ 0.02 = 0.49 s. If the loop slows down, τ grows unless α is recalculated.

A constant gyro error does not drift away any more; it leaves a fixed offset of error × τ. Colton's example: 5 °/s with τ = 0.75 s gives 3.75°.

The accelerometer's tilt is `atan2(ay, az)`. One loop step:

```cpp
const float ALPHA = 0.98;  // trust in the gyro each step
const float DT = 0.01;     // loop period in seconds (100 Hz)
float angle = 0;           // degrees

// rate in degrees per second; ay, az in g
void updateAngle(float rate, float ay, float az) {
  float accAngle = atan2(ay, az) * 180.0 / PI;
  angle = ALPHA * (angle + rate * DT) + (1 - ALPHA) * accAngle;
}
```

Real flight software uses more elaborate filters, but the idea is the same: trust the gyro for quick changes and gravity for the long-term average.

</details>

## Two loops, one inside the other

The outer **angle loop** turns "tilt to 20°" into "rotate at this rate". The inner **rate loop**, a PID loop, compares that rate with the gyro and sets the motors. Both repeat at a fixed, fast rate: ArduPilot's 400 times a second, Betaflight's thousands.

```figure
id: drone-cascade-loop
kind: interactive
what: A block diagram, stick to angle loop (P) to rate loop (PID) to mixer and motors to the drone, with the gyro feeding the rate loop and the filtered angle feeding the angle loop. Clicking a block highlights it and its signals, and explains it. Below, a plot shows one roll axis after the stick asks for a tilt, the angle and its setpoint, or the rotation rate and the rate the angle loop asks for. The setpoint is dragged up and down on the plot, and a clock chip on the diagram switches the loop rate between 50, 100, 400 and 1000 Hz.
teaches: The outer loop asks for a rotation rate, the inner loop delivers it; the same gains that are smooth at 400 Hz ring at 100 Hz and flip the drone at 50 Hz.
```

<details class="more"><summary>More detail: what PX4, ArduPilot and Betaflight do</summary>

- **ArduPilot:** "A P controller converts the angle error … into a desired rotation rate", followed by a PID controller on the rate error. The rate PIDs normally update at the main loop rate, which is 400 Hz on a Pixhawk (2.5 ms per update); version 4.7 can run them closer to the gyro rate, up to 4 kHz.
- **PX4:** the attitude loop is a P controller and the rate loop a PID controller, inside further loops for velocity and position.
- **Betaflight:** the PID loop usually runs at the gyro's rate, 8 kHz for the MPU6000 or 3.2 kHz for the BMI270, or half that on a slower processor (4 kHz on an F411). In Rate (Acro) mode, the default, the sticks set the rotation rate directly and only the inner loop runs. Angle mode adds the outer loop, so centred sticks level the drone.

The plot's gains are invented for one simplified axis. Real gains are tuned for the loop rate they run at.

</details>

## Props off on the bench, and look after the LiPo

Take the props off before you plug in a battery to test motors; Betaflight's guide repeats this "for a good reason". Charge a LiPo only on a LiPo charger, never unattended, and retire a pack that swells. Check your country's drone rules before flying outdoors.

```figure
id: drone-bench-safety
kind: interactive
what: A drone on a workbench with its four props fitted. Clicking a prop removes it; the Test motors button stays locked until all four are off. Beside it, a LiPo cell voltage scale from 2.8 V to 4.3 V with zones from the Gens Ace / Tattu manual, never above 4.2 V, long-term storage 3.6 to 3.9 V, recommended cut-off 3.5 V for drone packs, never below 3.0 V under load; a draggable marker sets the cell voltage and a read-out gives the voltage of a four-cell pack.
teaches: Motor tests happen with props off, and a LiPo cell has a safe window: charge to no more than 4.2 V, land before 3.5 V, store at 3.6 to 3.9 V.
```

<details class="more"><summary>More detail: the LiPo rules from the manufacturer's manual</summary>

From the Gens Ace / Tattu operating instructions:

- Never charge above 4.2 V per cell, and use only a charger made for lithium polymer, set to the pack's cell count.
- Charge at no more than 1C (a current in amps equal to the capacity in amp hours) unless the maker says otherwise, in an open area away from anything flammable, never inside the model and never unattended. A LiPo sack is suggested.
- Never discharge below 3.0 V per cell under load; Tattu recommends 3.5 V per cell as the cut-off for drone packs.
- Store long-term at 3.6 to 3.9 V per cell, disconnected, in a non-conductive, fireproof container.
- If a pack gets hot, swells or is damaged: stop, disconnect it, and leave it in a fireproof container in a safe open area. After an hour, if it is stable, take it out of service.

Drone rules differ between countries: where you may fly, how high, and whether you or the drone must be registered. Look up your national aviation authority before you fly outdoors.

</details>

## Common mistakes

- **Testing motors with props on.** The drone can leap off the bench.
- **A motor spinning the wrong way, or on the wrong output.** The mixer pushes the wrong corner and the drone flips at take-off. Check each motor, props off.
- **Trusting one sensor.** The accelerometer reads every push as tilt; the gyro drifts.
- **A slow or uneven loop.** The filter and the PID both assume a fixed dt.

## Check yourself

<details><summary>1. A builder fits four props that all spin clockwise. What happens when the drone throttles up?</summary>

All four props twist the frame the same way, anticlockwise, and nothing cancels the twist. The drone spins on the spot and the flight controller cannot stop it. Two props must spin each way.
</details>

<details><summary>2. You push the roll stick to the right. Which motors speed up, and which slow down?</summary>

The left motors (front left and rear left) speed up and the right motors slow down. The extra lift on the left side tips the drone to the right.
</details>

<details><summary>3. To turn the nose right, which pair of motors speeds up, and why does the drone not climb?</summary>

The anticlockwise pair (front right and rear left in Betaflight's layout): their reaction twists the frame clockwise, so the nose turns right. The clockwise pair slows down by the same amount, so the total lift stays about the same.
</details>

<details><summary>4. A gyro reads 2 °/s too high while the drone sits still. If you only add up the gyro, how wrong is the angle after one minute? What fixes it?</summary>

2 °/s × 60 s = 120°, and it keeps growing. Blending in the accelerometer (the complementary filter) pulls the angle back towards gravity's direction, so the error stays small instead of growing.
</details>

<details><summary>5. Which loop reads the gyro directly, and why must it run fast?</summary>

The inner rate loop. It compares the measured rotation rate with the rate the angle loop asks for and sets the motors. The drone can start to tip within milliseconds, so the rate loop must correct many times a second; in the drawing, the same gains that work at 400 Hz flip the drone at 50 Hz.
</details>

<details><summary>Challenge (uses More detail): 6. Your filter uses α = 0.98 at 100 Hz. What is its time constant, and what fixed offset does a 2 °/s gyro error leave?</summary>

τ = 0.98 × 0.01 ÷ (1 − 0.98) = 0.49 s. The offset is error × τ = 2 × 0.49 ≈ 0.98°, a steady error rather than a growing one.
</details>

<details><summary>Challenge (uses More detail): 7. After a flight, a four-cell (4S) pack reads 13.6 V. Is that a problem?</summary>

13.6 ÷ 4 = 3.4 V per cell. That is below Tattu's recommended 3.5 V cut-off for drone packs, so land earlier next time. It is still above the 3.0 V absolute floor; check that the cells are balanced and the pack has not swollen before charging it on a LiPo charger set to 4 cells.
</details>

## Go deeper

**Try it free:** in the Wokwi simulator, wire an MPU6050 (a gyroscope and accelerometer chip, I²C address 0x68) to an ESP32, read it and run the complementary filter from the fold.

**Build one:** a small quad with a Betaflight flight controller. Do every motor test in Betaflight Configurator's Motors tab, props off.

**Read:** Shane Colton's *The Balance Filter* (in Sources).

**Next chapter:** running AI models on small devices.
