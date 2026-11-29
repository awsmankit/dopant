import { useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTER_BY_ID } from '../course/curriculum.js';
import { GLOSSARY } from '../content/glossary.js';

// Glossary terms in chapter text. After a chapter renders, the first use of each glossary term is
// wrapped in a small button; hovering, focusing or tapping it shows the one-line definition and a
// link to the chapter that teaches it. Terms are skipped in the chapter that teaches them, and never
// marked inside headings, links, code, fold titles or figures.

const SKIP = 'code, pre, a, h1, h2, h3, h4, summary, button, sub, sup, .fk-frame, .figure-todo, .figure-slot, .fk-loading, .needs, .gloss, .lesson-check';
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isAcronym = (m) => m === m.toUpperCase() && /[A-Z]/.test(m);

/** Build one matcher per glossary entry, longest spellings first so "short circuit" beats "short". */
export function glossaryMatchers(chapterId) {
  return GLOSSARY.map((g, index) => ({ g, index }))
    .filter(({ g }) => g.taught !== chapterId)
    .map(({ g, index }) => {
      const parts = [...g.match].sort((a, b) => b.length - a.length).map(escape).join('|');
      const plural = g.exact ? '' : '(?:s|es)?';
      const flags = g.match.every(isAcronym) ? 'u' : 'iu';
      // `pattern` overrides the default whole-word match (used for "bit", which is everyday English).
      if (g.pattern) return { index, re: new RegExp(g.pattern, flags) };
      return { index, re: new RegExp(`(?<![\\p{L}\\p{N}-])(?:${parts})${plural}(?![\\p{L}\\p{N}-])`, flags) };
    });
}

/**
 * Wrap the first use of each term inside `root`. Only text inside `.prose__chunk` elements is touched:
 * those hold the chapter's own HTML, which React never re-renders, so changing them is safe.
 * Returns a cleanup that restores the text.
 */
export function markGlossary(root, chapterId) {
  const matchers = glossaryMatchers(chapterId);
  const chunks = [...root.querySelectorAll('.prose__chunk')];
  const added = [];
  for (const { index, re } of matchers) {
    // Visible text first: a term's first use inside a closed "More detail" fold or a check answer
    // would hide its definition, so those count only when the term never appears in plain sight.
    const allNodes = chunks.flatMap((chunk) => {
      const walker = document.createTreeWalker(chunk, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      const out = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n);
      return out;
    });
    const textNodes = [...allNodes.filter((n) => !n.parentElement.closest('details')), ...allNodes.filter((n) => n.parentElement.closest('details'))];
    for (const node of textNodes) {
      const m = re.exec(node.data);
      if (!m) continue;
      const hit = node.splitText(m.index);
      hit.splitText(m[0].length);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gloss';
      btn.dataset.gloss = String(index);
      btn.setAttribute('aria-label', `${m[0]}: show definition`);
      hit.replaceWith(btn);
      btn.append(hit);
      added.push(btn);
      break;
    }
  }
  return () => {
    for (const btn of added) {
      const text = btn.firstChild;
      if (btn.isConnected && text) btn.replaceWith(text);
    }
  };
}

/**
 * The floating definition card. Mount once per page; it listens for .gloss buttons inside `rootRef`
 * (or anywhere on the page when no ref is given).
 */
export function GlossaryTips({ rootRef }) {
  const [tip, setTip] = useState(null); // { index, x, y, below }
  const hideTimer = useRef(0);

  useEffect(() => {
    const root = rootRef ? rootRef.current : document;
    if (!root) return undefined;
    const show = (btn) => {
      clearTimeout(hideTimer.current);
      const r = btn.getBoundingClientRect();
      const below = r.top < 170;
      setTip({ index: Number(btn.dataset.gloss), x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below, btn });
    };
    const hideSoon = () => {
      clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => setTip(null), 250);
    };
    const over = (e) => {
      const btn = e.target.closest?.('.gloss');
      if (btn) show(btn);
    };
    const out = (e) => e.target.closest?.('.gloss') && hideSoon();
    const click = (e) => {
      const btn = e.target.closest?.('.gloss');
      if (!btn) return;
      e.preventDefault();
      show(btn);
    };
    // A tap or click anywhere else closes the card (touch screens have no mouse-out).
    const outside = (e) => {
      if (!e.target.closest?.('.gloss, .gloss-tip')) setTip(null);
    };
    const key = (e) => e.key === 'Escape' && setTip(null);
    root.addEventListener('mouseover', over);
    root.addEventListener('mouseout', out);
    root.addEventListener('focusin', over);
    root.addEventListener('focusout', out);
    root.addEventListener('click', click);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', outside);
    window.addEventListener('scroll', hideSoon, { passive: true });
    return () => {
      root.removeEventListener('mouseover', over);
      root.removeEventListener('mouseout', out);
      root.removeEventListener('focusin', over);
      root.removeEventListener('focusout', out);
      root.removeEventListener('click', click);
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('scroll', hideSoon);
      clearTimeout(hideTimer.current);
    };
  }, [rootRef]);

  if (!tip) return null;
  const g = GLOSSARY[tip.index];
  const where = g.taught && CHAPTER_BY_ID[g.taught];
  const left = Math.min(Math.max(tip.x, 170), window.innerWidth - 170);
  return (
    <div
      className={`gloss-tip${tip.below ? ' is-below' : ''}`}
      role="tooltip"
      style={{ left, top: tip.y }}
      onMouseEnter={() => clearTimeout(hideTimer.current)}
      onMouseLeave={() => setTip(null)}
    >
      <p className="gloss-tip__term">{g.term}</p>
      <p className="gloss-tip__def">{g.def}</p>
      {where && (
        <a className="gloss-tip__where" href={`#/chapter/${g.taught}`}>
          Taught in chapter {where.number}: {where.title}
        </a>
      )}
    </div>
  );
}

/** Mark a glossary term by hand in pages built in React (the bench chapter): <Term name="Fuse">fuse</Term>. */
export function Term({ name, children }) {
  const index = GLOSSARY.findIndex((g) => g.term === name);
  if (index === -1) return children;
  return (
    <button type="button" className="gloss" data-gloss={index} aria-label={`${children}: show definition`}>
      {children}
    </button>
  );
}

/** The full glossary page (#/glossary): every term, searchable. */
export function GlossaryPage() {
  const [q, setQ] = useState('');
  const terms = useMemo(() => [...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term)), []);
  const shown = terms.filter((g) => `${g.term} ${g.def}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="reader">
      <article className="reader__article glossary" id="lesson" aria-labelledby="glossary-title">
        <h2 id="glossary-title" className="reader__title">Glossary</h2>
        <p className="reader__summary">Every term the course uses, in plain words. In chapters, words with a dotted underline open their definition.</p>
        <label className="glossary__search">
          <span className="sr-only">Search the glossary</span>
          <input type="search" placeholder="Search, e.g. frequency" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <dl className="glossary__list">
          {shown.map((g) => {
            const where = g.taught && CHAPTER_BY_ID[g.taught];
            return (
              <div key={g.term} className="glossary__item">
                <dt>{g.term}</dt>
                <dd>
                  {g.def}
                  {where && (
                    <>
                      {' '}
                      <a href={`#/chapter/${g.taught}`}>Chapter {where.number}</a>
                    </>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        {shown.length === 0 && <p>No term matches “{q}”.</p>}
      </article>
    </div>
  );
}
