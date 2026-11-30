// Small shared pieces for this chapter's figures.

/** An SVG group that acts as a button: click, Enter or Space. */
export function SvgButton({ onClick, label, pressed, children, style, ...rest }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={pressed}
      style={{ cursor: 'pointer', ...style }}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      {...rest}
    >
      {children}
    </g>
  );
}
