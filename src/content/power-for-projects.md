---
title: "Power for projects: batteries, LiPo safety and a power budget"
summary: How long a battery really lasts, how to choose cells and stack them, how to charge, use and store a LiPo safely, and how to power a board and its motors without heat or resets.
level: foundation
minutes: 25
format: lessons
prerequisites: [power-supplies-regulators, choosing-a-board]
needs:
  - power = volts × amps | voltage-current-resistance
  - a battery's voltage sags with internal resistance | power-supplies-regulators
  - LDO dropout, quiescent current and regulator heat | power-supplies-regulators
  - duty cycle and averages over a period | waves-and-frequency
  - typical against minimum values in a datasheet | reading-datasheets
  - the ESP32 board | choosing-a-board
reviewed: 2026-11-30
sources:
  - Espressif ESP32 Series Datasheet v5.3 (tables 4-2 and 5-4, power supply notes) | https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf
  - Espressif ESP-IDF, Sleep modes API reference | https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/system/sleep_modes.html
  - Espressif ESP-IDF, ESP32 brownout detector levels (Kconfig.power) | https://github.com/espressif/esp-idf/blob/master/components/esp_hw_support/power_supply/port/esp32/Kconfig.power
  - Espressif Arduino-ESP32, Wi-Fi API | https://docs.espressif.com/projects/arduino-esp32/en/latest/api/wifi.html
  - Molicel INR-18650-P28A product data sheet v1.3 | https://www.molicel.com/wp-content/uploads/INR18650P28A_1.3_Product-Data-Sheet-of-INR-18650-P28A-80093.pdf
  - PKCELL LP-803860 2000 mAh 3.7 V Li-polymer specification (Adafruit product 2011) | https://cdn-shop.adafruit.com/datasheets/LiIon2000mAh37V.pdf
  - Adafruit, Lithium Ion Polymer Battery 3.7 V 2000 mAh (product 2011) | https://www.adafruit.com/product/2011
  - Adafruit, Micro-Lipo charger (product 1904) | https://www.adafruit.com/product/1904
  - Energizer E91 AA alkaline product datasheet (E91NA0323) | https://energizer.com/wp-content/uploads/2025/01/e91_max_na.pdf
  - Energizer NH15-2500 AA NiMH product datasheet | https://data.energizer.com/pdfs/nh15-2500.pdf
  - Microchip MCP73831/2 Li-ion charge controller datasheet DS20001984H | https://ww1.microchip.com/downloads/aemDocuments/documents/APID/ProductDocuments/DataSheets/MCP73831-Family-Data-Sheet-DS20001984H.pdf
  - Diodes Incorporated AP2112 600 mA CMOS LDO datasheet DS39724 Rev. 2-2 | https://www.diodes.com/assets/Datasheets/AP2112.pdf
  - TI LM1117 800-mA low-dropout linear regulator datasheet | https://www.ti.com/lit/ds/symlink/lm1117.pdf
  - Adafruit, Li-Ion and LiPoly batteries, Voltages | https://learn.adafruit.com/li-ion-and-lipoly-batteries/voltages
  - Adafruit, Li-Ion and LiPoly batteries, Protection circuitry | https://learn.adafruit.com/li-ion-and-lipoly-batteries/protection-circuitry
  - Adafruit, Li-Ion and LiPoly batteries, RC type batteries | https://learn.adafruit.com/li-ion-and-lipoly-batteries/rc-type-batteries
  - Adafruit, Motor Shield V2, Powering motors | https://learn.adafruit.com/adafruit-motor-shield-v2-for-arduino/powering-motors
  - Battery University BU-402, What is C-rate | https://batteryuniversity.com/article/bu-402-what-is-c-rate
  - Battery University BU-409, Charging lithium-ion | https://batteryuniversity.com/article/bu-409-charging-lithium-ion
  - Battery University BU-702, How to store batteries | https://batteryuniversity.com/article/bu-702-how-to-store-batteries
  - Battery University BU-304a, Safety concerns with Li-ion | https://batteryuniversity.com/article/bu-304a-safety-concerns-with-li-ion
  - U.S. Fire Administration, Lithium-ion battery safety | https://www.usfa.fema.gov/prevention/home-fires/prevent-fires/batteries/
---

## Why this matters

A project that leaves the desk runs on a battery, and three questions decide whether it works: which battery, how long it lasts, and how to keep it safe. Lithium batteries pack a lot of energy into a small space, which makes them both useful and dangerous.

