import { useEffect, useState } from 'react';

// Shared helpers for this chapter's figures: a narrow-screen hook, money formatting and keyboard
// activation for SVG parts that act as buttons.

/** True on narrow screens (phones), so a figure can switch to a taller layout with larger text. */
export function useNarrow(maxWidth = 560) {
  const query = `(max-width: ${maxWidth}px)`;
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return narrow;
}

/** $ or € amounts: $50 million, $1.2 billion, 5,478 €. */
export function money(v, cur = '$') {
  let s;
  if (v >= 1e9) s = `${Number((v / 1e9).toPrecision(3))} billion`;
  else if (v >= 1e6) s = `${Number((v / 1e6).toPrecision(3))} million`;
  else s = Math.round(v).toLocaleString('en-US');
  return cur === '€' ? `${s} €` : `$${s}`;
}

/** Short axis labels: $1, $100, $10k, $1M. */
export function shortMoney(v, cur = '$') {
  const s = v >= 1e6 ? `${v / 1e6}M` : v >= 1e3 ? `${v / 1e3}k` : String(v);
  return cur === '€' ? `${s} €` : `$${s}`;
}

export function count(v) {
  if (!Number.isFinite(v)) return 'never';
  if (v >= 1e6) return `${Number((v / 1e6).toPrecision(3))} million`;
  return Math.round(v).toLocaleString('en-US');
}

/** Props that make an SVG <g> behave as a keyboard-accessible button. */
export function svgButton(label, onActivate, pressed) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    'aria-pressed': pressed,
    onClick: onActivate,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onActivate();
      }
    },
    style: { cursor: 'pointer' },
  };
}
