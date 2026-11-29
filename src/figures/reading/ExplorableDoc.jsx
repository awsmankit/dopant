import { useContext } from 'react';
import { ui } from '../kit/theme.js';
import { ExplorerContext, useWidth } from './explorer.js';

// The reusable "explorable document" for the reading figures: a drawing (usually an SVG) beside an
// explanation panel. Parts of the drawing are wrapped in <Hot id>: hovering or focusing one previews
// its explanation, clicking pins it, and the figure's `related` function decides what lights up with it.
//
//   const ex = useExplorer({ related: (id) => NETS[id]?.members });
//   <ExplorableDoc ex={ex} items={ITEMS} intro={{ title, body }}>
//     <svg>… <Hot id="R2">{({ lit, dim }) => <Resistor … />}</Hot> …</svg>
//   </ExplorableDoc>
//
// items: { [id]: { title, tag?, tone?, body, facts?: [[label, value]], foot? } }

// scrollMin: on narrow screens keep the drawing at least this wide (px) and let it scroll sideways, so
// labels stay legible instead of shrinking to a few pixels.
export function ExplorableDoc({ ex, items, intro, children, below, panelWidth = 260, panelFoot, minDrawing = 420, scrollMin }) {
  const item = (ex.active && items[ex.active]) || intro;
  const [ref, width] = useWidth();
  const stacked = width < minDrawing + panelWidth + 20;
  return (
    <ExplorerContext.Provider value={{ ex, items }}>
      <div ref={ref} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch' }}>
        <div style={{ flex: `1 1 ${minDrawing}px`, minWidth: 0, padding: '8px 8px 4px' }}>
          {/* Only scroll when stacked (phones). Beside the panel the drawing already has minDrawing px,
              and a larger scrollMin there would crop its right edge on desktop. */}
          {scrollMin && stacked ? (
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <div style={{ minWidth: scrollMin }}>{children}</div>
            </div>
          ) : (
            children
          )}
          {below}
        </div>
        <InfoPanel item={item} width={panelWidth} foot={panelFoot} ex={ex} stacked={stacked} />
      </div>
    </ExplorerContext.Provider>
  );
}

export function InfoPanel({ item, width = 260, foot, ex, stacked = false }) {
  return (
    <aside
      aria-live="polite"
      style={{
        flex: `1 1 ${width}px`,
        maxWidth: stacked ? 'none' : width + 80,
        padding: '12px 16px 14px',
        background: '#fffaf0',
        borderLeft: '1px solid #dfc59a',
        borderTop: '1px solid #dfc59a',
        fontSize: '0.9rem',
        lineHeight: 1.5,
        color: ui.ink,
      }}
    >
      {item?.tag && (
        <span
          style={{
            display: 'inline-block',
            fontSize: '0.72rem',
            fontWeight: 800,
            letterSpacing: '0.02em',
            padding: '1px 8px',
            borderRadius: 999,
            color: '#fff',
            background: item.tone ?? ui.accent,
            marginBottom: 6,
          }}
        >
          {item.tag}
        </span>
      )}
      {item?.title && <div style={{ fontWeight: 800, fontSize: '1.02rem', lineHeight: 1.3, marginBottom: 4 }}>{item.title}</div>}
      {item?.body && <div style={{ color: ui.ink2 }}>{item.body}</div>}
      {item?.facts?.length > 0 && (
        <dl style={{ margin: '8px 0 0', display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2px 10px', fontSize: '0.86rem' }}>
          {item.facts.map(([k, v]) => (
            <FactRow key={k} k={k} v={v} />
          ))}
        </dl>
      )}
      {item?.foot && <div style={{ marginTop: 8, fontSize: '0.84rem', color: ui.ink2, fontStyle: 'italic' }}>{item.foot}</div>}
      {foot}
      {ex?.trackCount ? (
        <div style={{ marginTop: 10, fontSize: '0.78rem', color: ui.ink2 }}>
          Explored {ex.visitedCount} of {ex.trackCount}
        </div>
      ) : null}
    </aside>
  );
}

function FactRow({ k, v }) {
  return (
    <>
      <dt style={{ fontWeight: 700, color: ui.ink2 }}>{k}</dt>
      <dd style={{ margin: 0 }} className={typeof v === 'string' && v.length > 28 ? undefined : 'fk-num'}>
        {v}
      </dd>
    </>
  );
}

/**
 * A part of the drawing that explains itself. Children may be a render function receiving
 * { active, lit, dim, selected } so the part can restyle itself.
 */
export function Hot({ id, children, label, onActivate, cursor = 'pointer', keyActivate = true }) {
  const { ex, items } = useContext(ExplorerContext);
  const active = ex.active === id;
  const lit = ex.lit.has(id);
  const dim = ex.lit.size > 0 && !lit;
  const selected = ex.selected === id;
  const activate = () => {
    ex.select(id);
    onActivate?.();
  };
  return (
    <g
      tabIndex={0}
      role="button"
      aria-pressed={selected}
      aria-label={label ?? items[id]?.title ?? id}
      style={{ cursor, outline: 'none' }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && ex.setHover(id)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && ex.setHover(null)}
      onFocus={() => ex.setHover(id)}
      onBlur={() => ex.setHover(null)}
      onClick={activate}
      onKeyDown={(e) => {
        if (keyActivate && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          activate();
        }
      }}
    >
      {typeof children === 'function' ? children({ active, lit, dim, selected }) : children}
    </g>
  );
}

/** A numbered circle on the drawing that selects a reading step. */
export function StepBadge({ id, n, x, y, label, r = 15 }) {
  const { ex } = useContext(ExplorerContext);
  return (
    <Hot id={id} label={label}>
      {({ active }) => {
        const on = active || ex.selected === id;
        return (
          <g>
            <circle cx={x} cy={y} r={r} fill={on ? ui.accent : '#fff'} stroke={ui.accent} strokeWidth="2.5" />
            <text x={x} y={y + r / 3 + 0.5} textAnchor="middle" fontSize={r} fontWeight="800" fill={on ? '#fff' : ui.accent}>
              {n}
            </text>
          </g>
        );
      }}
    </Hot>
  );
}

/** A row of HTML chips that select ids: the keyboard/touch route to every part, and a legend. */
export function ChipRow({ ex, ids, items, label, render }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
      {ids.map((id) => {
        const on = ex.active === id || ex.selected === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={ex.selected === id}
            onClick={() => ex.select(id)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && ex.setHover(id)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && ex.setHover(null)}
            style={{
              minHeight: 32,
              padding: '3px 10px',
              borderRadius: 8,
              border: `1.5px solid ${on ? ui.accent : '#cdb185'}`,
              background: on ? ui.accent : '#fffaf0',
              color: on ? '#fff' : ui.ink,
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: 'pointer',
            }}
          >
            {render ? render(id) : items[id]?.short ?? items[id]?.title ?? id}
          </button>
        );
      })}
    </div>
  );
}
