import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Toggle } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useWidth, MONO } from './viewLayout.js';
import { PARTS, PART_ORDER, LINKS } from './benchParts.js';

// The parts of the chapter's testbench around detect1011. Clicking a part explains it and shows its
// code. "Show only what becomes hardware" fades everything but the design under test.

const LAYOUT = {
  wide: {
    W: 760, H: 330,
    box: {
      clock: [40, 48, 170, 52], reset: [40, 122, 170, 52], stim: [40, 196, 170, 64],
      dut: [300, 56, 180, 120], model: [300, 200, 180, 56],
      checker: [560, 120, 170, 64], result: [560, 230, 170, 48], waves: [560, 40, 170, 44],
    },
  },
  narrow: {
    W: 360, H: 410,
    box: {
      clock: [12, 46, 104, 52], reset: [128, 46, 104, 52], stim: [244, 46, 104, 52],
      dut: [12, 140, 210, 70], model: [236, 140, 112, 70],
      checker: [120, 252, 160, 56], result: [188, 346, 160, 48], waves: [12, 346, 150, 48],
    },
  },
};

const mid = ([x, y, w, h]) => ({ cx: x + w / 2, cy: y + h / 2, x, y, w, h });

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * A wire from box a to box b. Sideways when the boxes sit side by side, down (or up) when one is
 * above the other; straight where their edges overlap, with one elbow where they do not. `pref`
 * nudges the wire's x (for vertical wires) or y (for sideways wires). Returns the path and a label spot.
 */
function route(a, b, pref) {
  const A = mid(a);
  const B = mid(b);
  const hg = Math.max(B.x - (A.x + A.w), A.x - (B.x + B.w));
  const vg = Math.max(B.y - (A.y + A.h), A.y - (B.y + B.h));
  if (hg >= vg) {
    const right = B.x >= A.x + A.w;
    const x0 = right ? A.x + A.w : A.x;
    const x1 = right ? B.x : B.x + B.w;
    const lo = Math.max(A.y, B.y) + 10;
    const hi = Math.min(A.y + A.h, B.y + B.h) - 10;
    const want = pref ?? A.cy;
    if (hi >= lo) {
      const y = clamp(want, lo, hi);
      return { d: `M${x0},${y} L${x1},${y}`, lx: (x0 + x1) / 2, ly: y - 5, anchor: 'middle' };
    }
    const y0 = clamp(want, A.y + 10, A.y + A.h - 10);
    const y1 = clamp(want, B.y + 10, B.y + B.h - 10);
    const xm = (x0 + x1) / 2;
    return { d: `M${x0},${y0} L${xm},${y0} L${xm},${y1} L${x1},${y1}`, lx: (xm + x1) / 2, ly: y1 - 5, anchor: 'middle' };
  }
  const down = B.y >= A.y + A.h;
  const y0 = down ? A.y + A.h : A.y;
  const y1 = down ? B.y : B.y + B.h;
  const lo = Math.max(A.x, B.x) + 10;
  const hi = Math.min(A.x + A.w, B.x + B.w) - 10;
  const want = pref ?? A.cx;
  if (hi >= lo) {
    const x = clamp(want, lo, hi);
    return { d: `M${x},${y0} L${x},${y1}`, lx: x + 5, ly: down ? y1 - 5 : y1 + 14, anchor: 'start' };
  }
  const x0 = clamp(want, A.x + 10, A.x + A.w - 10);
  const x1 = clamp(want, B.x + 10, B.x + B.w - 10);
  const ym = (y0 + y1) / 2;
  return { d: `M${x0},${y0} L${x0},${ym} L${x1},${ym} L${x1},${y1}`, lx: x1 + 5, ly: down ? y1 - 5 : y1 + 14, anchor: 'start' };
}

