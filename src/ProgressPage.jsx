import { ALL_CHAPTERS, PARTS } from './course/curriculum.js';
import { chapterStatus, lessonCounts } from './progress.js';

// "My progress": the whole course in learning order, part by part, with each chapter's state and the
// recommended next chapter. Chapters build on earlier ones (the content checks enforce it), so going
// top to bottom is the intended order.

const STATUS_LABEL = { done: 'Done', progress: 'In progress', new: 'Not started', soon: 'Coming soon' };

export default function ProgressPage({ progress, isAvailable }) {
  const open = ALL_CHAPTERS.filter((c) => isAvailable(c.id));
  const done = open.filter((c) => progress[c.id]?.complete).length;
  const next = open.find((c) => !progress[c.id]?.complete);
  const nextLessons = next ? lessonCounts(progress[next.id]) : null;

  return (
    <div className="reader">
      <article className="reader__article tracker" id="lesson" aria-labelledby="tracker-title">
        <h2 id="tracker-title" className="reader__title">My progress</h2>
        <p className="reader__summary">
          The course runs top to bottom: each chapter only builds on the ones above it. Your progress is saved in this
          browser.
        </p>

        <div className="tracker__overall">
          <div className="tracker__bar" aria-hidden="true">
            <span style={{ width: `${open.length ? (done / open.length) * 100 : 0}%` }} />
          </div>
          <p>
            <strong>{done}</strong> of {open.length} chapters done
            {ALL_CHAPTERS.length > open.length && <span className="small"> ({ALL_CHAPTERS.length - open.length} more coming soon)</span>}
          </p>
        </div>

        {next && (
          <a className="tracker__next" href={`#/chapter/${next.id}`}>
            <span className="tracker__next-label">{chapterStatus(progress[next.id]) === 'progress' ? 'Pick up where you left off' : 'Next up'}</span>
            <span className="tracker__next-title">
              {next.number}. {next.title}
            </span>
            <span className="tracker__next-meta">
              {next.part.title}
              {nextLessons?.total ? ` · ${nextLessons.done} of ${nextLessons.total} lessons done` : ''}
            </span>
          </a>
        )}

        {PARTS.map((part) => {
          const chapters = ALL_CHAPTERS.filter((c) => c.part.id === part.id);
          const partOpen = chapters.filter((c) => isAvailable(c.id));
          const partDone = partOpen.filter((c) => progress[c.id]?.complete).length;
          return (
            <section key={part.id} className="tracker__part" aria-labelledby={`tp-${part.id}`}>
              <div className="tracker__part-head">
                <h3 id={`tp-${part.id}`}>{part.title}</h3>
                <span className="small">
                  {part.level} · {partOpen.length ? `${partDone}/${partOpen.length} done` : 'coming soon'}
                </span>
              </div>
              <ol className="tracker__list">
                {chapters.map((c) => {
                  const available = isAvailable(c.id);
                  const status = available ? chapterStatus(progress[c.id]) : 'soon';
                  const lessons = lessonCounts(progress[c.id]);
                  const body = (
                    <>
                      <span className={`tracker__dot tracker__dot--${status}`} aria-hidden="true">
                        {status === 'done' ? '✓' : ''}
                      </span>
                      <span className="tracker__num">{c.number}</span>
                      <span className="tracker__title">{c.title}</span>
                      <span className="tracker__state">
                        {STATUS_LABEL[status]}
                        {status === 'progress' && lessons.total ? ` · ${lessons.done}/${lessons.total} lessons` : ''}
                      </span>
                    </>
                  );
                  return (
                    <li key={c.id} className={c.id === next?.id ? 'is-next' : undefined}>
                      {available ? (
                        <a className="tracker__row" href={`#/chapter/${c.id}`}>{body}</a>
                      ) : (
                        <div className="tracker__row is-soon">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </article>
    </div>
  );
}
