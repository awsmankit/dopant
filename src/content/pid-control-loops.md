---
title: "Control loops: how PID keeps things steady"
summary: How a control loop measures, compares and corrects, what the P, I and D terms each do and how each goes wrong, how to write the loop on an Arduino, and how to tune it by hand.
level: intermediate
minutes: 25
format: lessons
prerequisites: [microcontrollers-arduino, sensors-adc-dac, transistors-bjt-mosfet]
needs:
  - millis() for timing without delay() | microcontrollers-arduino
  - PWM and analogWrite | microcontrollers-arduino
  - analogRead and ADC steps | sensors-adc-dac
  - a MOSFET switching a load | transistors-bjt-mosfet
  - feedback, from the op-amp | op-amps-analog-basics
reviewed: 2026-11-30
sources:
  - Feedback Systems, chapter 10, PID control (Åström and Murray, v2.11b) | https://www.cds.caltech.edu/~murray/books/AM08/pdf/am08-pid_28Sep12.pdf
  - PID Without a PhD (Tim Wescott, Wescott Design Services, 2016 revision) | https://www.wescottdesign.com/articles/pid/pidWithoutAPhd.pdf
  - Arduino PID Library, PID_v1.cpp (Brett Beauregard) | https://raw.githubusercontent.com/br3ttb/Arduino-PID-Library/master/PID_v1.cpp
  - Arduino PID Library, repository | https://github.com/br3ttb/Arduino-PID-Library
  - PX4 user guide, multicopter PID tuning guide (manual) | https://docs.px4.io/main/en/config_mc/pid_tuning_guide_multicopter.html
  - MathWorks, PID Controller block (anti-windup by clamping) | https://www.mathworks.com/help/simulink/slref/pidcontroller.html
  - Arduino reference, millis() | https://docs.arduino.cc/language-reference/en/functions/time/millis/
  - Arduino reference, analogWrite() | https://docs.arduino.cc/language-reference/en/functions/analog-io/analogWrite/
  - Adafruit, TMP36 temperature sensor, using a temp sensor | https://learn.adafruit.com/tmp36-temperature-sensor/using-a-temp-sensor
---

## Why this matters

A heater that holds 50 °C, a motor that keeps its speed under load, a drone that stays level: each needs a loop that measures, compares and corrects many times a second. PID is the loop most people write first; in one survey of over 11,000 controllers in process plants, 97 % used it.

## What you will be able to do

- Say what the P, I and D terms each do, and what too much or too little looks like.
- Write a fixed-rate PID loop on an Arduino, with output limits and a windup clamp.
- Tune a loop by hand in a sensible order.

## Measure, compare, correct

An **open loop** sets a fixed drive and hopes. A **closed loop** measures the result, compares it with the **setpoint** (the value you want) and corrects. The difference it acts on is the **error**: error = setpoint − measurement.

```figure
id: pid-open-closed-loop
kind: interactive
what: A loop diagram (setpoint, compare, controller, heater block, sensor and a feedback wire with a clickable switch) above a plot of measured temperature and heater drive over 300 s. A fan starts cooling the block at 150 s; its strength is a blue arrow on the plot whose tip the learner drags. Open, the drive stays at 25 % and the temperature sags below the 50 °C setpoint; closed, the PID controller raises the drive and the temperature returns. The other mode is drawn as a faint dashed curve.
teaches: A fixed drive only works while nothing changes; feedback measures the error and corrects it.
```

<details class="more"><summary>More detail: the words, and the heater in every drawing</summary>

