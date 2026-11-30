import { useEffect, useState } from 'react';

/** Width of the figure's container in CSS pixels, so a figure can pick a narrow layout on phones. */
export function useWidth(ref, fallback = 720) {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return undefined;
    const ro = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width));
    ro.observe(el);
    setWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/** Props that make an SVG group behave as a button: click, Enter and Space, focus ring via CSS. */
export function pressable(onPress, label, pressed) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    ...(pressed === undefined ? {} : { 'aria-pressed': pressed }),
    style: { cursor: 'pointer' },
    onClick: onPress,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPress();
      }
    },
  };
}
