// The frame every live figure renders inside. It keeps figures consistent: a title row, the stage, an
// optional controls area, a caption, a note when the model is illustrative, and a text description for
// readers who cannot see or use the drawing.
//
//   <FigureFrame
//     title="Two resistors as a voltage divider"
//     hint="Drag the orange dot along the curve."   // the one action to try, shown above the stage
//     kind="interactive" | "3d" | "animation" | "diagram"
//     controls={<Slider ... />}
//     caption="Drag the load resistance and watch the output sag."
//     illustrative="Layer thicknesses are exaggerated so every layer is visible."
//     description="Text that conveys what the figure shows, for screen readers and as a fallback."
//     aspect="16 / 9"            // stage aspect ratio for 3D; 2D figures can size themselves
//   >
//     {stage}
//   </FigureFrame>

import { useEffect, useRef, useState } from 'react';
import { findAbbreviations } from './figureTerms.js';

const KIND_LABEL = { interactive: 'Interactive', '3d': '3D model', animation: 'Step-through', diagram: 'Diagram' };

const SKIP_TEXT = '.fk-frame__terms, .fk-frame__desc, script, style';

/**
 * The abbreviations this drawing uses that the glossary explains. Scans the drawing's own text (SVG labels
 * included) after it mounts and again after a click or key press, because labels change as you play with it.
 * The list only grows, so it never flickers.
 */
function useDrawingTerms(ref) {
  const [terms, setTerms] = useState([]);
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    let timer;
    const scan = () => {
      const parts = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.parentElement?.closest(SKIP_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push(n.data);
      const found = findAbbreviations(parts.join(' '));
      setTerms((prev) => {
        const have = new Map(prev.map((t) => [t.index, t]));
        for (const t of found) if (!have.has(t.index)) have.set(t.index, t);
        return have.size === prev.length ? prev : [...have.values()].sort((a, b) => a.index - b.index);
      });
    };
    const later = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(scan, ms);
    };
    later(500);
    const second = setTimeout(scan, 3000);
    const onUse = () => later(350);
    root.addEventListener('click', onUse);
    root.addEventListener('keyup', onUse);
    root.addEventListener('pointerup', onUse);
    return () => {
      clearTimeout(timer);
      clearTimeout(second);
      root.removeEventListener('click', onUse);
      root.removeEventListener('keyup', onUse);
      root.removeEventListener('pointerup', onUse);
    };
  }, [ref]);
  return terms;
}

function DrawingTerms({ terms }) {
  if (!terms.length) return null;
  const shown = terms.slice(0, 8).map((t) => t.seen).join(', ');
  const more = terms.length > 8 ? ` and ${terms.length - 8} more` : '';
  return (
    <details className="fk-frame__terms">
      <summary>
        <span>Words in this drawing:</span> {shown}
        {more}
      </summary>
      <dl>
        {terms.map((t) => (
          <div key={t.index}>
            <dt>{t.seen}</dt>
            <dd>
              {t.term.toLowerCase() !== t.seen.toLowerCase() && <strong>{t.term}. </strong>}
              {t.def}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default function FigureFrame({
  title,
  hint,
  kind = 'interactive',
  controls,
  caption,
  illustrative,
  description,
  aspect,
  wide = false,
  children,
}) {
  const ref = useRef(null);
  const terms = useDrawingTerms(ref);
  return (
    <figure ref={ref} className={`fk-frame${wide ? ' fk-frame--wide' : ''}`}>
      <div className="fk-frame__head">
        <span className="fk-frame__title">{title}</span>
        <span className="fk-frame__kind">{KIND_LABEL[kind] ?? kind}</span>
      </div>
      {hint && <p className="fk-frame__hint">Try this: {hint}</p>}
      <div className="fk-frame__stage" style={aspect ? { aspectRatio: aspect } : undefined}>
        {children}
      </div>
      {controls && <div className="fk-frame__controls">{controls}</div>}
      {(caption || illustrative) && (
        <figcaption className="fk-frame__caption">
          {caption}
          {illustrative && <span className="fk-frame__note"> Illustrative model: {illustrative}</span>}
        </figcaption>
      )}
      <DrawingTerms terms={terms} />
      {description && (
        <details className="fk-frame__desc">
          <summary>Text description</summary>
          <p>{description}</p>
        </details>
      )}
    </figure>
  );
}
