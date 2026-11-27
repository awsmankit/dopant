import { useId } from 'react';
import { signal, ui } from '../kit/theme.js';
import { BUBBLE, segments, levelColor, levelText } from './circuitGeom.js';

// The live-circuit kit used by every logic figure: gate symbols, wires coloured by their logic value,
// clickable input switches, value tags and a waveform strip. One colour language everywhere:
// 1 = signal.high (orange), 0 = signal.low (blue), X = signal.unknown (red), Z = signal.highZ (grey).

const transition = 'stroke 160ms ease, fill 160ms ease';

/** A wire through `points` ([[x, y], ...]) or along an SVG path `d`, coloured by its value. */
export function Wire({ points, d, value, width = 2.5, dashed = false, opacity = 1 }) {
  const path = d ?? points.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join('');
  return (
    <path
      d={path}
      fill="none"
      stroke={levelColor(value)}
      strokeWidth={width}
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeDasharray={dashed ? '5 4' : undefined}
      opacity={opacity}
      style={{ transition }}
    />
  );
}

/** Junction dot where wires connect. */
export function Junction({ x, y, value }) {
  return <circle cx={x} cy={y} r="3.6" fill={levelColor(value)} style={{ transition }} />;
}

function bodyPath(type, x, y, w, h) {
  switch (type) {
    case 'AND':
    case 'NAND': {
      const r = h / 2;
      const flat = Math.max(0, w - r);
      return `M${x},${y} H${x + flat} A${r},${r} 0 0 1 ${x + flat},${y + h} H${x} Z`;
    }
    case 'OR':
    case 'NOR':
    case 'XOR':
    case 'XNOR':
      return `M${x},${y} Q${x + w * 0.62},${y} ${x + w},${y + h / 2} Q${x + w * 0.62},${y + h} ${x},${y + h} Q${x + w * 0.28},${y + h / 2} ${x},${y} Z`;
    case 'NOT':
    case 'BUF':
      return `M${x},${y} L${x + w},${y + h / 2} L${x},${y + h} Z`;
    default:
      return `M${x},${y} h${w} v${h} h${-w} Z`;
  }
}

/**
 * A distinctive-shape gate symbol in the box (x, y, w, h). Use gatePins() from circuitGeom.js for the
 * pin positions. `value` (optional) tints the output bubble; `label` is drawn inside the body.
 * `dim` greys the gate out (for parts of a circuit that are not involved).
 */
export function Gate({ type, x, y, w = 34, h = 28, value, label, sub, dim = false, highlight = false, dir = 'right' }) {
  if (dir === 'down') {
    // draw the right-pointing symbol in a rotated frame: local box (0, 0, h, w)
    return (
      <g>
        <g transform={`translate(${x + w} ${y}) rotate(90)`}>
          <Gate type={type} x={0} y={0} w={h} h={w} value={value} dim={dim} highlight={highlight} />
        </g>
        {label && (
          <text x={x + w / 2} y={y + h * 0.45} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ui.ink2} opacity={dim ? 0.45 : 1}>
            {label}
          </text>
        )}
      </g>
    );
  }
  const inv = type === 'NAND' || type === 'NOR' || type === 'XNOR' || type === 'NOT';
  const xor = type === 'XOR' || type === 'XNOR';
  const stroke = highlight ? ui.accent : ui.ink;
  return (
    <g opacity={dim ? 0.45 : 1}>
      {xor && (
        <path d={`M${x - 5},${y} Q${x - 5 + w * 0.28},${y + h / 2} ${x - 5},${y + h}`} fill="none" stroke={stroke} strokeWidth="1.8" />
      )}
      <path d={bodyPath(type, x, y, w, h)} fill="#fffaf0" stroke={stroke} strokeWidth={highlight ? 2.4 : 1.8} strokeLinejoin="round" />
      {inv && (
        <circle
          cx={x + w + BUBBLE}
          cy={y + h / 2}
          r={BUBBLE}
          fill={value === undefined ? '#fffaf0' : levelColor(value)}
          stroke={stroke}
          strokeWidth="1.5"
          style={{ transition }}
        />
      )}
      {label && (
        <text
          x={x + (type === 'NOT' || type === 'BUF' ? w * 0.36 : w * 0.45)}
          y={y + h / 2 + (sub ? -1 : 3.5)}
          textAnchor="middle"
          fontSize={Math.min(11, h * 0.36)}
          fontWeight="700"
          fill={ui.ink2}
        >
          {label}
        </text>
      )}
      {sub && (
        <text x={x + w * 0.45} y={y + h / 2 + 9} textAnchor="middle" fontSize="8.5" fill={ui.ink2}>
          {sub}
        </text>
      )}
    </g>
  );
}

