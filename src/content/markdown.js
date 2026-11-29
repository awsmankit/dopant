import { Marked } from 'marked';
import { substituteNumbers } from '../data/numbers.js';

// Renders chapter Markdown to HTML. Content is our own and reviewed, but every value still goes
// through escaping where we generate markup ourselves.
//
// Chapter-specific blocks:
//
//   ```figure
//   id: divider-schematic
//   kind: schematic
//   what: A two-resistor divider from 12 V, with the midpoint labelled Vout.
//   teaches: Vout is a fixed fraction of Vin, set by the resistor ratio.
//   ```
//
// A figure block is a placeholder for a drawing to be made later. It renders as a visible box that
// states what the drawing must show, and scripts/figure-worklist reads these blocks to build the
// drawing to-do list.

export const FIGURE_KINDS = [
  'schematic',
  'diagram',
  'plot',
  'waveform',
  'photo-annotated',
  'layout',
  'timing',
  'table-visual',
  'interactive',
  '3d',
  'animation',
];

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function slugify(text) {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function parseFigureBlock(text) {
  const fields = {};
  let current = null;
  for (const line of text.split('\n')) {
    const m = line.match(/^(id|kind|what|teaches):\s*(.*)$/);
    if (m) {
      current = m[1];
      fields[current] = m[2].trim();
    } else if (current && line.trim()) {
      fields[current] += ` ${line.trim()}`; // allow wrapped lines
    }
  }
  return fields;
}

const SENTINEL = '\u0000FIG\u0000';

/** The static placeholder for a figure that has no live component yet. */
export function figurePlaceholderHtml(f) {
  return (
    `<figure class="figure-todo" data-figure="${escapeHtml(f.id ?? '')}">` +
    `<figcaption><strong>Drawing planned</strong>` +
    `${f.kind ? ` <span class="figure-todo__kind">${escapeHtml(f.kind)}</span>` : ''}</figcaption>` +
    `<p>${escapeHtml(f.what ?? '')}</p>` +
    `${f.teaches ? `<p class="figure-todo__teaches"><em>What it teaches:</em> ${escapeHtml(f.teaches)}</p>` : ''}` +
    `</figure>\n`
  );
}

/**
 * Renders a chapter body.
 * - html: the full HTML with static placeholders for every figure (used by the validator and tests).
 * - segments: the same content split at each figure, so the reader can mount live figure components:
 *   [{ type: 'html', html }, { type: 'figure', figure }, ...]. Figure blocks are always top-level,
 *   so every html segment is balanced.
 */
export function renderMarkdown(body) {
  const headings = [];
  const figures = [];

  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const raw = inner.replace(/<[^>]+>/g, '');
        // The id is made from the escaped text (unchanged, so saved lesson progress keeps working);
        // the text shown in the sidebar is unescaped so quotes do not appear as &quot; or &#39;.
        const id = slugify(raw);
        const text = raw.replace(/&(quot|#39|amp|lt|gt);/g, (_, e) => ({ quot: '"', '#39': "'", amp: '&', lt: '<', gt: '>' })[e]);
        if (depth === 2) headings.push({ id, text, depth });
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
      },
      code({ text, lang }) {
        if (lang === 'figure') {
          const f = parseFigureBlock(text);
          figures.push(f);
          return `${SENTINEL}${figures.length - 1}${SENTINEL}`;
        }
        return `<pre><code${lang ? ` class="language-${escapeHtml(lang)}"` : ''}>${escapeHtml(text)}</code></pre>\n`;
      },
      table(token) {
        // Wide tables scroll sideways inside their own box instead of breaking the page width.
        const header = token.header
          .map((c) => `<th${c.align ? ` style="text-align:${c.align}"` : ''}>${this.parser.parseInline(c.tokens)}</th>`)
          .join('');
        const rows = token.rows
          .map(
            (row) =>
              `<tr>${row
                .map((c) => `<td${c.align ? ` style="text-align:${c.align}"` : ''}>${this.parser.parseInline(c.tokens)}</td>`)
                .join('')}</tr>`,
          )
          .join('');
        return `<div class="table-wrap"><table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const external = /^https?:\/\//.test(href);
        return `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ''}${
          external ? ' target="_blank" rel="noreferrer"' : ''
        }>${text}</a>`;
      },
    },
  });

  const raw = marked.parse(substituteNumbers(body));
  const parts = raw.split(new RegExp(`${SENTINEL}(\\d+)${SENTINEL}`));
  // Split further at each top-level <h2> so every segment knows which section (lesson) it is in.
  const segments = [];
  let section = null;
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      segments.push({ type: 'figure', figure: figures[Number(part)], section });
      return;
    }
    for (const chunk of part.split(/(?=<h2 id=")/)) {
      const m = chunk.match(/^<h2 id="([^"]+)"/);
      if (m) section = m[1];
      if (chunk.trim()) segments.push({ type: 'html', html: chunk, section });
    }
  });
  const html = segments.map((s) => (s.type === 'html' ? s.html : figurePlaceholderHtml(s.figure))).join('');
  return { html, headings, figures, segments };
}

export function countWords(body) {
  return body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w)).length;
}
