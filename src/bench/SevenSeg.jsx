// A 4-digit seven-segment LCD, drawn the way a handheld meter draws it.

const SEGMENTS = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg',
  5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  '-': 'g', O: 'abcdef', L: 'def', ' ': '',
};

// Segment polygons in a 20 × 36 cell, slightly slanted like a real LCD.
const SEG_PATHS = {
  a: 'M4 1 L16 1 L14 4 L6 4 Z',
  b: 'M17 2 L17 16 L14 14 L14 5 Z',
  c: 'M17 20 L17 34 L14 31 L14 22 Z',
  d: 'M4 35 L16 35 L14 32 L6 32 Z',
  e: 'M3 20 L6 22 L6 31 L3 34 Z',
  f: 'M3 2 L6 5 L6 14 L3 16 Z',
  g: 'M4 18 L6 16.5 L14 16.5 L16 18 L14 19.5 L6 19.5 Z',
};

/** Turn "13.91" into 4 cells: [{ch:'1'}, {ch:'3', dot:true}, {ch:'9'}, {ch:'1'}] */
function toCells(text, count) {
  const cells = [];
  for (const ch of text) {
    if (ch === '.' && cells.length) cells[cells.length - 1].dot = true;
    else cells.push({ ch, dot: false });
  }
  while (cells.length < count) cells.unshift({ ch: ' ', dot: false });
  return cells.slice(-count);
}

export default function SevenSeg({ text, digits = 4, dim = false }) {
  const minus = text.startsWith('-');
  const cells = toCells(minus ? text.slice(1) : text, digits);
  const width = 14 + digits * 24;
  return (
    <svg
      className={`sevenseg${dim ? ' sevenseg--dim' : ''}`}
      viewBox={`0 0 ${width} 40`}
      aria-hidden="true"
    >
      <path className={`seg seg--sign ${minus ? 'on' : ''}`} d="M1 18 L3 16.5 L10 16.5 L12 18 L10 19.5 L3 19.5 Z" />
      {cells.map((cell, i) => {
        const lit = SEGMENTS[cell.ch] ?? '';
        return (
          <g key={i} transform={`translate(${14 + i * 24} 2)`}>
            {Object.entries(SEG_PATHS).map(([seg, d]) => (
              <path key={seg} d={d} className={`seg ${lit.includes(seg) ? 'on' : ''}`} />
            ))}
            <circle cx="20.5" cy="34" r="1.8" className={`seg ${cell.dot ? 'on' : ''}`} />
          </g>
        );
      })}
    </svg>
  );
}
