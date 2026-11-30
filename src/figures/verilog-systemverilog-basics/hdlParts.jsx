import { ui } from '../kit/theme.js';
import { Gate, InputSwitch, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { gatePins } from '../logic/circuitGeom.js';
import { andOr } from './hdlModel.js';
import { CODE_BG, CODE_DIM, CODE_INK, HW_TINT, MONO } from './hdlStyle.js';

// Drawing pieces shared by this chapter's figures: a dark code panel with clickable lines (HTML, so
// long lines and focus rings behave like text), and the small AND-into-OR circuit that several
// figures describe in Verilog.


export function CodePanel({ label, title, children, style }) {
  return (
    <div style={{ minWidth: 0, ...style }}>
      {title && <div style={{ fontSize: 13, fontWeight: 800, color: ui.ink, margin: '0 0 3px 2px' }}>{title}</div>}
      <div
        role="group"
        aria-label={label}
        style={{
          background: CODE_BG,
          color: CODE_INK,
          borderRadius: 8,
          padding: '6px 4px',
          fontFamily: MONO,
          fontSize: 'clamp(10.5px, 3vw, 13px)',
          lineHeight: 1.6,
          minWidth: 0,
          overflowX: 'auto',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * One code line. `active` paints it orange; `note` is a short value shown at the right (for example
 * "x = 1"); `badge` a coloured tag. With `onClick` the line is a button.
 */
export function CodeLine({ n, active = false, dim = false, struck = false, note, noteTone, onClick, label, children }) {
  const inner = (
    <>
      {n !== undefined && (
        <span aria-hidden="true" style={{ width: '2ch', flex: 'none', textAlign: 'right', opacity: 0.5, marginRight: '0.8ch' }}>
          {n}
        </span>
      )}
      <span style={{ whiteSpace: 'pre', minWidth: 0, textDecoration: struck ? 'line-through' : 'none', opacity: struck ? 0.55 : 1 }}>
        {children === '' ? ' ' : children}
      </span>
      {note && (
        <span
          className="fk-num"
          style={{
            marginLeft: 'auto',
            paddingLeft: 8,
            whiteSpace: 'nowrap',
            fontWeight: 800,
            color: active ? '#fff' : noteTone ?? ui.accentSoft,
          }}
        >
          {note}
        </span>
      )}
    </>
  );
  const style = {
    display: 'flex',
    alignItems: 'baseline',
    width: '100%',
    padding: '1px 6px',
    borderRadius: 4,
    background: active ? ui.accent : 'transparent',
    color: active ? '#fff' : dim ? CODE_DIM : CODE_INK,
    fontWeight: active ? 700 : 400,
    transition: 'background 200ms, color 200ms',
    boxSizing: 'border-box',
  };
  if (!onClick) return <div style={style}>{inner}</div>;
  return (
    <button
      type="button"
      className="hdl-line"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      style={{ ...style, font: 'inherit', fontWeight: style.fontWeight, border: 0, textAlign: 'left', cursor: 'pointer' }}
    >
      {inner}
    </button>
  );
}

/** Hover and focus styles for clickable code lines. Render once per figure. */
export function LineStyle() {
  return (
    <style>{`
      .hdl-line:hover { background: #4a3526 !important; }
      .hdl-line[aria-pressed="true"]:hover { background: ${ui.accent} !important; }
      .hdl-line:focus-visible { outline: 2px solid ${ui.accentSoft}; outline-offset: -2px; }
    `}</style>
  );
}

// Geometry of the AND-into-OR circuit, in its own coordinates (about 270 × 130).
const AND = { x: 104, y: 30, w: 40, h: 36 };
const OR = { x: 186, y: 62, w: 42, h: 36 };

/**
 * y = (a AND b) OR c, drawn with clickable input switches (when `onToggle` is given) and wires
 * coloured by value. `hl` is a set of part names to outline in orange: 'inputs', 'output', 'x',
 * 'and', 'or'. `box` draws the module outline with its name.
 */
export function AndOrDrawing({ inp, onToggle, hl = new Set(), box = null, x = 0, y = 0, labels = true }) {
  const { x: xv, y: yv } = andOr(inp);
  const andP = gatePins('AND', AND.x, AND.y, AND.w, AND.h);
  const orP = gatePins('OR', OR.x, OR.y, OR.w, OR.h);
  const sw = { a: 28, b: 68, c: 112 };
  const SX = 38;
  const ring = (on) => (on ? { stroke: ui.accent, strokeWidth: 2.5, fill: ui.accent, fillOpacity: 0.1 } : null);
  return (
    <g transform={`translate(${x} ${y})`}>
      {box && (
        <g>
          <rect x={58} y={14} width={186} height={116} rx="8" fill={HW_TINT} stroke={hl.has('box') ? ui.accent : ui.ink2} strokeWidth={hl.has('box') ? 3 : 1.5} />
          {[sw.a, sw.b, sw.c, 80].map((py, i) => (
            <rect key={i} x={(i < 3 ? 58 : 244) - 4} y={py - 4} width={8} height={8} fill={ui.ink2} />
          ))}
          <text x={60} y={10} fontSize="12" fontWeight="800" fill={hl.has('box') ? ui.accent : ui.ink2} style={{ fontFamily: MONO }}>
            {box}
          </text>
        </g>
      )}
      {hl.has('inputs') && <rect x={4} y={10} width={64} height={118} rx="8" fill="none" {...ring(true)} />}
      {hl.has('and') && <rect x={AND.x - 8} y={AND.y - 8} width={AND.w + 16} height={AND.h + 16} rx="8" {...ring(true)} />}
      {hl.has('or') && <rect x={OR.x - 8} y={OR.y - 8} width={OR.w + 16} height={OR.h + 16} rx="8" {...ring(true)} />}
      {hl.has('output') && <rect x={238} y={60} width={34} height={36} rx="8" {...ring(true)} />}

      <Wire points={[[SX + 11, sw.a], [84, sw.a], [84, andP.ins[0][1]], andP.ins[0]]} value={inp.a} />
      <Wire points={[[SX + 11, sw.b], [84, sw.b], [84, andP.ins[1][1]], andP.ins[1]]} value={inp.b} />
      <Wire points={[[andP.out[0], andP.out[1]], [164, andP.out[1]], [164, orP.ins[0][1]], orP.ins[0]]} value={xv} width={hl.has('x') ? 5 : 2.5} />
      <Wire points={[[SX + 11, sw.c], [170, sw.c], [170, orP.ins[1][1]], orP.ins[1]]} value={inp.c} />
      <Wire points={[orP.out, [256, orP.out[1]]]} value={yv} />
      <Gate type="AND" {...AND} value={xv} />
      <Gate type="OR" {...OR} value={yv} />
      {labels && (
        <text x={150} y={andP.out[1] - 6} fontSize="12" fontWeight="800" fill={hl.has('x') ? ui.accent : ui.ink} style={{ fontFamily: MONO }}>
            x
          </text>
      )}
      <ValueTag x={255} y={orP.out[1]} value={yv} size={18} />
      <text x={255} y={orP.out[1] - 14} fontSize="12" fontWeight="800" textAnchor="middle" fill={ui.ink} style={{ fontFamily: MONO }}>
        y
      </text>
      {['a', 'b', 'c'].map((n) => (
        <InputSwitch
          key={n}
          x={SX}
          y={sw[n]}
          size={22}
          value={inp[n]}
          label={n}
          name={`Input ${n}`}
          onToggle={onToggle ? () => onToggle(n) : undefined}
          disabled={!onToggle}
        />
      ))}
    </g>
  );
}

/** A D flip-flop box (or a latch when `latch`): D and Q pins, a clock triangle or an "en" pin. */
export function FlipFlopBox({ x, y, w = 50, h = 52, latch = false, highlight = false }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="4" fill="#fffaf0" stroke={highlight ? ui.accent : ui.ink} strokeWidth={highlight ? 2.4 : 1.7} />
      <text x={x + 6} y={y + 17} fontSize="11" fontWeight="700" fill={ui.ink2}>
        D
      </text>
      <text x={x + w - 6} y={y + 17} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink2}>
        Q
      </text>
      {latch ? (
        <text x={x + 6} y={y + h - 9} fontSize="10" fontWeight="700" fill={ui.ink2}>
          en
        </text>
      ) : (
        <path d={`M${x},${y + h - 18} l8,6 l-8,6`} fill="none" stroke={ui.ink} strokeWidth="1.4" />
      )}
    </g>
  );
}
