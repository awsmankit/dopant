import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper, useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Capacitor, Diode, Ground, Dot, Label } from '../electronics/schematic.jsx';
import { BOARD, FLOW, LAYER_STYLE, PARTS, CLEARANCE, drcBoard, ratsnestLength } from './pcbModel.js';
import BoardArt from './BoardArt.jsx';

// The same small board through every step of the flow: schematic, footprints, placement, routing,
// design-rule check (an error, then the fix), Gerber files, and the made board. Click the board or a
// step on the rail to move.

const W = 600;
const H = 440;
const K = 17; // px per mm
const OX = (W - BOARD.w * K) / 2;
const OY = 66;
const toPx = (p) => ({ x: OX + p.x * K, y: OY + p.y * K });

const ALL = { top: true, bottom: true, mask: true, silk: true, drill: true, outline: true };
const COPPER = { top: true, bottom: true, mask: false, silk: true, drill: true, outline: true };
const PADS_ONLY = { top: true, bottom: false, mask: false, silk: true, drill: true, outline: true };

const firstError = drcBoard('first')[0];
const ERR_AT = { x: 27.0, y: 11.45 }; // between the LED's anode pad corner and the misplaced via
const heapLen = ratsnestLength('heap');
const placedLen = ratsnestLength('at');

const GERBERS = [
  { id: 'top', name: 'Top copper', show: { top: true } },
  { id: 'bottom', name: 'Bottom copper', show: { bottom: true } },
  { id: 'mask', name: 'Solder mask', show: { mask: true } },
  { id: 'silk', name: 'Silkscreen', show: { silk: true } },
  { id: 'drill', name: 'Drill file', show: { drill: true } },
  { id: 'outline', name: 'Board outline', show: { outline: true } },
];

function usePlacement(target, reduced) {
  const [t, setT] = useState(target);
  const raf = useRef(0);
  const from = useRef(target);
  useEffect(() => {
    if (reduced) {
      from.current = target;
      return undefined;
    }
    const start = performance.now();
    const t0 = from.current;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / 800);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const v = t0 + (target - t0) * e;
      from.current = v;
      setT(v);
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, reduced]);
  return reduced ? target : t;
}

function Schematic() {
  return (
    <g>
      {/* J1 */}
      <rect x="40" y="100" width="44" height="100" rx="4" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
      <Label x={62} y={92} anchor="middle" weight={700} color={ui.ink}>J1</Label>
      <Label x={72} y={125} anchor="middle" size={11}>1</Label>
      <Label x={72} y={185} anchor="middle" size={11}>2</Label>
      <Wire pts={[[84, 120], [330, 120]]} />
      <Label x={120} y={110} weight={700} color={ui.ink}>+5V</Label>
      <Wire pts={[[84, 180], [120, 180], [120, 210]]} />
      <Ground x={120} y={210} />
      {/* C1 */}
      <Dot x={200} y={120} />
      <Capacitor x1={200} y1={120} x2={200} y2={230} />
      <Label x={218} y={170} weight={700} color={ui.ink}>C1</Label>
      <Label x={218} y={187} size={12}>100 nF</Label>
      <Ground x={200} y={230} />
      {/* U1 */}
      <Dot x={330} y={120} />
      <Wire pts={[[330, 120], [330, 160]]} />
      <rect x="280" y="160" width="100" height="110" rx="4" fill={ui.paper} stroke={ui.ink} strokeWidth="2.2" />
      <Label x={330} y={222} anchor="middle" weight={700} color={ui.ink}>U1</Label>
      <Label x={336} y={178} size={11}>8</Label>
      <Label x={336} y={264} size={11}>4</Label>
      <Label x={368} y={204} size={11} anchor="end">6</Label>
      <Wire pts={[[330, 270], [330, 300]]} />
      <Ground x={330} y={300} />
      {/* R1 and D1 */}
      <Wire pts={[[380, 210], [400, 210]]} />
      <Resistor x1={400} y1={210} x2={470} y2={210} />
      <Label x={435} y={195} anchor="middle" weight={700} color={ui.ink}>R1</Label>
      <Wire pts={[[470, 210], [510, 210]]} />
      <Diode x1={510} y1={210} x2={510} y2={290} led />
      <Label x={545} y={256} weight={700} color={ui.ink}>D1</Label>
      <Ground x={510} y={290} />
      <Label x={W / 2} y={372} anchor="middle" size={13}>Four nets: +5V, GND, U1 pin 6 to R1, and R1 to the LED.</Label>
    </g>
  );
}

