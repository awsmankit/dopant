import { useEffect, useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useReducedMotion } from '../kit/hooks.js';
import { BitButtons, Gate, InputSwitch, Junction, KitStyle, LevelLegend, ValueTag, WaveStrip, Wire } from './circuitKit.jsx';
import { gatePins, valueAt } from './circuitGeom.js';
import { usePlayhead, useWidth } from './circuitHooks.js';
import { runLatch, srMode, STEP } from './srLatchModel.js';

// SR latch from two cross-coupled NOR gates (logic.js srLatchNor, one unit of delay per gate). The
// learner clicks S and R on the schematic (or a row of the table); each click holds the new input for
// STEP gate delays and the replay shows the feedback settling, one gate delay at a time.

const W = 720;
const WAVE_Y = 268;
const H = WAVE_Y + 4 * 28 + 34;
const WINDOW = 8; // input settings shown on the waveform

const TOP = { x: 176, y: 40, w: 56, h: 48 };
const BOT = { x: 176, y: 152, w: 56, h: 48 };
const pTop = gatePins('NOR', TOP.x, TOP.y, TOP.w, TOP.h);
const pBot = gatePins('NOR', BOT.x, BOT.y, BOT.w, BOT.h);

const ROWS = [
  { s: 0, r: 0, next: 'Q keeps its value', name: 'hold' },
  { s: 1, r: 0, next: 'Q = 1', name: 'set' },
  { s: 0, r: 1, next: 'Q = 0', name: 'reset' },
  { s: 1, r: 1, next: <>Q = <QBar /> = 0</>, name: 'forbidden' },
];

