import { useEffect, useState } from 'react';
import { loadRegistry } from './registry.js';
import { loadTextChapter } from '../content/index.js';
import { CHAPTER_BY_ID } from '../course/curriculum.js';
import FigureMount from './FigureMount.jsx';

/** #/figure/<id>: one figure on its own, with the spec it must satisfy. Used for building and review. */
export function FigurePage({ id }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const registry = await loadRegistry();
      const entry = registry[id];
      if (!entry) return !cancelled && setState({ loading: false, error: `No live figure is registered as "${id}".` });
      const chapter = await loadTextChapter(entry.chapter);
      const spec = chapter?.figures.find((f) => f.id === id);
      if (!cancelled) setState({ loading: false, entry, spec: spec ?? { id }, chapter, missingSpec: !spec });
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (state.loading) return <div className="reader"><p>Loading…</p></div>;
  if (state.error) return <div className="reader"><article className="reader__article" id="lesson"><p>{state.error}</p><p><a href="#/figures">All figures</a></p></article></div>;
  const ch = CHAPTER_BY_ID[state.entry.chapter];
  return (
    <div className="reader">
      <article className="reader__article reader__article--figure" id="lesson">
        <p className="reader__kicker">
          Figure <code>{id}</code> · <a href={`#/chapter/${state.entry.chapter}`}>Chapter {ch?.number}: {ch?.title}</a> · <a href="#/figures">All figures</a>
        </p>
        {state.missingSpec && <p className="note note--danger">The chapter has no figure block with this id.</p>}
        <div className="prose">
          <FigureMount figure={state.spec} />
        </div>
        {!state.missingSpec && (
          <details className="figure-spec">
            <summary>What this figure must show (from the chapter)</summary>
            <p><strong>Shows:</strong> {state.spec.what}</p>
            <p><strong>Teaches:</strong> {state.spec.teaches}</p>
          </details>
        )}
      </article>
    </div>
  );
}

/** #/figures: every live figure, grouped by folder. */
export function FigureGallery() {
  const [registry, setRegistry] = useState(null);
  useEffect(() => {
    loadRegistry().then(setRegistry);
  }, []);
  if (!registry) return <div className="reader"><p>Loading…</p></div>;
  const byFolder = {};
  for (const e of Object.values(registry)) (byFolder[e.folder] ??= []).push(e);
  const ids = Object.keys(registry);
  return (
    <div className="reader">
      <article className="reader__article" id="lesson">
        <h2 className="reader__title">Live figures</h2>
        <p className="reader__summary">{ids.length} interactive and 3D figures built so far.</p>
        {Object.entries(byFolder).sort().map(([folder, entries]) => (
          <section key={folder} className="gallery__group">
            <h3 className="pad__subhead">{folder}</h3>
            <ul className="gallery__list">
              {entries
                .sort((a, b) => (CHAPTER_BY_ID[a.chapter]?.number ?? 0) - (CHAPTER_BY_ID[b.chapter]?.number ?? 0))
                .map((e) => (
                  <li key={e.id}>
                    <a href={`#/figure/${e.id}`}>{e.title}</a>{' '}
                    <span className="small">Ch. {CHAPTER_BY_ID[e.chapter]?.number} · <code>{e.id}</code></span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </article>
    </div>
  );
}
