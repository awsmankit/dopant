import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { ExplorableDoc, Hot, ChipRow, StepBadge } from './ExplorableDoc.jsx';
import { useExplorer } from './explorer.js';
import { Place, Diode, RailFlag, Ground } from './symbols.jsx';

// A simplified, illustrative map of the Arduino Uno Rev3 schematic (UNO-TH_Rev3e). Regions sit where the
// chapter describes them (power along the top, USB chip on the left, the ATmega328P in the middle,
// headers on the right); positions and the drawing are not a copy of Arduino's sheet.

// [id, x, y, w, h, title, lines]
const BLOCKS = [
  ['x1', 56, 52, 74, 44, 'X1', ['DC jack']],
  ['u1', 262, 48, 96, 50, 'U1', ['regulator', '→ +5V']],
  ['u2', 452, 48, 96, 50, 'U2', ['regulator', '→ +3V3']],
  ['x2', 46, 196, 54, 96, 'X2', ['USB', 'connector']],
  ['u3', 124, 166, 104, 150, 'U3', ['ATMEGA16U2-MU', 'USB to serial']],
  ['y1', 124, 340, 104, 58, 'Y1 16 MHz', ['crystal, 2 × 22 pF', '+ 1 MΩ']],
  ['reset', 250, 152, 74, 58, 'RESET', ['button +', 'pull-up']],
  ['decap', 250, 222, 74, 40, '100 nF', ['decoupling']],
  ['y2', 250, 290, 74, 66, '16 MHz', ['resonator', 'CSTCE16M0V53']],
  ['zu4', 352, 152, 140, 236, 'ZU4', ['ATMEGA328P-PU', 'main controller']],
  ['led', 300, 408, 190, 44, 'LED indicators', ['with series resistors']],
  ['hdrd', 640, 140, 112, 188, 'Digital header', ['IO0 … IO13']],
  ['hdra', 640, 348, 112, 76, 'Analog header', ['AD0 … AD5']],
];
const BY = Object.fromEntries(BLOCKS.map((b) => [b[0], b]));

const STEPS = {
  s1: { n: 1, title: '1. Find power and ground', body: 'Along the top: the DC jack X1, diode D1 giving VIN, regulator U1 making the +5V rail, and U2 making +3V3 from it. GND symbols everywhere are one net.', lights: ['x1', 'd1', 'u1', 'u2', 'rails'] },
  s2: { n: 2, title: '2. Find the inputs and outputs', body: 'Inputs: the USB connector on the left, the DC jack and the reset button. Outputs: the header sockets on the right, digital pins 0 to 13 and analog AD0 to AD5.', lights: ['x2', 'x1', 'reset', 'hdrd', 'hdra'] },
  s3: { n: 3, title: '3. Find the main ICs', body: 'Two chips: ZU4, the ATMEGA328P-PU that runs your sketch, and U3, the ATMEGA16U2-MU that handles USB. The part numbers tell you which is which.', lights: ['zu4', 'u3'] },
  s4: { n: 4, title: '4. Identify the sub-circuits', body: 'The 16 MHz resonator at the 328P clock pins, the reset button with its pull-up, the 100 nF decoupling capacitors by the supply pins, the LED indicator resistors, and the 16U2’s own crystal with two 22 pF capacitors and a 1 MΩ resistor.', lights: ['y2', 'reset', 'decap', 'led', 'y1'] },
  s5: { n: 5, title: '5. Trace one signal', body: 'Start at the header socket IO13. Its net label IO13 appears again at pin 19 of ZU4, which the datasheet calls PB5: the same name is the same net, even with no wire drawn between them.', lights: ['hdrd', 'io13', 'zu4'] },
};

