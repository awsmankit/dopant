// A picture of a real board (third-party artwork, e.g. a Fritzing breadboard SVG) with clickable parts on
// top. Everything you pass is in millimetres from the board's top-left corner, so part positions can be
// read straight off the maker's board file; `art` says where that corner and scale sit in the artwork.
//
//   const art = {
//     src: unoUrl,                    // import unoUrl from './assets/board.svg?url'
//     width: 212.372, height: 151.2,  // the artwork's viewBox size, in its own units
//     origin: [17.972, 0],            // the board's top-left corner, in artwork units
//     unitsPerMm: 72 / 25.4,          // Fritzing breadboard SVGs are usually in points
//   };
//   <BoardArt art={art} parts={[{ id, name, areas: [{ x, y, w, h }] }]} selected={id} onSelect={setId}
//             label="Arduino Uno board with clickable parts">
//     {extra drawing in mm, under the hotspots}
//   </BoardArt>
//
// Hotspots are invisible until hovered or focused; the selected part keeps an accent outline. Each part is
// a button: Tab to it, Enter or Space selects it.
import { ui } from './theme.js';

const PAD = 0.6; // mm of breathing room around each part's outline
const MARGIN = 1.2; // mm around the artwork so outlines at the edge are not clipped

const CSS = `
.fk-board__spot { cursor: pointer; outline: none; }
.fk-board__spot .fk-board__ring, .fk-board__spot .fk-board__glow { opacity: 0; transition: opacity .15s; }
.fk-board__spot:hover .fk-board__ring { opacity: .8; }
.fk-board__spot:focus-visible .fk-board__ring { opacity: 1; stroke-dasharray: 5 3; }
.fk-board__spot[aria-pressed='true'] .fk-board__ring { opacity: 1; stroke-dasharray: none; }
.fk-board__spot[aria-pressed='true'] .fk-board__glow { opacity: .35; }
@media (prefers-reduced-motion: reduce) { .fk-board__spot .fk-board__ring, .fk-board__spot .fk-board__glow { transition: none; } }
`;

function Hotspot({ part, selected, onSelect }) {
  const select = () => onSelect(part.id);
  return (
    <g
      className="fk-board__spot"
      role="button"
      tabIndex={0}
      aria-label={part.name}
      aria-pressed={selected}
      onClick={select}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select();
        }
      }}
    >
      {part.areas.map((a, i) => {
        const r = { x: a.x - PAD, y: a.y - PAD, width: a.w + 2 * PAD, height: a.h + 2 * PAD, rx: 0.8 };
        return (
          <g key={i}>
            <rect {...r} fill="transparent" />
            <rect {...r} className="fk-board__glow" fill={ui.accent} fillOpacity="0.25" stroke={ui.accent} strokeWidth="8" vectorEffect="non-scaling-stroke" />
            <rect {...r} className="fk-board__ring" fill="none" stroke={ui.accent} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </g>
        );
      })}
    </g>
  );
}

export default function BoardArt({ art, parts, selected, onSelect, label, maxWidth = 640, children }) {
  const [ox, oy] = art.origin;
  const k = art.unitsPerMm;
  const img = { x: -ox / k, y: -oy / k, width: art.width / k, height: art.height / k };
  const viewBox = [img.x - MARGIN, img.y - MARGIN, img.width + 2 * MARGIN, img.height + 2 * MARGIN].map((v) => +v.toFixed(3)).join(' ');
  return (
    <svg viewBox={viewBox} role="group" aria-label={label} style={{ display: 'block', width: '100%', height: 'auto', maxWidth, margin: '0 auto' }}>
      <style>{CSS}</style>
      <image href={art.src} {...img} preserveAspectRatio="none" />
      {children}
      {parts.map((p) => (
        <Hotspot key={p.id} part={p} selected={p.id === selected} onSelect={onSelect} />
      ))}
    </svg>
  );
}
