// Small shared pieces for this chapter's figures.

/** A clickable part of an SVG drawing that also works with Enter and Space. */
export function SvgButton({ onClick, label, pressed, children, style }) {
  return (
    <g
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
      className="fk-drag"
      style={{ cursor: 'pointer', ...style }}
    >
      {children}
    </g>
  );
}
