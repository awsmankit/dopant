import { ALL_CHAPTERS, PARTS } from './course/curriculum.js';
import { chapterStatus, lessonCounts, lowerFirst, nextChapter, partProgress } from './progress.js';

// "My progress": the next chapter pinned at the top, then the course part by part. The part you are in
// is open; finished parts fold to "done" with what you can now do; later parts fold to a chapter count.
// Each part is a native <details>, so it opens and closes with Enter or Space.

const STATUS_LABEL = { done: 'Done', progress: 'In progress', new: 'Not started', soon: 'Coming soon' };

function ChapterRow({ c, progress, isAvailable, isNext }) {
  const available = isAvailable(c.id);
  const status = available ? chapterStatus(progress[c.id]) : 'soon';
  const lessons = lessonCounts(progress[c.id]);
  const body = (
    <>
      <span className={`tracker__dot tracker__dot--${status}`} aria-hidden="true">
        {status === 'done' ? '✓' : ''}
      </span>
      <span className="tracker__num">{c.number}</span>
      <span className="tracker__title">
        {c.title}
        {c.optional && <span className="tracker__optional"> (optional)</span>}
      </span>
      <span className="tracker__state">
        {STATUS_LABEL[status]}
        {status === 'progress' && lessons.total ? `, ${lessons.done} of ${lessons.total} lessons` : ''}
      </span>
    </>
  );
  return (
    <li className={isNext ? 'is-next' : undefined}>
      {available ? (
        <a className="tracker__row" href={`#/chapter/${c.id}`} aria-current={isNext ? 'step' : undefined}>{body}</a>
      ) : (
        <div className="tracker__row is-soon">{body}</div>
      )}
    </li>
  );
}

export default function ProgressPage({ progress, isAvailable }) {
  const open = ALL_CHAPTERS.filter((c) => isAvailable(c.id));
  const done = open.filter((c) => progress[c.id]?.complete).length;
  const next = nextChapter(ALL_CHAPTERS, progress, isAvailable);
  const nextLessons = next ? lessonCounts(progress[next.id]) : null;

  return (
    <div className="reader">
      <article className="reader__article tracker" id="lesson" aria-labelledby="tracker-title">
        <h2 id="tracker-title" className="reader__title">My progress</h2>

        <div className="tracker__overall">
          <div className="tracker__bar" aria-hidden="true">
            <span style={{ width: `${open.length ? (done / open.length) * 100 : 0}%` }} />
          </div>
          <p>
            <strong>{done}</strong> of {open.length} chapters done
            {ALL_CHAPTERS.length > open.length && <span className="small"> ({ALL_CHAPTERS.length - open.length} more coming soon)</span>}
            <span className="small">. Saved in this browser.</span>
          </p>
        </div>

        {next ? (
          <a className="tracker__next" href={`#/chapter/${next.id}`}>
            <span className="tracker__next-label">
              {chapterStatus(progress[next.id]) === 'progress' ? 'Pick up where you left off' : done ? 'Next up' : 'Your first chapter'}
            </span>
            <span className="tracker__next-title">
              {next.number}. {next.title}
            </span>
            <span className="tracker__next-meta">
              {next.part.title}
              {nextLessons?.total ? `, ${nextLessons.done} of ${nextLessons.total} lessons done` : ''}
            </span>
          </a>
        ) : (
          <p className="tracker__all-done">You have finished every chapter. Well done.</p>
        )}

        {PARTS.map((part) => {
          const chapters = ALL_CHAPTERS.filter((c) => c.part.id === part.id);
          const p = partProgress(part, progress, isAvailable);
          const current = next?.part.id === part.id;
          const state = p.complete ? 'done' : current ? 'current' : 'later';
          const label = !p.total
            ? 'Coming soon'
            : p.complete
              ? 'Done ✓'
              : p.done
                ? `${p.done} of ${p.total} done`
                : `${chapters.length} chapter${chapters.length === 1 ? '' : 's'}`;
          return (
            <section key={part.id} className={`tracker__part is-${state}`} aria-label={part.title}>
              <details open={current}>
                <summary className="tracker__part-head">
                  <span className="tracker__part-line">
                    <span className="tracker__part-title">{part.title}</span>
                    <span className="tracker__part-state">{label}</span>
                  </span>
                  {part.canNow && (
                    <span className="tracker__can">
                      {p.complete ? 'You can now ' : 'After this part, you can '}
                      {lowerFirst(part.canNow)}
                    </span>
                  )}
                </summary>
                {part.project && (
                  <p className="tracker__project">
                    <strong>Project:</strong> {part.project}
                  </p>
                )}
                <ol className="tracker__list">
                  {chapters.map((c) => (
                    <ChapterRow key={c.id} c={c} progress={progress} isAvailable={isAvailable} isNext={c.id === next?.id} />
                  ))}
                </ol>
              </details>
            </section>
          );
        })}
      </article>
    </div>
  );
}
