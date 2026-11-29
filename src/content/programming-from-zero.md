---
title: "Programming from zero: your first Arduino sketch"
summary: For someone who has never written code. Install the Arduino IDE, upload Blink, read it word by word, then use variables, if and else, the Serial Monitor, and bits, bytes and hex.
level: foundation
minutes: 25
format: lessons
prerequisites: [diodes-leds]
needs:
  - what a voltage is, and that 0 V and 5 V are two different levels | voltage-current-resistance
  - a resistor limits current, and two resistors can hold a wire at a voltage | series-parallel-dividers
  - an LED needs a series resistor and lights one way round | diodes-leds
reviewed: 2026-11-29
sources:
  - Arduino IDE 2, downloading and installing (Arduino documentation) | https://docs.arduino.cc/software/ide-v2/tutorials/getting-started/ide-v2-downloading-and-installing/
  - Arduino IDE 2, getting started and uploading a sketch (Arduino documentation) | https://docs.arduino.cc/software/ide-v2/tutorials/getting-started-ide-v2/
  - Arduino IDE 2, using the Serial Monitor tool (Arduino documentation) | https://docs.arduino.cc/software/ide-v2/tutorials/ide-v2-serial-monitor/
  - Blink, built-in example (Arduino documentation) | https://docs.arduino.cc/built-in-examples/basics/Blink/
  - Button, built-in example (Arduino documentation) | https://docs.arduino.cc/built-in-examples/digital/Button/
  - Arduino language reference, int | https://docs.arduino.cc/language-reference/en/variables/data-types/int/
  - Arduino language reference, bool | https://docs.arduino.cc/language-reference/en/variables/data-types/bool/
  - Arduino language reference, byte | https://docs.arduino.cc/language-reference/en/variables/data-types/byte/
  - Arduino language reference, void | https://docs.arduino.cc/language-reference/en/variables/data-types/void/
  - Arduino language reference, semicolon | https://docs.arduino.cc/language-reference/en/structure/further-syntax/semicolon/
  - Arduino language reference, curly braces | https://docs.arduino.cc/language-reference/en/structure/further-syntax/curlyBraces/
  - Arduino language reference, single-line comment | https://docs.arduino.cc/language-reference/en/structure/further-syntax/singleLineComment/
  - Arduino language reference, if | https://docs.arduino.cc/language-reference/en/structure/control-structure/if/
  - Arduino language reference, else | https://docs.arduino.cc/language-reference/en/structure/control-structure/else/
  - Arduino language reference, Serial.print() | https://docs.arduino.cc/language-reference/en/functions/communication/serial/print/
  - Arduino language reference, Serial.println() | https://docs.arduino.cc/language-reference/en/functions/communication/serial/println/
  - Arduino language reference, integer constants (0b, 0x and a leading 0) | https://docs.arduino.cc/language-reference/en/variables/constants/integerConstants/
  - Arduino language reference, bitshift left (<<) | https://docs.arduino.cc/language-reference/en/structure/bitwise-operators/bitshiftLeft/
  - ATmega48A/PA/88A/PA/168A/PA/328/P datasheet DS40002061B (Microchip, 2020) | https://ww1.microchip.com/downloads/aemDocuments/documents/MCU08/ProductDocuments/DataSheets/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf
---

## Why this matters

So far you have switched LEDs with wires. From the next chapter on, a small chip switches them for you, following a list of instructions you write. This chapter teaches you to write and read that list. It is also how every chip, up to an AI accelerator, is told what to do.

## What you will be able to do

- Upload a sketch to an Arduino and read it line by line.
- Use a variable, an if and else, and Serial.print to see inside.
- Read a byte in binary and hex, and say what `1 << 5` means.

## A program is a list of steps

A **program** is a list of instructions. The chip runs them one at a time, top to bottom, unless a line tells it to go somewhere else. An Arduino program is called a **sketch**. Predict: if you swap two lines of Blink, does the LED still blink? Drag the lines and check.

