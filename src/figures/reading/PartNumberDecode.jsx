import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui, series } from '../kit/theme.js';
import { PARTS, spell } from './partNumbers.js';

const FIELD_COLOURS = [series[1], series[2], series[3], series[4], series[5], '#6a4a33'];

export default function PartNumberDecode() {
  const [variants, setVariants] = useState(() => Object.fromEntries(PARTS.map((p) => [p.id, p.initial ?? null])));
  const [picked, setPicked] = useState({ murata: 5, atmega: 2, transistor: 2 });
  const [hover, setHover] = useState(null); // [partId, index]

  const description = PARTS.map((p) => {
    const f = p.fields(variants[p.id]);
    return `${spell(f)}: ${f
      .filter((x) => x.meaning)
      .map((x) => `${x.text || '(none)'} = ${x.meaning}`)
      .join(' ')}`;
  }).join(' ');

  return (
    <FigureFrame
      title="Decoding part numbers field by field"
      hint="Click any group of letters to decode it, and click the suffix buttons to change the part you are ordering."
      caption="A part number is a row of codes, and each maker publishes its own key: the ordering table or the part-numbering page of its datasheet. Decode from that, never by guessing from another maker's pattern."
      description={description}
    >
      <div style={{ padding: '10px 12px', display: 'grid', gap: 12 }}>
        {PARTS.map((p) => {
          const fields = p.fields(variants[p.id]);
          const hi = hover && hover[0] === p.id ? hover[1] : picked[p.id];
          const idx = Math.min(hi, fields.length - 1);
          const active = fields[idx]?.meaning ? fields[idx] : fields.find((f) => f.meaning);
          const activeIdx = fields.indexOf(active);
          let colourK = 0;
          return (
            <section key={p.id} style={{ border: '1.5px solid #dfc59a', borderRadius: 12, background: '#fffaf0', padding: '10px 12px' }} aria-label={p.maker}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: ui.ink2 }}>{p.maker}</span>
                {p.variants && (
                  <span role="group" aria-label="Ordering variants" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {p.variants.map((v) => {
                      const on = variants[p.id] === v;
                      return (
                        <button
                          key={v}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            setVariants((s) => ({ ...s, [p.id]: v }));
                            setPicked((s) => ({ ...s, [p.id]: Math.min(s[p.id], p.fields(v).length - 1) }));
                          }}
                          style={{
                            minHeight: 30,
                            padding: '2px 9px',
                            borderRadius: 8,
                            fontFamily: 'var(--mono)',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: `1.5px solid ${on ? ui.accent : '#cdb185'}`,
                            background: on ? ui.accent : '#fff',
                            color: on ? '#fff' : ui.ink,
                          }}
                        >
                          {v === 'bulk' ? '(bulk)' : `${p.id === 'atmega' ? '-' : ''}${v}`}
                        </button>
                      );
                    })}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '6px 2px', marginTop: 8 }}>
                {fields.map((f, i) => {
                  if (f.sep) {
                    return (
                      <span key={i} style={{ fontFamily: 'var(--mono)', fontSize: 'clamp(1.5rem, 5vw, 2.3rem)', fontWeight: 800, lineHeight: 1.1, color: ui.ink2 }}>
                        -
                      </span>
                    );
                  }
                  const col = FIELD_COLOURS[colourK++ % FIELD_COLOURS.length];
                  const on = i === activeIdx;
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={picked[p.id] === i}
                      aria-label={`${f.text || 'no suffix'}: ${f.label}`}
                      onClick={() => setPicked((s) => ({ ...s, [p.id]: i }))}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover([p.id, i])}
                      onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
                      onFocus={() => setHover([p.id, i])}
                      onBlur={() => setHover(null)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'stretch',
                        border: 0,
                        padding: '2px 3px 0',
                        borderRadius: 8,
                        background: on ? '#fde3cc' : 'transparent',
                        cursor: 'pointer',
                        opacity: f.optional && !on ? 0.5 : 1,
                        color: ui.ink,
                        minWidth: f.empty ? 54 : undefined,
                      }}
                    >
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 'clamp(1.5rem, 5vw, 2.3rem)', fontWeight: 800, lineHeight: 1.1, color: f.empty ? ui.ink2 : on ? ui.accent : ui.ink, textAlign: 'center' }}>
                        {f.empty ? '∅' : f.text}
                      </span>
                      <span aria-hidden="true" style={{ height: 7, borderLeft: `2.5px solid ${col}`, borderRight: `2.5px solid ${col}`, borderBottom: `2.5px solid ${col}`, margin: '2px 1px 0' }} />
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: on ? ui.accent : col, textAlign: 'center', whiteSpace: 'nowrap', padding: '1px 2px' }}>
                        {f.label}
                        {f.optional ? ' (on reel code)' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div aria-live="polite" style={{ marginTop: 8, padding: '8px 10px', borderRadius: 8, background: '#fff', borderLeft: `4px solid ${ui.accent}`, fontSize: '0.92rem' }}>
                <b style={{ fontFamily: 'var(--mono)' }}>{active.empty ? '(no suffix)' : active.text}</b>
                <span style={{ color: ui.ink2 }}> · {active.label}: </span>
                {active.meaning}
              </div>
            </section>
          );
        })}
      </div>
    </FigureFrame>
  );
}
