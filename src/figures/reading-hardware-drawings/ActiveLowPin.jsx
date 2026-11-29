import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { signal, ui } from '../kit/theme.js';
import { useNarrow } from './useNarrow.js';
import { isAsserted, NOTATIONS, SUPPLY } from './drawingsModel.js';

// A switch ties a memory chip's chip-select pin to 3V3 or to ground. The learner flips the switch and
// clicks the pin's name to change how it is written. Every mark (bar, slash, n, _n, _B, #) means
// "active low": the chip is selected at 0 V. Only the plain name selects it at the supply voltage.

const H = 300;
// Wide and phone layouts: on a phone the switch and the chip move closer so the drawing stays large.
function geo(narrow) {
  const dx = narrow ? 110 : 0;
  return {
    W: narrow ? 520 : 640,
    TOP: { x: 170 - dx, y: 95 }, // throw to 3V3
    BOT: { x: 170 - dx, y: 205 }, // throw to GND
    COM: { x: 250 - dx, y: 150 }, // switch common terminal
    CHIP: { x: narrow ? 310 : 420, y: 62, w: 196, h: 176 },
  };
}
const PIN_Y = 150;
const FS = 22; // pin-name font size (monospace)
const CHAR = FS * 0.6;

function onKey(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

export default function ActiveLowPin() {
  const svgRef = useRef(null);
  const [boxRef, narrow] = useNarrow();
  const { W, TOP, BOT, COM, CHIP } = geo(narrow);
  const [high, setHigh] = useState(true);
  const [ni, setNi] = useState(3); // CS_n
  const n = NOTATIONS[ni];
  const on = isAsserted(high, n.activeLow);
  const wire = high ? signal.high : signal.low;
  const tip = high ? TOP : BOT;
  const nameW = n.base.length * CHAR;
  const nameX = CHIP.x + 18;
  const cycle = () => setNi((i) => (i + 1) % NOTATIONS.length);

  return (
    <FigureFrame
      title="Asserted can mean 0 V"
      kind="interactive"
      hint="Drag the switch lever between 3V3 and ground, then click the pin name to write it another way."
      caption="A mark on the name (a bar, a slash, an n, _n, _B or #) means active low: the pin does its job at 0 V. A plain name does its job at the supply voltage."
      description={`The chip-select pin is written ${n.overbar ? 'CS with a bar over it' : n.base}, which has ${n.mark}, so it is active ${n.activeLow ? 'low' : 'high'}. The switch holds it at ${high ? `${SUPPLY} V` : '0 V'}, so the chip is ${on ? 'selected' : 'not selected'}.`}
      controls={
        <>
          <Readout label="Pin voltage" value={high ? `${SUPPLY} V` : '0 V'} />
          <Readout label="Name says" value={n.activeLow ? 'active low' : 'active high'} />
          <Readout label="Chip" value={on ? 'selected' : 'not selected'} tone={on ? 'good' : 'bad'} />
        </>
      }
    >
      <div ref={boxRef}>
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A switch drives the chip-select pin of a memory chip">
        {/* 3V3 rail and ground symbol */}
        <line x1={TOP.x} y1={TOP.y} x2={TOP.x} y2={44} stroke={ui.ink} strokeWidth="2" />
        <line x1={TOP.x - 22} y1={44} x2={TOP.x + 22} y2={44} stroke={ui.ink} strokeWidth="2.5" />
        <text x={TOP.x} y={32} textAnchor="middle" fontSize="16" fontWeight="700" fill={signal.high}>3V3</text>
        <line x1={BOT.x} y1={BOT.y} x2={BOT.x} y2={252} stroke={ui.ink} strokeWidth="2" />
        {[0, 1, 2].map((i) => (
          <line key={i} x1={BOT.x - 20 + i * 7} x2={BOT.x + 20 - i * 7} y1={252 + i * 6} y2={252 + i * 6} stroke={ui.ink} strokeWidth="2.5" />
        ))}
        <text x={BOT.x + 30} y={262} fontSize="16" fontWeight="700" fill={signal.low}>GND, 0 V</text>
        {/* switch */}
        <circle cx={TOP.x} cy={TOP.y} r="5" fill={ui.paper} stroke={ui.ink} strokeWidth="2" />
        <circle cx={BOT.x} cy={BOT.y} r="5" fill={ui.paper} stroke={ui.ink} strokeWidth="2" />
        <circle cx={COM.x} cy={COM.y} r="5" fill={ui.ink} />
        <text x={COM.x - 4} y={COM.y + 38} textAnchor="middle" fontSize="15" fontWeight="700" fill={ui.ink}>SW1</text>
        <line x1={COM.x} y1={COM.y} x2={tip.x + 8} y2={tip.y + (high ? 6 : -6)} stroke={wire} strokeWidth="4" strokeLinecap="round" style={{ transition: 'all 200ms' }} />
        {/* wire to the pin */}
        <line x1={COM.x} y1={PIN_Y} x2={CHIP.x} y2={PIN_Y} stroke={wire} strokeWidth="4" />
        <text x={(COM.x + CHIP.x) / 2} y={PIN_Y - 12} textAnchor="middle" fontSize="17" fontWeight="800" fill={wire}>{high ? `${SUPPLY} V` : '0 V'}</text>
        {/* chip */}
        <rect x={CHIP.x} y={CHIP.y} width={CHIP.w} height={CHIP.h} rx="6" fill={on ? '#e6f1e8' : ui.paper} stroke={ui.ink} strokeWidth="2" style={{ transition: 'fill 200ms' }} />
        <text x={CHIP.x + CHIP.w / 2} y={CHIP.y + 26} textAnchor="middle" fontSize="15" fontWeight="700" fill={ui.ink}>U2, memory chip</text>
        <g role="button" tabIndex={0} aria-label={`Pin name ${n.base}. Click to write it another way.`} onClick={cycle} onKeyDown={onKey(cycle)} style={{ cursor: 'pointer' }}>
          <rect x={nameX - 8} y={PIN_Y - 22} width={Math.max(nameW + 16, 64)} height="40" rx="6" fill="#fff6e6" stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
          {n.overbar && <line x1={nameX} x2={nameX + nameW} y1={PIN_Y - 13} y2={PIN_Y - 13} stroke={ui.ink} strokeWidth="2" />}
          <text x={nameX} y={PIN_Y + 7} fontSize={FS} fontWeight="700" fill={ui.ink} fontFamily="var(--mono)" style={{ fontFamily: 'var(--mono)' }}>{n.base}</text>
        </g>
        <text x={CHIP.x + CHIP.w / 2} y={CHIP.y + 128} textAnchor="middle" fontSize="15" fontWeight="800" fill={on ? ui.ok : ui.ink2}>
          {on ? 'Selected' : 'Not selected'}
        </text>
        <text x={CHIP.x + CHIP.w / 2} y={CHIP.y + 150} textAnchor="middle" fontSize="13.5" fill={ui.ink2}>
          {on ? 'listens to the bus' : 'ignores the bus'}
        </text>
        <text x={CHIP.x + CHIP.w / 2} y={H - 14} textAnchor="middle" fontSize="13.5" fill={ui.ink2}>
          {`${n.mark} → active ${n.activeLow ? 'low' : 'high'}`}
        </text>
        <DragHandle
          svgRef={svgRef}
          x={tip.x + 8}
          y={tip.y + (high ? 6 : -6)}
          axis="y"
          label="Switch position"
          valueText={high ? 'to 3V3' : 'to ground'}
          onDrag={({ y }) => setHigh(y < COM.y)}
          onStep={(dir) => setHigh(dir > 0)}
        />
      </svg>
      </div>
    </FigureFrame>
  );
}
