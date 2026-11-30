import { ui } from '../kit/theme.js';

// A small legend for the RISC-V figures.

/** A small legend swatch row (HTML), wraps on phones. */
export function Legend({ items }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', padding: '4px 12px 0', fontSize: '0.85rem', color: ui.ink2 }}>
      {items.map((it) => (
        <span key={it.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 3, background: it.fill, border: `2px solid ${it.stroke}` }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}