```figure
id: program-line-order
kind: interactive
what: Four code lines from Blink's loop (digitalWrite(LED_BUILTIN, HIGH), delay(1000), digitalWrite(LED_BUILTIN, LOW), delay(1000)), each with a plain label (LED on, wait 1 s, LED off, wait 1 s) and a grab handle. The learner drags a line up or down to reorder it. Below, a timeline from 0 to 4 s shows the LED level over two passes of the loop, a lamp shows the LED, and a panel says what a person would see. Blink's order gives 1 s on and 1 s off; on, off, wait, wait looks off all the time.
teaches: The chip runs lines strictly in order, so the same lines in a different order do something different.
```

## From your computer to the board

You write sketches in the free **Arduino IDE** (integrated development environment), from arduino.cc/en/software. Plug the board in with a USB cable and pick it from the board list. **Verify** (the tick) checks the sketch and turns it into the chip's own code; **Upload** (the arrow) does that and sends it to the board.

```figure
id: ide-upload-steps
kind: interactive
what: A simplified Arduino IDE 2 window with a tick (Verify) and an arrow (Upload) at the top left, a board list beside them, the Blink sketch in the editor with line numbers, and a console at the bottom. To the right, an Arduino Uno drawing with a USB socket and a loose USB plug the learner drags into it; the board then appears in bold in the list. The learner clicks Verify and Upload in the drawing; after a good upload the board's LED marked L blinks. Clicking the semicolon at the end of line 6 deletes it, and Verify then shows a compile error that points at line 7.
teaches: The order of work is plug in, Verify, Upload; Upload needs a board; and a compile error often points at the line after the real mistake.
```

<details class="more"><summary>More detail: installing, and when the board does not show up</summary>

The Arduino documentation lists Windows 10 or newer, macOS 10.15 or newer and 64-bit Linux. On Windows run the downloaded installer; on macOS copy the app into Applications; on Linux make the AppImage file executable. If the board is not found automatically, choose "Select other board and port..." in the board list, or use Tools > Board and Tools > Port. Blink is built in: File > Examples > 01.Basics > Blink.

</details>

## Blink, word by word

A **function** is a named group of steps between curly braces `{ }`. Blink has two: `setup()` runs once, `loop()` runs forever. A **call** such as `delay(1000)` runs a function, and the values in its parentheses are **arguments**. A semicolon ends each instruction. Click any word.

```figure
id: blink-word-by-word
kind: interactive
what: The Blink sketch in a code panel, shortened from the official example: a comment, void setup() with pinMode(LED_BUILTIN, OUTPUT), a comment, and void loop() with digitalWrite HIGH, delay(1000), digitalWrite LOW, delay(1000). Every word and symbol is a button. Clicking one outlines it, outlines every other word of the same kind, and a panel names it (comment, keyword, function name, function call, argument, parentheses, braces, semicolon) and explains it in one or two plain sentences.
teaches: What each part of a sketch is: comments, functions, calls, arguments, semicolons, braces and void.
```

<details class="more"><summary>More detail: void, and comments</summary>

`void` in front of a function means it gives nothing back when it finishes. Some functions do give a value back: `digitalRead(2)` gives back `HIGH` or `LOW`. A **comment** starts with `//` and runs to the end of the line. The computer ignores it, so it takes no space on the chip. Turning a line into a comment ("commenting it out") is a quick way to switch it off while you test.

</details>

## Variables are named boxes

A **variable** is a named box that holds one value. `int count = 0;` makes a box called `count` for whole numbers and puts 0 in it. The **type** says what fits: on an Uno an `int` holds −32,768 to 32,767, and a `bool` holds `true` or `false`. In code, `=` means "put into", not "equals". Step through and watch the boxes.