export default function DesignFlow() {
  const stepper = useStepper(FLOW.length, { intervalMs: 2600 });
  const reduced = useReducedMotion();
  const { step } = stepper;
  const id = FLOW[step].id;
  const t = usePlacement(step >= 2 ? 1 : 0, reduced);
  const pos = Object.fromEntries(PARTS.map((p) => [p.ref, { x: p.heap.x + (p.at.x - p.heap.x) * t, y: p.heap.y + (p.at.y - p.heap.y) * t }]));
  const advance = () => stepper.setStep(step >= FLOW.length - 1 ? 0 : step + 1);
  const err = toPx(ERR_AT);

  let board = null;
  if (id === 'footprints' || id === 'placement') {
    board = <BoardArt show={PADS_ONLY} routed={false} pos={pos} nets />;
  } else if (id === 'routing') {
    board = <BoardArt show={COPPER} variant="first" />;
  } else if (id === 'drc') {
    board = <BoardArt show={COPPER} variant="first" drcMark={ERR_AT} />;
  } else if (id === 'drc-ok') {
    board = <BoardArt show={COPPER} variant="fixed" />;
  } else if (id === 'fab') {
    board = <BoardArt show={{ ...ALL, top: true }} parts />;
  }

  const status =
    id === 'footprints' || id === 'placement'
      ? `Ratsnest length ${Math.round(id === 'footprints' ? heapLen : placedLen)} mm`
      : id === 'drc'
        ? `1 error: gap ${firstError.gap.toFixed(2)} mm, rule ${CLEARANCE.toFixed(2)} mm`
        : id === 'drc-ok'
          ? '0 errors'
          : null;

  return (
    <FigureFrame
      title="From schematic to fabricated board"
      kind="animation"
      hint="Click the board (or a numbered step) to move one step along the flow, or press Play."
      caption="Every board goes the same way: schematic, footprints, placement, routing, a design-rule check that loops back until it is clean, then Gerber files for the fabricator. Placement shortens the ratsnest before a single trace is drawn."
      illustrative="a made-up two-layer board; the step names follow KiCad's flow, and the 0.10 mm rule is one fabricator's published minimum for 2-layer, 1 oz boards."
      description={`Step ${step + 1} of ${FLOW.length}: ${FLOW[step].short}. ${FLOW[step].text}${status ? ` ${status}.` : ''}`}
      controls={<StepControls stepper={stepper} count={FLOW.length} caption={`${step + 1}. ${FLOW[step].short}: ${FLOW[step].text}`} />}
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The design flow, one step at a time" style={{ userSelect: 'none' }}>
        {/* step rail */}
        <line x1="40" x2={W - 40} y1="22" y2="22" stroke={ui.grid} strokeWidth="3" />
        {FLOW.map((s, i) => {
          const x = 40 + (i * (W - 80)) / (FLOW.length - 1);
          const on = i === step;
          return (
            <g
              key={s.id}
              role="button"
              tabIndex={0}
              aria-label={`Step ${i + 1}: ${s.short}`}
              aria-pressed={on}
              onClick={() => stepper.setStep(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  stepper.setStep(i);
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <circle cx={x} cy="22" r="18" fill="transparent" />
              <circle cx={x} cy="22" r={on ? 13 : 10} fill={on ? ui.accent : i < step ? ui.ink2 : ui.paper} stroke={on ? ui.accent : ui.ink2} strokeWidth="2" />
              <text x={x} y="26.5" textAnchor="middle" fontSize="12" fontWeight="800" fill={on || i < step ? '#fff' : ui.ink2}>{i + 1}</text>
            </g>
          );
        })}
        <text x={W / 2} y="56" textAnchor="middle" fontSize="16" fontWeight="800" fill={ui.ink}>{FLOW[step].short}</text>

        <g onClick={advance} style={{ cursor: 'pointer' }}>
          <rect x="0" y="64" width={W} height={H - 64} fill="transparent" />
          {id === 'schematic' && <Schematic />}
          {board && <g transform={`translate(${OX} ${OY}) scale(${K})`}>{board}</g>}
          {id === 'gerber' && (
            <g>
              {GERBERS.map((g, i) => {
                const k = 5.2;
                const cx = 20 + (i % 3) * 190;
                const cy = 78 + Math.floor(i / 3) * 160;
                return (
                  <g key={g.id}>
                    <rect x={cx - 4} y={cy - 4} width={BOARD.w * k + 8} height={BOARD.h * k + 8} rx="4" fill="#23262c" />
                    <g transform={`translate(${cx} ${cy}) scale(${k})`}>
                      <BoardArt show={g.show} base={false} drillColour="#f2f2f2" />
                    </g>
                    <text x={cx + (BOARD.w * k) / 2} y={cy + BOARD.h * k + 24} textAnchor="middle" fontSize="13.5" fontWeight="700" fill={g.id === 'drill' || g.id === 'outline' ? ui.ink : LAYER_STYLE[g.id].colour === '#f7f3e8' ? ui.ink : LAYER_STYLE[g.id].colour}>{g.name}</text>
                  </g>
                );
              })}
              <text x={W / 2} y={H - 12} textAnchor="middle" fontSize="13" fill={ui.ink2}>One file per layer, plus drill and outline: pictures of copper, not circuits.</text>
            </g>
          )}
          {id === 'drc' && (
            <g pointerEvents="none">
              <rect x={err.x - 150} y={err.y + 40} width="196" height="26" rx="5" fill="#fbe7e2" stroke={ui.bad} strokeWidth="1.5" />
              <text x={err.x - 52} y={err.y + 58} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.bad}>{`gap ${firstError.gap.toFixed(2)} mm < ${CLEARANCE.toFixed(2)} mm`}</text>
            </g>
          )}
          {status && id !== 'drc' && (
            <text x={W / 2} y={H - 10} textAnchor="middle" fontSize="13.5" fontWeight="700" fill={id === 'drc-ok' ? ui.ok : ui.ink2}>{status}</text>
          )}
        </g>
      </svg>
    </FigureFrame>
  );
}