The thing being controlled is the **plant** (Wescott's paper says the word probably comes from "steam plant"). The **actuator** changes it (here a heater switched by PWM), the **sensor** measures it, and anything that pushes it off target, like the fan, is a **disturbance**. The op-amp chapter used the same idea: negative feedback.

Every drawing in this chapter uses one simulated heater block, the "first order plus dead time" model from Åström and Murray (equation 10.10). Its numbers are illustrative: each 1 % of drive holds the block 1 °C above a 25 °C room, it responds with a 40 s time constant, and its sensor sees changes 5 s late. Holding 50 °C needs a steady 25 % of drive.

</details>

## P: push in proportion to the error

The **P** (proportional) term multiplies the error by a **gain**, Kp. Too little is slow and stops well short. More gets closer, but a heater needs steady power, and P only pushes while there is error, so it always stops short. Too much overshoots and swings.

```figure
id: pid-p-only
kind: interactive
what: Measured temperature and heater drive over 300 s for P-only control, with the 50 °C setpoint dashed. The learner drags a vertical Kp bar (0 to 20). A red bracket marks the error left at the end, with the formula 25 ÷ (1 + Kp) beside it; at high Kp the curve overshoots, and from about 13 it keeps swinging.
teaches: P alone leaves a steady error on a plant that needs constant drive, and raising Kp to shrink it brings overshoot and oscillation.
```

<details class="more"><summary>More detail: where the left-over error comes from</summary>

At steady state the block's rise above the room is 1 °C per % of drive, and the drive is Kp × error. The rise plus the error must make up the 25 °C step, so error × (1 + Kp) = 25, and **error = 25 ÷ (1 + Kp)**. Kp = 2 leaves 8.3 °C; Kp = 6 leaves 3.6 °C. In general it is the step ÷ (1 + Kp × plant gain); Åström and Murray give the same result (1 ÷ (1 + kp P(0)) for a unit step).

The swinging comes from the delay: by the time the sensor reports the rise, the heater has already pushed for too long. Wescott notes that a temperature controller "cannot be brought to the desired set point" with P alone. A plant that needs no drive to stay put, such as a motor turning to an angle with no load on it, has no such error.

</details>

## I: add up the past error

The **I** (integral) term adds up the error over time and pushes in proportion to the total. While any error remains the total keeps growing, so it only settles when the error is zero. At that point the I term alone holds the 25 % the heater needs.

```figure
id: pid-integral-area
kind: interactive
what: Measured temperature over 300 s with Kp fixed at 6 and the area between the curve and the setpoint shaded as the error added up; a faint dashed P-only curve stops short for comparison. Below, the drive is shown as stacked bands, I (blue) and P (orange) on top of it. The learner drags a Ki bar (0 to 0.8); the I term's final value (25 %) is labelled.
teaches: The I term removes the steady error by building up exactly the drive P cannot supply; too much Ki overshoots.
```

<details class="more"><summary>More detail: units, and too much I</summary>

In code the I term is a running sum: each sample adds Ki × error × dt, where dt is the time between samples. Ki is in % of drive per °C per second. Too much Ki overshoots and gives slow swings (the PX4 tuning guide: "If the I gain is too high: you will see slow oscillations"). Wescott notes integral control "is almost always used in conjunction with proportional control", and that it averages its input, which tends to reduce noise.

</details>

## Windup: when the I term runs away

When the drive is stuck at a limit, the error stays large and the I sum keeps growing: **integral windup**. Later that huge sum holds the drive at full power far past the setpoint. The **clamp**: do not add to I while the output is pinned at a limit.

```figure
id: pid-windup
kind: interactive
what: Measured temperature and controller signals over 300 s when the heater's 12 V supply is switched on late. A shaded region marks the time with no power; the learner drags the orange 12 V on marker along the time axis (0 to 120 s). Below, the I term (blue), the applied drive (orange, 0–100 %) and what the controller asked for (red dashed). A three-way choice switches between no protection, limiting I to 0–100 % and the clamp; the peak temperature is labelled.
teaches: While the output is saturated the integral keeps growing and later causes a large overshoot; stopping the integration while saturated prevents it.
```

<details class="more"><summary>More detail: three ways to handle windup</summary>

Åström and Murray describe windup with a car's cruise control on a steep hill: the throttle saturates, the integral builds up, and the car overshoots the set speed afterwards.

- **No protection.** In the drawing, with 12 V on at 60 s, the I term reaches about 350 % and the block passes 85 °C.
- **Limit the I term to the output range** (0–100 %). Wescott's code does this, and the Arduino PID library clamps its internal sum to the output limits. Here it caps the damage at about 61 °C, however late the power comes.
- **Stop adding while the output is pinned and the error pushes further.** MathWorks calls this clamping, "sometimes referred to as conditional integration". Here it gives no overshoot. The sketch below uses it.

A third family, back-calculation, feeds the difference between the asked-for and applied output back into the integrator (Åström and Murray, figure 10.11).

</details>

## D: brake before you arrive

The **D** (derivative) term pushes against how fast the measurement is changing, so it brakes early and calms the overshoot. But it also reacts to noise: each 0.49 °C step of the ADC looks like a sudden jump. Filter the measurement, and keep Kd modest.

```figure
id: pid-derivative-noise
kind: interactive
what: Measured temperature (read through a 10-bit ADC, so it moves in 0.49 °C steps with a little noise) and heater drive over 300 s with Kp 8 and Ki 0.3. The learner drags a Kd bar (0 to 50) and clicks a filter switch drawn on the plot. Without D the curve overshoots by about 12 %; moderate D removes it; large D makes the drive trace a band of noise, and the filter calms it. Readouts give overshoot and the average drive jump per sample.
teaches: D damps overshoot but amplifies sensor noise; filtering the measurement keeps the damping and reduces the noise.
```

<details class="more"><summary>More detail: derivative on measurement, the ADC step, and the filter</summary>

The sketch uses −Kd × (change in temperature) ÷ dt instead of Kd × (change in error) ÷ dt. While the setpoint is constant the two are equal. When you change the setpoint, the error jumps in one sample: from 0 to 25 °C in 0.5 s would give Kd = 10 a kick of 10 × 25 ÷ 0.5 = 500 %. Wescott and the Arduino PID library both take the derivative of the measurement for this reason.

A TMP36 gives 10 mV per °C, and a 5 V Uno's ADC step is 5000 mV ÷ 1024 = 4.88 mV, so one count is 0.49 °C. With Kd = 20 and dt = 0.5 s, one count of change moves the drive by 20 × 0.49 ÷ 0.5 = 19.5 %.

The filter is a low-pass on the measurement used by D: each sample, filtered += dt ÷ (Tf + dt) × (temp − filtered), with Tf = 1 s here. This is the backward-difference form in Åström and Murray (equation 10.17), who suggest Tf = (Kd ÷ Kp) ÷ N with N from 2 to 20. Too much D also brings back fast oscillation, as Wescott warns.

</details>

## The loop in code

Run the loop at a fixed **sample time** dt (here 500 ms), timed with `millis()` so nothing blocks. Each pass computes u = Kp·e + Ki·Σe·dt + Kd·Δe/dt, limits it to 0–100 % and writes it as PWM.

```cpp
const int SENSOR = A0, HEATER = 9;        // TMP36 out, MOSFET gate
const unsigned long DT_MS = 500;          // sample time
const float dt = DT_MS / 1000.0;          // the same, in seconds
float setpoint = 50.0;                    // °C
float Kp = 6, Ki = 0.2, Kd = 10;
float iTerm = 0, lastTemp;
unsigned long lastTime;

float readTemp() {                        // TMP36: 500 mV at 0 °C, 10 mV per °C
  return (analogRead(SENSOR) * 5000.0 / 1024.0 - 500.0) / 10.0;
}
void setup() {
  Serial.begin(9600);
  lastTemp = readTemp();
  lastTime = millis();
}
void loop() {
  if (millis() - lastTime < DT_MS) return;  // not time yet
  lastTime += DT_MS;
  float temp = readTemp();
  float error = setpoint - temp;
  float dTerm = -Kd * (temp - lastTemp) / dt;   // derivative on measurement
  lastTemp = temp;
  float out = Kp * error + iTerm + dTerm;
  bool pinned = (out >= 100 && error > 0) || (out <= 0 && error < 0);
  if (!pinned) iTerm += Ki * error * dt;        // the clamp: no windup
  out = constrain(out, 0, 100);                 // % of full power
  analogWrite(HEATER, (int)(out * 255 / 100));
  Serial.println(temp);
}
```

```figure
id: pid-loop-code
kind: interactive
what: The first 60 s of the heater loop (Kp 6, Ki 0.2, Kd 10, ideal sensor) as measured temperature with a dot per sample and the drive below. The learner drags an orange cursor along the curve, or presses Previous and Next sample; a panel lists each line of the sketch next to its numbers at that sample (millis, temp, error, P, the I sum, D, out, whether the clamp skipped I, the limited output and the analogWrite value).
teaches: Every 500 ms the loop does the same short arithmetic, and each sample can be checked by hand.
```

<details class="more"><summary>More detail: wiring, timing and the ready-made library</summary>

**Wiring.** TMP36 on 5 V and GND, its output to A0 (Adafruit: power it from 2.7 to 5.5 V only). Check the pin order before wiring. Pin 9 drives the gate of a logic-level MOSFET that switches a power resistor heater from its own supply, as in the transistor chapter. The resistor gets hot: mount it on something that cannot burn or melt, choose its power rating above V² ÷ R, keep the setpoint low, and add a hard cut-off in code (heater off above a safe temperature) in case the sensor falls off.

**Timing.** `millis()` returns an `unsigned long`, so `millis() - lastTime` stays correct when the count wraps after about 50 days. Adding `DT_MS` to `lastTime`, instead of setting it to `millis()`, keeps the average rate exact; Wescott wants each sample within ±1 to ±5 % of its time. His rule of thumb: a sample time from 1/10 to 1/100 of the settling time. This loop settles in about 27 s, so 500 ms fits.

**The Arduino PID library** (Brett Beauregard, in the Library Manager) does the same job: a 100 ms default sample time, output limits of 0–255 by default, derivative on measurement, and its integral sum clamped to the output limits.

</details>

## Tuning by hand: P and D first, I last

Start with I and D at zero. Raise Kp until the curve overshoots a little, raise Kd until the overshoot calms, then raise Ki until the left-over error disappears quickly. Change one gain at a time, then stop.

```figure
id: pid-tuning
kind: interactive
what: A 300 s step response from 25 °C to 50 °C with a ±2 % band around the setpoint, and three draggable vertical bars labelled step 1 Kp (0 to 20), step 2 Kd (0 to 50) and step 3 Ki (0 to 1). Below, the drive is split into stacked P (orange), I (blue) and D (purple) bands with the applied drive as a line. A readout names the next step of the recipe, and the settling time is marked once the curve stays in the band.
teaches: The order P, then D, then I, one gain at a time, reaches a fast response with no overshoot, and each term's share of the drive is visible.
```

<details class="more"><summary>More detail: where the recipe comes from, and Ziegler–Nichols</summary>

The PX4 drone guide tunes "the P and D gains … and then the I gain", and lists the signs: P too high gives "high-frequency oscillations", I too high "slow oscillations", D too high makes motors "twitchy (and maybe hot), because the D term amplifies noise". Wescott tunes D first, then P, then I, changing gains by factors of 2 to 10, and insists you go through the sequence once and stop: tweaking further tends to make a "lab queen".

**Ziegler–Nichols** (1942) is an older rule. Raise Kp alone until the loop swings steadily; note that gain kc and the period Tc. Then Kp = 0.6 kc, Ti = 0.5 Tc and Td = 0.125 Tc, with Ki = Kp ÷ Ti and Kd = Kp × Td (Åström and Murray, table 10.1). They warn the resulting loops "lack robustness"; treat the numbers as a starting point.

</details>

## Common mistakes

- **No fixed sample time.** D and I both use dt; if it varies, so do the gains.
- **Forgetting the output limits.** PWM stops at 100 %; without the clamp, the I term winds up.
- **Taking D of the error.** Each setpoint change gives the drive a huge kick; use the change in measurement.
- **Too much D on a noisy sensor.** The drive shakes; filter, or lower Kd.
- **Tweaking all three gains at once.** Change one, watch, then the next.

## Check yourself

<details><summary>1. A heater under P-only control settles 5 °C below its setpoint. Why does raising Kp not remove the error completely, and what does?</summary>

The heater needs a steady drive to stay warm, and P only gives drive in proportion to the error, so some error must remain to produce that drive. Raising Kp shrinks it but brings overshoot and swinging. An I term removes it: it keeps adding up the error until it supplies the steady drive by itself and the error is zero.
</details>

<details><summary>2. With Kp = 4 on the chapter's heater (1 °C of rise per % of drive, a 25 °C step), how much error is left with P alone?</summary>

25 ÷ (1 + 4 × 1) = 5 °C. The block settles at 45 °C, held there by a drive of 4 × 5 = 20 %.
</details>

<details><summary>3. The heater's supply is switched on two minutes after the Arduino. Without protection, what happens, and what one change to the code prevents it?</summary>

For two minutes the error stays at 25 °C and the drive is pinned at 100 %, but the I term keeps adding up the error and grows huge. When power arrives it keeps the heater at full power long after 50 °C, so the block overshoots badly (in the drawing, far past 80 °C). The clamp prevents it: do not add to the I term while the output is pinned at a limit and the error pushes further.
</details>

<details><summary>4. You raise Kd and the overshoot disappears, but the heater's drive now jumps around every sample. What is happening, and what are two fixes?</summary>

D multiplies the change in the measurement between samples. The ADC reads in 0.49 °C steps plus noise, so each step looks like a fast change and gives the drive a kick. Lower Kd, or low-pass filter the measurement used by the D term (or both).
</details>

<details><summary>5. A friend's loop uses delay(500) and also prints a lot of data to the serial port, so each pass takes a different time. Why does that matter for a PID loop?</summary>

The I term adds Ki × error × dt and the D term divides by dt. If the real time between samples varies but the code assumes 0.5 s, the effective I and D gains change from pass to pass. Time the loop with millis() so every pass is 500 ms apart.
</details>

<details><summary>Challenge (uses More detail): 6. With P alone, the heater swings steadily at Kp = 12.5 with a period of 20 s. What PID gains does the Ziegler–Nichols rule give, and what would you expect?</summary>

Kp = 0.6 × 12.5 = 7.5; Ti = 0.5 × 20 = 10 s, so Ki = 7.5 ÷ 10 = 0.75; Td = 0.125 × 20 = 2.5 s, so Kd = 7.5 × 2.5 = 18.75. Expect a fast but overshooting response: in the tuning drawing these gains overshoot by about 18 %. Åström and Murray warn that Ziegler–Nichols loops lack robustness, so use them as a start for hand tuning.
</details>

## Go deeper

**Try it free:** paste the sketch into Wokwi (wokwi.com), an online Arduino simulator. It has no heater, so turn a potentiometer on A0 to fake the temperature and watch the drive change.

**Build it:** a TMP36, a logic-level MOSFET and a power resistor make the heater in these drawings. Then compare your loop with the Arduino PID library.

**Read:** Tim Wescott's *PID Without a PhD* (short, practical), then chapter 10 of Åström and Murray's *Feedback Systems* (free online).
