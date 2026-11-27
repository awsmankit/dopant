import { ALL_CHAPTERS, PARTS } from '../course/curriculum.js';
import FigureMount from '../figures/FigureMount.jsx';

const HERO_FIGURE = {
  id: 'package-cross-section',
  kind: '3d',
  what: 'A 2.5D chip package: a processor and memory stacks on a silicon interposer, on a package substrate with solder balls.',
  teaches: 'A modern AI chip is a stack of parts, and each level of connection is finer than the one below it.',
};

export default function Landing({ completion, isAvailable }) {
  const done = ALL_CHAPTERS.filter((c) => completion[c.id]).length;
  const next = ALL_CHAPTERS.find((c) => isAvailable(c.id) && !completion[c.id]) ?? ALL_CHAPTERS[0];
  const first = ALL_CHAPTERS[0];

  return (
    <div className="landing" id="lesson">
      <section className="landing__hero">
        <div className="landing__pitch">
          <h2 className="landing__title">Learn hardware by moving it.</h2>
          <p className="landing__lede">
            Drag the parts of real circuits, chips and boards, and watch what changes.{' '}
            {ALL_CHAPTERS.filter((c) => !c.planned).length} chapters take you from voltage and current to designing an AI
            accelerator, with more on building robots, connected devices and drones on the way.
          </p>
          <div className="landing__actions">
            <a className="btn btn--primary btn--big" href={`#/chapter/${done ? next.id : first.id}`}>
              {done ? `Continue: ${next.title}` : 'Start with chapter 1'}
            </a>
            <a className="btn btn--big" href="#/" onClick={(e) => { e.preventDefault(); document.getElementById('path')?.scrollIntoView({ behavior: 'smooth' }); }}>
              See the path
            </a>
          </div>
          {done > 0 && (
            <p className="small">
              You have finished {done} of {ALL_CHAPTERS.length} chapters.
            </p>
          )}
          <ul className="landing__how">
            <li><strong>Touch the drawings.</strong> Every lesson is built around a diagram you drag, click or pull apart.</li>
            <li><strong>Basics to advanced.</strong> Each chapter builds only on the ones before it and says what it assumes.</li>
            <li><strong>Checked facts.</strong> Numbers come from datasheets, standards and papers, and each chapter lists its sources.</li>
          </ul>
        </div>
        <div className="landing__demo">
          <FigureMount figure={HERO_FIGURE} />
        </div>
      </section>

      <section className="landing__path" id="path" aria-labelledby="path-title">
        <h2 id="path-title" className="landing__h2">The path, from basics to chips</h2>
        <ol className="track">
          {PARTS.map((part) => {
            const chapters = part.chapters;
            const finished = chapters.filter((c) => completion[c.id]).length;
            const firstOpen = chapters.find((c) => isAvailable(c.id));
            const from = ALL_CHAPTERS.find((c) => c.id === chapters[0].id).number;
            const to = from + chapters.length - 1;
            return (
              <li key={part.id} className={`track__stop${finished === chapters.length ? ' is-done' : ''}`}>
                <span className="track__pad" aria-hidden="true" />
                <div className="track__body">
                  <p className="track__level">{part.level} · chapters {from}–{to}</p>
                  <h3 className="track__title">
                    {firstOpen ? <a href={`#/chapter/${firstOpen.id}`}>{part.title}</a> : part.title}
                  </h3>
                  <p className="track__goal">{part.goal}</p>
                  <p className="track__chapters">
                    {chapters.slice(0, 4).map((c) => c.title).join(' · ')}
                    {chapters.length > 4 ? ` · and ${chapters.length - 4} more` : ''}
                  </p>
                  {finished > 0 && <p className="track__progress">{finished} of {chapters.length} done</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
