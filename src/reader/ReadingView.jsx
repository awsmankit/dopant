import { Fragment, useEffect, useState } from 'react';
import { loadTextChapter } from '../content/index.js';
import { ALL_CHAPTERS, CHAPTER_BY_ID } from '../course/curriculum.js';
import FigureMount from '../figures/FigureMount.jsx';
import { readProgress, writeProgress } from '../progress.js';

const LEVEL_LABEL = {
  foundation: 'Foundation',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  expert: 'Expert',
};

const chapterHref = (id) => `#/chapter/${id}`;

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

export default function ReadingView({ id, isAvailable }) {
  const [state, setState] = useState({ id: null, data: null, error: null });
  const [progress, setProgress] = useState(() => readProgress(id));
  const entry = CHAPTER_BY_ID[id];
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
  const segs = data?.segments ?? [];
  const titleOf = (sid) => data?.headings.find((h) => h.id === sid)?.text ?? '';

  return (
    <div className="reader">
      {data && data.headings.length > 0 && (
        <nav className="reader__toc" aria-label="On this page">
          <p className="reader__toc-title">On this page</p>
          <ol>
            {data.headings.map((h) => (
              <li key={h.id} className={lessons.includes(h.id) ? `is-lesson${ticked[h.id] ? ' is-done' : ''}` : undefined}>
                <a href={`#/chapter/${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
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

      <article className="reader__article" id="lesson" aria-labelledby="reader-title">
        <p className="reader__kicker">
          {entry.part.title} · Chapter {entry.number}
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
              {data.meta.prerequisites.length > 0 && (
                <li>
                  Builds on:{' '}
                  {data.meta.prerequisites.map((p, i) => (
                    <span key={p}>
                      {i > 0 && ', '}
                      {isAvailable(p) ? <a href={chapterHref(p)}>{CHAPTER_BY_ID[p].title}</a> : CHAPTER_BY_ID[p].title}
                    </span>
                  ))}
                </li>
              )}
            </ul>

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