## What you will be able to do

- Estimate battery life from a power budget, and say why the real figure is lower.
- Choose a battery type and number of cells.
- Charge, use and store a LiPo safely, and power motors without resetting the board.

## Capacity: mAh is charge, Wh is energy

A battery's **capacity** in milliamp-hours (mAh) is the charge it holds: 2,000 mAh gives 200 mA for about 10 hours. Its energy in watt-hours (Wh) is volts × amp-hours. Runtime ≈ capacity ÷ current is only a first estimate: your circuit stops before the battery is empty.

```figure
id: cell-discharge-curves
kind: interactive
what: Volts against milliamp-hours drawn for a Molicel P28A 18650 cell at 0.56 A, 2.8 A and 10 A, traced from its data sheet, with the nominal 3.6 V marked. A draggable orange line sets the lowest voltage the circuit works at; the area under the chosen curve up to that line is shaded and the rest is marked unused. Clicking a curve or its chip picks the current. Read-outs give the mAh obtained, the share of the 2,800 mAh label, the energy and the runtime; buttons set 3.55 V (a 3.3 V regulator) or 2.5 V (the cell's cut-off).
teaches: The label capacity is measured slowly down to the cell's own cut-off; a circuit that needs a higher voltage, or draws more current, gets less.
```

<details class="more"><summary>More detail: what the label means, and how much less you get</summary>

**Charge and energy.** Energy is volts × charge: the P28A gives 3.6 V × 2.8 Ah = 10.08 Wh. Its data sheet says 10.3 Wh because the voltage spends most of the discharge above 3.6 V; adding up volts × mAh under the traced 0.56 A curve gives 10.4 Wh. Wh lets you compare cells of different voltages.

**How the label is measured.** Makers measure capacity slowly, down to the cell's own cut-off: Molicel at 0.56 A to 2.5 V (2,800 mAh typical, 2,700 mAh minimum), Energizer's NH15-2500 NiMH at 500 mA (0.2C) to 1.0 V. Battery University (BU-402): "a higher C rate will produce a lower capacity reading".

**The same AA at different currents.** Energizer's E91 alkaline chart (continuous discharge to 0.8 V at 21 °C) shows about 2,950 mAh at 25 mA, 2,580 at 100 mA, 2,000 at 250 mA and 1,550 at 500 mA (read from the bars). At 500 mA the naive 2,950 ÷ 500 = 5.9 h is really 1,550 ÷ 500 = 3.1 h.

**Your circuit's minimum voltage.** A 3.3 V regulator with 0.25 V of dropout needs 3.55 V. At 0.56 A the P28A falls to 3.55 V after about 1,900 mAh: 68 % of the label. Below that the output is no longer a steady 3.3 V; whether the board still works depends on its parts.

So plan with the curve at your real current, down to your circuit's minimum voltage, starting from the minimum capacity, and expect less from a cold or old cell.

</details>

## Battery types, and cells in series

Each chemistry has its own voltages per cell: **nominal** (the average in use), full, and the **cut-off** below which it counts as empty. In **series** the voltages add while the mAh stays the same; two lithium cells in series are a 2S pack. The **C-rating** is current as a multiple of capacity: 1C on 2,000 mAh is 2 A.

```figure
id: cells-in-series
kind: interactive
what: Four clickable battery types (AA alkaline, AA NiMH, LiPo pouch, 18650 Li-ion), each a real cell with its maker's values. One to four cells are stacked; clicking the dashed slot adds a cell and clicking the top cell removes it. A bracket gives the stack's nominal voltage, and a scale on the right shows the pack's full, nominal and empty voltages. Read-outs give the capacity in mAh, the energy in Wh and the most current the cell allows, with its C-rating.
teaches: Cells in series add their voltages but not their mAh, energy grows with the voltage, and each chemistry has its own full, nominal and empty voltage per cell.
```

<details class="more"><summary>More detail: the four cells, and which to choose</summary>

| Cell (data sheet) | Nominal | Full | Empty | Capacity | Most current |
|---|---|---|---|---|---|
| AA alkaline (Energizer E91) | 1.5 V | | 0.8 V (test end) | about 2,950 mAh at 25 mA | falls with current |
| AA NiMH (Energizer NH15-2500) | 1.2 V | | 1.0 V | 2,500 mAh at 0.2C | |
| LiPo pouch (PKCELL LP-803860) | 3.7 V | 4.2 V | 3.0 V | 2,000 mAh (1,900 minimum) | 2 A continuous (1C) |
| 18650 Li-ion (Molicel P28A) | 3.6 V | 4.2 V | 2.5 V | 2,800 mAh (2,700 minimum) | 35 A (12.5C) |

