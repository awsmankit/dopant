---
title: Series, parallel and voltage dividers
summary: How resistors combine, the two laws that govern every circuit, and the voltage divider, the most-used two-resistor circuit in electronics.
level: foundation
minutes: 30
prerequisites: [voltage-current-resistance]
reviewed: 2026-11-27
sources:
  - Voltage divider (derivation, loading, and limits) | https://en.wikipedia.org/wiki/Voltage_divider
  - Kirchhoff's circuit laws | https://en.wikipedia.org/wiki/Kirchhoff%27s_circuit_laws
  - Thévenin's theorem (why a loaded divider behaves as it does) | https://en.wikipedia.org/wiki/Th%C3%A9venin%27s_theorem
  - E series of preferred numbers (standard resistor values) | https://en.wikipedia.org/wiki/E_series_of_preferred_numbers
---

## Why this matters

Almost no real circuit is one battery and one resistor. Parts are connected to each other in groups, and you need a way to work out what the group does as a whole. Two connections, series and parallel, cover nearly everything, and the rules for them follow from the one fact you already know: current flows in a loop and voltage is measured between two points.

The voltage divider, two resistors in series, is the payoff. It turns one voltage into a smaller one, and it appears everywhere: scaling a 12 V sensor signal down so a 5 V microcontroller can read it, setting the bias of an amplifier, setting a threshold in a comparator. The same arithmetic, spread across millions of tiny wires, is how engineers calculate how much voltage is lost between a chip's power pins and its transistors, a problem chip designers have to manage carefully.

The section on loading, further down, covers the mistake that catches almost every beginner: a divider's output changes when you connect something to it. That one idea, called loading, returns in amplifiers, sensors, buses and chip I/O.

## What you will be able to do

- Combine resistors in series and in parallel and say which way the total moves.
- Use the two Kirchhoff laws to check any answer you calculate.
- Design a voltage divider for a target output, and choose standard resistor values for it.
- Predict how much a load pulls a divider's output down, and decide when a divider is the wrong tool.
- Work out how much error resistor tolerance puts into a divider.

## Core ideas

### Series: one path, one current

Parts are in series when they are connected end to end, so that the same current has to pass through each of them in turn. There is no other route.

- The current is the same everywhere in the chain.
- The voltages across the parts add up to the supply voltage.
- Resistances add: **R<sub>total</sub> = R<sub>1</sub> + R<sub>2</sub> + R<sub>3</sub> + …**

Adding a resistor in series can only make the total larger, and the current smaller.

### Parallel: shared ends, shared voltage

Parts are in parallel when both of their ends are connected together, so each one has the same voltage across it. Current has a choice of paths, and it splits between them.

- The voltage is the same across every branch.
- The branch currents add up to the total current.
- It is easier to add conductances (1/R) than resistances: **1/R<sub>total</sub> = 1/R<sub>1</sub> + 1/R<sub>2</sub> + …**

For two resistors this becomes **R<sub>total</sub> = R<sub>1</sub>R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>)**. Adding a path always makes the total smaller. The total is always lower than the smallest resistor in the group: 1 kΩ in parallel with 100 Ω is 90.9 Ω, not 550 Ω. Two equal resistors in parallel give half of one, so two 1 kΩ resistors make 500 Ω, and three 330 Ω resistors make 110 Ω.

### Two laws that check every answer

**Kirchhoff's voltage law (KVL):** going once around any closed loop, the voltage rises and drops add up to zero. In a series chain, this says the drops across the parts add up to the supply.

**Kirchhoff's current law (KCL):** at any junction, the current going in equals the current going out. Charge does not pile up at a node. In a parallel group, this says the branch currents add up to the total.

These are not extra assumptions. KVL is the statement that a voltage is a difference between two points, so you get the same difference however you walk between them. KCL is the statement that charge is conserved. You use them in two ways: to solve circuits, and to check that your answer makes sense. If your numbers break either law, you have made an arithmetic error.

### The voltage divider

Two resistors in series across a supply. The same current I flows through both:

I = V<sub>in</sub> / (R<sub>1</sub> + R<sub>2</sub>)

The output is taken across R<sub>2</sub>, the one nearer to ground, so V<sub>out</sub> = I × R<sub>2</sub>:

**V<sub>out</sub> = V<sub>in</sub> × R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>)**

Only the ratio of the resistors matters, not their absolute size. A 15 kΩ and 10 kΩ pair gives the same output as a 1.5 kΩ and 1 kΩ pair. The absolute size decides how much current the divider wastes: bigger resistors waste less but are more easily disturbed by whatever you connect to them, as the next section shows.