export default function TestbenchStructure() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [sel, setSel] = useState('dut');
  const [builtOnly, setBuiltOnly] = useState(false);
  const Ly = narrow ? LAYOUT.narrow : LAYOUT.wide;
  const fs = narrow ? 11 : 12.5;
  const part = PARTS[sel];
  const faded = (id) => builtOnly && id !== 'dut';

  return (
    <FigureFrame
      title="A testbench wraps the design"
      kind="interactive"
      hint="Click any box to see what that part does and the code that makes it. Then switch on 'Show only what becomes hardware'."
      caption="The testbench is a program that runs only in the simulator. It makes the clock, reset and inputs, and checks the outputs. Only the design under test (DUT) is ever built into a chip."
      description={`Block diagram of the testbench tb_detect1011. A clock generator, a reset and a stimulus source feed clk, rst and x into the DUT, detect1011. The stimulus also feeds a reference model. A checker compares the DUT's z with the model's z_exp and reports PASS or FAIL. The DUT's signals are also written to a waveform file. Selected: ${part.name}: ${part.what}`}
      controls={<Toggle label="Show only what becomes hardware" checked={builtOnly} onChange={setBuiltOnly} />}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${Ly.W} ${Ly.H}`} role="group" aria-label="Testbench block diagram">
        <defs>
          <marker id="tbs-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.ink2} />
          </marker>
        </defs>
        <rect x={4} y={4} width={Ly.W - 8} height={Ly.H - 8} rx="12" fill="none" stroke={ui.ink2} strokeDasharray="6 5" opacity={builtOnly ? 0.3 : 1} />
        <text x={14} y={24} fontSize={fs} fontWeight="700" fill={ui.ink2} opacity={builtOnly ? 0.3 : 1}>
          {narrow ? 'tb_detect1011: runs only in the simulator' : 'Testbench tb_detect1011: a program that runs only in the simulator'}
        </text>
        {LINKS.map((l) => {
          const r = route(Ly.box[l.from], Ly.box[l.to], l[narrow ? 'narrow' : 'wide']);
          const op = faded(l.from) || faded(l.to) ? 0.15 : 1;
          return (
            <g key={`${l.from}-${l.to}`} opacity={op}>
              <path d={r.d} fill="none" stroke={ui.ink2} strokeWidth="1.6" strokeDasharray={l.dashed ? '5 4' : undefined} markerEnd="url(#tbs-arrow)" />
              {l.label && (
                <text x={r.lx} y={r.ly} fontSize={fs - 1} fontFamily={MONO} fontWeight="700" fill={ui.link} textAnchor={r.anchor}>
                  {l.label}
                </text>
              )}
            </g>
          );
        })}
        {PART_ORDER.map((id) => {
          const [x, y, w, h] = Ly.box[id];
          const p = PARTS[id];
          const isSel = sel === id;
          const isDut = id === 'dut';
          return (
            <g
              key={id}
              role="button"
              tabIndex={0}
              aria-pressed={isSel}
              aria-label={`${p.name}: ${p.short}`}
              onClick={() => setSel(id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSel(id);
                }
              }}
              style={{ cursor: 'pointer' }}
              opacity={faded(id) ? 0.18 : 1}
            >
              <rect
                x={x} y={y} width={w} height={h} rx="9"
                fill={isDut ? '#fff3df' : '#fffaf0'}
                stroke={isSel ? ui.accent : isDut ? ui.ink : ui.ink2}
                strokeWidth={isSel ? 3 : isDut ? 2 : 1.3}
                strokeDasharray={id === 'waves' ? '5 4' : undefined}
              />
              <text x={x + w / 2} y={y + h / 2 - (narrow ? 3 : 4)} fontSize={fs} fontWeight="800" textAnchor="middle" fill={ui.ink}>
                {narrow ? p.nameShort ?? p.name : p.name}
              </text>
              <text x={x + w / 2} y={y + h / 2 + fs + (narrow ? 0 : 2)} fontSize={fs - 1.5} textAnchor="middle" fill={ui.ink2}>
                {narrow ? p.shortNarrow ?? p.short : p.short}
              </text>
            </g>
          );
        })}
        {builtOnly && (
          <text x={Ly.W / 2} y={Ly.H - 16} fontSize={fs} fontWeight="700" textAnchor="middle" fill={ui.accent}>
            Only the DUT becomes a chip. Everything else is test code.
          </text>
        )}
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{part.name}</p>
        <p>{part.what}</p>
        <div style={{ margin: '6px 0 0', padding: '6px 10px', borderRadius: 6, background: '#f6e6c8', fontFamily: MONO, fontSize: '0.85rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: ui.ink }}>{part.code}</div>
      </div>
    </FigureFrame>
  );
}
