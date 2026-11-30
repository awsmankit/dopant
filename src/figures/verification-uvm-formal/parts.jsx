import { ui } from '../kit/theme.js';
import { activate } from './layout.js';

// Small pieces shared by this chapter's figures.

/** Arrowhead marker; use markerEnd={`url(#${id})`}. */
export function ArrowDef({ id, color = ui.ink2 }) {
  return (
    <defs>
      <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" fill={color} />
      </marker>
    </defs>
  );
}

/**
 * A clickable labelled box. `r` is [x, y, w, h]. Selected boxes get the accent outline; `dim` fades a
 * part that is switched off.
 */
export function Box({ r, title, sub, selected, onSelect, fs = 12.5, fill = '#fffaf0', strong = false, dashed = false, dim = false, label }) {
  const [x, y, w, h] = r;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={label ?? `${title}${sub ? `: ${sub}` : ''}`}
      onClick={onSelect}
      onKeyDown={activate(onSelect)}
      style={{ cursor: 'pointer' }}
      opacity={dim ? 0.3 : 1}
    >
      <rect x={x} y={y} width={w} height={h} rx="9" fill={fill} stroke={selected ? ui.accent : strong ? ui.ink : ui.ink2} strokeWidth={selected ? 3 : strong ? 2 : 1.3} strokeDasharray={dashed ? '5 4' : undefined} />
      <text x={x + w / 2} y={sub ? y + h / 2 - 3 : y + h / 2 + fs / 3} fontSize={fs} fontWeight="800" textAnchor="middle" fill={ui.ink}>
        {title}
      </text>
      {sub && (
        <text x={x + w / 2} y={y + h / 2 + fs} fontSize={fs - 1.5} textAnchor="middle" fill={ui.ink2}>
          {sub}
        </text>
      )}
    </g>
  );
}

/** A small rounded switch drawn inside a box: click to flip between two settings. */
export function Pill({ x, y, w, text, on, onToggle, label, fs = 11 }) {
  return (
    <g
      role="switch"
      tabIndex={0}
      aria-checked={on}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onToggle();
        }
      }}
      style={{ cursor: 'pointer' }}
    >
      <rect x={x} y={y} width={w} height={fs + 9} rx={(fs + 9) / 2} fill={on ? ui.bad : '#f6e6c8'} stroke={on ? ui.bad : ui.accent} strokeWidth="1.5" />
      <text x={x + w / 2} y={y + fs + 2.5} fontSize={fs} fontWeight="700" textAnchor="middle" fill={on ? '#fff' : ui.link}>
        {text}
      </text>
    </g>
  );
}
