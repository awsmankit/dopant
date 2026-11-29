---
title: Series, parallel and voltage dividers
summary: How parts combine when you connect more than one, the two rules every circuit obeys, and the voltage divider, the most-used two-resistor circuit in electronics.
level: foundation
minutes: 25
format: lessons
prerequisites: [voltage-current-resistance]
needs:
  - Ohm's law: V = I × R | voltage-current-resistance
  - prefixes such as k, M and m | numbers-for-electronics
  - reciprocals, 1 ÷ R | numbers-for-electronics
reviewed: 2026-11-27
sources:
  - Voltage divider (derivation, loading, and limits) | https://en.wikipedia.org/wiki/Voltage_divider
  - Kirchhoff's circuit laws | https://en.wikipedia.org/wiki/Kirchhoff%27s_circuit_laws
  - Thévenin's theorem (why a loaded divider behaves as it does) | https://en.wikipedia.org/wiki/Th%C3%A9venin%27s_theorem
  - E series of preferred numbers (standard resistor values) | https://en.wikipedia.org/wiki/E_series_of_preferred_numbers
---

## Why this matters

Real circuits are never one battery and one resistor. Parts are connected in groups, and there are only two basic ways to connect them: one after another (series) or side by side (parallel). Learn those two and the two rules that go with them, and you can work out almost any simple circuit.

## What you will be able to do

- Tell series from parallel on any drawing.
- Predict current and voltage in each.
- Use a voltage divider to make a smaller voltage, and know when it fails.

## Series: one path, one current

In **series**, parts are connected one after another, so the current has only one path. Whatever flows through the first part must flow through all of them. That gives two simple facts:

- The **current is the same** everywhere in the loop.
- The battery's **voltage is shared out** between the parts, and the shares add up to the whole.

The total resistance is just the sum: R<sub>total</sub> = R<sub>1</sub> + R<sub>2</sub> + R<sub>3</sub>.

```figure
id: series-chain-builder
kind: interactive
what: A 9 V battery driving three resistors in one loop (1 kΩ, 2.2 kΩ and 4.7 kΩ), with a draggable value knob beside each resistor and the battery, three current meters at different points of the loop all showing the same reading (1.14 mA), and a bar on the right split into the three voltage shares, labelled and adding up to 9 V.
teaches: In series the current is the same everywhere, and the voltages share out the battery in proportion to resistance.
```

<details class="more"><summary>More detail: the arithmetic, and where the power goes</summary>

With 1 kΩ, 2.2 kΩ and 4.7 kΩ on 9 V, the total is 7.9 kΩ, so the current is 9 V ÷ 7.9 kΩ = 1.14 mA. Each resistor's share of the voltage is that current times its resistance: 1.14 V, 2.51 V and 5.35 V, which add up to 9 V.

Adding a resistor in series can only make the total larger and the current smaller.

Power is P = I² × R. Since the current is the same in every part, the **larger resistor turns more power into heat**.

</details>

## Parallel: same voltage, the current splits

In **parallel**, parts are connected across the same two wires, side by side. Each one gets the **full battery voltage**. The current now has several paths, so it **splits**: the smallest resistor takes the biggest share.

Here is the surprise: together, parallel parts let through more current than any one of them alone, so they act like a resistor **smaller than the smallest one**. For two resistors, R<sub>total</sub> = R<sub>1</sub> × R<sub>2</sub> ÷ (R<sub>1</sub> + R<sub>2</sub>) (R<sub>1</sub> means resistor 1). Two equal resistors make half of one.

```figure
id: parallel-branches-split
kind: interactive
what: A 9 V battery with three resistors connected straight across it (1 kΩ, 2.2 kΩ and 4.7 kΩ), each with a draggable knob, current arrows whose thickness shows each branch's share (9.00 mA, 4.09 mA, 1.91 mA), the total current of 15.0 mA in the main wire, and the combined resistance of 600 Ω shown as smaller than the smallest resistor.
teaches: In parallel every branch gets the same voltage, the current divides with the smallest resistor taking the most, and the combination is smaller than any single branch.
```

<details class="more"><summary>More detail: the formulas, with examples</summary>

For parallel parts it is easier to add up how easily each one conducts (1/R): 1/R<sub>total</sub> = 1/R<sub>1</sub> + 1/R<sub>2</sub> + …

For two resistors this becomes **R<sub>total</sub> = R<sub>1</sub>R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>)**. Examples: 1 kΩ in parallel with 100 Ω is 90.9 Ω (not 550 Ω). Two equal resistors give half of one, so two 1 kΩ resistors make 500 Ω. Three 330 Ω resistors make 110 Ω.

**The current divider.** With two branches, the current in R<sub>1</sub> is the total current times R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>). It is the voltage-divider formula with the resistors swapped.

**Power.** P = V² / R. Every branch has the same voltage, so the **smaller resistor turns more power into heat**, the opposite of series.

</details>

## Two rules every circuit obeys

Two rules hold in every circuit. Engineers call them KCL and KVL, Kirchhoff's current and voltage laws:

