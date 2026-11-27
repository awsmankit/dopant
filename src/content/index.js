// Loads text chapters. Each chapter is src/content/<id>.md, downloaded only when opened.
import { parseFrontmatter, parseSource } from './frontmatter.js';
import { renderMarkdown } from './markdown.js';

const files = import.meta.glob('./*.md', { query: '?raw', import: 'default' });

export const hasTextChapter = (id) => `./${id}.md` in files;

export async function loadTextChapter(id) {
  const load = files[`./${id}.md`];
  if (!load) return null;
  const { meta, body } = parseFrontmatter(await load());
  const { html, headings, segments, figures } = renderMarkdown(body);
  return { meta: { ...meta, sources: (meta.sources ?? []).map(parseSource) }, html, headings, segments, figures };
}