**LiPo or Li-ion.** Adafruit's guide calls them two versions of the same battery: Li-ion cells are hard-cased and hard to puncture; LiPo (lithium-ion polymer) pouches are light, thin and easy to damage. Treat both the same way.

**Alkaline or NiMH.** Alkaline cells are not rechargeable. NiMH cells are, but give 1.2 V, so four of them make 4.8 V where four alkalines make 6.0 V.

**C-rating.** Battery University (BU-402): a 1 Ah battery at 1C gives 1 A for an hour; at 0.5C, 500 mA for two hours. Packs for radio-controlled models are made for up to 20C and are often raw cells with no protection (Adafruit).

**One pack, one kind.** PKCELL's specification says not to mix batteries of a different make, type or model.

</details>

## A power budget: average the current

List each part's current and how long it is on in one cycle. The average current is Σ(I × t) ÷ T, and runtime ≈ capacity ÷ average. An ESP32 draws about 100 mA listening on Wi-Fi but 10 µA in **deep sleep**, its lowest-power mode with a wake-up timer, so sleeping most of the time turns a day into weeks.

```figure
id: power-budget-timeline
kind: interactive
what: One wake-up cycle of an ESP32 Wi-Fi sensor as rows of bars, with the first 10 s to scale and the sleep compressed. Blue bar, Wi-Fi listening at 100 mA; orange bar, sending at 240 mA; green bar, deep sleep at 10 µA; purple bar, the regulator's own current all the time. The ends of the blue and orange bars are dragged, a notched knob sets how often it wakes (10 s to 1 h), and clicking the regulator bar swaps an AP2112 (55 µA) for an LM1117 (5 mA). A stacked bar shows where the charge goes; read-outs give the average current and the life of a 2,000 mAh LiPo (about 57 days by default, 13 with the LM1117).
teaches: Average current is the time-weighted sum of each part's current, deep sleep makes the difference, and once the board sleeps an always-on part such as the regulator can dominate.
```

<details class="more"><summary>More detail: the worked budget, the ESP32's figures, and the sketch</summary>

**The default budget**, waking every 300 s:

| Part | Current | Time per cycle | Charge (mA × s) |
|---|---|---|---|
| Wi-Fi listening | 100 mA | 3 s | 300 |
| Wi-Fi sending | 240 mA | 0.5 s | 120 |
| Deep sleep | 0.01 mA | 296.5 s | 2.97 |
| AP2112 LDO, its own current | 0.055 mA | 300 s | 16.5 |

Average = (300 + 120 + 2.97 + 16.5) ÷ 300 = **1.46 mA**, so 2,000 mAh lasts 2,000 ÷ 1.46 = 1,365 h, about **57 days**, as a first estimate. With an LM1117 (5 mA of its own) it is 6.41 mA and **13 days**.

**ESP32 datasheet figures (v5.3, at 3.3 V, 25 °C).** Sending 240 mA (802.11b at +19.5 dBm, its highest), 190 or 180 mA at faster rates; receiving 95 to 100 mA; CPU on with the radio off (modem-sleep) 20 to 68 mA; light-sleep 0.8 mA; deep sleep 10 µA with the timer and RTC memory on; hibernation 5 µA. These are the chip's; a development board adds a USB chip, LEDs and its regulator, so measure yours.

**What deep sleep costs.** Wi-Fi connections are not kept in deep sleep (ESP-IDF), and the program starts again from `setup()` on waking. This sketch (ESP32 Arduino core) wakes every 300 s:

```cpp
#include <WiFi.h>
#include "esp_sleep.h"

const uint64_t SLEEP_US = 300ULL * 1000000ULL;  // 300 s, in microseconds

void setup() {
  WiFi.begin("my-network", "my-password");
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 10000) {
    delay(100);  // give up after 10 s, so a missing network cannot drain the battery
  }
  if (WiFi.status() == WL_CONNECTED) {
    // read the sensor and send the value here
  }
  esp_sleep_enable_timer_wakeup(SLEEP_US);
  esp_deep_sleep_start();  // never returns; the chip starts again from setup()
}

void loop() {}  // never reached
```

