import { ui } from '../kit/theme.js';

// A dark code panel shared by this chapter's figures. HTML rather than SVG, so long lines, focus rings
// and clickable words behave like text. Sized to fit a 360 px phone without scrolling.

export const MONO = 'var(--mono, ui-monospace, Menlo, monospace)';
export const CODE_BG = '#2e1f14';
export const CODE_INK = '#fbeed6';
export const CODE_DIM = '#a8927a';

export function CodePanel({ label, children, style }) {
  return (
    <div
      role="group"
      aria-label={label}
      style={{
        background: CODE_BG,
        color: CODE_INK,
        borderRadius: 8,
        padding: '8px 6px',
        fontFamily: MONO,
        fontSize: 'clamp(11px, 3.1vw, 13.5px)',
        lineHeight: 1.65,
        minWidth: 0,
        overflowX: 'auto',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/**
 * One line of code. `n` is the line number shown in the margin; `mark` is a short marker shown before
 * the code (for example an arrow for "running now"). `active` paints the line orange, `dim` greys it.
 * With `onClick`, the whole line is a button.
 */
export function CodeLine({ n, mark, active = false, dim = false, outlined = false, onClick, label, children }) {
  const inner = (
    <>
      <span aria-hidden="true" style={{ width: '2.2ch', flex: 'none', textAlign: 'right', opacity: 0.5, marginRight: '0.6ch' }}>{n}</span>
      <span aria-hidden="true" style={{ width: '1.6ch', flex: 'none', color: active ? '#fff' : ui.accentSoft, fontWeight: 800 }}>{mark}</span>
      <span style={{ whiteSpace: 'pre', minWidth: 0 }}>{children === '' ? ' ' : children}</span>
    </>
  );
  const style = {
    display: 'flex',
    alignItems: 'baseline',
    width: '100%',
    padding: '0 4px',
    borderRadius: 4,
    background: active ? ui.accent : 'transparent',
    color: active ? '#fff' : dim ? CODE_DIM : CODE_INK,
    fontWeight: active ? 700 : 400,
    outline: outlined ? `1.5px dashed ${ui.accentSoft}` : 'none',
    outlineOffset: -1,
    transition: 'background 200ms, color 200ms',
  };
  if (!onClick) return <div style={style}>{inner}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      style={{ ...style, font: 'inherit', fontWeight: style.fontWeight, border: 0, textAlign: 'left', cursor: 'pointer' }}
    >
      {inner}
    </button>
  );
}

/** A labelled variable box: name and type on top, the value inside. Flashes orange when `flash`. */
export function VarBox({ name, type, value, flash = false, note }) {
  return (
    <div style={{ minWidth: 120, flex: '1 1 120px' }}>
      <div style={{ fontSize: 13, color: ui.ink2 }}>
        <strong style={{ fontFamily: MONO, color: ui.ink }}>{name}</strong> <span>({type})</span>
      </div>
      <div
        className="fk-num"
        aria-live="polite"
        style={{
          marginTop: 2,
          border: `2px solid ${ui.ink}`,
          borderRadius: 8,
          padding: '6px 10px',
          fontFamily: MONO,
          fontSize: 20,
          fontWeight: 800,
          background: flash ? ui.accent : '#fffaf0',
          color: flash ? '#fff' : ui.ink,
          transition: 'background 300ms, color 300ms',
          minHeight: 26,
        }}
      >
        {value}
      </div>
      {note && <div style={{ fontSize: 12, color: ui.ink2, marginTop: 2 }}>{note}</div>}
    </div>
  );
}

/** A round LED lamp drawn in SVG, lit or dark. */
export function Lamp({ on, label = 'LED', size = 44 }) {
  return (
    <svg width={size} height={size + 16} viewBox="0 0 44 60" role="img" aria-label={`${label} ${on ? 'on' : 'off'}`}>
      {on && <circle cx="22" cy="22" r="21" fill="#e0322b" opacity="0.25" />}
      <circle cx="22" cy="22" r="14" fill={on ? '#e0322b' : '#e9d3b4'} stroke={ui.ink} strokeWidth="2" style={{ transition: 'fill 150ms' }} />
      {on && <circle cx="17" cy="17" r="4" fill="#fff" opacity="0.6" />}
      <text x="22" y="56" fontSize="11" textAnchor="middle" fill={ui.ink2}>{label}</text>
    </svg>
  );
}
