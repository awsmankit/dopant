import { E12_RANGE } from '../sim/resistors.js';
import { SOURCES } from '../course/facts.js';
import { ALL_CHAPTERS, chapterNumber } from '../course/curriculum.js';
import { Term } from '../reader/Glossary.jsx';

const NEXT = ALL_CHAPTERS[ALL_CHAPTERS.findIndex((c) => c.id === 'voltage-current-resistance') + 1];

const distinct = (values) => new Set(values).size;

export const chapter = {
  id: 'voltage-current-resistance',
  title: 'Voltage, current and resistance',
  summary:
    'The three quantities behind every circuit, from a 9 V battery to the power rails of an AI accelerator.',
  steps: [
    {
      id: 'loop',
      title: 'Current needs a complete loop',
      bench: { supply: 'battery9', ohms: 1000, led: 'none', switchClosed: false, meter: { mode: 'mA' }, meterModes: ['mA'] },
      intro: (
        <>
          <p>
            Electric current is electric charge on the move. In a metal wire, the charges are
            electrons. Current only flows when there is an unbroken path from one terminal of the
            supply, through the parts, and back to the other terminal.
          </p>
          <p>
            On the bench: a 9 V battery, a switch (S1) and a 1 kΩ resistor (R1). V stands for volts,
            the unit of how hard a supply pushes. A resistor holds current back, and its strength is
            measured in ohms (Ω). The k stands for kilo, a thousand, so that's 1,000 ohms. The
            multimeter is set to measure current, so it's wired into the loop at J1. Open the list of
            labels under the board if you want to know what any of them mean.
          </p>
        </>
      ),
      task: {
        text: 'Close switch S1. Click it on the board, or use the button under it.',
        check: ({ bench }) => bench.switchClosed,
      },
      debrief: (
        <>
          <p>
            The meter reads 9.000 mA. The m stands for milli, a thousandth, so that's nine
            thousandths of an ampere (amp, A), the unit of current. Open the switch again and the
            reading falls to zero, even though the gap is tiny. A break anywhere stops the current
            everywhere in the loop.
          </p>
          <p>
            Current is not used up on the way round. In a single loop, the same 9 mA flows through
            the battery, the switch, the resistor and the meter.
          </p>
          <aside className="aside">
            The dots show <em>conventional current</em>, which by long-standing convention flows from
            + to −. Electrons actually drift the other way, and slowly: well under a millimetre per
            second in a wire like this. What travels fast is the electrical push, not the
            electrons.
          </aside>
        </>
      ),
    },

    {
      id: 'push',
      title: 'Voltage is the push',
      bench: { supply: 'bench', volts: 2, ohms: 1000, led: 'none', switchClosed: true, meter: { mode: 'mA' }, meterModes: ['mA'], allowSwitch: false },
      record: true,
      notebook: true,
      intro: (
        <>
          <p>
            Voltage is the difference in electrical potential between two points. Think of it as
            how hard the supply pushes charge around the loop. It's measured in volts (V).
          </p>
          <p>
            The battery is swapped for a bench power supply that you can set anywhere from 0 to 12 V.
            The resistor stays at 1 kΩ.
          </p>
          <p>
            Everything on this bench is DC, direct current: the supply pushes steadily in one
            direction. The mains power in a wall socket is AC, alternating current: it swings back
            and forth, completing 50 or 60 full cycles every second depending on the country. Chips
            run on DC.
          </p>
        </>
      ),
      task: {
        text: 'Record the current at three or more different supply voltages.',
        check: ({ log }) =>
          distinct(
            log
              .filter((e) => e.step === 'push' && e.mode === 'mA' && e.ohms === 1000)
              .map((e) => e.supplyVolts),
          ) >= 3,
      },
      debrief: (
        <p>
          Your points fall on a straight line through zero. Double the voltage and the current
          doubles; halve it and the current halves. For a resistor, current is proportional to
          voltage.
        </p>
      ),
    },

    {
      id: 'resist',
      title: 'Resistance pushes back',
      bench: {
        supply: 'bench',
        volts: 6,
        ohms: 1000,
        led: 'none',
        switchClosed: true,
        meter: { mode: 'mA' },
        meterModes: ['mA'],
        allowSwitch: false,
        resistorChoices: [1000, 2200, 4700],
      },
      record: true,
      notebook: true,
      intro: (
        <p>
          Resistance is how strongly a part opposes current. It's measured in ohms (Ω). A
          resistor is a part made to have one exact resistance, so it can set how much current flows.
        </p>
      ),
      prediction: {
        question:
          'At 6 V, the 1 kΩ resistor lets 6 mA through. If you swap in a 2.2 kΩ resistor, the current will…',
        options: [
          { text: 'Rise above 6 mA' },
          { text: 'Stay at 6 mA, because the supply sets the current' },
          { text: 'Fall to exactly 3 mA' },
          { text: 'Fall below 3 mA', correct: true },
        ],
        explain: (
          <p>
            The resistance went up 2.2 times, so the current falls to 1/2.2 of what it was:
            6 mA ÷ 2.2 = 2.73 mA. That's a little under half.
          </p>
        ),
      },
      task: {
        text: 'Keep the supply at 6 V, fit the 2.2 kΩ resistor and record a reading.',
        check: ({ log }) =>
          log.some((e) => e.step === 'resist' && e.mode === 'mA' && e.ohms === 2200 && e.supplyVolts === 6),
      },
      debrief: (
        <>
          <div className="formula" role="note" aria-label="Ohm's law: current equals voltage divided by resistance">
            <span className="formula__eq">I = V ÷ R</span>
            <span className="formula__where">current in amps, voltage in volts, resistance in ohms</span>
          </div>
          <p>
            This is Ohm's law. Engineers use a shortcut with it on the bench every day: volts divided
            by kilohms gives milliamps. 9 V across 1 kΩ is 9 mA; 6 V across 2.2 kΩ is 2.73 mA.
          </p>
          <p>
            Resistors are too small to print a value on, so it's coded in coloured bands. Read them
            from the end without the gold band: digit, digit, number of zeros, then <Term name="Tolerance">tolerance</Term>.
            2.2 kΩ is red (2), red (2), red (two zeros), gold (±5%).
          </p>
          <p>
            What sets a part's resistance? Its material, and its shape: a longer or thinner
            conductor resists more. Copper resists very little, which is why wires are made of it.
            This matters all the way up to chips: the copper wiring inside a processor is so thin
            that its resistance limits how fast signals can cross the chip.
          </p>
        </>
      ),
    },

    {
      id: 'voltmeter',
      title: 'Measuring voltage',
      bench: { supply: 'battery9', ohms: 1000, led: 'none', switchClosed: false, meter: { mode: 'V' }, meterModes: ['V'] },
      intro: (
        <>
          <p>
            A voltmeter reads the difference in voltage between its two probes. You touch the probes
            across a part without breaking the circuit. That's measuring <em>in parallel</em>.
          </p>
          <p>
            Measuring current is the opposite: you break the loop and put the meter into it, <em>in
            series</em>, as on the last three steps. Never put a meter set to current straight
            across a supply. Inside, it's close to a plain wire, so it makes a short circuit and
            blows the meter's <Term name="Fuse">fuse</Term>.
          </p>
          <p>
            Voltage only exists <em>between</em> two points. So engineers pick one point as the
            reference, call it <em>ground</em>, and define it as 0 V. "The voltage at B" means the
            voltage between B and ground.
          </p>
          <p>
            The test points are P (supply +), A, B and G (ground). The red probe goes to the point
            you expect to be more positive.
          </p>
        </>
      ),
      task: {
        text: 'Leave S1 open and measure across it: red probe on P, black probe on A.',
        check: ({ bench }) =>
          bench.meter.mode === 'V' && bench.meter.red === 'P' && bench.meter.black === 'A' && !bench.switchClosed,
      },
      debrief: (
        <>
          <p>
            All 9 V sits across the open switch. No current flows, so the resistor drops nothing,
            and A is at the same 0 V as ground. The whole supply voltage appears across the gap.
          </p>
          <p>
            Now close S1 and measure again. Across the switch you'll read 0 V, and across the
            resistor (A to G) the full 9 V. Going round any loop, the voltage drops always add up to
            the supply voltage. This is <em>Kirchhoff's voltage law</em>.
          </p>
        </>
      ),
    },

    {
      id: 'led',
      title: 'Add an LED',
      bench: { supply: 'usb5', ohms: 220, led: 'forward', switchClosed: true, meter: { mode: 'V' } },
      intro: (
        <>
          <p>
            An LED (light-emitting diode) is the first part on this bench that isn't a resistor.
            Here it's in the loop with a 220 Ω resistor, powered from 5 V USB.
          </p>
        </>
      ),
      prediction: {
        question: 'How much current flows through the LED?',
        options: [
          { text: '22.7 mA, because 5 V ÷ 220 Ω = 22.7 mA' },
          { text: 'About 14 mA', correct: true },
          { text: 'About 30 mA' },
        ],
        explain: (
          <p>
            Once an LED is conducting, it holds a fairly steady voltage across itself: about 1.9 V
            for this red one. The resistor only gets what's left: (5 − 1.94) V ÷ 220 Ω = 13.9 mA.
            You can't apply Ohm's law to the whole loop when the loop contains something that
            isn't a resistor.
          </p>
        ),
      },
      task: {
        text: 'Measure the voltage across the LED (B to G) and across the resistor (A to B).',
        check: ({ bench }) => bench.events['measured:B-G'] && bench.events['measured:A-B'],
      },
      debrief: (
        <>
          <p>
            About 1.94 V across the LED and 3.06 V across the resistor. Together they make 5 V,
            as Kirchhoff's law says they must. The LED's share is its <em>forward voltage</em>.
          </p>
          <div className="formula" role="note" aria-label="LED current equals supply voltage minus LED voltage, divided by resistance">
            <span className="formula__eq">I = (V<sub>supply</sub> − V<sub>LED</sub>) ÷ R</span>
            <span className="formula__where">the resistor sets the current; the LED takes a fixed share of the voltage</span>
          </div>
          <p>
            This LED's datasheet gives 1.9 V typical at 10 mA, and up to 2.3 V from one part to
            the next. Green, blue and white LEDs need more, roughly 2 to 3.5 V depending on the
            colour.
          </p>
        </>
      ),
    },

    {
      id: 'polarity',
      title: 'One way only',
      bench: { supply: 'battery9', ohms: 680, led: 'forward', switchClosed: true, meter: { mode: 'mA' }, allowFlip: true },
      intro: (
        <>
          <p>
            A diode lets current through in one direction only. An LED is a diode that gives off
            light when current flows forward, from its anode (+) to its cathode (−).
          </p>
          <p>
            On a real LED, the cathode has the shorter leg, and the rim of the plastic case has a
            flat spot on that side. On the board, look for the flat line on the LED's rim.
          </p>
        </>
      ),
      task: {
        text: 'Turn the LED around and watch the meter. Then turn it back.',
        check: ({ bench }) => bench.events.ledReversed && bench.led === 'forward',
      },
      debrief: (
        <p>
          Reversed, the LED blocks current completely, and the full 9 V appears across it. That's
          more than the 5 V reverse voltage this LED is rated for, so on a real bench you could
          damage it this way. Direction matters for LEDs and other diodes, for electrolytic
          <Term name="Capacitor">capacitors</Term>, and for every chip you'll ever power up.
        </p>
      ),
    },

    {
      id: 'power',
      title: 'Power and heat',
      bench: {
        supply: 'usb5',
        ohms: 220,
        led: 'forward',
        switchClosed: true,
        meter: { mode: 'mA' },
        resistorChoices: [0, 47, 100, 220, 470],
        showPower: true,
      },
      intro: (
        <>
          <p>
            Any part with a voltage across it and a current through it turns electrical energy into
            heat (and, in an LED, some light). The rate is power: voltage times current, measured
            in watts (W).
          </p>
          <div className="formula" role="note" aria-label="Power equals voltage times current">
            <span className="formula__eq">P = V × I</span>
            <span className="formula__where">power in watts, voltage in volts, current in amps</span>
          </div>
          <p>
            Every part has limits, listed in its datasheet. This LED is rated for at most 30 mA and
            75 mW. A standard small resistor handles 0.25 W.
          </p>
        </>
      ),
      task: {
        text: 'Swap the resistor for a plain wire and see what happens.',
        check: ({ bench }) => bench.events.ledBlown,
      },
      debrief: (
        <>
          <p>
            With no resistor, nothing limits the current. It jumped to about half an amp, more
            than 16 times the LED's limit, and the LED failed. A real one might flash brightly and
            die, or just go dark. Either way it's finished.
          </p>
          <p>
            That's why an LED always needs a series resistor. Fit a new LED and try the other
            values to see how close each one runs to the limits.
          </p>
        </>
      ),
    },

    {
      id: 'challenge',
      title: 'Challenge: design it yourself',
      bench: {
        supply: 'battery9',
        ohms: 1000,
        led: 'forward',
        switchClosed: true,
        meter: { mode: 'mA' },
        resistorChoices: [0, ...E12_RANGE],
        showPower: true,
      },
      intro: (
        <>
          <p>
            Run the LED from a 9 V battery at 10 mA, give or take 1 mA. The resistor drawer only
            has standard values, as on a real bench, so you won't find an exact match.
          </p>
          <p>Work it out on paper first, then fit your choice and check it.</p>
        </>
      ),
      challenge: {
        evaluate: ({ bench, result }) => {
          const mA = result.current * 1000;
          if (bench.ledBlown) return { ok: false, message: 'The LED has failed. Fit a new one and try a larger resistor.' };
          if (!bench.switchClosed) return { ok: false, message: 'S1 is open, so no current flows. Close it to test your design.' };
          if (bench.led !== 'forward') return { ok: false, message: 'The LED is in backwards.' };
          if (mA > 11) return { ok: false, message: `${mA.toFixed(1)} mA is too much current. A larger resistor will bring it down.` };
          if (mA < 9) return { ok: false, message: `${mA.toFixed(1)} mA is too little current. A smaller resistor will raise it.` };
          return { ok: true, message: `${mA.toFixed(1)} mA. That's within the target.` };
        },
        hint: (
          <p>
            Work backwards from Ohm's law. The LED takes about 1.9 V, so the resistor has to drop
            9 − 1.9 = 7.1 V while 10 mA flows through it. Then R = 7.1 V ÷ 0.010 A = ?
          </p>
        ),
      },
      debrief: (
        <p>
          The exact answer is 710 Ω, but 680 Ω is the nearest standard value and gives 10.4 mA.
          That's close enough: LED forward voltages vary more than that from one part to the next.
          Choosing the nearest standard value, then checking it still meets the target, is how
          real designs are done.
        </p>
      ),
    },

    {
      id: 'real',
      title: 'Build it for real',
      bench: { supply: 'battery9', ohms: 680, led: 'forward', switchClosed: true, meter: { mode: 'mA' } },
      final: true,
      intro: (
        <>
          <p>
            The parts for this circuit cost a few dollars. A basic multimeter costs a bit more, and
            it's the tool you'll use most. You need:
          </p>
          <ul className="parts">
            <li>a solderless breadboard and a few jumper wires</li>
            <li>5 mm red LEDs (buy a pack; you'll break some)</li>
            <li>a kit of ¼ W resistors in <Term name="E12 / E24 series">E12</Term> values</li>
            <li>a 9 V battery with a snap clip, and a small slide switch</li>
            <li>a basic digital multimeter</li>
          </ul>
          <p>
            Everything in this chapter is low voltage and safe to handle. Mains power is not: never
            experiment with anything that plugs into the wall.
          </p>
          <p>
            Build the challenge circuit and measure it the way you did here. Your numbers will be
            a little different: a fresh 9 V battery often reads above 9 V and drops as it runs down
            and under load, and each LED's forward voltage is slightly different. When those
            differences make sense to you, you're thinking like a hardware engineer.
          </p>
          <h3 className="pad__subhead">How this simulator works</h3>
          <p className="small">
            Resistors follow Ohm's law exactly. The LED is a standard diode model fitted to the{' '}
            <a href={SOURCES.wp7113id.url} target="_blank" rel="noreferrer">
              Kingbright WP7113ID datasheet
            </a>{' '}
            (1.9 V at 10 mA; 30 mA, 75 mW and 5 V reverse limits). Supplies are ideal, so they don't
            sag under load. The points where parts fail are simplified: real parts degrade
            gradually above their ratings.
          </p>
          <h3 className="pad__subhead">Coming next</h3>
          <p>
            <a href={`#/chapter/${NEXT.id}`}>Chapter {NEXT.number}: {NEXT.title}</a> gives you the few maths tools
            electronics leans on: prefixes, ratios and graphs, each as a drawing. Then{' '}
            <a href="#/chapter/series-parallel-dividers">chapter {chapterNumber('series-parallel-dividers')}</a> puts more
            than one part in the circuit.
          </p>
        </>
      ),
    },
  ],
};