</details>

## Charge lithium only with a CC/CV charger

A lithium charger first pushes a **constant current**, then holds a **constant voltage** of 4.20 V while the current fades, then stops: **CC/CV**. Use a charger made for lithium cells, set to no more than the cell's rated charge current, and never one made for NiMH or lead-acid batteries.

```figure
id: cc-cv-charge-curve
kind: interactive
what: Cell voltage (3.0 to 4.4 V, left) and charge current (0 to 3.5 A, right) against time (0 to 84 minutes) for a Molicel P28A charged at 2.8 A to 4.2 V, traced from its data sheet. The background is split into constant current (to about 53 minutes), constant voltage, and done (below 50 mA, at about 78 minutes). A red dashed line marks 4.20 V. A draggable time marker shows the voltage, current, percentage full and a panel naming the charger's current job.
teaches: A lithium charger holds the current, then holds 4.20 V while the current falls, then switches off; it never goes above 4.20 V and never trickles.
```

<details class="more"><summary>More detail: charge rates, a charger chip, and the rules</summary>

**How fast.** Microchip's MCP73831 datasheet gives 1C as the preferred fast-charge current for lithium-ion cells and 2C as the absolute maximum. Battery University (BU-409) advises 0.5C to 1C for energy cells. The PKCELL LiPo specifies 0.2C standard and 1C quick charge, 4.2 V, between 0 and 45 °C. Follow the data sheet of your cell.

**A charger chip.** The MCP73831 charges one cell from USB at 15 to 500 mA, set by one resistor: I<sub>REG</sub> (mA) = 1000 V ÷ R<sub>PROG</sub> (kΩ), so 2 kΩ gives 500 mA. It holds 4.20 V ± 0.75 % and stops when the current falls below a set share of the charge current (5, 7.5, 10 or 20 %, chosen by the part number).

**Rules.** Battery University (BU-409): charging above 4.30 V for long "will plate metallic lithium on the anode", Li-ion "cannot absorb overcharge", there is no trickle charge at full, and do not charge at freezing temperatures. The U.S. Fire Administration says not to charge below 0 °C or above 40 °C. Adafruit says never to charge or use the battery unattended, and PKCELL not to leave it charging for more than 24 hours.

</details>

## Keep a LiPo inside its safe window

Use and store a LiPo only between its full and empty voltages: 4.20 V and 3.0 V for the pack here. A **protection circuit**, a small board on the pack, cuts it off outside that window, so buy protected packs. Never short, crush or puncture a cell, and retire any pack that has swollen.

```figure
id: lipo-safe-window
kind: interactive
what: A vertical voltage scale for one LiPo cell from 1.6 to 4.5 V, coloured by zone - above 4.30 V lithium plating, 4.20 to 4.30 V above full, 3.0 to 4.20 V the safe window with 3.8 V for storage marked, 2.0 to 3.0 V over-discharged, below 2.0 V recycle. The cell's voltage is dragged up and down the scale and a panel says what that zone means and what to do. Beside it, a LiPo pack with its protection board; clicking it puffs the pack up and the panel gives the swollen-pack instructions.
teaches: A lithium cell is safe only inside a narrow voltage window, protection circuits enforce it, and a pack that has changed shape must be retired.
```

<details class="more"><summary>More detail: protection, storage, and what to do when it goes wrong</summary>

**What to watch.** Adafruit lists five: do not charge above the maximum voltage (say 4.2 V); do not discharge below the minimum (say 3.0 V); do not draw more current than the battery can give (say 1 to 2C); do not charge with more current than it can take (say 1C); and stay within the charging temperatures (usually 0 to 50 °C). A protection circuit usually handles the first four, but check the data sheet or product photo: a cell with no small board taped to it is raw and unprotected. Adafruit's 2000 mAh pack cuts out at 3.0 V and also protects against output shorts.

**Plugs.** Adafruit warns that other brands' chargers may have reverse polarity and destroy the battery: check which wire is + before you plug in.

**Storage.** Battery University (BU-702): store lithium-ion at about 40 % charge, about 3.82 V per cell, ideally around 15 °C; a full cell loses more capacity in storage. A cell kept below 2.0 V for more than a week should be discarded. The U.S. Fire Administration: store away from anything that can burn, never in direct sunlight or a hot car.