/** Small pill showing a logic value ("1", "0", "X") in its colour. */
export function ValueTag({ x, y, value, size = 15, anchor = 'middle' }) {
  const w = size * 1.1;
  const dx = anchor === 'start' ? 0 : anchor === 'end' ? -w : -w / 2;
  return (
    <g transform={`translate(${x + dx} ${y - size / 2})`} style={{ pointerEvents: 'none' }}>
      <rect width={w} height={size} rx={size / 2.6} fill={levelColor(value)} style={{ transition }} />
      <text x={w / 2} y={size * 0.74} textAnchor="middle" fontSize={size * 0.72} fontWeight="800" fill="#fff" className="fk-num">
        {levelText(value)}
      </text>
    </g>
  );
}

/**
 * A clickable input switch drawn in the circuit: a rounded box showing 0 or 1 in its logic colour.
 * Keyboard: Tab to it, Enter or Space toggles. (x, y) is the centre; the wire leaves from the right edge
 * at x + size / 2 (or from `pin` if you route it yourself).
 */
export function InputSwitch({ x, y, value, onToggle, label, name, size = 26, labelSide = 'left', disabled = false }) {
  const s = size;
  const onKey = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggle?.();
    }
  };
  const lx = labelSide === 'left' ? x - s / 2 - 6 : labelSide === 'right' ? x + s / 2 + 6 : x;
  const ly = labelSide === 'top' ? y - s / 2 - 6 : labelSide === 'bottom' ? y + s / 2 + 14 : y + 5;
  const anchor = labelSide === 'left' ? 'end' : labelSide === 'right' ? 'start' : 'middle';
  return (
    <g
      className="lg-switch"
      role="switch"
      aria-checked={value === 1}
      aria-label={`${name ?? label}, now ${value}`}
      tabIndex={disabled ? -1 : 0}
      onClick={disabled ? undefined : onToggle}
      onKeyDown={disabled ? undefined : onKey}
      style={{ cursor: disabled ? 'default' : 'pointer', outline: 'none' }}
    >
      <rect x={x - s / 2 - 5} y={y - s / 2 - 5} width={s + 10} height={s + 10} rx="9" fill="transparent" />
      {!disabled && <rect x={x - s / 2 - 3} y={y - s / 2 - 3} width={s + 6} height={s + 6} rx="8" fill={ui.accent} opacity="0.16" />}
      <rect
        x={x - s / 2}
        y={y - s / 2}
        width={s}
        height={s}
        rx="6"
        fill={levelColor(value)}
        stroke={ui.ink}
        strokeWidth="1.5"
        style={{ transition }}
      />
      <text x={x} y={y + s * 0.2} textAnchor="middle" fontSize={s * 0.58} fontWeight="800" fill="#fff" className="fk-num" style={{ pointerEvents: 'none' }}>
        {levelText(value)}
      </text>
      {label && (
        <text x={lx} y={ly} textAnchor={anchor} fontSize="13" fontWeight="800" fill={ui.ink} style={{ pointerEvents: 'none' }}>
          {label}
        </text>
      )}
      <rect className="lg-switch__focus" x={x - s / 2 - 4} y={y - s / 2 - 4} width={s + 8} height={s + 8} rx="9" fill="none" stroke={ui.accent} strokeWidth="2.5" />
    </g>
  );
}

/** Inline <style> for kit classes (focus ring on switches). Render once per figure, inside the svg. */
export function KitStyle() {
  return (
    <style>{`
      .lg-switch .lg-switch__focus { opacity: 0; }
      .lg-switch:focus-visible .lg-switch__focus { opacity: 1; }
      .lg-switch:hover rect:nth-child(2) { opacity: 0.32; }
      .lg-click { cursor: pointer; outline: none; }
      .lg-click .lg-click__focus { opacity: 0; }
      .lg-click:focus-visible .lg-click__focus { opacity: 1; }
      .lg-click:hover .lg-click__hover { opacity: 0.22; }
    `}</style>
  );
}

