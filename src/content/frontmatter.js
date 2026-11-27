// Parses the small front-matter block at the top of a chapter file.
//
//   ---
//   title: Series, parallel and voltage dividers
//   summary: One sentence.
//   level: foundation
//   minutes: 30
//   prerequisites: [voltage-current-resistance]
//   reviewed: 2026-11-27
//   sources:
//     - Title of source | https://example.com/page
//   ---
//
// Supported: `key: value`, inline lists `[a, b]`, and a block list of `- item` lines under a key.
// Anything else is an error, so typos in a chapter are caught by the tests instead of silently ignored.

export const LEVELS = ['foundation', 'intermediate', 'advanced', 'expert'];

export function parseFrontmatter(raw) {
  const text = raw.replace(/\r\n/g, '\n');
  if (!text.startsWith('---\n')) throw new Error('Chapter must start with a --- front-matter block');
  const end = text.indexOf('\n---', 4);
  if (end === -1) throw new Error('Front-matter block is not closed with ---');
  const header = text.slice(4, end);
  const body = text.slice(end + 4).replace(/^\n+/, '');

  const meta = {};
  let listKey = null;
  for (const [i, line] of header.split('\n').entries()) {
    if (!line.trim()) continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item) {
      if (!listKey) throw new Error(`Front-matter line ${i + 1}: list item with no key above it`);
      meta[listKey].push(item[1].trim());
      continue;
    }
    const kv = line.match(/^([a-zA-Z][\w-]*):\s*(.*)$/);
    if (!kv) throw new Error(`Front-matter line ${i + 1} is not "key: value": ${line}`);
    const [, key, valueRaw] = kv;
    const value = valueRaw.trim();
    listKey = null;
    if (value === '') {
      meta[key] = [];
      listKey = key;
    } else if (value.startsWith('[') && value.endsWith(']')) {
      meta[key] = value
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (/^-?\d+$/.test(value)) {
      meta[key] = Number(value);
    } else {
      meta[key] = value.replace(/^["']|["']$/g, '');
    }
  }
  return { meta, body };
}

/** "Title | https://url" -> { title, url } */
export function parseSource(line) {
  const parts = line.split('|').map((s) => s.trim());
  const url = parts.pop();
  return { title: parts.join(' | '), url };
}
