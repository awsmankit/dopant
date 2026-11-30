// Small shared pieces for this chapter's drawings.

/** An SVG group that behaves as a button: click, Enter or Space. */
export function SvgButton({ onActivate, label, pressed, children, style }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={pressed}
      className="fk-hit"
      style={{ cursor: 'pointer', ...style }}
      onClick={onActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate();
        }
      }}
    >
      {children}
    </g>
  );
}