/** Hatch pattern for X (unknown) regions on waveforms. Returns [<pattern> element, fill url]. */
function useXHatch() {
  const id = `xh${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const def = (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill={signal.unknown} opacity="0.14" />
      <line x1="0" y1="0" x2="0" y2="6" stroke={signal.unknown} strokeWidth="2" opacity="0.6" />
    </pattern>
  );
  return [def, `url(#${id})`];
}

/**
 * One digital waveform trace from a logic.js waveform ([{ time, value }]).
 * `x` maps time to a horizontal position; the trace sits between y (high) and y + h (low).
 * X is drawn as a hatched red band, Z as a grey mid line.
 */
export function WaveTrace({ wave, t0, t1, x, y, h = 18, hatch, width = 2.2, tMax }) {
  const end = tMax === undefined ? t1 : Math.min(t1, tMax);
  if (end <= t0) return null;
  const segs = segments(wave, t0, end);
  const lvl = (v) => (v === 1 ? y : v === 0 ? y + h : y + h / 2);
  const parts = [];
  segs.forEach((s, i) => {
    const xa = x(s.from);
    const xb = x(s.to);
    if (s.value === 'X') {
      parts.push(<rect key={`r${i}`} x={xa} y={y} width={Math.max(0, xb - xa)} height={h} fill={hatch ?? signal.unknown} stroke={signal.unknown} strokeWidth="1" opacity="0.9" />);
    } else {
      parts.push(<line key={`l${i}`} x1={xa} x2={xb} y1={lvl(s.value)} y2={lvl(s.value)} stroke={levelColor(s.value)} strokeWidth={width} strokeLinecap="round" />);
    }
    const next = segs[i + 1];
    if (next && next.value !== s.value) {
      const ya = s.value === 'X' ? y : lvl(s.value);
      const yb = next.value === 'X' ? y + h : lvl(next.value);
      parts.push(<line key={`e${i}`} x1={xb} x2={xb} y1={ya} y2={yb} stroke={ui.ink2} strokeWidth="1.4" />);
    }
  });
  return <g>{parts}</g>;
}

/**
 * A labelled stack of waveforms sharing one time axis.
 * rows: [{ label, wave, note }]. Draws a light grid at every `tick` time units.
 * `cursor` (optional) draws a vertical "now" line; `tMax` hides the future (for live playback).
 */
export function WaveStrip({ rows, t0, t1, x0, x1, y0, rowH = 30, traceH = 16, labelW = 70, tick = 1, cursor, tMax, tickLabel, highlightRows = [] }) {
  const [hatchDef, hatch] = useXHatch();
  const xs = (t) => x0 + labelW + ((t - t0) / (t1 - t0)) * (x1 - x0 - labelW);
  const ticks = [];
  for (let t = Math.ceil(t0 / tick) * tick; t <= t1 + 1e-9; t += tick) ticks.push(t);
  const bottom = y0 + rows.length * rowH;
  return (
    <g>
      <defs>{hatchDef}</defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={xs(t)} x2={xs(t)} y1={y0 - 4} y2={bottom} stroke={ui.grid} strokeWidth="1" />
          {tickLabel && (
            <text x={xs(t)} y={bottom + 13} textAnchor="middle" fontSize="10" fill={ui.ink2} className="fk-num">
              {tickLabel(t)}
            </text>
          )}
        </g>
      ))}
      {rows.map((r, i) => {
        const yy = y0 + i * rowH + (rowH - traceH) / 2;
        const hl = highlightRows.includes(i);
        return (
          <g key={r.label}>
            {hl && <rect x={x0} y={y0 + i * rowH + 1} width={x1 - x0} height={rowH - 2} rx="4" fill={ui.accent} opacity="0.08" />}
            <text x={x0 + labelW - 8} y={yy + traceH / 2 + 4} textAnchor="end" fontSize="11.5" fontWeight="700" fill={hl ? ui.accent : ui.ink}>
              {r.label}
            </text>
            <WaveTrace wave={r.wave} t0={t0} t1={t1} x={xs} y={yy} h={traceH} hatch={hatch} tMax={tMax} />
          </g>
        );
      })}
      {cursor !== undefined && cursor >= t0 && cursor <= t1 && (
        <line x1={xs(cursor)} x2={xs(cursor)} y1={y0 - 6} y2={bottom + 2} stroke={ui.accent} strokeWidth="1.6" strokeDasharray="4 3" />
      )}
    </g>
  );
}

/** Defines the X hatch pattern under `id` (put inside <defs>); fill X areas with url(#id). */
export function XHatch({ id }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill={signal.unknown} opacity="0.14" />
      <line x1="0" y1="0" x2="0" y2="6" stroke={signal.unknown} strokeWidth="2" opacity="0.6" />
    </pattern>
  );
}

/** A compact key: "wire = 1", "wire = 0" (and optionally X) in the logic colours. */
export function LevelLegend({ x, y, items = [1, 0], labels = { 1: '1 (high)', 0: '0 (low)', X: 'X (unknown)', Z: 'Z (floating)' } }) {
  const offsets = items.map((_, i) => items.slice(0, i).reduce((acc, v) => acc + 22 + labels[v].length * 6.4, 0));
  return (
    <g style={{ pointerEvents: 'none' }}>
      {items.map((v, i) => {
        const gx = x + offsets[i];
        return (
          <g key={v}>
            <line x1={gx} x2={gx + 16} y1={y - 4} y2={y - 4} stroke={levelColor(v)} strokeWidth="3.5" strokeLinecap="round" />
            <text x={gx + 20} y={y} fontSize="11" fill={ui.ink2}>
              {labels[v]}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/**
 * HTML bit toggles for the controls area (big touch targets for phones, where the drawing is small).
 * bits: [{ value, onToggle, name, label }], drawn left to right.
 */
export function BitButtons({ label, bits }) {
  return (
    <div className="fk-seg">
      <span className="fk-seg__label">{label}</span>
      <div className="fk-seg__row">
        {bits.map((b) => (
          <button
            key={b.name}
            type="button"
            role="switch"
            aria-checked={b.value === 1}
            aria-label={`${b.name}, now ${b.value}`}
            onClick={b.onToggle}
            className="fk-btn fk-num"
            style={{ minWidth: 40, background: levelColor(b.value), color: '#fff', borderColor: ui.ink }}
          >
            {b.label ?? b.value}
          </button>
        ))}
      </div>
    </div>
  );
}