const INFO = {
  x1: 'The DC jack: 7 to 12 V in from a power adapter.',
  d1: 'Diode D1 after the DC jack. Its output is the VIN net.',
  u1: 'Regulator U1. Its output is the +5V rail.',
  u2: 'Regulator U2, producing the +3V3 rail.',
  rails: 'Power symbols +5V, +3V3, VIN and GND. Each name is one net, wherever it appears.',
  x2: 'The USB connector, the main input for power and data from the computer.',
  u3: 'U3, ATMEGA16U2-MU: a second microcontroller that turns USB into the serial link to the 328P.',
  y1: 'The 16U2’s clock: a 16 MHz crystal with two 22 pF capacitors and a 1 MΩ resistor.',
  reset: 'The reset button to GND with a pull-up on the reset pin (pin 1, PC6).',
  decap: '100 nF capacitors from the supply pins to GND, drawn beside the chip.',
  y2: 'A three-terminal ceramic resonator, CSTCE16M0V53-R0 16MHZ, in place of a crystal and two capacitors.',
  zu4: 'ZU4, ATMEGA328P-PU: the main controller that runs your sketch. Pin 19 is PB5.',
  led: 'The indicator LEDs and their series resistors.',
  hdrd: 'The digital header: sockets for IO0 to IO13.',
  hdra: 'The analog header: sockets AD0 to AD5.',
  io13: 'Net IO13: the label at the header and the label at pin 19 make one net.',
};
const TITLES = { d1: 'D1', rails: 'Power symbols', io13: 'Net IO13' };

