import { ui } from '../kit/theme.js';

// Small shared pieces for the memory figures: a clickable SVG group that works with the keyboard and its
// focus styles. Plain helpers (colours, formatting) live in memFormat.js.

/** Focus ring and hover styles for clickable parts; render once inside each <svg>. */
export function MemStyle() {
  return (
    <style>{`
      .mem-click { cursor: pointer; }
      .mem-click:focus { outline: none; }
      .mem-click .mem-ring { stroke: transparent; }
      .mem-click:hover .mem-ring { stroke: ${ui.accentSoft}; }
      .mem-click:focus-visible .mem-ring { stroke: ${ui.accent}; stroke-width: 3; }
    `}</style>
  );
}

/**
 * A clickable part of the drawing. `ring` is the outline drawn on hover and keyboard focus:
 * { x, y, w, h, r }. Enter and Space click it.
 */
export function Clickable({ label, onClick, ring, pressed, children }) {
  return (
    <g
      className="mem-click"
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {children}
      {ring && (
        <rect className="mem-ring" x={ring.x} y={ring.y} width={ring.w} height={ring.h} rx={ring.r ?? 8} fill="transparent" strokeWidth="2" strokeDasharray="5 3" />
      )}
    </g>
  );
}