- **The current rule.** At any junction, the current going in equals the current coming out. Charge does not pile up anywhere.
- **The voltage rule.** Go once around any loop: the voltage drops add up to the voltage of the battery. Nothing is lost along the way.

Use them to work circuits out, and use them to **check your answers**. If your numbers break either rule, you have made a mistake.

```figure
id: mixed-network-schematic
kind: schematic
what: The 11 V mixed network drawn as a schematic, with the 100 Ω resistor in series with the 200 Ω and 300 Ω pair in parallel. Each resistor is labelled with its current and the voltage across it, and the two junctions are marked as nodes for KCL.
teaches: How to read a series-parallel schematic from the supply outward, and where KVL and KCL apply.
```

<details class="more"><summary>More detail: solving this network step by step</summary>

An 11 V supply feeds R<sub>1</sub> = 100 Ω in series with the parallel pair R<sub>2</sub> = 200 Ω and R<sub>3</sub> = 300 Ω.

1. The parallel pair first: 200 × 300 / (200 + 300) = **120 Ω**.
2. The total resistance is 100 + 120 = **220 Ω**.
3. The supply current is 11 V / 220 Ω = **50 mA**. All of it passes through R<sub>1</sub>.
4. The voltage across R<sub>1</sub> is 50 mA × 100 Ω = **5 V**; across the pair, 50 mA × 120 Ω = **6 V**.
5. The branch currents are 6 V / 200 Ω = **30 mA** and 6 V / 300 Ω = **20 mA**.

Check: voltage rule, 5 V + 6 V = 11 V ✓. Current rule, 30 mA + 20 mA = 50 mA ✓. Working from the inside out, replacing each parallel group with one equivalent resistor, then checking with both rules, is the method for every circuit of this kind.

The rules are not extra assumptions. The voltage rule says a voltage is a difference between two points, so you get the same difference whichever way you walk between them. The current rule says charge is conserved.

</details>

## The voltage divider: make a smaller voltage

Two resistors in series across a battery, with a wire taken from the point between them, form a **voltage divider**. The output is a fixed fraction of the input:

**V<sub>out</sub> = V<sub>in</sub> × R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>)**

It appears everywhere: scaling a 12 V sensor signal down so a 5 V microcontroller can read it, or making a fixed voltage for another circuit to compare against. Only the **ratio** of the resistors matters.

```figure
id: divider-schematic
kind: schematic
what: A voltage divider drawn the standard way. A 12 V supply at the top, resistor R1 (15 kΩ) in series with R2 (10 kΩ) to ground, with the midpoint node labelled Vout and the current I drawn as an arrow, plus the formula beside it.
teaches: How to recognise a divider on a schematic, and that the output is taken from the junction between the two resistors.
```

<details class="more"><summary>More detail: why the formula works, and choosing values</summary>

The same current flows through both resistors: I = V<sub>in</sub> / (R<sub>1</sub> + R<sub>2</sub>). The output is the voltage across R<sub>2</sub>, the one nearer ground: V<sub>out</sub> = I × R<sub>2</sub>, which gives the formula.

With 12 V, R<sub>1</sub> = 15 kΩ and R<sub>2</sub> = 10 kΩ: 12 × 10 / 25 = **4.8 V**. A 1.5 kΩ and 1 kΩ pair gives the same 4.8 V. The absolute size decides how much current the divider wastes: here 0.48 mA, so R<sub>1</sub> dissipates 3.46 mW and R<sub>2</sub> 2.30 mW, 5.76 mW in total, which is 12 V × 0.48 mA. Bigger resistors waste less, but are more easily disturbed by whatever you connect to them, as the next lesson shows.

</details>

## Connect a load, and the output drops

The divider formula assumes **nothing is connected** to the output. Connect something (a "load"), and it sits in parallel with R<sub>2</sub>, which lowers the bottom resistance and pulls the output down.

The practical rule: the load should be at least **ten times R<sub>2</sub>** to keep the error under about 6 %, and a hundred times to keep it under about 1 %.

```figure
id: divider-loading-plot
kind: plot
what: A plot of the divider's output voltage (y axis, 0 to 5 V) against the load resistance connected to it (x axis, log scale from 1 kΩ to 10 MΩ), with a horizontal dashed line at the unloaded 4.8 V and markers at 10 kΩ, 100 kΩ and 1 MΩ.
teaches: The output only approaches its unloaded value when the load is much larger than R2, and sags sharply when the load is comparable to R2.
```

<details class="more"><summary>More detail: the numbers, and the idea behind them</summary>

With 12 V, R<sub>1</sub> = 15 kΩ and R<sub>2</sub> = 10 kΩ (4.8 V unloaded):

- A 1 MΩ load: R<sub>2</sub> in parallel with 1 MΩ is 9.90 kΩ, so the output is 12 × 9.90 / (15 + 9.90) = **4.77 V**, 0.6 % low.
- A 100 kΩ load: 9.09 kΩ in parallel, output **4.53 V**, 5.7 % low.
- A 10 kΩ load: 5 kΩ in parallel, output 12 × 5 / 20 = **3.0 V**.