```figure
id: variable-boxes-step
kind: animation
what: A sketch with int count = 0, bool ledOn = false, setup() with pinMode, and loop() with count = count + 1, ledOn = !ledOn, digitalWrite(LED_BUILTIN, ledOn) and delay(1000). An arrow points at the line about to run. Beside the code, two labelled boxes show count and ledOn, flashing when they change, plus an LED lamp and a clock. The learner clicks the highlighted line, or Next, to run it; a caption says what that line did. Clicking the 0 in int count = 0 changes it to 32,766, so the second pass overflows past 32,767.
teaches: A variable is a named box; = puts a new value into it; count = count + 1 reads, adds and stores; an int has a fixed range.
```

<details class="more"><summary>More detail: why an int stops at 32,767</summary>

An `int` on an Uno is 16 bits, so it has 2<sup>16</sup> = 65,536 possible values, split between negative and positive: −32,768 to 32,767. Adding 1 to 32,767 **overflows**. The Arduino reference says the result is unpredictable and typically "rolls over" to −32,768. A `bool` uses one byte. A `byte` holds 0 to 255. `!` means "not": `!true` is `false`.

</details>

## Decisions: if and else

`if (condition) { ... }` runs the steps in its braces only when the condition is true. `else { ... }` runs when it is false. `==` asks "is it equal?". Press the drawn button and watch which branch runs.

```figure
id: if-else-button
kind: interactive
what: The loop of the official Button example, with pin numbers written in: buttonState = digitalRead(2); if (buttonState == HIGH) digitalWrite(13, HIGH); else digitalWrite(13, LOW). Beside it, a push button wired from pin 2 to 5 V with a 10 kΩ resistor from pin 2 to ground, and an LED on pin 13. Holding the button down (pointer or Space key) makes pin 2 read HIGH. The condition shows true or false, the branch that runs is highlighted and the other is greyed, and the LED lights. Clicking == swaps it for a single = and shows the bug: the LED stays on whether the button is pressed or not.
teaches: if and else choose between two sets of steps; == compares, while a single = puts a value into the box and makes the test always true.
```

<details class="more"><summary>More detail: the wiring, and the other comparisons</summary>

In the official Button example the 10 kΩ resistor holds pin 2 at 0 V (LOW) until the button joins it to 5 V (HIGH). Without a resistor the pin would read at random. The next chapter wires it the other way round, using a resistor inside the chip. Other comparisons: `!=` (not equal), `<`, `>`, `<=` and `>=`.

</details>

## Seeing inside: Serial.print

You cannot see a variable on the board. `Serial.print()` sends text back over the USB cable, and the IDE's **Serial Monitor** shows it. `Serial.begin(9600)` in `setup()` starts the link at 9600 bits per second. Click a line to comment it out, and predict what the monitor shows.

```figure
id: serial-monitor-sim
kind: interactive
what: A sketch with int count = 0, Serial.begin(9600) in setup(), and loop() with Serial.print("count = "), Serial.println(count), count = count + 1 and delay(1000). Beside it a pretend Serial Monitor prints the output as the program runs, one line a second. The learner clicks any of the four loop lines to put // in front of it. Without println everything runs onto one line; without count = count + 1 it prints 0 forever; without delay the lines pour out as fast as the serial link allows, about 87 a second while the numbers are one digit long.
teaches: Serial.print shows what a running program is doing; println ends the line; small changes to the code show up at once in the output.
```

<details class="more"><summary>More detail: print and println, and how fast text can go</summary>

`Serial.print()` sends text with no line ending. `Serial.println()` adds a line ending (two characters, a carriage return and a newline). Each character takes 10 bits on the wire (8 data bits plus a start and a stop bit). At 9600 bits per second, `count = 5` and its line ending are 11 characters: 11 × 10 ÷ 9600 = 0.0115 s, so about 87 lines a second.

</details>

## Bits, bytes and hex

A **bit** is one switch, 0 or 1. A **byte** is 8 bits, so it holds 0 to 255; each switch is worth double the one on its right. Code writes binary with `0b`. **Hex** (`0x`) has 16 digits, 0 to 9 then A = 10 to F = 15, and one hex digit covers four switches: 0xFF = 255. `1 << 5` means "1 shifted 5 places left": only bit 5 is on, which is 32, or 0x20. A **register** is a byte inside the chip whose switches control hardware.

