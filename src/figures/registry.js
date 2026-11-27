// Figure registry.
//
// Each folder in src/figures/ (except kit/) owns an index.js that exports:
//
//   export const figures = {
//     'figure-id': {                      // must match a ```figure id in the chapter
//       chapter: 'chapter-slug',           // the chapter that contains that figure block
//       title: 'Short title shown above the figure',
//       load: () => import('./MyFigure.jsx'), // default export: the React component
//     },
//   };
//
// Folders load independently: a broken folder is reported and skipped, so one agent's syntax error
// cannot take down every other figure.

const folders = import.meta.glob(['./*/index.js', '!./kit/index.js']);

let cache = null;

export function loadRegistry() {
  if (cache) return cache;
  cache = Promise.allSettled(
    Object.entries(folders).map(async ([path, load]) => ({ path, mod: await load() })),
  ).then((results) => {
    const map = {};
    for (const r of results) {
      if (r.status === 'rejected') {
        console.error('[figures] a figure folder failed to load:', r.reason);
        continue;
      }
      const { path, mod } = r.value;
      for (const [id, entry] of Object.entries(mod.figures ?? {})) {
        if (map[id]) console.error(`[figures] duplicate figure id "${id}" in ${path} and ${map[id].folder}`);
        else map[id] = { ...entry, id, folder: path.split('/')[1] };
      }
    }
    return map;
  });
  return cache;
}
