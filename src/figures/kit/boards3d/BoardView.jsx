// A board figure's stage: the 3D model (BoardScene.jsx, loaded on demand with three.js) or the 2D artwork
// it falls back to. This file does not import three.js, so a figure that ends up 2D never downloads it.
//
//   <BoardView kind="board" board="uno" parts={[{ id, name, short }]} selected={id} onSelect={setId}
//              names={{ id: 'label' }} label="3D model of ..." fallback={<BoardArt ... />} />
//
// 3D is the default. The 2D drawing is used when WebGL is missing, when the reader prefers reduced
// motion, on very small screens (under 360 px), and while the 3D code loads; a "View" switch lets the
// reader pick either. In 3D the canvas is not focusable, so a row of part buttons (Tab, Enter) does
// the same as clicking a part; in 2D the drawing's own hotspots do.
import { Suspense, lazy, useState } from 'react';
import { Segmented } from '../controls.jsx';
import { useNarrow } from './useBoardMode.js';

const BoardScene = lazy(() => import('./BoardScene.jsx'));

const row = { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' };
const small = { fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-2, #6b5a45)', marginRight: 4 };
const btn = { minHeight: 30, padding: '2px 10px', fontSize: '0.8rem' };

const VIEWS = {
  board: [['angle', 'Angled'], ['top', 'From above'], ['front', 'Low, from the front']],
  lineup: [['lineup', 'Angled'], ['top', 'From above'], ['front', 'Low, from the front']],
};

/** Buttons for each part: the keyboard route to the same selection as clicking the model. */
function PartButtons({ label, parts, selected, onSelect }) {
  return (
    <div style={row} role="group" aria-label={label}>
      <span style={small}>{label}:</span>
      {parts.map((p) => (
        <button key={p.id} type="button" className={`fk-btn${selected === p.id ? ' fk-btn--primary' : ''}`} aria-pressed={selected === p.id} onClick={() => onSelect(p.id)} style={btn}>
          {p.short ?? p.name}
        </button>
      ))}
    </div>
  );
}

/**
 * The stage. `board` mode: { show3d, setMode } from useBoardMode() (so the figure can word its hint),
 * `fallback`: the 2D drawing, `aspect`: the 3D stage's aspect ratio, `parts` / `listLabel`: the part
 * buttons shown under the 3D model, everything else goes to BoardScene.
 */
export default function BoardView({ mode, fallback, aspect = '16 / 10', aspectNarrow, parts, listLabel = 'Parts', selected, onSelect, kind = 'board', ...scene }) {
  const narrow = useNarrow();
  const [view, setView] = useState({ name: kind === 'lineup' ? 'lineup' : 'angle', n: 0 });
  const views = VIEWS[kind];
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {mode.show3d ? (
        <div style={{ position: 'relative', width: '100%', aspectRatio: narrow && aspectNarrow ? aspectNarrow : aspect }}>
          <Suspense fallback={<div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{fallback}</div>}>
            <BoardScene kind={kind} view={view} narrow={narrow} selected={selected} onSelect={onSelect} {...scene} />
          </Suspense>
        </div>
      ) : (
        fallback
      )}
      <div style={{ ...row, gap: 14, padding: '0 12px' }}>
        {mode.webgl && (
          <Segmented
            label="View"
            value={mode.mode}
            options={[{ value: '3d', label: '3D model' }, { value: '2d', label: 'Flat drawing' }]}
            onChange={mode.setMode}
          />
        )}
        {mode.show3d && (
          <div style={row} role="group" aria-label="Camera">
            <span style={small}>Camera:</span>
            {views.map(([name, text]) => (
              <button key={name} type="button" className={`fk-btn${view.name === name ? ' fk-btn--primary' : ''}`} aria-pressed={view.name === name} style={btn} onClick={() => setView((v) => ({ name, n: v.n + 1 }))}>
                {text}
              </button>
            ))}
          </div>
        )}
      </div>
      {mode.show3d && parts && (
        <div style={{ padding: '0 12px' }}>
          <PartButtons label={listLabel} parts={parts} selected={selected} onSelect={onSelect} />
        </div>
      )}
    </div>
  );
}
