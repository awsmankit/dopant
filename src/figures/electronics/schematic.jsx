// A small schematic toolkit for the electronics figures: standard symbols drawn in SVG, wires that
// can show moving charge, and ValueKnob, a draggable track drawn right beside a part so the learner
// changes the part's value on the drawing itself. Everything is in viewBox units.
import { createContext, useContext, useEffect, useState } from 'react';
import { useReducedMotion } from '../kit/hooks.js';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { flowPeriodSeconds } from './flow.js';
import { E12, snapToSeries, stepSeries, logFraction, fromLogFraction } from './eseries.js';

export const INK = ui.ink;
const WIRE_W = 2.2;

// On a phone the whole drawing shrinks to about half size; labels grow a little to stay readable.
const TextScale = createContext(1);

/**
 * The <svg> for a schematic figure. Measures its own rendered width and enlarges label text when the
 * drawing is shown small (phones), so every Label stays legible. Pass the same ref to drag handles.
 */
export function SchematicSvg({ svgRef, width, height, label, children, inSplit = false }) {
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const shown = el.getBoundingClientRect().width / width; // screen px per viewBox unit
      setK(shown < 0.9 ? Math.min(1.4, 0.9 / Math.max(shown, 0.4)) : 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [svgRef, width]);
  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${width} ${height}`} role="group" aria-label={label} style={{
        userSelect: 'none',
        WebkitUserSelect: 'none',
        ...(inSplit ? { flex: `${width} 1 300px`, minWidth: 0, maxWidth: `${Math.round(width * 1.25)}px` } : null),
      }}
    >
      <FlowStyles />
      <TextScale.Provider value={Number(k.toFixed(2))}>{children}</TextScale.Provider>
    </svg>
  );
}

/**
 * Lays several SchematicSvg panels (pass `inSplit`) side by side at the same drawing scale on a wide
 * screen, and stacks them on a phone so each stays large enough to read and touch.
 */
export function SplitStage({ children }) {
  return <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' }}>{children}</div>;
}

/** Text with a paper-coloured halo so it stays legible over wires and grid lines. */
export function Label({ x, y, children, size = 13, color = ui.ink2, anchor = 'start', weight = 400, ...rest }) {
  const k = useContext(TextScale);
  return (
    <text
      x={x}
      y={y}
      fontSize={size * k}
      fill={color}
      textAnchor={anchor}
      fontWeight={weight}
      stroke={ui.paper}
      strokeWidth="4"
      strokeLinejoin="round"
      paintOrder="stroke"
      {...rest}
    >
      {children}
    </text>
  );
}

/** A subscript inside a Label: <Label>V<Sub>F</Sub></Label>. Resets the baseline afterwards. */
export function Sub({ children }) {
  return (
    <>
      <tspan fontSize="0.72em" dy="0.3em">{children}</tspan>
      <tspan dy="-0.3em">{'\u200b'}</tspan>
    </>
  );
}

/** Keyframes for the moving-charge dashes; render once inside each <svg> that uses `flow`. */
export function FlowStyles() {
  return <style>{'@keyframes elx-flow { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -16; } }'}</style>;
}

const toPath = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join('');

/**
 * A wire through `pts` ([[x, y], ...]). `amps` > 0 animates dashes from the first point to the last,
 * < 0 the other way. Speed is a log-scaled cue (flow.js); still under reduced motion.
 */
export function Wire({ pts, amps = 0, color = INK, width = WIRE_W }) {
  const reduced = useReducedMotion();
  const d = toPath(pts);
  const period = flowPeriodSeconds(amps);
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" />
      {period > 0 && !reduced && (
        <path
          d={d}
          fill="none"
          stroke={signal.current}
          strokeWidth={width + 2.6}
          strokeLinecap="round"
          strokeDasharray="3 13"
          style={{
            animationName: 'elx-flow',
            animationDuration: `${period}s`,
            animationTimingFunction: 'linear',
            animationIterationCount: 'infinite',
            animationDirection: amps < 0 ? 'reverse' : 'normal',
          }}
        />
      )}
    </g>
  );
}

/** Junction dot. */
export function Dot({ x, y, r = 4, color = INK }) {
  return <circle cx={x} cy={y} r={r} fill={color} />;
}

/** Filled arrowhead at (x, y) pointing at `angle` degrees (0 = right, 90 = down). */
export function Arrowhead({ x, y, angle = 0, size = 9, color = ui.accent }) {
  return (
    <path
      d={`M${size},0 L${-size * 0.6},${-size * 0.62} L${-size * 0.6},${size * 0.62}Z`}
      transform={`translate(${x} ${y}) rotate(${angle})`}
      fill={color}
    />
  );
}

/** A current arrow alongside a wire: a short shaft with a head, from (x1,y1) to (x2,y2). */
export function CurrentArrow({ x1, y1, x2, y2, color = ui.accent, width = 2.4 }) {
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <Arrowhead x={x2} y={y2} angle={angle} color={color} />
    </g>
  );
}

/** Zigzag resistor between two points (any direction). The body is `body` long, centred. */
export function Resistor({ x1, y1, x2, y2, body = 46, color = INK, highlight = false }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const b = Math.min(body, len);
  const a = (len - b) / 2;
  const n = 6;
  const pts = [[0, 0], [a, 0]];
  for (let i = 0; i < n; i++) pts.push([a + ((i + 0.5) * b) / n, i % 2 ? 7 : -7]);
  pts.push([a + b, 0], [len, 0]);
  return (
    <g transform={`translate(${x1} ${y1}) rotate(${angle})`}>
      {highlight && <rect x={a - 6} y={-14} width={b + 12} height={28} rx={8} fill={ui.accent} opacity="0.12" />}
      <path d={toPath(pts)} fill="none" stroke={color} strokeWidth={WIRE_W} strokeLinejoin="round" />
    </g>
  );
}

/** Capacitor between two points: two plates with a gap, leads to each end. */
export function Capacitor({ x1, y1, x2, y2, gap = 9, plate = 30, color = INK }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const m = len / 2;
  return (
    <g transform={`translate(${x1} ${y1}) rotate(${angle})`} stroke={color} strokeWidth={WIRE_W} fill="none">
      <path d={`M0,0 L${m - gap / 2},0 M${m + gap / 2},0 L${len},0`} />
      <path d={`M${m - gap / 2},${-plate / 2} L${m - gap / 2},${plate / 2} M${m + gap / 2},${-plate / 2} L${m + gap / 2},${plate / 2}`} strokeWidth="3" />
    </g>
  );
}

/**
 * Diode or LED between anode (x1,y1) and cathode (x2,y2). `led` adds the two light arrows;
 * `glow` (0..1) fills the triangle and lights the arrows.
 */
export function Diode({ x1, y1, x2, y2, size = 22, led = false, glow = 0, glowColor = '#e0322b', color = INK }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const m = len / 2;
  const h = size / 2;
  const s = m - h * 0.9;
  const e = m + h * 0.9;
  return (
    <g transform={`translate(${x1} ${y1}) rotate(${angle})`}>
      {glow > 0.02 && <circle cx={m} cy={0} r={size * 1.3} fill={glowColor} opacity={0.12 + 0.35 * glow} />}
      <path d={`M0,0 L${s},0 M${e},0 L${len},0`} stroke={color} strokeWidth={WIRE_W} />
      <path d={`M${s},${-h} L${e},0 L${s},${h}Z`} fill={glow > 0.02 ? glowColor : ui.paper} fillOpacity={glow > 0.02 ? 0.35 + 0.65 * glow : 1} stroke={color} strokeWidth={WIRE_W} strokeLinejoin="round" />
      <path d={`M${e},${-h} L${e},${h}`} stroke={color} strokeWidth="3" />
      {led && (
        <g stroke={glow > 0.02 ? glowColor : color} strokeWidth="1.6" fill="none" transform={`translate(${m} ${-h - 4})`}>
          <path d="M-2,0 L6,-10 M2,2 L10,-8" />
          <path d="M6,-10 l-4.5,1.2 M6,-10 l-1,4.4 M10,-8 l-4.5,1.2 M10,-8 l-1,4.4" />
        </g>
      )}
    </g>
  );
}

/**
 * NPN transistor symbol. (x, y) is where the base bar sits; base lead goes left to (x - lead, y),
 * collector leaves upward at (x + 22, y - 34), emitter downward at (x + 22, y + 34).
 */
export function Npn({ x, y, lead = 26, color = INK, circle = true }) {
  return (
    <g stroke={color} strokeWidth={WIRE_W} fill="none" strokeLinecap="round">
      {circle && <circle cx={x + 10} cy={y} r="24" strokeWidth="1.6" />}
      <line x1={x - lead} y1={y} x2={x} y2={y} />
      <line x1={x} y1={y - 14} x2={x} y2={y + 14} strokeWidth="3.4" />
      <path d={`M${x},${y - 7} L${x + 22},${y - 22} L${x + 22},${y - 34}`} />
      <path d={`M${x},${y + 7} L${x + 22},${y + 22} L${x + 22},${y + 34}`} />
      <path d={`M${x + 22},${y + 22} l-9.5,-1.4 l4.6,-6.6 Z`} fill={color} strokeWidth="1" />
    </g>
  );
}

/**
 * Enhancement MOSFET, simplified three-terminal symbol. (x, y) is the channel centre; the gate lead
 * comes in from (x - lead, y). Drain and source leave vertically at x + 20: for 'n' the drain is up
 * and the source down; for 'p' (bubble on the gate) the source is up and the drain down.
 * `on` (0..1) tints the channel to show conduction.
 */
export function Mosfet({ x, y, type = 'n', lead = 30, on = 0, color = INK }) {
  const p = type === 'p';
  const gx = x - 9;
  return (
    <g stroke={color} strokeWidth={WIRE_W} fill="none" strokeLinecap="round">
      {on > 0.02 && <rect x={x - 4} y={y - 22} width={30} height={44} rx="6" fill={ui.accent} opacity={0.12 + 0.25 * on} stroke="none" />}
      <line x1={x - lead} y1={y} x2={p ? gx - 9 : gx} y2={y} />
      {p && <circle cx={gx - 4.5} cy={y} r="4.5" fill={ui.paper} />}
      <line x1={gx} y1={y - 16} x2={gx} y2={y + 16} />
      <line x1={x} y1={y - 18} x2={x} y2={y + 18} strokeWidth="3.2" stroke={on > 0.02 ? ui.accent : color} />
      <path d={`M${x},${y - 12} L${x + 20},${y - 12} L${x + 20},${y - 34}`} />
      <path d={`M${x},${y + 12} L${x + 20},${y + 12} L${x + 20},${y + 34}`} />
      {/* arrow on the source: out of the device for n, into it for p */}
      {p ? (
        <path d={`M${x + 4},${y - 12} l8,-4.5 l0,9 Z`} fill={color} strokeWidth="1" />
      ) : (
        <path d={`M${x + 16},${y + 12} l-8,-4.5 l0,9 Z`} fill={color} strokeWidth="1" />
      )}
    </g>
  );
}

/** Inductor (a row of loops) between two points, any direction. */
export function Inductor({ x1, y1, x2, y2, loops = 4, body = 60, color = INK }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const b = Math.min(body, len);
  const a = (len - b) / 2;
  const w = b / loops;
  let d = `M0,0 L${a},0`;
  for (let k = 0; k < loops; k++) d += ` a${w / 2},${w / 2} 0 0 1 ${w},0`;
  d += ` L${len},0`;
  return <path d={d} transform={`translate(${x1} ${y1}) rotate(${angle})`} fill="none" stroke={color} strokeWidth={WIRE_W} />;
}

/** Ground symbol hanging below (x, y). */
export function Ground({ x, y, color = INK }) {
  return (
    <g stroke={color} strokeWidth={WIRE_W} strokeLinecap="round">
      <line x1={x} y1={y} x2={x} y2={y + 8} />
      <line x1={x - 13} y1={y + 8} x2={x + 13} y2={y + 8} />
      <line x1={x - 8} y1={y + 13} x2={x + 8} y2={y + 13} />
      <line x1={x - 3} y1={y + 18} x2={x + 3} y2={y + 18} />
    </g>
  );
}

/** Battery / DC source drawn vertically, + plate (long) on top, centred at (x, y). */
export function Battery({ x, y, color = INK, plus = true }) {
  return (
    <g stroke={color} strokeLinecap="round">
      <line x1={x - 16} y1={y - 5} x2={x + 16} y2={y - 5} strokeWidth="2.6" />
      <line x1={x - 8} y1={y + 5} x2={x + 8} y2={y + 5} strokeWidth="5" />
      {plus && (
        <text x={x + 22} y={y - 8} fontSize="14" fill={color} stroke="none" fontWeight="700">
          +
        </text>
      )}
    </g>
  );
}

/** Single-pole switch from (x1,y) to (x2,y): a lever that is closed or lifted open. */
export function Switch({ x1, y, x2, closed, color = INK }) {
  const lever = closed ? `M${x1},${y} L${x2},${y}` : `M${x1},${y} L${x2 - 4},${y - 18}`;
  return (
    <g stroke={color} strokeWidth={WIRE_W} strokeLinecap="round" fill={ui.paper}>
      <path d={lever} />
      <circle cx={x1} cy={y} r="3.5" />
      <circle cx={x2} cy={y} r="3.5" />
    </g>
  );
}

/**
 * A draggable value track drawn next to a part. Drag the knob along the track (or use arrow keys)
 * to change the value. scale 'log' snaps to a preferred-value series; 'linear' snaps to `step`.
 *   axis 'y': vertical track centred at (x, y), up = larger.   axis 'x': horizontal, right = larger.
 */
export function ValueKnob({
  svgRef,
  x,
  y,
  axis = 'y',
  length = 90,
  value,
  min,
  max,
  onChange,
  scale = 'log',
  series = E12,
  step = 1,
  options,
  label,
  valueText,
  color = ui.accent,
}) {
  // `options` (an ascending list) makes a notched track that only stops at those values
  const idx = options ? Math.max(0, options.indexOf(value)) : 0;
  const t = options
    ? idx / (options.length - 1)
    : scale === 'log'
      ? logFraction(value, min, max)
      : (value - min) / (max - min);
  const half = length / 2;
  const kx = axis === 'x' ? x - half + t * length : x;
  const ky = axis === 'y' ? y + half - t * length : y;
  const fromT = (tt) => {
    if (options) return options[Math.round(Math.min(1, Math.max(0, tt)) * (options.length - 1))];
    if (scale === 'log') return snapToSeries(fromLogFraction(tt, min, max), min, max, series);
    const c = Math.min(1, Math.max(0, tt));
    return Math.round((min + c * (max - min)) / step) * step;
  };
  const onDrag = (p) => onChange(fromT(axis === 'y' ? (y + half - p.y) / length : (p.x - (x - half)) / length));
  const onStep = (dir, big) => {
    if (options) onChange(options[Math.min(options.length - 1, Math.max(0, idx + dir * (big ? options.length : 1)))]);
    else if (scale === 'log') onChange(stepSeries(value, dir, min, max, series, big));
    else onChange(Math.min(max, Math.max(min, Number((value + dir * step * (big ? 10 : 1)).toFixed(6)))));
  };
  const [tx1, ty1, tx2, ty2] = axis === 'y' ? [x, y - half, x, y + half] : [x - half, y, x + half, y];
  const chevrons =
    axis === 'y' ? 'M-3.5,-2 L0,-5.5 L3.5,-2 M-3.5,2 L0,5.5 L3.5,2' : 'M-2,-3.5 L-5.5,0 L-2,3.5 M2,-3.5 L5.5,0 L2,3.5';
  return (
    <g>
      <line x1={tx1} y1={ty1} x2={tx2} y2={ty2} stroke={color} strokeOpacity="0.28" strokeWidth="6" strokeLinecap="round" />
      <line
        x1={axis === 'y' ? x : x - half}
        y1={axis === 'y' ? y + half : y}
        x2={kx}
        y2={ky}
        stroke={color}
        strokeOpacity="0.7"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {options &&
        options.map((o, i) => {
          const f = i / (options.length - 1);
          const ox = axis === 'x' ? x - half + f * length : x;
          const oy = axis === 'y' ? y + half - f * length : y;
          return <circle key={o} cx={ox} cy={oy} r="2.4" fill={color} opacity="0.75" />;
        })}
      <DragHandle svgRef={svgRef} x={kx} y={ky} axis={axis} label={label} valueText={valueText} onDrag={onDrag} onStep={onStep}>
        <circle r="13" fill={color} opacity="0.2" className="fk-drag__halo" />
        <circle r="9.5" fill={color} stroke="#fff" strokeWidth="2" />
        <path d={chevrons} stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </DragHandle>
    </g>
  );
}
