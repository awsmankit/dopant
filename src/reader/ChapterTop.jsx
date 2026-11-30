import { CHAPTER_BY_ID, PARTS } from '../course/curriculum.js';
import { joinNumbers, lowerFirst, partProgress, shortTitle } from '../progress.js';

// The pieces of a text chapter's page that sit around the Markdown: the "builds on" box, the
// "what you will be able to do" block, and the milestone card at the end of each part.

const chapterHref = (id) => `#/chapter/${id}`;

/**
 * The ideas a chapter relies on, each linked to where it is taught, plus any earlier chapter it builds
 * on that no idea points to. Folds to one line once every one of those chapters is done.
 */
export function NeedsBox({ meta, records, isAvailable }) {
  const items = (meta.needs ?? []).map((raw) => {
    const [idea, ref] = raw.split('|').map((x) => x.trim());
    return { key: raw, idea, ref };
  });
  const named = new Set(items.map((i) => i.ref));
  for (const ref of meta.prerequisites ?? []) {
    if (!named.has(ref)) items.push({ key: ref, idea: null, ref });
  }
  const refs = [...new Set(items.map((i) => i.ref))].filter((r) => CHAPTER_BY_ID[r]);
  if (!items.length) return null;

  const isDone = (ref) => !!records[ref]?.complete;
  const allDone = refs.length > 0 && refs.every(isDone);
  const numbers = refs.map((r) => CHAPTER_BY_ID[r].number).sort((a, b) => a - b);
  const label = `Builds on chapter${numbers.length > 1 ? 's' : ''} ${joinNumbers(numbers)}`;

  return (
    <details className={`needs${allDone ? ' is-done' : ''}`} open={!allDone}>
      <summary className="needs__title">
        {allDone ? (
          <>
            {label} <span aria-hidden="true">✓</span>
            <span className="sr-only">, all done</span>
          </>
        ) : (
          'You should already know'
        )}
      </summary>
      <ul>
        {items.map(({ key, idea, ref }) => {
          const target = CHAPTER_BY_ID[ref];
          const done = isDone(ref);
          const where = target && (
            <>
              {done ? '✓ ' : ''}Chapter {target.number}: {shortTitle(target.title)}
              {done && <span className="sr-only"> (done)</span>}
            </>
          );
          return (
            <li key={key} className={done ? 'is-done' : undefined}>
              {idea && <span className="needs__idea">{idea}</span>}
              {target &&
                (isAvailable(ref) ? (
                  <a className="needs__where" href={chapterHref(ref)} title={target.title}>
                    {where}
                  </a>
                ) : (
                  <span className="needs__where">{where}</span>
                ))}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

const stripHeading = (html) => html.replace(/^\s*<h2[^>]*>[\s\S]*?<\/h2>\s*/, '');
const Chunks = ({ segs }) =>
  segs.map((s, i) => <div key={i} className="prose__chunk" dangerouslySetInnerHTML={{ __html: stripHeading(s.html) }} />);

/**
 * "What you will be able to do" and "Why this matters", as one compact block: a card beside the title on
 * wide screens (the reason folded inside it), a single closed fold on phones.
 */
export function AboutBlock({ outcomes, why, wide }) {
  if (!outcomes.length && !why.length) return null;
  if (wide) {
    return (
      <aside className="ch-about" aria-labelledby="ch-about-title">
        <p id="ch-about-title" className="ch-about__head">You will be able to</p>
        <Chunks segs={outcomes} />
        {why.length > 0 && (
          <details className="ch-about__why">
            <summary>Why this matters</summary>
            <Chunks segs={why} />
          </details>
        )}
      </aside>
    );
  }
  return (
    <details className="ch-about ch-about--fold">
      <summary>What you will be able to do, and why</summary>
      <Chunks segs={outcomes} />
      {why.length > 0 && (
        <>
          <p className="ch-about__head">Why this matters</p>
          <Chunks segs={why} />
        </>
      )}
    </details>
  );
}

/**
 * Shown after "Check yourself" on the last chapter of a part: what the learner can now do, a project to
 * prove it, and the way into the next part. Quieter, with what is left, until the whole part is done.
 */
export function Milestone({ part, currentId, records, isAvailable }) {
  const { done, total, complete, remaining } = partProgress(part, records, isAvailable);
  const index = PARTS.findIndex((p) => p.id === part.id);
  const nextPart = PARTS.slice(index + 1).find((p) => p.chapters.some((c) => isAvailable(c.id)));
  const nextFirst = nextPart && CHAPTER_BY_ID[nextPart.chapters.find((c) => isAvailable(c.id)).id];
  const others = remaining.filter((c) => c.id !== currentId).map((c) => CHAPTER_BY_ID[c.id]);
  const thisLeft = remaining.some((c) => c.id === currentId);

  if (complete) {
    return (
      <section className="milestone is-done" aria-labelledby="milestone-title">
        <h3 id="milestone-title" className="milestone__title">
          <span className="milestone__tick" aria-hidden="true">✓</span>
          Part done: you can now {lowerFirst(part.canNow)}
        </h3>
        {part.project && (
          <p className="milestone__project">
            <strong>Prove it with a project:</strong> {part.project}
          </p>
        )}
        {nextFirst ? (
          <a className="btn btn--primary milestone__go" href={chapterHref(nextFirst.id)}>
            Start the next part: {nextPart.title}
          </a>
        ) : (
          <a className="btn milestone__go" href="#/progress">See all your progress</a>
        )}
      </section>
    );
  }

  return (
    <section className="milestone" aria-labelledby="milestone-title">
      <h3 id="milestone-title" className="milestone__title">
        When you finish this part, you will be able to {lowerFirst(part.canNow)}
      </h3>
      {part.project && (
        <p className="milestone__project">
          <strong>Project to prove it:</strong> {part.project}
        </p>
      )}
      <p className="milestone__left">
        {done} of {total} chapters in this part done.{' '}
        {others.length === 0 ? (
          'Finish this chapter to complete the part.'
        ) : others.length <= 3 ? (
          <>
            Still to finish:{' '}
            {others.map((c, i) => (
              <span key={c.id}>
                {i > 0 && (i === others.length - 1 ? ' and ' : ', ')}
                <a href={chapterHref(c.id)} title={c.title}>chapter {c.number}</a>
              </span>
            ))}
            {thisLeft ? ' and this one' : ''}.
          </>
        ) : (
          <>
            {others.length} chapters still to finish, starting with{' '}
            <a href={chapterHref(others[0].id)}>chapter {others[0].number}: {shortTitle(others[0].title)}</a>.
          </>
        )}
      </p>
    </section>
  );
}