```figure
id: divider-schematic
kind: schematic
what: A voltage divider drawn the standard way. A 12 V supply at the top, resistor R1 (15 kΩ) in series with R2 (10 kΩ) to ground, with the midpoint node labelled Vout and the current I drawn as an arrow, plus the formula beside it.
teaches: How to recognise a divider on a schematic, and that the output is taken from the junction between the two resistors.
```

### Loading: connect something and the output moves

A divider's formula assumes nothing is connected to the output. The moment you connect a load, the load is in parallel with R<sub>2</sub>, which lowers the bottom resistance and pulls the output down.

Take the 12 V input with R<sub>1</sub> = 15 kΩ and R<sub>2</sub> = 10 kΩ. Unloaded, the output is 12 × 10 / 25 = **4.8 V**.

- Connect a 1 MΩ load: R<sub>2</sub> in parallel with 1 MΩ is 9.90 kΩ, so the output is 12 × 9.90 / (15 + 9.90) = **4.77 V**. That's 0.6 % low.
- Connect a 100 kΩ load: the parallel combination is 9.09 kΩ, and the output is **4.53 V**, which is 5.7 % low.
- Connect a 10 kΩ load: the parallel combination is 5 kΩ, and the output falls to 12 × 5 / 20 = **3.0 V**.

A practical rule: the load should be at least ten times R<sub>2</sub> to keep the error under about 6 %, and a hundred times if you want it under about 1 %.

There is a neater way to see this. From the output terminal, the whole divider looks like a single battery of V<sub>in</sub> × R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>) in series with a resistance equal to R<sub>1</sub> and R<sub>2</sub> in parallel (Thévenin's theorem). Every real source, whether a divider, a sensor, a battery or a chip pin, looks like this: a perfect voltage behind some resistance. When it drives a load, the source resistance and the load resistance form a divider of their own. That is the origin of the concepts of output impedance and input impedance that you will meet in every later chapter on analog and digital interfaces.

```figure
id: divider-loading-plot
kind: plot
what: A plot of the divider's output voltage (y axis, 0 to 5 V) against the load resistance connected to it (x axis, log scale from 1 kΩ to 10 MΩ), with a horizontal dashed line at the unloaded 4.8 V and markers at 10 kΩ, 100 kΩ and 1 MΩ.
teaches: The output only approaches its unloaded value when the load is much larger than R2, and sags sharply when the load is comparable to R2.
```

### The current divider

Parallel branches split the current in the opposite way to the resistors: the smaller resistance takes the larger current. For two branches, the current in R<sub>1</sub> is the total current times R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>). It is the same formula as the voltage divider, with the resistors swapped over.

### Power in series and parallel

Power is P = I²R = V²/R. In series, the same current flows, so the larger resistor dissipates more power. In parallel, the same voltage is across each, so the smaller resistor dissipates more power. In the 15 kΩ and 10 kΩ divider the current is 12 V / 25 kΩ = 0.48 mA, so R<sub>1</sub> dissipates 3.46 mW and R<sub>2</sub> dissipates 2.30 mW. The total is 5.76 mW, which is 12 V × 0.48 mA, as it must be.

## Worked example: a mixed network

A 11 V supply feeds R<sub>1</sub> = 100 Ω in series with the parallel pair R<sub>2</sub> = 200 Ω and R<sub>3</sub> = 300 Ω. Find every current and voltage.

1. The parallel pair first: 200 × 300 / (200 + 300) = **120 Ω**.
2. The total resistance is 100 + 120 = **220 Ω**.
3. The supply current is 11 V / 220 Ω = **50 mA**. All of it passes through R<sub>1</sub>.
4. The voltage across R<sub>1</sub> is 50 mA × 100 Ω = **5 V**, and across the parallel pair it is 50 mA × 120 Ω = **6 V**.
5. The branch currents are 6 V / 200 Ω = **30 mA** and 6 V / 300 Ω = **20 mA**.

Now check with the laws. KVL: 5 V + 6 V = 11 V. ✓ KCL: 30 mA + 20 mA = 50 mA. ✓ Working from the inside out, replacing each parallel group with its equivalent, and then checking with both laws is the method for every circuit of this kind.

```figure
id: mixed-network-schematic
kind: schematic
what: The 11 V mixed network drawn as a schematic, with the 100 Ω resistor in series with the 200 Ω and 300 Ω pair in parallel. Each resistor is labelled with its current and the voltage across it, and the two junctions are marked as nodes for KCL.
teaches: How to read a series-parallel schematic from the supply outward, and where KVL and KCL apply.
```

## How to read it on a schematic

