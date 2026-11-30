// Props that make an SVG part behave like a button: pointer, Enter/Space, focus and a label.
export function clickable(onActivate, label, pressed) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    ...(pressed === undefined ? {} : { 'aria-pressed': pressed }),
    style: { cursor: 'pointer' },
    onClick: onActivate,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onActivate();
      }
    },
  };
}

export const HALO = { stroke: '#fbeed6', strokeWidth: 4, paintOrder: 'stroke', strokeLinejoin: 'round' };