**When it goes wrong.** The U.S. Fire Administration says to stop using a lithium-ion battery that shows an odour, a change in colour, too much heat, a change in shape, leaking or odd noises, and to take spent batteries to a recycling site, not the bin. Battery University (BU-304a): a failing cell "begins to hiss, bulge and leak"; move it away from anything flammable, and remember that unplugging the charger may not stop it.

</details>

## Regulate the battery down, and watch the heat

A linear regulator after a battery turns (Vin − Vout) × I into heat, and stops holding its output once the input falls below Vout plus its dropout. From one LiPo cell to 3.3 V the waste is small; for a bigger drop or a bigger current, use a buck converter.

```figure
id: ldo-from-battery
kind: interactive
what: A schematic of a source, an AP2112-3.3 LDO and an ESP32 board, with three clickable sources (one LiPo cell 3.0 to 4.2 V, USB 5 V, two LiPo cells 6.0 to 8.4 V). A knob beside the battery sets its voltage and a knob beside the board sets the load current (0 to 600 mA). The regulator shows its heat in watts and a thermometer shows the chip temperature against its 150 °C limit; the output turns red in dropout. A panel gives the verdict - regulating, dropout, too hot, or wrong part when the input exceeds 6.0 V.
teaches: Regulator heat is (Vin − Vout) × I, dropout sets the lowest usable battery voltage, and every regulator has a maximum input voltage.
```

<details class="more"><summary>More detail: the AP2112 numbers, worked</summary>

The AP2112-3.3 (Diodes Inc.) is a common 600 mA LDO. Its data sheet gives a typical dropout of 125 mV at 300 mA and 250 mV at 600 mA (200 and 400 mV maximum), 55 µA of quiescent current, a recommended input of 2.5 to 6.0 V (6.5 V absolute maximum), and 184 °C/W junction to air in the tiny SOT-25 package with no heat sink.

- **Full LiPo, 240 mA:** (4.2 − 3.3) × 0.24 = 0.22 W, a 40 °C rise. Efficiency about 3.3 ÷ 4.2 = 79 %.
- **USB 5 V, 500 mA:** 1.7 × 0.5 = 0.85 W, a 156 °C rise: far too hot, though copper on a real board spreads some heat. At 100 mA it is 0.17 W, a 31 °C rise, which is why the average current matters as much as the peak.
- **Nearly empty cell, 300 mA:** it needs 3.3 + 0.125 = 3.43 V typical (3.5 V worst case). Below that the output follows the cell down.
- **2S pack (6.0 to 8.4 V):** above the 6.0 V limit. Use a buck converter, as in the regulators chapter.

</details>

## Give motors their own supply

A motor starting from rest briefly draws far more than its running current: Adafruit notes that small DC motors can draw up to 3 A when stalled. On a shared battery that current pulls the board's supply down too, and the board resets: a **brown-out**. Give the motor its own supply and join the grounds.

```figure
id: motor-brownout-rail
kind: interactive
what: A schematic of three AA cells (4.5 V, with 0.9 Ω drawn inside) feeding an LDO and ESP32 board (100 mA) and, through a clickable link, a motor with a clickable on-off switch and a knob for its start current (0.5 to 3 A). Clicking the link cuts it and draws a separate motor battery, with the ground wire still joining both. Below, the board's supply against time (0 to 400 ms) with a dashed 2.43 V brown-out line; at a 3 A start on the shared battery the supply falls to about 1.7 V and is marked "ESP32 resets", while with separate supplies it stays at 3.3 V.
teaches: A motor's start current flows through the shared battery's internal resistance and dips the board's supply below its reset level; a separate supply with a shared ground removes the dip.
```

<details class="more"><summary>More detail: the numbers, and why the grounds stay joined</summary>