export default function SrLatchNor() {
  const [actions, setActions] = useState([{ s: 0, r: 0 }]);
  const [wrapRef, width] = useWidth();
  const reduced = useReducedMotion();
  const run = useMemo(() => runLatch(actions), [actions]);
  const last = actions[actions.length - 1];
  const lastStart = run.end - STEP;
  const [t] = usePlayhead(STEP, actions.length, 420);
  const playing = t < STEP;

  // keep an oscillating latch visibly oscillating after the replay ends
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    if (!run.oscillating || playing || reduced) return undefined;
    const id = setInterval(() => setPhase((p) => 1 - p), 420);
    return () => clearInterval(id);
  }, [run.oscillating, playing, reduced]);

  const now = playing ? lastStart + t : run.oscillating ? run.end - 2 + phase : run.end;
  const v = (n) => valueAt(run.waves[n], now);
  const S = last.s;
  const R = last.r;
  const mode = srMode(S, R);
  const prev = actions.length > 1 ? actions[actions.length - 2] : null;
  const released = run.oscillating;

  const apply = (s, r) => setActions((a) => [...a, { s, r }].slice(-40));
  const releaseBoth = () => apply(0, 0);

  const t1 = Math.max(WINDOW * STEP, run.end);
  const t0 = t1 - WINDOW * STEP;

  const status = released
    ? <>Both released together: Q and <QBar /> flip together every gate delay (oscillating)</>
    : mode === 'forbidden'
      ? <>Forbidden: Q and <QBar /> are both 0</>
      : mode === 'hold'
        ? `Holding: Q stays ${run.q}${prev && prev.s + prev.r > 0 ? ' after the input went away' : ''}`
        : mode === 'set'
          ? 'Set: Q = 1'
          : 'Reset: Q = 0';

  return (
    <FigureFrame
      title="Two NOR gates in a loop remember one bit"
      kind="interactive"
      hint="Click S to set Q, click it again to let go, and see Q stay 1. Then try S and R both at 1 and release them together."
      caption="Each gate's output feeds the other's input, so once S has set Q to 1 the loop holds it there after S returns to 0. With S = R = 1 both outputs are 0, and releasing both at the same instant makes the loop race: in this simulation, with exactly equal gate delays, it oscillates for ever; a real latch falls into 0 or 1 at random, or goes metastable."
      description={`SR latch built from two cross-coupled NOR gates: Q = NOR(R, Q̄) and Q̄ = NOR(S, Q). Inputs now S = ${S}, R = ${R} (${mode}). ${released ? 'S and R were released together from 1, 1, so Q and Q̄ toggle together between 1 and 0 every gate delay.' : `Q = ${run.q}, Q̄ = ${run.qn}.`} Truth table: 00 hold, 10 set (Q = 1), 01 reset (Q = 0), 11 forbidden (Q = Q̄ = 0). The waveform shows the last ${WINDOW} input settings, each held for ${STEP} gate delays; a change settles in two gate delays.`}
      controls={
        <>
          {width < 560 && (
            <BitButtons
              label="Inputs (click to flip)"
              bits={[
                { value: S, name: 'S (set) button', label: `S=${S}`, onToggle: () => apply(1 - S, R) },
                { value: R, name: 'R (reset) button', label: `R=${R}`, onToggle: () => apply(S, 1 - R) },
              ]}
            />
          )}
          <Readout label="Latch is" value={released ? 'oscillating' : mode} tone={mode === 'forbidden' || released ? 'bad' : undefined} />
          <Readout label="Q, Q-bar" value={released ? 'toggling' : `${run.q} / ${run.qn}`} />
          <Button onClick={releaseBoth} disabled={!(S === 1 && R === 1)} primary={S === 1 && R === 1}>
            Release S and R together
          </Button>
          <Button onClick={() => setActions([{ s: 0, r: 0 }])}>Start again</Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="SR latch from two cross-coupled NOR gates, with its truth table and waveforms">
          <KitStyle />
          <LevelLegend x={W - 300} y={18} items={[1, 0]} />

          {/* inputs */}
          <Wire points={[[78, pTop.ins[0][1]], pTop.ins[0]]} value={v('R')} width={3} />
          <Wire points={[[78, pBot.ins[1][1]], pBot.ins[1]]} value={v('S')} width={3} />
          {/* feedback: Q to the lower gate, Q-bar to the upper gate (the crossed wires) */}
          <Wire points={[pTop.out, [282, pTop.out[1]], [282, 100], [140, 128], [140, pBot.ins[0][1]], pBot.ins[0]]} value={v('Q')} width={3} />
          <Wire points={[pBot.out, [296, pBot.out[1]], [296, 140], [152, 112], [152, pTop.ins[1][1]], pTop.ins[1]]} value={v('QN')} width={3} />
          <Wire points={[[282, pTop.out[1]], [340, pTop.out[1]]]} value={v('Q')} width={3} />
          <Wire points={[[296, pBot.out[1]], [340, pBot.out[1]]]} value={v('QN')} width={3} />
          <Junction x={282} y={pTop.out[1]} value={v('Q')} />
          <Junction x={296} y={pBot.out[1]} value={v('QN')} />
          <Gate type="NOR" x={TOP.x} y={TOP.y} w={TOP.w} h={TOP.h} value={v('Q')} label="NOR" />
          <Gate type="NOR" x={BOT.x} y={BOT.y} w={BOT.w} h={BOT.h} value={v('QN')} label="NOR" />
          <text x={306} y={122} fontSize="10.5" fill={ui.ink2}>
            crossed
          </text>
          <text x={306} y={135} fontSize="10.5" fill={ui.ink2}>
            feedback
          </text>

          <InputSwitch x={60} y={pTop.ins[0][1]} value={R} label="R" name="R (reset)" size={30} onToggle={() => apply(S, 1 - R)} />
          <InputSwitch x={60} y={pBot.ins[1][1]} value={S} label="S" name="S (set)" size={30} onToggle={() => apply(1 - S, R)} />
          <text x={60} y={pTop.ins[0][1] + 30} textAnchor="middle" fontSize="10" fill={ui.ink2}>
            reset
          </text>
          <text x={60} y={pBot.ins[1][1] + 30} textAnchor="middle" fontSize="10" fill={ui.ink2}>
            set
          </text>

          <ValueTag x={356} y={pTop.out[1]} value={v('Q')} size={22} />
          <ValueTag x={356} y={pBot.out[1]} value={v('QN')} size={22} />
          <text x={374} y={pTop.out[1] + 5} fontSize="15" fontWeight="800" fill={ui.ink}>
            Q
          </text>
          <text x={374} y={pBot.out[1] + 5} fontSize="15" fontWeight="800" fill={ui.ink}>
            <QBar />
          </text>

          {/* release-both shortcut, on the drawing, only when it means something */}
          {S === 1 && R === 1 && (
            <g
              className="lg-click"
              role="button"
              tabIndex={0}
              aria-label="Release S and R together"
              onClick={releaseBoth}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  releaseBoth();
                }
              }}
            >
              <rect x={14} y={222} width={184} height={28} rx="8" fill={ui.accent} />
              <rect className="lg-click__focus" x={10} y={218} width={192} height={36} rx="10" fill="none" stroke={ui.ink} strokeWidth="2" />
              <text x={106} y={241} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#fff">
                Release S and R together
              </text>
            </g>
          )}

          {/* truth table: click a row to apply it */}
          <g transform="translate(424 34)">
            <text x={0} y={0} fontSize="12" fontWeight="800" fill={ui.ink}>
              S
            </text>
            <text x={30} y={0} fontSize="12" fontWeight="800" fill={ui.ink}>
              R
            </text>
            <text x={62} y={0} fontSize="12" fontWeight="800" fill={ui.ink}>
              next state
            </text>
            {ROWS.map((row, i) => {
              const on = row.s === S && row.r === R;
              const y = 12 + i * 40;
              const act = () => apply(row.s, row.r);
              return (
                <g
                  key={row.name}
                  className="lg-click"
                  role="button"
                  tabIndex={0}
                  aria-label={`Apply S = ${row.s}, R = ${row.r} (${row.name})`}
                  aria-pressed={on}
                  onClick={act}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      act();
                    }
                  }}
                >
                  <rect x={-10} y={y} width={286} height={34} rx="7" fill={on ? (row.name === 'forbidden' ? '#fbe7e2' : '#fff3df') : '#fffaf0'} stroke={on ? ui.accent : ui.grid} strokeWidth={on ? 2 : 1.2} />
                  <rect className="lg-click__hover" x={-10} y={y} width={286} height={34} rx="7" fill={ui.accent} opacity="0" />
                  <rect className="lg-click__focus" x={-13} y={y - 3} width={292} height={40} rx="9" fill="none" stroke={ui.accent} strokeWidth="2" />
                  <ValueTag x={2} y={y + 17} value={row.s} size={17} />
                  <ValueTag x={32} y={y + 17} value={row.r} size={17} />
                  <text x={62} y={y + 15} fontSize="12.5" fontWeight="800" fill={row.name === 'forbidden' ? ui.bad : ui.ink}>
                    {row.name}
                  </text>
                  <text x={62} y={y + 28} fontSize="11" fill={ui.ink2}>
                    {row.next}
                  </text>
                </g>
              );
            })}
          </g>

          <text x={18} y={WAVE_Y - 8} fontSize="12" fontWeight="800" fill={released || mode === 'forbidden' ? ui.bad : ui.ink}>
            {status}
          </text>
          <WaveStrip
            rows={[
              { label: 'S', wave: run.waves.S },
              { label: 'R', wave: run.waves.R },
              { label: 'Q', wave: run.waves.Q },
              { label: <QBar />, wave: run.waves.QN },
            ]}
            t0={t0}
            t1={t1}
            x0={10}
            x1={W - 14}
            y0={WAVE_Y + 6}
            rowH={28}
            traceH={15}
            labelW={44}
            tick={STEP}
            tMax={playing ? now : run.end}
            cursor={playing ? now : undefined}
          />
          <text x={W - 14} y={H - 6} textAnchor="end" fontSize="10.5" fill={ui.ink2}>
            each grid step = one input setting, held for {STEP} gate delays
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}

// Q with an overbar, for SVG text (the combining overline character renders unevenly).
function QBar() {
  return <tspan style={{ textDecoration: 'overline' }}>Q</tspan>;
}
