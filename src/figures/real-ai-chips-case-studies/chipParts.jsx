import { ui } from '../kit/theme.js';

// Shared pieces for this chapter's figures: a keyboard-accessible clickable SVG group, and the few styles
// the HTML-based figures need (scoped by the rac- prefix; the kit's fk- classes do the rest).

/** A clickable part of an SVG drawing. Enter and Space click it; `ring` is the hover/focus outline. */
export function Clickable({ label, onClick, ring, pressed, children }) {
  return (
    <g
      className="rac-click"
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
      {ring && <rect className="rac-ring" x={ring.x} y={ring.y} width={ring.w} height={ring.h} rx={ring.r ?? 8} fill="transparent" strokeWidth="2" strokeDasharray="5 3" />}
    </g>
  );
}

export function RacStyle() {
  return (
    <style>{`
      .rac-click { cursor: pointer; }
      .rac-click:focus { outline: none; }
      .rac-click .rac-ring { stroke: transparent; }
      .rac-click:hover .rac-ring { stroke: ${ui.accentSoft}; }
      .rac-click:focus-visible .rac-ring { stroke: ${ui.accent}; stroke-width: 3; }
      .rac-wrap { padding: 10px 12px 4px; display: grid; gap: 10px; }
      .rac-heads { display: flex; flex-wrap: wrap; gap: 6px; }
      .rac-head { min-height: 36px; padding: 4px 10px; border-radius: 8px; border: 1.5px solid ${ui.ink}; background: #fffaf0; color: ${ui.ink}; font: 700 0.85rem var(--sans); cursor: pointer; }
      .rac-head[aria-pressed='true'] { background: ${ui.ink}; color: ${ui.paper}; }
      .rac-head:hover { border-color: ${ui.accent}; }
      .rac-head:focus-visible, .rac-row:focus-visible, .rac-cell:focus-visible, .rac-opt:focus-visible { outline: 3px solid ${ui.accent}; outline-offset: 2px; }
      .rac-rows { position: relative; }
      .rac-row { position: absolute; left: 0; right: 0; display: grid; grid-template-columns: 26px minmax(74px, 108px) 1fr; gap: 8px; align-items: center;
        padding: 6px 8px; border-radius: 10px; border: 1.5px solid #dfc59a; background: #fffaf0; text-align: left; font: inherit; color: ${ui.ink}; cursor: pointer; transition: top 0.35s ease; }
      .rac-row:hover { border-color: ${ui.accent}; }
      .rac-row[aria-expanded='true'] { border-color: ${ui.ink}; box-shadow: inset 4px 0 0 var(--chip); }
      .rac-rank { font-weight: 800; color: ${ui.ink2}; font-size: 0.95rem; }
      .rac-name { font-weight: 800; line-height: 1.15; }
      .rac-name small { display: block; font-weight: 600; color: ${ui.ink2}; font-size: 0.75rem; }
      .rac-val { display: grid; gap: 2px; min-width: 0; }
      .rac-val__text { font-size: 0.85rem; line-height: 1.2; }
      .rac-tag { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: 6px; font-size: 0.72rem; font-weight: 700; background: #efe0c4; color: ${ui.ink2}; }
      .rac-tag--odd { background: #fbd5dc; color: #7a0f26; }
      .rac-sheet { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
      .rac-sheet th, .rac-sheet td { padding: 6px 8px; border-bottom: 1px solid #e6cfa4; text-align: left; vertical-align: top; }
      .rac-sheet th { font-weight: 700; color: ${ui.ink2}; width: 38%; }
      .rac-cell { min-height: 34px; padding: 3px 10px; border-radius: 8px; border: 1.5px dashed ${ui.accent}; background: #fff4e6; color: ${ui.ink}; font: 700 0.875rem var(--sans); cursor: pointer; text-align: left; }
      .rac-cell:hover { background: #fde3cf; }
      .rac-amber { background: #fde9c8; box-shadow: inset 4px 0 0 #b38600; }
      .rac-ratio { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 10px; align-items: center; padding: 8px 10px; border-radius: 10px; border: 1.5px solid #dfc59a; background: #fffaf0; }
      .rac-ratio__label { font-weight: 800; }
      .rac-ratio__num { font-weight: 800; font-size: 1.15rem; text-align: right; font-variant-numeric: tabular-nums; }
      .rac-ratio__line { grid-column: 1 / -1; font-size: 0.85rem; line-height: 1.35; }
      .rac-opt { min-height: 32px; margin: 2px 0; padding: 2px 8px; border-radius: 8px; border: 1.5px dashed ${ui.accent}; background: #fff4e6; color: ${ui.ink}; font: 700 0.82rem var(--sans); cursor: pointer; text-align: left; }
      .rac-opt:hover { background: #fde3cf; }
      @media (prefers-reduced-motion: reduce) { .rac-row { transition: none; } }
    `}</style>
  );
}