**The dip.** Three AA alkalines give 4.5 V nominal, each with 150 to 300 mΩ inside when fresh (Energizer E91), more as they empty. At a 3 A start plus the board's 0.1 A, 0.9 Ω drops 3.1 × 0.9 = 2.79 V, leaving 1.71 V. The ESP32's brown-out detector resets the chip below about 2.43 V (ESP-IDF's default level, ± 0.05 V, which Espressif calls an estimate). At a 1.5 A start the board still sees 3.0 V and keeps running.

**Advice from the makers.** Espressif's datasheet recommends a 3.3 V supply able to give 500 mA or more, and a supply-voltage supervisor when running from a battery. Adafruit's motor shield guide suggests two supplies, one for the board and one for the motors, says "99% of 'weird motor problems' are due to noise on the power line from sharing power supplies and/or not having a powerful enough supply", and warns never to connect a motor supply to the Arduino's 5 V pin.

**Why the grounds stay joined.** The board tells the motor driver what to do with a voltage, and a voltage is always measured between two points. If the two supplies do not share ground, the driver has no common 0 V to measure the board's signal against.

</details>

## Common mistakes

- **Dividing the label capacity by the current and trusting the answer.** The label is measured slowly, down to the cell's own cut-off.
- **Forgetting what is always on.** A regulator's own current, LEDs and a USB chip draw current while the chip sleeps.
- **Adding mAh for cells in series.** In series the voltages add; the mAh stays that of one cell.
- **Charging a LiPo with any charger that is not a lithium CC/CV charger.**
- **Running motors from the board's battery or 5 V pin** and then hunting for a software bug when the board resets.

## Check yourself

<details><summary>1. A 2,000 mAh LiPo runs a circuit drawing 40 mA on average. What is the first estimate of its runtime, and why is the real one shorter?</summary>

2,000 ÷ 40 = 50 hours. The real runtime is shorter because the circuit stops working before the cell reaches its cut-off voltage, and because the label is measured gently; a heavier current, an older cell or the cold all give less.
</details>

<details><summary>2. A sensor wakes every 60 s, spends 2 s at 100 mA, then sleeps at 10 µA (0.01 mA). What is its average current, and how long does a 2,000 mAh battery last as a first estimate?</summary>

Average = (100 × 2 + 0.01 × 58) ÷ 60 = 200.58 ÷ 60 = 3.34 mA. Runtime ≈ 2,000 ÷ 3.34 = 598 h, about 25 days. Awake time costs almost all of it, so shorten the wake-up first.
</details>

<details><summary>3. You put three 18650 cells (3.6 V nominal, 4.2 V full, 2,800 mAh) in series. What is the pack called, and what are its nominal and full voltages, capacity and energy?</summary>

A 3S pack: 3 × 3.6 = 10.8 V nominal, 3 × 4.2 = 12.6 V full, still 2,800 mAh, and 10.8 × 2.8 = 30.2 Wh.
</details>

<details><summary>4. A 3.3 V linear regulator runs from USB at 5 V and supplies 200 mA. How much heat does it make?</summary>

(5 − 3.3) × 0.2 = 0.34 W. In a tiny package that is a large temperature rise; a buck converter would waste much less.
</details>

<details><summary>5. Your robot's board restarts every time the motors start, and the code looks fine. What is happening, and what do you change?</summary>

A brown-out: the motors' start current pulls the shared battery's voltage down through its internal resistance, and the board's supply falls below its reset level. Give the motors their own supply (or a much stronger one) and keep the grounds joined.
</details>

<details><summary>6. What does a LiPo charger do once the cell reaches 4.20 V, and when does it stop?</summary>

It holds the voltage at 4.20 V (constant voltage) and lets the current fall by itself, then switches off when the current drops below a small set value. It never pushes the cell above 4.20 V and does not keep trickling.
</details>

<details><summary>Challenge (uses More detail): 7. You will leave a LiPo in a drawer for three months. How charged should it be, and where should it go?</summary>

Part-charged, about 40 % (about 3.8 V per cell), in a cool place away from anything that can burn, not in sunlight or a hot car. Not full, which loses more capacity, and not empty: a cell kept below 2.0 V for more than a week should be discarded.
</details>

<details><summary>Challenge (uses More detail): 8. You want an MCP73831 charger to charge a 500 mAh LiPo at 0.5C. Which programming resistor do you fit?</summary>

0.5C of 500 mAh is 250 mA. R<sub>PROG</sub> = 1000 V ÷ 250 mA = 4 kΩ.
</details>

## Go deeper

**Buy:** a 3.7 V LiPo with a protection circuit (such as Adafruit's 2000 mAh pack) and a lithium charger board such as Adafruit's Micro-Lipo (100 mA by default, 500 mA with a jumper). Check the plug's polarity before connecting.

**Measure:** put a multimeter in series with your ESP32 board and run the deep-sleep sketch. The board will draw more than the chip's 10 µA; find which part is responsible.

**Try online:** Wokwi, a free browser simulator, runs ESP32 Arduino sketches, so you can test the wake-and-sleep logic before you build.

**Next chapter:** motors and motor drivers, where the start current from this chapter comes back.
