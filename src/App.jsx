import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import ChapterView from './ChapterView.jsx';
import ReadingView from './reader/ReadingView.jsx';
import Landing from './landing/Landing.jsx';
import SiteFooter from './SiteFooter.jsx';
import { hasTextChapter } from './content/index.js';
import { ALL_CHAPTERS, CHAPTER_BY_ID, PARTS } from './course/curriculum.js';
import { chapter as ch01 } from './chapters/ch01.jsx';

// Chapters with a hands-on simulator page. Every other chapter is text in src/content/.
const INTERACTIVE = { 'voltage-current-resistance': ch01 };

const PackageTrial = lazy(() => import('./trial/PackageTrial.jsx'));
const FigurePage = lazy(() => import('./figures/FigurePages.jsx').then((m) => ({ default: m.FigurePage })));
const FigureGallery = lazy(() => import('./figures/FigurePages.jsx').then((m) => ({ default: m.FigureGallery })));
const TRIAL_HASH = '#/3d-package';

const isAvailable = (id) => id in INTERACTIVE || hasTextChapter(id);
const statusOf = (id) => (id in INTERACTIVE ? 'Interactive' : hasTextChapter(id) ? 'Text' : 'Being written');

// The landing chapter is the first one that exists.
const DEFAULT_ID = (ALL_CHAPTERS.find((c) => isAvailable(c.id)) ?? ALL_CHAPTERS[0]).id;