export default function UnoSchematicAnnotated() {
  const related = (id) => STEPS[id]?.lights ?? [];
  const ex = useExplorer({ related, track: Object.keys(STEPS) });
  const stepIds = Object.keys(STEPS);
  const cur = stepIds.indexOf(ex.selected);
  const lit = (id) => ex.lit.has(id);
  const anyLit = ex.lit.size > 0;
  const op = (id) => (anyLit && !lit(id) ? 0.3 : 1);
  const step = STEPS[ex.active];

  const items = {
    ...Object.fromEntries(Object.entries(STEPS).map(([id, s]) => [id, { tag: `Step ${s.n} of 5`, tone: ui.ok, title: s.title, body: s.body }])),
    ...Object.fromEntries(Object.entries(INFO).map(([id, body]) => [id, { tag: 'On the sheet', title: TITLES[id] ?? `${BY[id][5]}${BY[id][6][0] ? ` · ${BY[id][6][0]}` : ''}`, body }])),
  };
  const intro = {
    title: 'A crowded sheet, five steps',
    body: 'Click the numbered circles 1 to 5. Each step of the reading method lights the part of the sheet it looks at. Hover any block to see what it is.',
  };


  const colW = 740 / 8;
  const rowH = 440 / 5;

  return (
    <FigureFrame
      title="The five-step method on the Arduino Uno schematic"
      hint="Click the numbered circles 1 to 5 in order: each step of the method lights its part of the sheet."
      caption="A one-sheet schematic with a hundred parts yields to the method: power first, then inputs and outputs, then the two chips, then the small sub-circuits, then one signal traced end to end, IO13 to pin 19."
      illustrative="A simplified map of the Uno Rev3 sheet (UNO-TH_Rev3e) with regions placed as the chapter describes; positions, the grid cells and the drawing are this redraw's, not Arduino's artwork. Open the real PDF to compare."
      description={`Simplified Uno schematic map on a sheet with a border grid, columns 1 to 8 and rows A to E. Power along the top (X1 DC jack, D1, VIN, U1 to +5V, U2 to +3V3), the USB connector X2 and USB chip U3 (ATMEGA16U2-MU) with its 16 MHz crystal on the left, the ATMEGA328P-PU (ZU4) in the middle with its resonator, reset and decoupling, LED indicators below, and the digital and analog headers on the right. The net IO13 joins the header to pin 19 (PB5). ${step ? `Showing ${step.title}.` : ''}`}
      controls={
        <>
          <Button onClick={() => ex.select(stepIds[Math.max(0, cur - 1)])} disabled={cur <= 0}>
            Back
          </Button>
          <Button primary onClick={() => ex.select(stepIds[Math.min(4, cur + 1)])} disabled={cur >= 4}>
            {cur < 0 ? 'Start at step 1' : 'Next step'}
          </Button>
        </>
      }
    >
      <ExplorableDoc
        ex={ex}
        items={items}
        intro={intro}
        scrollMin={600}
        minDrawing={520}
        panelWidth={250}
        below={<ChipRow ex={ex} ids={stepIds} items={items} label="Reading steps" render={(id) => STEPS[id].title} />}
      >
        <svg className="fk-svg" viewBox="0 0 800 500" role="group" aria-label="Simplified Arduino Uno schematic map">
          {/* sheet and border grid */}
          <rect x="10" y="10" width="780" height="480" fill="#fff" stroke={ui.ink} strokeWidth="1.5" />
          <rect x="30" y="30" width="740" height="440" fill="none" stroke={ui.ink2} />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={`c${i}`} fill={ui.ink2} fontSize="10" textAnchor="middle">
              <text x={30 + colW * (i + 0.5)} y="24">
                {i + 1}
              </text>
              <text x={30 + colW * (i + 0.5)} y="484">
                {i + 1}
              </text>
              {i > 0 && <line x1={30 + colW * i} x2={30 + colW * i} y1="10" y2="30" stroke={ui.ink2} />}
              {i > 0 && <line x1={30 + colW * i} x2={30 + colW * i} y1="470" y2="490" stroke={ui.ink2} />}
            </g>
          ))}
          {'ABCDE'.split('').map((r, i) => (
            <g key={r} fill={ui.ink2} fontSize="10" textAnchor="middle">
              <text x="20" y={30 + rowH * (i + 0.5) + 4}>
                {r}
              </text>
              <text x="780" y={30 + rowH * (i + 0.5) + 4}>
                {r}
              </text>
              {i > 0 && <line x1="10" x2="30" y1={30 + rowH * i} y2={30 + rowH * i} stroke={ui.ink2} />}
              {i > 0 && <line x1="770" x2="790" y1={30 + rowH * i} y2={30 + rowH * i} stroke={ui.ink2} />}
            </g>
          ))}
          <g>
            <rect x="612" y="436" width="156" height="32" fill="#fff" stroke={ui.ink2} />
            <text x="620" y="450" fontSize="9.5" fontWeight="800" fill={ui.ink}>
              UNO-TH_Rev3e (simplified)
            </text>
            <text x="620" y="462" fontSize="9" fill={ui.ink2}>
              title block: name, revision, date
            </text>
          </g>

          {/* power wiring */}
          <Hot id="d1">
            {() => (
              <g opacity={op('d1')}>
                <rect x="140" y="58" width="60" height="30" fill="transparent" />
                <Place x={140} y={74} rot={-90}>
                  <Diode c={lit('d1') ? ui.accent : ui.ink} />
                </Place>
                <text x="170" y="56" textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.ink}>
                  D1
                </text>
              </g>
            )}
          </Hot>
          <Hot id="rails">
            {() => {
              const c = lit('rails') ? ui.accent : ui.ink;
              return (
                <g opacity={op('rails')}>
                  <path d="M130,74 L140,74 M200,74 L262,74 M358,74 L452,74 M548,74 L600,74" stroke={c} strokeWidth="2" fill="none" />
                  <circle cx="228" cy="74" r="3.5" fill={c} />
                  <circle cx="400" cy="74" r="3.5" fill={c} />
                  <Place x={228} y={74}>
                    <RailFlag name="VIN" c={c} fontSize={11} />
                  </Place>
                  <Place x={400} y={74}>
                    <RailFlag name="+5V" c={c} fontSize={11} />
                  </Place>
                  <Place x={600} y={74}>
                    <RailFlag name="+3V3" c={c} fontSize={11} />
                  </Place>
                  <path d="M310,98 L310,108 M500,98 L500,108" stroke={c} strokeWidth="2" />
                  <Place x={310} y={108}>
                    <Ground c={c} />
                  </Place>
                  <Place x={500} y={108}>
                    <Ground c={c} />
                  </Place>
                </g>
              );
            }}
          </Hot>

          {BLOCKS.map(([id, x, y, w, h, title, lines]) => (
            <Hot key={id} id={id}>
              {() => (
                <g opacity={op(id)} style={{ transition: 'opacity 200ms' }}>
                  <rect x={x} y={y} width={w} height={h} rx="4" fill={id === 'zu4' || id === 'u3' ? '#f6e7cf' : '#fffaf0'} stroke={lit(id) ? ui.accent : ui.ink} strokeWidth={lit(id) ? 3 : 1.5} />
                  <text x={x + w / 2} y={y + (h > 80 ? 22 : h / 2 - (lines.length ? 6 : -4))} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>
                    {title}
                  </text>
                  {lines.map((t, i) => (
                    <text key={t} x={x + w / 2} y={y + (h > 80 ? 22 : h / 2 - 6) + 14 * (i + 1)} textAnchor="middle" fontSize="10" fill={ui.ink2}>
                      {t}
                    </text>
                  ))}
                </g>
              )}
            </Hot>
          ))}

          {/* the 328P pins named in the text */}
          <g fontSize="9.5" fill={ui.ink2} opacity={op('zu4')}>
            <text x="356" y="174">1 RESET</text>
            <text x="356" y="246">7 VCC · 8 GND</text>
            <text x="356" y="326">9 XTAL1 · 10 XTAL2</text>
          </g>
          <g fontSize="9.5" fill={ui.ink2} textAnchor="end" opacity={op('zu4')}>
            <text x="488" y="174">20 AVCC</text>
          </g>

          {/* step 5: net IO13 by name */}
          <Hot id="io13">
            {() => {
              const c = lit('io13') ? ui.accent : ui.blue;
              return (
                <g opacity={op('io13')}>
                  <text x="488" y="300" textAnchor="end" fontSize="10" fontWeight="700" fill={ui.ink2}>
                    19 PB5
                  </text>
                  <path d="M492,296 L512,296" stroke={c} strokeWidth="2.5" />
                  <path d="M512,288 L548,288 L556,296 L548,304 L512,304 Z" fill="#fff" stroke={c} strokeWidth="1.8" />
                  <text x="532" y="300" textAnchor="middle" fontSize="10" fontWeight="800" fill={c}>
                    IO13
                  </text>
                  <path d="M640,296 L630,296" stroke={c} strokeWidth="2.5" />
                  <path d="M630,288 L600,288 L592,296 L600,304 L630,304 Z" fill="#fff" stroke={c} strokeWidth="1.8" />
                  <text x="613" y="300" textAnchor="middle" fontSize="10" fontWeight="800" fill={c}>
                    IO13
                  </text>
                  {lit('io13') && (
                    <text x="572" y="326" textAnchor="middle" fontSize="10" fontWeight="800" fill={ui.accent}>
                      same name = same net
                    </text>
                  )}
                </g>
              );
            }}
          </Hot>

          {/* step overlays */}
          {step?.n === 1 && <rect x="40" y="36" width="586" height="104" rx="14" fill="none" stroke={ui.ok} strokeWidth="3" strokeDasharray="8 5" />}

          <StepBadge id="s1" n={STEPS.s1.n} label={STEPS.s1.title} x={630} y={46} r={14} />
          <StepBadge id="s2" n={STEPS.s2.n} label={STEPS.s2.title} x={46} y={176} r={14} />
          <StepBadge id="s3" n={STEPS.s3.n} label={STEPS.s3.title} x={506} y={160} r={14} />
          <StepBadge id="s4" n={STEPS.s4.n} label={STEPS.s4.title} x={240} y={392} r={14} />
          <StepBadge id="s5" n={STEPS.s5.n} label={STEPS.s5.title} x={756} y={296} r={14} />
        </svg>
      </ExplorableDoc>
    </FigureFrame>
  );
}
