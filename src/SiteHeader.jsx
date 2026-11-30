import { useEffect, useRef, useState } from 'react';
import { ALL_CHAPTERS, PARTS } from './course/curriculum.js';
import { nextChapter, shortTitle, useAllProgress } from './progress.js';

// Site header: a top bar on every page (brand, Home, Roadmap, Parts menu, Glossary, My progress, and a
// Continue button to the learner's next chapter) and,
// inside a chapter, a second strip with where you are and previous/next chapter buttons.
// On narrow screens the top bar's links fold into a Menu button.

function useDismiss(open, setOpen, ref) {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen, ref]);
}

function PartsMenu({ currentPartId, isAvailable, onNavigate }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useDismiss(open, setOpen, ref);
  return (
    <div className="hdr-menu" ref={ref}>
      <button type="button" className="hdr-link" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        Parts <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <ul className="hdr-dropdown">
          {PARTS.map((p) => {
            const first = p.chapters.find((c) => isAvailable(c.id)) ?? p.chapters[0];
            const from = ALL_CHAPTERS.find((c) => c.id === p.chapters[0].id).number;
            return (
              <li key={p.id}>
                <a
                  href={`#/chapter/${first.id}`}
                  aria-current={p.id === currentPartId ? 'true' : undefined}
                  onClick={() => {
                    setOpen(false);
                    onNavigate?.();
                  }}
                >
                  <span className="hdr-dropdown__title">{p.title}</span>
                  <span className="hdr-dropdown__meta">
                    {p.level} · from chapter {from}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Chapters that exist or are being written; planned ones are not counted in progress.
const COUNTED = ALL_CHAPTERS.filter((c) => !c.planned);

export default function SiteHeader({ route, entry, completion, isAvailable }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const records = useAllProgress();
  const done = COUNTED.filter((c) => completion[c.id]).length;
  const next = nextChapter(ALL_CHAPTERS, records, isAvailable);
  const inChapter = route.type === 'chapter' && entry;
  const index = inChapter ? ALL_CHAPTERS.findIndex((c) => c.id === entry.id) : -1;
  const prev = index > 0 ? ALL_CHAPTERS[index - 1] : null;
  const after = index >= 0 && index < ALL_CHAPTERS.length - 1 ? ALL_CHAPTERS[index + 1] : null;

  const links = (
    <>
      <a className="hdr-link" href="#/" aria-current={route.type === 'home' ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
        Home
      </a>
      <a className="hdr-link" href="#/roadmap" aria-current={route.type === 'roadmap' ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
        Roadmap
      </a>
      <PartsMenu currentPartId={inChapter ? entry.part.id : null} isAvailable={isAvailable} onNavigate={() => setMenuOpen(false)} />
      <a className="hdr-link" href="#/glossary" aria-current={route.type === 'glossary' ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
        Glossary
      </a>
      <a className="hdr-link" href="#/progress" aria-current={route.type === 'progress' ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
        My progress
        <span className="hdr-link__count">
          {done} of {COUNTED.length} chapters
        </span>
      </a>
    </>
  );

  return (
    <header className={`site-header${inChapter ? ' has-sub' : ''}`}>
      <div className="topbar">
        <a className="brand" href="#/" aria-label="Dopant home">
          <svg className="brand__mark" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="5" y="5" width="14" height="14" rx="2" />
            <path d="M9 2v3M12 2v3M15 2v3M9 19v3M12 19v3M15 19v3M2 9h3M2 12h3M2 15h3M19 9h3M19 12h3M19 15h3" />
          </svg>
          <span>Dopant</span>
        </a>

        <nav className="hdr-nav" aria-label="Site">
          {links}
        </nav>

        <div className="hdr-right">
          <a className="hdr-progress" href="#/progress">
            <span className="hdr-progress__bar" aria-hidden="true">
              <span style={{ width: `${(done / COUNTED.length) * 100}%` }} />
            </span>
            <span className="hdr-progress__text">
              {done} of {COUNTED.length} chapters
              <span className="sr-only"> done. Open my progress</span>
            </span>
          </a>
          {next ? (
            <a className="hdr-cta" href={`#/chapter/${next.id}`} onClick={() => setMenuOpen(false)}>
              {done ? (
                <>
                  <span>Continue</span>
                  <span className="hdr-cta__wide">: <span className="hdr-cta__title">{shortTitle(next.title)}</span></span>
                  <span className="hdr-cta__mid">: chapter {next.number}</span>
                  <span className="hdr-cta__narrow">, chapter {next.number}: {next.title}</span>
                </>
              ) : (
                `Start chapter ${next.number}`
              )}
            </a>
          ) : (
            <a className="hdr-cta" href="#/progress" onClick={() => setMenuOpen(false)}>
              Course done ✓
            </a>
          )}
          <button
            type="button"
            className="hdr-burger"
            aria-expanded={menuOpen}
            aria-controls="hdr-mobile"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="hdr-mobile" className="hdr-mobile" aria-label="Site">
          {links}
        </nav>
      )}

      {inChapter && (
        <div className="subbar">
          <div className="subbar__where">
            <span className="subbar__part">{entry.part.title}</span>
            <span aria-hidden="true" className="subbar__sep">›</span>
            <h1 className="subbar__title">
              <span className="topbar__num">{entry.number}</span> {entry.title}
            </h1>
          </div>
          <div className="subbar__nav">
            {prev ? (
              <a className="subbar__btn" href={`#/chapter/${prev.id}`} title={prev.title}>
                <span aria-hidden="true">‹</span> Previous
              </a>
            ) : (
              <span className="subbar__btn is-disabled" aria-hidden="true">‹ Previous</span>
            )}
            {after ? (
              <a className="subbar__btn" href={`#/chapter/${after.id}`} title={after.title}>
                Next <span aria-hidden="true">›</span>
              </a>
            ) : (
              <span className="subbar__btn is-disabled" aria-hidden="true">Next ›</span>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
