// Finds the abbreviations a drawing uses, so the drawing can explain them.
//
// The hover glossary in chapter text never reaches inside a drawing (its labels are SVG text and
// canvas overlays), so a beginner meets "PTX", "kΩ" or "COM" with no help. FigureFrame calls this on the
// drawing's own text and lists each abbreviation that has a glossary entry under the drawing.
//
// Only abbreviations are matched: a spelling counts when it is not an ordinary lower-case word, has no
// space, and is short ("HBM", "V", "kΩ", "PyTorch"). Ordinary words like "load" or "current" are never
// listed, however often a drawing uses them.
import { GLOSSARY } from '../../content/glossary.js';

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True for spellings such as HBM, V, kΩ, GHz, PyTorch, J1; false for "current" or "load" or "Ohm's law". */
export const isAbbreviation = (spelling) => spelling.length <= 9 && !/\s/.test(spelling) && spelling !== spelling.toLowerCase();

const ENTRIES = GLOSSARY.map((g, index) => ({ g, index, spellings: g.match.filter(isAbbreviation) })).filter((e) => e.spellings.length);

// One case-sensitive whole-token matcher per entry (letters, digits and hyphens do not break a token).
const MATCHERS = ENTRIES.map((e) => ({
  ...e,
  re: new RegExp(`(?<![\\p{L}\\p{N}-])(?:${e.spellings.sort((a, b) => b.length - a.length).map(escape).join('|')})(?![\\p{L}\\p{N}-])`, 'u'),
}));

/** The glossary entries whose abbreviations appear in `text`, in glossary order, each with the spelling seen. */
export function findAbbreviations(text) {
  const found = [];
  for (const { g, index, re } of MATCHERS) {
    const m = re.exec(text);
    if (m) found.push({ index, term: g.term, seen: m[0], def: g.def, taught: g.taught });
  }
  return found;
}
