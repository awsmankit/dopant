// Finds abbreviations and units a beginner would meet with no explanation, in the RENDERED course.
//
//   npm run check:abbreviations                         (all chapters, dev server at http://localhost:5199)
//   npm run check:abbreviations -- series-parallel-dividers big-picture
//   npm run check:abbreviations -- --base https://awsmankit.github.io/dopant
//   npm run check:abbreviations -- --strict              (exit 1 if anything is unexplained)
//
// Each chapter is opened in a headless browser. The check reads the chapter's text AND the text inside every
// drawing (SVG labels, controls, 3D labels), because the hover glossary only reaches paragraph text, and
// lists every abbreviation that is neither
//   - in the glossary (src/content/glossary*.js), nor
//   - spelled out in the page as "Full words (ABBR)", nor
//   - on the ignore list (scripts/abbreviation-ignore.txt: company names, venues, part numbers, labels).
// Glossary abbreviations that appear in a drawing are explained under it ("Words in this drawing").
// Needs the dev server running (npm run dev -- --port 5199) and Playwright (in node_modules).

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { GLOSSARY } from '../src/content/glossary.js';

const require = createRequire(new URL('../package.json', import.meta.url).pathname);
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const base = (args.includes('--base') ? args[args.indexOf('--base') + 1] : 'http://localhost:5199').replace(/\/$/, '');
const strict = flag('--strict');
const slugs = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--base');
const all = readdirSync(new URL('../src/content/', import.meta.url).pathname).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort();
const chapters = slugs.length ? slugs : all;

const ignore = new Set(readFileSync(new URL('./abbreviation-ignore.txt', import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')));
// Ordinary English words written in capitals are button or section labels (OUTPUT, FRONT), not abbreviations.
// Uses the system word list when there is one (macOS and most Linux); without it, labels are not filtered.
const DICT = existsSync('/usr/share/dict/words') ? new Set(readFileSync('/usr/share/dict/words', 'utf8').split('\n').map((w) => w.trim().toLowerCase())) : new Set();
const isLabelWord = (a) => a === a.toUpperCase() && a.length >= 4 && DICT.has(a.toLowerCase());
const isCamelName = (a) => a.length >= 6 && /[a-z][A-Z]|[A-Z][a-z]+[A-Z]/.test(a); // BLEServer, NumPy: API and brand names
const known = new Set();
for (const g of GLOSSARY) for (const m of g.match) known.add(m.toLowerCase());

const ABBR = /(?<![\p{L}\p{N}_/-])(?:[A-Z][A-Z0-9]{1,}[a-z]?|[kKMGmµnp]?(?:Hz|Ω)|[A-Z][a-z]{0,2}[A-Z][A-Za-z0-9]*)(?![\p{L}\p{N}_-])/gu;
const REFDES = /^[A-Z]{1,2}\d{1,2}$/; // R1, D2, U3: circuit labels
const PARTNO = /\d/; // H100, ATmega328P, DS40002061B ...
const KEEP_DIGITS = new Set(['FP16', 'FP32', 'FP64', 'FP8', 'FP4', 'BF16', 'TF32', 'INT8', 'GDDR5', 'GDDR6', 'DDR3', 'DDR4', 'DDR5', 'HBM2', 'HBM3', 'HBM4', 'ESP32', 'SKY130', 'PCIe', 'I2C', 'RV32I', 'LPDDR5']);

const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
let total = 0;
let dirty = 0;
for (const slug of chapters) {
  await page.goto(`${base}/#/chapter/${slug}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const { body, figs } = await page.evaluate(() => {
    const textOf = (root) => {
      const parts = [];
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        // Subscripts (V<sub>IL</sub>) are parts of a symbol, not separate words.
        acceptNode: (n) => (n.parentElement?.closest('.fk-frame__terms, .bench__labels, script, style, .glossary-tip, .gloss-tip, sub, sup') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      for (let n = w.nextNode(); n; n = w.nextNode()) parts.push(n.data);
      return parts.join(' ');
    };
    const main = document.querySelector('main') ?? document.body;
    return { body: textOf(main), figs: [...document.querySelectorAll('.fk-frame, .bench')].map(textOf).join(' ') };
  });
  const text = `${body} ${figs}`;
  const found = new Map();
  for (const m of text.matchAll(ABBR)) {
    const a = m[0];
    const base1 = a.replace(/(s|es)$/, '');
    if (known.has(a.toLowerCase()) || known.has(base1.toLowerCase()) || ignore.has(a) || ignore.has(base1)) continue;
    if (isLabelWord(a) || isCamelName(a)) continue;
    if (REFDES.test(a) && !KEEP_DIGITS.has(a)) continue;
    if (PARTNO.test(a) && !KEEP_DIGITS.has(a)) continue;
    if (new RegExp(`\\(${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`).test(text)) continue; // "Full words (ABBR)"
    found.set(a, (found.get(a) ?? 0) + 1);
  }
  if (found.size) {
    dirty++;
    total += found.size;
    console.log(`${slug}  ${found.size}: ${[...found.keys()].join(', ')}`);
  }
}
await browser.close();
console.log(`\n${total} unexplained abbreviations in ${dirty} of ${chapters.length} chapters.`);
process.exit(strict && total ? 1 : 0);
