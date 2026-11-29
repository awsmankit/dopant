import { lazy, Suspense, useEffect, useState } from 'react';
import ChapterView from './ChapterView.jsx';
import ReadingView from './reader/ReadingView.jsx';
import Landing from './landing/Landing.jsx';
import SiteFooter from './SiteFooter.jsx';
import SiteHeader from './SiteHeader.jsx';
import ProgressPage from './ProgressPage.jsx';
import { useAllProgress } from './progress.js';
import { hasTextChapter } from './content/index.js';
import { ALL_CHAPTERS, CHAPTER_BY_ID } from './course/curriculum.js';
import { chapter as ch01 } from './chapters/ch01.jsx';

// Chapters with a hands-on simulator page. Every other chapter is text in src/content/.
const INTERACTIVE = { 'voltage-current-resistance': ch01 };

const RoadmapPage = lazy(() => import('./roadmap/RoadmapPage.jsx'));
const GlossaryPage = lazy(() => import('./reader/Glossary.jsx').then((m) => ({ default: m.GlossaryPage })));
const FigurePage = lazy(() => import('./figures/FigurePages.jsx').then((m) => ({ default: m.FigurePage })));
const FigureGallery = lazy(() => import('./figures/FigurePages.jsx').then((m) => ({ default: m.FigureGallery })));

const isAvailable = (id) => id in INTERACTIVE || hasTextChapter(id);

// The landing chapter is the first one that exists.
const DEFAULT_ID = (ALL_CHAPTERS.find((c) => isAvailable(c.id)) ?? ALL_CHAPTERS[0]).id;

function parseRoute(hash) {
  if (hash === '' || hash === '#' || hash === '#/') return { type: 'home' };
  if (hash === '#/figures') return { type: 'figures' };
  if (hash === '#/progress') return { type: 'progress' };
  if (hash === '#/roadmap') return { type: 'roadmap' };
  if (hash === '#/glossary') return { type: 'glossary' };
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

export default function App() {
  const hash = useHash();
  const route = parseRoute(hash);
  const progress = useAllProgress();
  const completion = Object.fromEntries(Object.entries(progress).map(([id, p]) => [id, !!p.complete]));

  const currentId = route.type === 'chapter' ? route.id : null;
  const entry = currentId ? CHAPTER_BY_ID[currentId] : null;

  return (
    <div className={`app${route.type === 'chapter' ? ' app--sub' : ''}`}>
      <a className="skip" href="#lesson">Skip to the lesson</a>
      <SiteHeader
        route={route}
        entry={entry}
        completion={completion}
        isAvailable={isAvailable}
      />

      <main>
        {route.type === 'home' ? (
          <Landing completion={completion} isAvailable={isAvailable} />
        ) : route.type === 'progress' ? (
          <ProgressPage progress={progress} isAvailable={isAvailable} />
        ) : route.type === 'glossary' ? (
          <Suspense fallback={<p className="stage__msg">Loading…</p>}>
            <GlossaryPage />
          </Suspense>
        ) : route.type === 'roadmap' ? (
          <Suspense fallback={<p className="stage__msg">Loading the roadmap…</p>}>
            <RoadmapPage progress={progress} isAvailable={isAvailable} />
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
          <ChapterView key={currentId} chapter={INTERACTIVE[currentId]} />
        ) : hasTextChapter(currentId) ? (
          <ReadingView key={currentId} id={currentId} isAvailable={isAvailable} />
        ) : (
          <div className="reader">
            <article className="reader__article" id="lesson">
              <p className="reader__kicker">{entry.part.title} · Chapter {entry.number}</p>
              <h2 className="reader__title">{entry.title}</h2>
              <p>This chapter is still being written. Open <a href="#/progress">My progress</a> to see which chapters are ready.</p>
            </article>
          </div>
        )}
      </main>

      {route.type === 'chapter' && INTERACTIVE[currentId] ? null : <SiteFooter />}

    </div>
  );
}
