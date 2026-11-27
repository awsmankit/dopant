import { useId } from 'react';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { pathOf, clamp } from './scopeModel.js';

// A reusable oscilloscope-style display for SVG figures. Compose inside one <svg>:
//
//   const L = scopeLayout({ x: 50, y: 20, w: 500, h: 320, tDiv: 200e-9, vDiv: 0.5 });
//   <ScopeScreen L={L} settings={['CH1 0.5 V/div', '200 ns/div']} zeros={[{ v: 0, label: '1' }]}>
//     <Trace L={L} points={pts} color={ui.ink} />
//   </ScopeScreen>
//   <TriggerLevel svgRef={svgRef} L={L} level={lvl} onChange={setLvl} />
//   <Cursor svgRef={svgRef} L={L} axis="t" value={t} onChange={setT} label="t1" />
//
// The screen is divX × divY divisions with minor ticks on the centre axes, like a bench scope.
const SCREEN_BG = '#fffaf0';
const GRID = '#e3c99c';

export function ScopeScreen({ L, settings = [], zeros = [], children, fs = 12, gridOpacity = 1, showCentre = true }) {
  const clip = useId().replace(/:/g, '');
  const cols = Array.from({ length: L.divX + 1 }, (_, i) => L.x + (i * L.w) / L.divX);
  const rows = Array.from({ length: L.divY + 1 }, (_, i) => L.y + (i * L.h) / L.divY);
  const cx = L.x + L.w / 2;
  const cy = L.y + L.h / 2;
  const minorX = Array.from({ length: L.divX * 5 + 1 }, (_, i) => L.x + (i * L.w) / (L.divX * 5));
  const minorY = Array.from({ length: L.divY * 5 + 1 }, (_, i) => L.y + (i * L.h) / (L.divY * 5));
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <rect x={L.x} y={L.y} width={L.w} height={L.h} />
        </clipPath>
      </defs>
      <rect x={L.x} y={L.y} width={L.w} height={L.h} fill={SCREEN_BG} stroke={ui.ink} strokeWidth="1.5" rx="3" />
      <g opacity={gridOpacity}>
        {cols.slice(1, -1).map((gx) => (
          <line key={`c${gx}`} x1={gx} x2={gx} y1={L.y} y2={L.y + L.h} stroke={GRID} strokeDasharray="2 3" />
        ))}
        {rows.slice(1, -1).map((gy) => (
          <line key={`r${gy}`} x1={L.x} x2={L.x + L.w} y1={gy} y2={gy} stroke={GRID} strokeDasharray="2 3" />
        ))}
        {showCentre && (
          <>
            {minorX.map((mx) => (
              <line key={`mx${mx}`} x1={mx} x2={mx} y1={cy - 3} y2={cy + 3} stroke={GRID} />
            ))}
            {minorY.map((my) => (
              <line key={`my${my}`} x1={cx - 3} x2={cx + 3} y1={my} y2={my} stroke={GRID} />
            ))}
          </>
        )}
      </g>
      {zeros.map((z) => {
        const zy = L.vy(z.v);
        if (zy < L.y - 1 || zy > L.y + L.h + 1) return null;
        return (
          <g key={`${z.label}${z.v}`} aria-hidden="true">
            <path d={`M${L.x - 13},${zy - 6} L${L.x - 3},${zy} L${L.x - 13},${zy + 6} Z`} fill={z.color ?? ui.ink} />
            <text x={L.x - 15} y={zy + 4} textAnchor="end" fontSize={fs - 1} fontWeight="700" fill={z.color ?? ui.ink}>
              {z.label}
            </text>
          </g>
        );
      })}
      <g clipPath={`url(#${clip})`}>{children}</g>
      {settings.length > 0 && (
        <text x={L.x} y={L.y + L.h + fs + 6} fontSize={fs} fill={ui.ink2}>
          {settings.map((s, i) => {
            const item = typeof s === 'string' ? { text: s } : s;
            return (
              <tspan key={item.text} dx={i ? 14 : 0} fill={item.color ?? ui.ink2} fontWeight={item.color ? 700 : 400}>
                {item.text}
              </tspan>
            );
          })}
        </text>
      )}
    </g>
  );
}

/** One waveform on the screen; points are [[t, v], ...]. */
export function Trace({ L, points, color = ui.ink, width = 2, dash, opacity = 1 }) {
  return (
    <path
      d={pathOf(points, L)}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dash}
      opacity={opacity}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  );
}

