import { Fragment, useEffect, useRef, useState } from 'react';
import { loadTextChapter } from '../content/index.js';
import { ALL_CHAPTERS, CHAPTER_BY_ID } from '../course/curriculum.js';
import FigureMount from '../figures/FigureMount.jsx';
import { readProgress, useAllProgress, writeProgress } from '../progress.js';
import { AboutBlock, Milestone, NeedsBox } from './ChapterTop.jsx';
import { GlossaryTips, markGlossary } from './Glossary.jsx';

const LEVEL_LABEL = {
  foundation: 'Foundation',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  expert: 'Expert',
};

const chapterHref = (id) => `#/chapter/${id}`;

// The two opening sections are shown in the compact block beside the title, not in the lesson flow.
const INTRO = ['why-this-matters', 'what-you-will-be-able-to-do'];

/** True while the media query matches. */
function useMedia(query) {
  const get = () => typeof window !== 'undefined' && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/** Lessons are the sections between "What you will be able to do" and "Common mistakes". */
function lessonIds(data) {
  if (data.meta.format !== 'lessons') return [];
  const ids = data.headings.map((h) => h.id);
  const from = ids.indexOf('what-you-will-be-able-to-do');
  const to = ids.indexOf('common-mistakes');
  return from === -1 || to === -1 ? [] : ids.slice(from + 1, to);
}

function LessonCheck({ title, done, onToggle, number, total }) {
  return (
    <div className={`lesson-check${done ? ' is-done' : ''}`}>
      <span className="lesson-check__count">
        Lesson {number} of {total}
      </span>
      <button type="button" className="lesson-check__btn" aria-pressed={done} onClick={onToggle}>
        <span className="lesson-check__box" aria-hidden="true">{done ? '✓' : ''}</span>
        {done ? 'Got it' : `I've got "${title}"`}
      </button>
    </div>
  );
}

/**
 * Scroll spy: the id of the section being read (the last heading that has passed under the header),
 * and how far through the chapter's sections the reader is, 0 to 1.
 */
function useActiveSection(ids) {
  const [active, setActive] = useState({ id: null, progress: 0 });
  const key = ids.join('|');
  useEffect(() => {
    if (!ids.length) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
      const line = header + Math.min(160, window.innerHeight * 0.25);
      let index = -1;
      ids.forEach((hid, i) => {
        const el = document.getElementById(hid);
        if (el && el.getBoundingClientRect().top <= line) index = i;
      });
      // At the very bottom of the page, the last section is the one being read.
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atEnd) index = ids.length - 1;
      const id = index >= 0 ? ids[index] : null;
      const progress = ids.length ? (index + 1) / ids.length : 0;
      setActive((a) => (a.id === id && a.progress === progress ? a : { id, progress }));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return active;
}

export default function ReadingView({ id, isAvailable }) {
  const [state, setState] = useState({ id: null, data: null, error: null });
  const [progress, setProgress] = useState(() => readProgress(id));
  const entry = CHAPTER_BY_ID[id];
  const records = useAllProgress();
  const wide = useMedia('(min-width: 900px)');
  const lastOfPart = entry.part.chapters[entry.part.chapters.length - 1].id === id;
  const index = ALL_CHAPTERS.findIndex((c) => c.id === id);
  const prev = ALL_CHAPTERS[index - 1];
  const next = ALL_CHAPTERS[index + 1];

  useEffect(() => {
    let cancelled = false;
    loadTextChapter(id)
      .then((data) => {
        if (cancelled) return;
        setState({ id, data, error: null });
        const lessons = lessonIds(data);
        setProgress(writeProgress(id, { visited: true, ...(lessons.length ? { lessonsTotal: lessons.length } : {}) }));
      })
      .catch((error) => !cancelled && setState({ id, data: null, error }));
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [id]);

  const loading = state.id !== id;
  const { data, error } = state;
  const lessons = data ? lessonIds(data) : [];
  const ticked = progress.lessons ?? {};
  const completed = !!progress.complete;

  const toggleLesson = (lessonId) => {
    const nextLessons = { ...ticked, [lessonId]: !ticked[lessonId] };
    const allDone = lessons.every((l) => nextLessons[l]);
    setProgress(writeProgress(id, { lessons: nextLessons, ...(allDone ? { complete: true } : {}) }));
  };
  const toggleComplete = () => setProgress(writeProgress(id, { complete: !completed }));

  // Render the chapter, adding a lesson check after the last piece of each lesson.
  const allSegs = data?.segments ?? [];
  const segs = allSegs.filter((s) => !INTRO.includes(s.section));
  const outcomes = allSegs.filter((s) => s.section === 'what-you-will-be-able-to-do' && s.type === 'html');
  const why = allSegs.filter((s) => s.section === 'why-this-matters' && s.type === 'html');
  const headings = data ? data.headings.filter((h) => !INTRO.includes(h.id)) : [];
  const headingIds = state.id === id && data ? headings.map((h) => h.id) : [];
  // The milestone card goes right after "Check yourself" on the last chapter of a part.
  const milestoneAfter = lastOfPart && entry.part.canNow ? segs.findLastIndex((s) => s.section === 'check-yourself') : null;
  const milestone = lastOfPart && entry.part.canNow && (
    <Milestone part={entry.part} currentId={id} records={records} isAvailable={isAvailable} />
  );
  const active = useActiveSection(headingIds);
  const tocRef = useRef(null);
  const proseRef = useRef(null); // the whole article: the glossary marks text in the intro and the lessons

  // Mark the first use of each glossary term once the chapter's HTML is on the page.
  useEffect(() => {
    if (!proseRef.current || state.id !== id || !state.data) return undefined;
    return markGlossary(proseRef.current, id);
  }, [state, id, wide]);

  // Keep the highlighted entry visible when the sidebar itself is taller than the window.
  useEffect(() => {
    const toc = tocRef.current;
    const item = active.id && toc?.querySelector(`[data-toc="${active.id}"]`);
    if (!toc || !item) return;
    const top = item.offsetTop - toc.offsetTop;
    if (top < toc.scrollTop + 40 || top > toc.scrollTop + toc.clientHeight - 60) {
      toc.scrollTo({ top: Math.max(0, top - toc.clientHeight / 3), behavior: 'smooth' });
    }
  }, [active.id]);

  const titleOf = (sid) => data?.headings.find((h) => h.id === sid)?.text ?? '';

  return (
    <div className="reader">
      {data && headings.length > 0 && (
        <nav className="reader__toc" aria-label="On this page" ref={tocRef}>
          <p className="reader__toc-title">On this page</p>
          <ol style={{ '--read': `${active.progress * 100}%` }}>
            {headings.map((h) => (
              <li
                key={h.id}
                data-toc={h.id}
                className={[lessons.includes(h.id) && 'is-lesson', lessons.includes(h.id) && ticked[h.id] && 'is-done', h.id === active.id && 'is-active'].filter(Boolean).join(' ') || undefined}
              >
                <a href={`#/chapter/${id}`} aria-current={h.id === active.id ? 'location' : undefined} onClick={(e) => { e.preventDefault(); document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
                  {lessons.includes(h.id) && <span className="toc-tick" aria-hidden="true">{ticked[h.id] ? '✓' : ''}</span>}
                  {h.text}
                  {lessons.includes(h.id) && ticked[h.id] && <span className="sr-only"> (done)</span>}
                </a>
              </li>
            ))}
          </ol>
          {lessons.length > 0 && (
            <p className="reader__toc-progress">
              {lessons.filter((l) => ticked[l]).length} of {lessons.length} lessons done
            </p>
          )}
        </nav>
      )}

      <article className="reader__article" id="lesson" aria-labelledby="reader-title" ref={proseRef}>
        <div className="ch-top">
          <div className="ch-top__main">
            <p className="reader__kicker">
              {entry.part.title}, chapter {entry.number}
            </p>
            <h2 id="reader-title" className="reader__title">{entry.title}</h2>
            {loading && !error && <p className="small">Loading…</p>}
            {error && <p className="note note--danger">This chapter could not be loaded: {String(error.message ?? error)}</p>}
            {data && (
              <>
                <p className="reader__summary">{data.meta.summary}</p>
                <ul className="reader__meta">
                  <li><span className={`badge badge--${data.meta.level}`}>{LEVEL_LABEL[data.meta.level]}</span></li>
                  <li>{data.meta.minutes} min</li>
                  {lessons.length > 0 && <li>{lessons.length} lessons</li>}
                  {entry.optional && <li><span className="badge badge--optional">Optional on a first pass</span></li>}
                </ul>
              </>
            )}
          </div>
          {data && wide && <AboutBlock outcomes={outcomes} why={why} wide />}
        </div>

        {data && (
          <>
            <NeedsBox meta={data.meta} records={records} isAvailable={isAvailable} />
            {!wide && <AboutBlock outcomes={outcomes} why={why} wide={false} />}

            <div className="prose">
              {segs.map((seg, i) => {
                const endsLesson = lessons.includes(seg.section) && segs[i + 1]?.section !== seg.section;
                return (
                  <Fragment key={i}>
                    {seg.type === 'html' ? (
                      <div className="prose__chunk" dangerouslySetInnerHTML={{ __html: seg.html }} />
                    ) : (
                      <FigureMount figure={seg.figure} />
                    )}
                    {i === milestoneAfter && milestone}
                    {endsLesson && (
                      <LessonCheck
                        title={titleOf(seg.section)}
                        done={!!ticked[seg.section]}
                        onToggle={() => toggleLesson(seg.section)}
                        number={lessons.indexOf(seg.section) + 1}
                        total={lessons.length}
                      />
                    )}
                  </Fragment>
                );
              })}
            </div>

            {milestoneAfter === -1 && milestone}

            <GlossaryTips rootRef={proseRef} />

            <section className="reader__sources" aria-labelledby="sources-title">
              <h3 id="sources-title" className="pad__subhead">Sources</h3>
              <ul>
                {data.meta.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>
                  </li>
                ))}
              </ul>
              <p className="small">Last reviewed {data.meta.reviewed}. Spotted a mistake? Accuracy matters most here, so please report it.</p>
            </section>

            <footer className="reader__nav">
              {prev && isAvailable(prev.id) ? <a className="btn" href={chapterHref(prev.id)}>Previous: {prev.title}</a> : <span />}
              <button type="button" className={`btn${completed ? '' : ' btn--primary'}`} onClick={toggleComplete} aria-pressed={completed}>
                {completed ? 'Chapter complete ✓' : 'Mark chapter complete'}
              </button>
              {next && isAvailable(next.id) ? <a className="btn" href={chapterHref(next.id)}>Next: {next.title}</a> : <span />}
            </footer>
          </>
        )}
      </article>
    </div>
  );
}
