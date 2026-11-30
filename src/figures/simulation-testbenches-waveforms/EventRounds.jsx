import { useRef } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { edgeSteps } from './simModel.js';
import { useWidth, MONO } from './viewLayout.js';

// One clock edge of the detector, as the simulator handles it: a list of times with work, and at each
// time, rounds of "run the blocks that woke up" and "apply every <= together", until nothing is left.

const STEPS = edgeSteps();
const SIGNALS = ['clk', 'x', 'state', 'next', 'z'];
const LIST = [
  { t: 50, label: 'clk↓, x' },
  { t: 55, label: 'clk↑' },
  { t: 60, label: 'clk↓, x' },
  { t: 65, label: 'clk↑' },
];

function Box({ x, y, w, h, on, title, line, fs }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="10" fill={on ? '#fff3df' : '#fffaf0'} stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 3 : 1.3} />
      <text x={x + 12} y={y + fs + 8} fontSize={fs} fontWeight="800" fill={ui.ink}>{title}</text>
      {line && (
        <text x={x + 12} y={y + 2 * fs + 16} fontSize={fs - 1} fontFamily={MONO} fill={on ? ui.link : ui.ink2} fontWeight="700">{line}</text>
      )}
    </g>
  );
}

export default function EventRounds() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const stepper = useStepper(STEPS.length, { intervalMs: 2200 });
  const s = STEPS[stepper.step];
  const round = STEPS.slice(0, stepper.step + 1).filter((k) => k.t === s.t && k.phase === 'active').length;

  const W = narrow ? 360 : 760;
  const fs = narrow ? 11.5 : 13;
  const rx = linear([45, 67], narrow ? [24, 340] : [40, 720]);
  const rulerY = 40;
  const bx = narrow ? 10 : 30;
  const bw = narrow ? 340 : 330;
  const activeY = 92;
  const bh = 64;
  const nbaY = activeY + bh + 46;
  const exitY = nbaY + bh + 18;
  const tableX = narrow ? 10 : 430;
  const tableY = narrow ? exitY + 56 : activeY;
  const rowH = narrow ? 22 : 26;
  const H = narrow ? tableY + SIGNALS.length * rowH + 16 : Math.max(exitY + 48, tableY + SIGNALS.length * rowH + 30);

  return (
    <FigureFrame
      title="One clock edge, round by round"
      kind="animation"
      hint="Press Next (or click the drawing) to step the simulator through 50 to 55 ns of the detector."
      caption="The simulator keeps a list of times when something changes and jumps between them. At one time it can take several rounds: run the blocks that woke up, then apply every <= update together, then run whatever those updates woke. No time passes between rounds."
      description={`Step ${stepper.step + 1} of ${STEPS.length}, at ${s.t} ns. ${s.text} Values now: ${SIGNALS.map((k) => `${k} = ${s.vals[k]}`).join(', ')}.`}
      controls={<StepControls stepper={stepper} count={STEPS.length} caption={s.text} />}
    >
      <svg
        ref={svgRef}
        className="fk-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="group"
        aria-label="Event-driven simulator stepping through one clock edge"
        onClick={() => (stepper.step >= STEPS.length - 1 ? stepper.reset() : stepper.next())}
        style={{ cursor: 'pointer' }}
      >
        <defs>
          <marker id="evr-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.ink2} />
          </marker>
        </defs>
        <text x={rx(45)} y={16} fontSize={fs - 1} fill={ui.ink2} fontWeight="700">The simulator&apos;s list of times with work (ns)</text>
        <line x1={rx(45)} x2={rx(67)} y1={rulerY} y2={rulerY} stroke={ui.ink2} />
        {LIST.map((e) => {
          const now = e.t === s.t;
          return (
            <g key={e.t}>
              <circle cx={rx(e.t)} cy={rulerY} r={now ? 8 : 5} fill={now ? ui.accent : e.t < s.t ? ui.grid : ui.ink} />
              <text x={rx(e.t)} y={rulerY + 22} fontSize={fs - 1.5} textAnchor="middle" fontFamily={MONO} fill={now ? ui.accent : ui.ink2} fontWeight={now ? 800 : 500}>
                {`${e.t}: ${e.label}`}
              </text>
            </g>
          );
        })}

        <Box x={bx} y={activeY} w={bw} h={bh} fs={fs} on={s.phase === 'active'} title={`Run the blocks that woke up${s.phase === 'active' ? ` (round ${round})` : ''}`} line={s.phase === 'active' ? s.block : ''} />
        <Box x={bx} y={nbaY} w={bw} h={bh} fs={fs} on={s.phase === 'nba'} title="Apply every <= update together" line={s.phase === 'nba' ? s.block : ''} />
        <path d={`M${bx + 60},${activeY + bh} L${bx + 60},${nbaY}`} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#evr-arrow)" />
        <text x={bx + 68} y={(activeY + bh + nbaY) / 2 + 4} fontSize={fs - 1.5} fill={ui.ink2}>then</text>
        <path d={`M${bx + bw - 60},${nbaY} L${bx + bw - 60},${activeY + bh}`} stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#evr-arrow)" />
        <text x={bx + bw - 68} y={(activeY + bh + nbaY) / 2 + 4} fontSize={fs - 1.5} fill={ui.ink2} textAnchor="end">a change wakes more blocks</text>
        <rect x={bx} y={exitY} width={bw} height={36} rx="10" fill={s.phase === 'done' ? '#e5f1e8' : '#fffaf0'} stroke={s.phase === 'done' ? ui.ok : ui.ink2} strokeWidth={s.phase === 'done' ? 3 : 1.3} strokeDasharray="5 4" />
        <text x={bx + 12} y={exitY + 23} fontSize={fs} fontWeight="700" fill={s.phase === 'done' ? ui.ok : ui.ink2}>
          {narrow ? 'Nothing left: jump to the next time' : 'Nothing left at this time: jump to the next one'}
        </text>

        <text x={tableX} y={tableY - 8} fontSize={fs - 1} fill={ui.ink2} fontWeight="700">{`Values at ${s.t} ns, now`}</text>
        {SIGNALS.map((k, i) => {
          const changed = s.changed.includes(k);
          const y = tableY + i * rowH;
          return (
            <g key={k}>
              <rect x={tableX} y={y} width={narrow ? 340 : 300} height={rowH - 3} rx="5" fill={changed ? '#fff3df' : '#fffaf0'} stroke={changed ? ui.accent : ui.grid} />
              <text x={tableX + 10} y={y + rowH / 2 + 3} fontSize={fs} fontFamily={MONO} fill={ui.ink}>{k}</text>
              <text x={tableX + (narrow ? 120 : 110)} y={y + rowH / 2 + 3} fontSize={fs} fontFamily={MONO} fontWeight="800" fill={changed ? ui.accent : ui.ink}>{String(s.vals[k])}</text>
              {changed && <text x={tableX + (narrow ? 330 : 290)} y={y + rowH / 2 + 3} fontSize={fs - 2} textAnchor="end" fill={ui.accent}>just changed</text>}
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