```figure
id: byte-switch-row
kind: interactive
what: Eight toggle switches in a row labelled bit 7 to bit 0, with their values 128, 64, 32, 16, 8, 4, 2, 1 above them, grouped into two sets of four, each with its hex digit. Read-outs show the same byte in decimal, hex (0x20) and binary (0b00100000). When exactly one switch is on, a label shows it as 1 << n. A lamp above bit 5 is labelled PORTB bit 5, pin 13, and lights when bit 5 is on. The learner clicks switches to flip them.
teaches: Binary, decimal and hex are three ways to write the same byte; 1 << 5 is a byte with only bit 5 on (32, 0x20); a register is a row of switches.
```

<details class="more"><summary>More detail: the register behind pin 13</summary>

On the Uno's ATmega328P chip, Arduino pin 13 is bit 5 of a register called PORTB (the datasheet names the pin PB5). When pin 13 is an output, setting that switch to 1 puts the pin at 5 V. `digitalWrite(13, HIGH)` does exactly that for you. The left shift doubles a number once per place, so `1 << n` is 2 multiplied by itself n times: `1 << 3` = 8, `1 << 8` = 256.

</details>

## Common mistakes

- **A missing semicolon.** The error often points at the next line, so look just above it.
- **`=` instead of `==` in an if.** One `=` puts a value into the box, and the test is always true.
- **Braces that do not match.** Every `{` needs a `}`.
- **The Serial Monitor at a different speed** from `Serial.begin()`. Set both to 9600.
- **An int that grows past 32,767.** It overflows.
- **A leading zero.** `010` is not ten: a leading 0 means base 8, so it is 8.

## Check yourself

<details><summary>1. In Blink, someone moves the second delay(1000) up, so loop() reads: LED on, wait, wait, LED off. What does the LED appear to do, and why?</summary>

It looks on all the time. It is on for 2 seconds, then goes off, but loop() starts again at once and the first line turns it straight back on. It is off for only a few microseconds, far too short to see.
</details>

<details><summary>2. A sketch has int n = 5; above setup(), Serial.begin(9600); inside setup(), and this loop: Serial.println(n); n = n + 2; delay(1000); What does the Serial Monitor show in the first three seconds?</summary>

5, then 7, then 9, each on its own line. Each pass prints n, then adds 2 to the box, then waits a second.
</details>

<details><summary>3. Why does if (x = 10) always run its braces, and how do you fix it?</summary>

A single `=` puts 10 into x, and a non-zero value counts as true, so the test passes every time (the Arduino reference warns about exactly this). Write `if (x == 10)` to ask whether x equals 10.
</details>

<details><summary>4. Write 0b00001010 in decimal and in hex.</summary>

Only the switches worth 8 and 2 are on: 8 + 2 = 10. The left four switches are all 0, so the first hex digit is 0; the right four make 10, which is A. So 0x0A.
</details>

<details><summary>5. What is 1 << 3? What byte has only bits 5 and 3 on, in decimal and hex?</summary>

`1 << 3` = 8 (2 × 2 × 2). Bits 5 and 3 together: 32 + 8 = 40. In hex, the left four switches hold 2 (bit 5 is worth 2 within that group) and the right four hold 8, so 0x28.
</details>

<details><summary>6. An int count starts at 0 on an Uno and goes up by 1 every second. Roughly when does it go wrong?</summary>

After 32,767 seconds the next + 1 overflows. 32,767 ÷ 3,600 = 9.1, so after about 9 hours. A bigger type, or a check before adding, avoids it.
</details>

## Go deeper

**Try it.** In the IDE, open File > Examples: 01.Basics > Blink and DigitalReadSerial, then 02.Digital > Button. Change one number at a time and predict before you upload.

**Look words up** in the Arduino language reference (under Sources): every keyword in this chapter has a short page with an example.

**Next chapter:** the Uno's chip, its pins and registers, and how to keep a sketch responsive while it waits.