From its output terminal, the whole divider looks like a single battery of V<sub>in</sub> × R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>) in series with a resistance equal to R<sub>1</sub> and R<sub>2</sub> in parallel (Thévenin's theorem). Every real source, whether a divider, a sensor, a battery or a chip pin, behaves like this: a perfect voltage behind some resistance. That is where the ideas of output and input impedance come from, which return in later chapters.

A divider is the wrong tool for powering anything that draws real current. Use a regulator for that (a later chapter).

</details>

## Reading series and parallel on a drawing

Series and parallel are **not about how the drawing looks**. Two resistors drawn side by side may be in series, and two drawn in a line may be in parallel. To decide, look at the **nodes**: a node is everything joined by plain wire, all at one voltage.

- Two parts touching the **same two nodes** are in parallel.
- Two parts sharing **one node with nothing else on it** are in series.

```figure
id: series-or-parallel-spot
kind: interactive
what: A schematic with a battery and four resistors: R1 from node A to node B, R2 from node B to node C, and R3 and R4 each from node C to ground. The learner clicks two resistors; each resistor's two nodes light up in colour, and a verdict explains whether the pair is in series (R1 and R2), in parallel (R3 and R4) or neither (for example R2 and R3, because R4 also joins node C).
teaches: Series and parallel are decided by shared nodes, not by how the parts are drawn.
```

<details class="more"><summary>More detail: spotting a divider on a schematic</summary>

When you read a divider on a schematic, look for two resistors in a line between a supply and ground, with a wire leaving from the junction between them. That wire is the output. If a node has three or more connections, the parts meeting there are not simply in series: current can go elsewhere.

</details>

## Common mistakes

- **Adding parallel resistances.** A parallel total is always smaller than the smallest part. If yours is larger, you added.
- **Forgetting the load.** A divider behaves differently once something is connected. Always ask what its output feeds.
- **Using a divider as a power supply.** Its output collapses under real current, and it wastes power all the time.
- **Assuming equal currents in parallel branches.** They share the voltage; the currents are only equal if the resistances are.
- **Mixing units.** Volts divided by kilohms gives milliamps: 12 V / 25 kΩ = 0.48 mA.
- **Trusting the printed value.** A ±1 % pair can move a divider's output by about 1.2 %: 4.86 V or 4.74 V instead of 4.8 V.

## Check yourself

<details><summary>1. A 2.2 kΩ and a 4.7 kΩ resistor are in series across 9 V. What is the current, and the voltage across the 4.7 kΩ?</summary>

The total is 6.9 kΩ, so the current is 9 V / 6.9 kΩ = 1.30 mA. The voltage across the 4.7 kΩ resistor is 1.30 mA × 4.7 kΩ = 6.13 V (or 9 × 4.7 / 6.9). The other resistor has 2.87 V, and 6.13 + 2.87 = 9 V.
</details>

<details><summary>2. What is the total of three 470 Ω resistors in parallel? Would you expect it to be more or less than 470 Ω?</summary>

Three equal resistors in parallel give one third of one: 470 / 3 = 156.7 Ω. It must be less than the smallest, and it is.
</details>

<details><summary>3. You need 3.3 V from a 5 V supply with a divider, using R2 = 10 kΩ. R1 must take the other 1.7 V, and in series the voltage shares follow the resistances. What should R1 be? Resistors are sold in standard values; the E24 series has 24 per tenfold, such as 4.7, 5.1 and 5.6 kΩ. Which comes closest?</summary>

The same current flows through both, so R1 / R2 = 1.7 V / 3.3 V, and R1 = 10 kΩ × 1.7 / 3.3 = 5.15 kΩ. (Turning the formula round gives the same: R2 / (R1 + R2) = 3.3 / 5 = 0.66, so R1 + R2 = 15.15 kΩ.) The E24 value 5.1 kΩ is the closest, and gives 5 × 10 / 15.1 = 3.31 V. The nearby values 4.7 kΩ and 5.6 kΩ give 3.40 V and 3.21 V. The 5.1 kΩ divider is fine for feeding an input that draws almost no current, but not for powering anything that draws real current.
</details>

<details><summary>4. A 10 kΩ and 10 kΩ divider from 5 V has a 10 kΩ load connected to its midpoint. What is the output?</summary>

The lower resistor and the load are in parallel: 5 kΩ. The output is 5 × 5 / (10 + 5) = 1.67 V, not the 2.5 V of the unloaded divider. The load was as large as R2, so the output dropped by a third.
</details>

## Go deeper

**Try it for real.** Build the 15 kΩ and 10 kΩ divider on a breadboard from 12 V (or 1.5 kΩ and 1 kΩ from 5 V). Measure the output with a multimeter, then connect 1 MΩ, 100 kΩ and 10 kΩ resistors across the bottom resistor and compare with this chapter. Your meter loads the circuit a little too, which is the same effect.

**Read more.** The Wikipedia articles under Sources are good short references. The first chapter of *The Art of Electronics* by Horowitz and Hill covers all of this in more depth.
