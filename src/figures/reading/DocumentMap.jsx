import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { ExplorableDoc } from './ExplorableDoc.jsx';
import { useExplorer, useWidth } from './explorer.js';
import { STAGES, DOCS, DATASHEET_PARTS, STAGE_NOTE, MAKER_STAGES } from './documentMap.js';

const MAKER = '#f6e7cf';
const USER = '#e3ebf8';

function related(id) {
  if (id.startsWith('st-')) return STAGES.find((s) => s.id === id.slice(3)).docs.map((d) => `doc-${d}`);
  if (id.startsWith('doc-')) {
    const d = DOCS[id.slice(4)];
    const extra = DATASHEET_PARTS.includes(id.slice(4)) ? ['datasheet'] : [];
    return d.stage === 'datasheet' ? ['datasheet'] : [`st-${d.stage}`, ...extra];
  }
  if (id === 'datasheet') return DATASHEET_PARTS.map((d) => `doc-${d}`);
  return [];
}

export default function DocumentMap() {
  const ex = useExplorer({ related, track: Object.keys(DOCS).map((d) => `doc-${d}`) });
  const [ref, w] = useWidth();
  const cols = w > 900 ? 9 : w > 520 ? 3 : 2;

  const items = { datasheet: { tag: 'Crosses the boundary', tone: ui.accent, title: 'The datasheet', body: 'Written by the chip maker, read by everyone who designs the chip onto a board. It carries the pinout, limits, characteristics, timing, an application circuit and the package drawing across from one side to the other.' } };
  for (const s of STAGES) {
    const maker = MAKER_STAGES.includes(s.id);
    items[`st-${s.id}`] = {
      tag: maker ? 'Chip maker' : 'Chip user',
      tone: maker ? '#a8410f' : ui.blue,
      title: s.label,
      body: s.docs.length ? `Produces: ${s.docs.join(', ')}.` : STAGE_NOTE[s.id],
    };
  }
  for (const [name, d] of Object.entries(DOCS)) {
    const stage = STAGES.find((s) => s.id === d.stage);
    items[`doc-${name}`] = {
      tag: stage ? `${stage.label} stage` : 'Datasheet',
      tone: !stage || MAKER_STAGES.includes(d.stage) ? '#a8410f' : ui.blue,
      title: name,
      body: d.what,
      facts: [
        ['Ten-second read', d.read],
        ['Taught in', d.taught],
      ],
    };
  }
  const intro = {
    title: 'Where each document comes from',
    body: 'A chip passes through nine stages, and each leaves documents behind. Click a stage to see what it produces, or a document to see what it shows, how to read it fast, and which chapter teaches it.',
  };

  const chip = (id, label, tone) => {
    const lit = ex.lit.has(id);
    const dim = ex.lit.size > 0 && !lit;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={ex.selected === id}
        onClick={() => ex.select(id)}
        onPointerEnter={(e) => e.pointerType === 'mouse' && ex.setHover(id)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && ex.setHover(null)}
        onFocus={() => ex.setHover(id)}
        onBlur={() => ex.setHover(null)}
        style={{
          display: 'block',
          width: '100%',
          textAlign: 'left',
          font: 'inherit',
          fontSize: '0.76rem',
          lineHeight: 1.25,
          fontWeight: 700,
          padding: '4px 6px',
          minHeight: 28,
          marginTop: 4,
          borderRadius: 6,
          cursor: 'pointer',
          border: `1.5px solid ${lit ? ui.accent : tone}`,
          background: lit ? ui.accent : '#fff',
          color: lit ? '#fff' : ui.ink,
          opacity: dim ? 0.45 : 1,
          transition: 'opacity 150ms',
        }}
      >
        {label}
      </button>
    );
  };

  const dsLit = ex.lit.has('datasheet');
  return (
    <FigureFrame
      title="Which document comes from which stage"
      kind="diagram"
      hint="Click a stage or a document. Then click the datasheet bar to see which documents it carries across."
      caption="Every drawing you meet was produced at one stage of a chip's life and read at another. The datasheet is the one document that crosses from the chip maker to the people who build boards and systems with the chip."
      description={`Pipeline: ${STAGES.map((s) => `${s.label} (${s.docs.length ? s.docs.join(', ') : 'no drawings of its own'})`).join(' → ')}. Above it, the datasheet crosses from the chip maker (requirements to package) to the user (board and system), carrying ${DATASHEET_PARTS.join(', ')}.`}
    >
      <ExplorableDoc ex={ex} items={items} intro={intro} minDrawing={520} panelWidth={250}>
        <div ref={ref}>
          <button
            type="button"
            aria-pressed={ex.selected === 'datasheet'}
            onClick={() => ex.select('datasheet')}
            onPointerEnter={(e) => e.pointerType === 'mouse' && ex.setHover('datasheet')}
            onPointerLeave={(e) => e.pointerType === 'mouse' && ex.setHover(null)}
            style={{
              width: '100%',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              padding: '8px 12px',
              borderRadius: 10,
              border: `2px solid ${ui.accent}`,
              background: dsLit ? ui.accent : '#fff3df',
              color: dsLit ? '#fff' : ui.ink,
              font: 'inherit',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <span style={{ fontWeight: 800 }}>Datasheet</span>
            <span style={{ fontSize: '0.8rem' }}>written by the chip maker ⟶ read by the board and system designer</span>
          </button>
          <div style={{ display: 'flex', gap: 14, fontSize: '0.76rem', fontWeight: 800, margin: '6px 0 0', color: ui.ink2 }}>
            <span><span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: MAKER, border: '1px solid #c9a27a', verticalAlign: -2, marginRight: 4 }} />Chip maker (stages 1 to 7)</span>
            <span><span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: USER, border: `1px solid ${ui.blue}`, verticalAlign: -2, marginRight: 4 }} />Chip user (stages 8 and 9)</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 6, marginTop: 6 }}>
            {STAGES.map((s, i) => {
              const maker = MAKER_STAGES.includes(s.id);
              const sid = `st-${s.id}`;
              const lit = ex.lit.has(sid);
              return (
                <div key={s.id} style={{ background: maker ? MAKER : USER, borderRadius: 8, padding: 5, border: `1.5px solid ${lit ? ui.accent : 'transparent'}` }}>
                  <button
                    type="button"
                    aria-pressed={ex.selected === sid}
                    onClick={() => ex.select(sid)}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && ex.setHover(sid)}
                    onPointerLeave={(e) => e.pointerType === 'mouse' && ex.setHover(null)}
                    style={{ width: '100%', textAlign: 'left', font: 'inherit', fontWeight: 800, fontSize: '0.82rem', border: 0, background: 'none', padding: '2px 2px 0', cursor: 'pointer', color: lit ? ui.accent : ui.ink }}
                  >
                    <span style={{ display: 'block', fontSize: '0.7rem', color: maker ? '#a8410f' : ui.blue }}>
                      {i + 1}
                      {i < STAGES.length - 1 ? ' →' : ''}
                    </span>
                    {s.label}
                  </button>
                  {s.docs.map((d) => chip(`doc-${d}`, d, maker ? '#d6b98c' : '#a9bde0'))}
                  {!s.docs.length && <div style={{ fontSize: '0.72rem', color: ui.ink2, marginTop: 4, fontStyle: 'italic' }}>click the stage</div>}
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 8, fontSize: '0.78rem', color: ui.ink2 }}>
            <div style={{ fontWeight: 800 }}>Also inside the datasheet</div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(cols, 4)}, 1fr)`, gap: 6 }}>
              {DATASHEET_PARTS.filter((d) => DOCS[d].stage === 'datasheet').map((d) => chip(`doc-${d}`, d, '#e0b089'))}
            </div>
          </div>
        </div>
      </ExplorableDoc>
    </FigureFrame>
  );
}