/** Draggable trigger level: an arrow on the right edge of the screen with a dashed level line. */
export function TriggerLevel({ svgRef, L, level, onChange, step = L.vDiv / 10, color = ui.accent, label = 'Trigger level', fs = 12 }) {
  const py = L.vy(level);
  const set = (v) => onChange(clamp(v, L.vMin, L.vMax));
  return (
    <g>
      <line x1={L.x} x2={L.x + L.w} y1={py} y2={py} stroke={color} strokeDasharray="6 4" strokeWidth="1.2" opacity="0.8" />
      <DragHandle
        svgRef={svgRef}
        x={L.x + L.w + 12}
        y={py}
        axis="y"
        label={label}
        valueText={`${level.toFixed(2)} volts`}
        onDrag={(p) => set(L.vy.invert(p.y))}
        onStep={(dir, big) => set(level + dir * step * (big ? 5 : 1))}
      >
        <circle r="13" fill={color} opacity="0.18" className="fk-drag__halo" />
        <path d="M-9,0 L3,-8 L11,-8 L11,8 L3,8 Z" fill={color} stroke="#fff" strokeWidth="1.5" />
        <text x="3" y="4" textAnchor="middle" fontSize={fs - 2} fontWeight="800" fill="#fff">T</text>
      </DragHandle>
    </g>
  );
}

/** Static trigger-position marker at time t, on the top edge of the screen. */
export function TriggerPoint({ L, t, color = ui.accent }) {
  const px = L.tx(t);
  return <path d={`M${px - 6},${L.y - 9} L${px + 6},${L.y - 9} L${px},${L.y - 1} Z`} fill={color} aria-hidden="true" />;
}

/** A draggable measurement cursor: axis "t" is a vertical line, axis "v" a horizontal one. */
export function Cursor({ svgRef, L, axis = 't', value, onChange, label, valueText, color = ui.blue, step, fs = 12, min, max }) {
  const lo = min ?? (axis === 't' ? L.t0 : L.vMin);
  const hi = max ?? (axis === 't' ? L.t1 : L.vMax);
  const st = step ?? (axis === 't' ? L.tDiv / 10 : L.vDiv / 10);
  const set = (v) => onChange(clamp(v, lo, hi));
  if (axis === 't') {
    const px = L.tx(value);
    return (
      <g>
        <line x1={px} x2={px} y1={L.y} y2={L.y + L.h} stroke={color} strokeDasharray="4 3" strokeWidth="1.5" />
        <DragHandle
          svgRef={svgRef}
          x={px}
          y={L.y - 12}
          axis="x"
          label={label}
          valueText={valueText}
          onDrag={(p) => set(L.tx.invert(p.x))}
          onStep={(dir, big) => set(value + dir * st * (big ? 10 : 1))}
        >
          <circle r="13" fill={color} opacity="0.18" className="fk-drag__halo" />
          <rect x="-10" y="-9" width="20" height="16" rx="3" fill={color} />
          <path d="M-5,7 L5,7 L0,12 Z" fill={color} />
          <text y="3" textAnchor="middle" fontSize={fs - 3} fontWeight="800" fill="#fff">{label?.slice(0, 2)}</text>
        </DragHandle>
      </g>
    );
  }
  const py = L.vy(value);
  return (
    <g>
      <line x1={L.x} x2={L.x + L.w} y1={py} y2={py} stroke={color} strokeDasharray="4 3" strokeWidth="1.5" />
      <DragHandle
        svgRef={svgRef}
        x={L.x + 12}
        y={py}
        axis="y"
        label={label}
        valueText={valueText}
        onDrag={(p) => set(L.vy.invert(p.y))}
        onStep={(dir, big) => set(value + dir * st * (big ? 10 : 1))}
      >
        <circle r="13" fill={color} opacity="0.18" className="fk-drag__halo" />
        <rect x="-10" y="-8" width="20" height="16" rx="3" fill={color} />
      </DragHandle>
    </g>
  );
}

/** A dimension line between two x positions with end ticks and a centred label above. */
export function Bracket({ x1, x2, y, label, color = ui.ink, fs = 12, below = false, tick = 5 }) {
  const ly = below ? y + fs + 3 : y - 5;
  return (
    <g aria-hidden="true">
      <line x1={x1} x2={x2} y1={y} y2={y} stroke={color} strokeWidth="1.2" />
      <line x1={x1} x2={x1} y1={y - tick} y2={y + tick} stroke={color} strokeWidth="1.2" />
      <line x1={x2} x2={x2} y1={y - tick} y2={y + tick} stroke={color} strokeWidth="1.2" />
      {label && (
        <text x={(x1 + x2) / 2} y={ly} textAnchor="middle" fontSize={fs} fill={color} fontWeight="600">
          {label}
        </text>
      )}
    </g>
  );
}

/** Text with a paper-coloured outline so it stays legible over grid lines and traces. */
export function Label({ x, y, children, fs = 12, color = ui.ink, anchor = 'start', weight = 600, halo = SCREEN_BG }) {
  return (
    <text
      x={x}
      y={y}
      fontSize={fs}
      fill={color}
      textAnchor={anchor}
      fontWeight={weight}
      stroke={halo}
      strokeWidth="3.5"
      paintOrder="stroke"
      strokeLinejoin="round"
    >
      {children}
    </text>
  );
}