function parseRoute(hash) {
  if (hash === '' || hash === '#' || hash === '#/') return { type: 'home' };
  if (hash === TRIAL_HASH) return { type: 'trial' };
  if (hash === '#/figures') return { type: 'figures' };
  const fig = hash.match(/^#\/figure\/([a-z0-9-]+)$/);
  if (fig) return { type: 'figure', id: fig[1] };
  const m = hash.match(/^#\/chapter\/([a-z0-9-]+)$/);
  if (m && CHAPTER_BY_ID[m[1]]) return { type: 'chapter', id: m[1] };
  return { type: 'chapter', id: DEFAULT_ID };
}

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

function readCompletion() {
  const out = {};
  for (const { id } of ALL_CHAPTERS) {
    try {
      out[id] = !!JSON.parse(localStorage.getItem(`chipcraft:v2:${id}`))?.complete;
    } catch {
      out[id] = false;
    }
  }
  return out;
}

function CourseMap({ open, onClose, currentId, completion }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="map" aria-labelledby="map-title" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="map__inner">
        <div className="map__head">
          <h2 id="map-title">Course map</h2>
          <button type="button" className="btn btn--small" onClick={onClose}>Close</button>
        </div>
        <p className="map__lede">
          From a single LED to designing an AI accelerator: {ALL_CHAPTERS.length} chapters in {PARTS.length} parts.
          {' '}Every chapter is a series of short lessons, each built around a drawing you can work with.
        </p>
        <ol className="map__parts">
          {PARTS.map((part) => {
            const done = part.chapters.filter((c) => completion[c.id]).length;
            return (
              <li key={part.id} className="map__part">
                <h3>
                  {part.title}
                  <span className="map__room">{done}/{part.chapters.length} done · {part.room}</span>
                </h3>
                <p className="map__goal">{part.goal}</p>
                <ol className="map__chapters">
                  {part.chapters.map((ch) => {
                    const number = CHAPTER_BY_ID[ch.id].number;
                    const available = isAvailable(ch.id);
                    const isCurrent = ch.id === currentId;
                    const state = completion[ch.id] ? 'Complete' : isCurrent ? 'Open now' : statusOf(ch.id);
                    return (
                      <li key={ch.id}>
                        {available ? (
                          <a
                            className="map__chapter is-ready"
                            href={`#/chapter/${ch.id}`}
                            aria-current={isCurrent ? 'page' : undefined}
                            onClick={onClose}
                          >
                            <span className="map__num">{number}</span>
                            <span className="map__title">{ch.title}</span>
                            <span className="map__state">{state}</span>
                          </a>
                        ) : (
                          <div className="map__chapter">
                            <span className="map__num">{number}</span>
                            <span className="map__title">{ch.title}</span>
                            <span className="map__state">{state}</span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </li>
            );
          })}
        </ol>
      </div>
    </dialog>
  );
}

export default function App() {
  const hash = useHash();
  const route = parseRoute(hash);
  const [mapOpen, setMapOpen] = useState(false);
  const [completion, setCompletion] = useState(readCompletion);

  const currentId = route.type === 'chapter' ? route.id : null;
  const entry = currentId ? CHAPTER_BY_ID[currentId] : null;

  const setComplete = useCallback((id, complete) => {
    setCompletion((c) => (c[id] === complete ? c : { ...c, [id]: complete }));
  }, []);

  const onProgressChange = useCallback((id, progress) => setComplete(id, !!progress.complete), [setComplete]);

  const toggleTextComplete = () => {
    const next = !completion[currentId];
    try {
      localStorage.setItem(`chipcraft:v2:${currentId}`, JSON.stringify({ complete: next }));
    } catch {
      /* storage blocked: completion just will not persist */
    }
    setComplete(currentId, next);
  };

  return (
    <div className="app">
      <a className="skip" href="#lesson">Skip to the lesson</a>
      <header className="topbar">
        <a className="brand" href="#/" aria-label="Dopant home">
          <svg className="brand__mark" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="5" y="5" width="14" height="14" rx="2" />
            <path d="M9 2v3M12 2v3M15 2v3M9 19v3M12 19v3M15 19v3M2 9h3M2 12h3M2 15h3M19 9h3M19 12h3M19 15h3" />
          </svg>
          <span>Dopant</span>
        </a>
        <div className="topbar__chapter">
          {route.type === 'home' ? (
            <span className="topbar__part">From your first circuit to AI chips</span>
          ) : route.type === 'trial' ? (
            <>
              <span className="topbar__part">3D preview</span>
              <h1 className="topbar__title">Inside a chip package</h1>
            </>
          ) : route.type === 'figure' || route.type === 'figures' ? (
            <>
              <span className="topbar__part">Figures</span>
              <h1 className="topbar__title">{route.type === 'figure' ? route.id : 'All live figures'}</h1>
            </>
          ) : (
            <>
              <span className="topbar__part">{entry.part.title}</span>
              <h1 className="topbar__title">
                <span className="topbar__num">{entry.number}</span> {entry.title}
              </h1>
            </>
          )}
        </div>
        <button type="button" className="btn btn--small" onClick={() => setMapOpen(true)} aria-haspopup="dialog">
          Course map
        </button>
      </header>

      <main>
        {route.type === 'home' ? (
          <Landing completion={completion} isAvailable={isAvailable} />
        ) : route.type === 'trial' ? (
          <Suspense fallback={<p className="stage__msg">Loading…</p>}>
            <PackageTrial />
          </Suspense>
        ) : route.type === 'figure' ? (
          <Suspense fallback={<p className="stage__msg">Loading…</p>}>
            <FigurePage key={route.id} id={route.id} />
          </Suspense>
        ) : route.type === 'figures' ? (
          <Suspense fallback={<p className="stage__msg">Loading…</p>}>
            <FigureGallery />
          </Suspense>
        ) : INTERACTIVE[currentId] ? (
          <ChapterView key={currentId} chapter={INTERACTIVE[currentId]} onProgressChange={onProgressChange} />
        ) : hasTextChapter(currentId) ? (
          <ReadingView
            key={currentId}
            id={currentId}
            completed={!!completion[currentId]}
            onToggleComplete={toggleTextComplete}
            isAvailable={isAvailable}
          />
        ) : (
          <div className="reader">
            <article className="reader__article" id="lesson">
              <p className="reader__kicker">{entry.part.title} · Chapter {entry.number}</p>
              <h2 className="reader__title">{entry.title}</h2>
              <p>This chapter is still being written. Open the course map to see which chapters are ready.</p>
            </article>
          </div>
        )}
      </main>

      {route.type === 'chapter' && INTERACTIVE[currentId] ? null : <SiteFooter />}

      <CourseMap open={mapOpen} onClose={() => setMapOpen(false)} currentId={currentId} completion={completion} />
    </div>
  );
}