Series and parallel are not a property of how a drawing looks. They depend on what is connected to what. Two resistors drawn side by side may be in series, and two drawn in a line may be in parallel. To tell which, trace the **nodes**: a node is a set of points joined by wire, which all have the same voltage.

- If two parts share **both** of their nodes, they are in parallel.
- If two parts share **one** node and nothing else is connected to that node, they are in series, and the same current flows through both.
- If a node has three or more connections, the parts are not simply in series at that point. The current can go elsewhere.

When you read a divider on a schematic, look for two resistors in a vertical line between a supply and ground, with a wire leaving from the junction between them. That wire is the output.

## Common mistakes

- **Adding parallel resistances.** The total for a parallel group must be smaller than the smallest part. If your answer is larger, you added.
- **Forgetting the load.** A divider calculated on paper behaves differently once something is connected. Always ask what the output feeds.
- **Using a divider as a power supply.** A divider makes a lower voltage, but the voltage collapses as soon as the load draws serious current, and it wastes power continuously. Use a regulator for that (a later chapter).
- **Assuming equal currents in parallel branches.** Equal voltage is what they share. The currents are only equal if the resistances are.
- **Mixing units.** Volts divided by kilohms gives milliamps. 12 V / 25 kΩ is 0.48 mA. If you divide volts by ohms but write kΩ, the answer is off by a factor of a thousand.
- **Trusting nominal values.** The 10 kΩ you read off the colour bands is 10 kΩ within its tolerance. For a typical ±1 % part, a divider's ratio is off by up to about 1.2 %: with R<sub>1</sub> at its low extreme and R<sub>2</sub> at its high extreme, the 4.8 V output becomes 4.86 V, and with the opposite extremes it becomes 4.74 V.
- **Treating a source as perfect.** A real battery or chip pin has internal resistance, so it forms a divider with whatever it drives.

## Check yourself

<details><summary>1. A 2.2 kΩ and a 4.7 kΩ resistor are in series across 9 V. What is the current, and the voltage across the 4.7 kΩ?</summary>

The total is 6.9 kΩ, so the current is 9 V / 6.9 kΩ = 1.30 mA. The voltage across the 4.7 kΩ resistor is 1.30 mA × 4.7 kΩ = 6.13 V (or 9 × 4.7 / 6.9). The other resistor has 2.87 V, and 6.13 + 2.87 = 9 V.
</details>

<details><summary>2. What is the total of three 470 Ω resistors in parallel? Would you expect it to be more or less than 470 Ω?</summary>

Three equal resistors in parallel give one third of one: 470 / 3 = 156.7 Ω. It must be less than the smallest, and it is.
</details>

<details><summary>3. You need 3.3 V from a 5 V supply with a divider, using R2 = 10 kΩ. What should R1 be, and which standard value (E24 series) comes closest?</summary>

R2 / (R1 + R2) = 3.3 / 5 = 0.66, so R1 + R2 = 15.15 kΩ and R1 = 5.15 kΩ. The E24 value 5.1 kΩ is the closest, and gives 5 × 10 / 15.1 = 3.31 V. The nearby values 4.7 kΩ and 5.6 kΩ give 3.40 V and 3.21 V. The 5.1 kΩ divider is fine for feeding a high-impedance input, but not for powering anything that draws real current.
</details>

<details><summary>4. A 10 kΩ and 10 kΩ divider from 5 V has a 10 kΩ load connected to its midpoint. What is the output?</summary>

The lower resistor and the load are in parallel: 5 kΩ. The output is 5 × 5 / (10 + 5) = 1.67 V, not the 2.5 V of the unloaded divider. The load was as large as R2, so the output dropped by a third.
</details>

## Go deeper

**Try it on a real bench.** Build the 15 kΩ and 10 kΩ divider on a breadboard from a 12 V supply (or scale it to 5 V and use 1.5 kΩ and 1 kΩ). Measure the output with a multimeter, then connect resistors of 1 MΩ, 100 kΩ and 10 kΩ across the bottom resistor and compare with the numbers above. A multimeter has an input resistance of its own on its voltage ranges, so it loads the circuit a little too. That is the same effect you are measuring, and a good reason to look up your meter's specification.

**Where this goes next.** Reading schematics comes next, so you can follow circuits drawn by other people. After that, the amplifier and ADC chapters use dividers as building blocks, and the power-supply chapter shows what to use instead when a load draws real current.

**Further reading.** The Wikipedia articles listed under Sources are good short references for the derivations. For a full treatment of everything in this chapter, the first chapter of *The Art of Electronics* by Horowitz and Hill covers resistor networks, dividers and source resistance in more depth.
