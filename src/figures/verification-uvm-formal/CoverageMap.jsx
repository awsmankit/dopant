import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { rng, randomShape, ARRAY, SHAPE_MAX, expectedToFill, expectedBinsHit } from './verifyModel.js';
import { useWidth, activate, MONO } from './layout.js';

// Aha: random tests cover most bins fast, then crawl: the last few holes take as many tests as all the
// rest. One click (a directed test) fills a hole that random testing keeps missing.

const B = ARRAY * ARRAY;
const MAX_TESTS = 4000;
const FILL = Math.round(expectedToFill(B));

export default function CoverageMap() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 600;
  const [seed, setSeed] = useState(1);
  const gen = useRef(rng(1));
  const [hits, setHits] = useState(() => new Array(B).fill(0));
  const [directed, setDirected] = useState(() => new Set());
  const [tests, setTests] = useState(0);
  const [history, setHistory] = useState([[0, 0]]);
  const [last, setLast] = useState(null);
  const [focus, setFocus] = useState(0);
  const cellRefs = useRef([]);

  const binsHit = hits.filter((h) => h > 0).length;

  const record = (nextHits, nextTests) => {
    setHits(nextHits);
    setTests(nextTests);
    setHistory((h) => [...h, [nextTests, nextHits.filter((x) => x > 0).length]]);
  };

  const runRandom = (k) => {
    const h = hits.slice();
    let t = tests;
    let s = null;
    const pts = [];
    for (let j = 0; j < k && t < MAX_TESTS; j++) {
      s = randomShape(gen.current);
      h[s.bin]++;
      t++;
      if (k <= 10 || j % 5 === 4) pts.push([t, h.filter((x) => x > 0).length]);
    }
    setHits(h);
    setTests(t);
    setHistory((old) => [...old, ...pts, [t, h.filter((x) => x > 0).length]]);
    if (s) setLast({ ...s, kind: 'random' });
  };

  const runDirected = (bin) => {
    if (tests >= MAX_TESTS) return;
    const h = hits.slice();
    h[bin]++;
    const row = Math.floor(bin / ARRAY);
    const col = bin % ARRAY;
    setDirected((d) => new Set(d).add(bin));
    record(h, tests + 1);
    setLast({ M: ARRAY + row, N: ARRAY + col, bin, kind: 'directed' });
  };

  const reset = (newSeed) => {
    gen.current = rng(newSeed);
    setSeed(newSeed);
    setHits(new Array(B).fill(0));
    setDirected(new Set());
    setTests(0);
    setHistory([[0, 0]]);
    setLast(null);
  };

  // Layout
  const cell = narrow ? 19 : 18;
  const gx = narrow ? 34 : 44;
  const gy = 34;
  const gridW = cell * ARRAY;
  const W = narrow ? 360 : 760;
  const plot = narrow
    ? { x0: 48, x1: 344, y0: gy + gridW + 70, y1: gy + gridW + 210 }
    : { x0: gx + gridW + 80, x1: 740, y0: gy + 10, y1: gy + gridW - 10 };
  const H = narrow ? plot.y1 + 40 : gy + gridW + 46;
  const xMax = Math.max(2000, tests);
  const px = linear([0, xMax], [plot.x0, plot.x1]);
  const py = linear([0, B], [plot.y1, plot.y0]);
  const fs = narrow ? 11 : 12;
  const expPts = [];
  for (let t = 0; t <= xMax; t += xMax / 80) expPts.push(`${px(t)},${py(expectedBinsHit(B, t))}`);
  const histPts = history.map(([t, b]) => `${px(t)},${py(b)}`).join(' ');
  const maxHit = Math.max(1, ...hits);
  const lastRow = last ? Math.floor(last.bin / ARRAY) : -1;
  const lastCol = last ? last.bin % ARRAY : -1;

  return (
    <FigureFrame
      title="Random tests fill a coverage map, then stall"
      kind="interactive"
      hint="Run random tests and watch the map fill. Then click an empty square (or use the arrow keys and Enter) to write a directed test for it."
      caption="Each square is one coverage bin: a layer whose leftover rows (M mod 16) and columns (N mod 16) land there. Random shapes fill most bins quickly, but the last holes take as long as everything before them. A directed test fills a hole in one go."
      illustrative="each test is one random layer shape, M and N each from 1 to 64; the expected curve assumes all 256 bins are equally likely, which is true for this constraint."
      description={`${tests} tests run with seed ${seed}; ${binsHit} of ${B} bins hit (${Math.round((100 * binsHit) / B)} %), ${directed.size} by directed tests. On average about ${FILL.toLocaleString('en-US')} random tests are needed to hit all 256 bins.`}
      controls={
        <>
          <Button primary onClick={() => runRandom(1)} disabled={tests >= MAX_TESTS}>Run 1 random test</Button>
          <Button onClick={() => runRandom(100)} disabled={tests >= MAX_TESTS}>Run 100</Button>
          <Button onClick={() => runRandom(1000)} disabled={tests >= MAX_TESTS}>Run 1,000</Button>
          <Button onClick={() => reset(seed)}>Replay seed {seed}</Button>
          <Button onClick={() => reset(1 + Math.floor(Math.random() * 99998))}>New seed</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Coverage map of 256 bins and a coverage curve">
        <text x={gx} y={18} fontSize={fs} fontWeight="800" fill={ui.ink}>N mod 16 (leftover columns) →</text>
        <text x={12} y={gy + gridW / 2} fontSize={fs} fontWeight="800" fill={ui.ink} transform={`rotate(-90 12 ${gy + gridW / 2})`} textAnchor="middle">M mod 16 (leftover rows) →</text>
        {[0, 5, 10, 15].map((k) => (
          <g key={k}>
            <text x={gx + k * cell + cell / 2} y={gy - 4} fontSize={fs - 2} textAnchor="middle" fill={ui.ink2}>{k}</text>
            <text x={gx - 4} y={gy + k * cell + cell / 2 + 4} fontSize={fs - 2} textAnchor="end" fill={ui.ink2}>{k}</text>
          </g>
        ))}
        {hits.map((h, bin) => {
          const row = Math.floor(bin / ARRAY);
          const col = bin % ARRAY;
          const isDir = directed.has(bin);
          const fill = isDir ? ui.accent : h > 0 ? ui.blue : '#fffaf0';
          const op = isDir ? 0.9 : h > 0 ? 0.35 + 0.6 * Math.min(1, h / maxHit) : 1;
          return (
            <rect
              key={bin}
              x={gx + col * cell + 0.5}
              y={gy + row * cell + 0.5}
              width={cell - 1}
              height={cell - 1}
              fill={fill}
              fillOpacity={op}
              stroke={h > 0 ? 'none' : ui.grid}
              ref={(el) => {
                cellRefs.current[bin] = el;
              }}
              role="button"
              tabIndex={bin === focus ? 0 : -1}
              aria-label={`Bin M mod 16 = ${row}, N mod 16 = ${col}: ${h ? `hit ${h} times` : 'empty, press to run a directed test'}`}
              onClick={() => runDirected(bin)}
              onFocus={() => setFocus(bin)}
              onKeyDown={(e) => {
                const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: ARRAY, ArrowUp: -ARRAY };
                if (e.key in moves) {
                  e.preventDefault();
                  const next = Math.max(0, Math.min(B - 1, bin + moves[e.key]));
                  setFocus(next);
                  cellRefs.current[next]?.focus();
                } else activate(() => runDirected(bin))(e);
              }}
              style={{ cursor: 'pointer' }}
            />
          );
        })}
        {last && (
          <rect x={gx + lastCol * cell - 1} y={gy + lastRow * cell - 1} width={cell + 2} height={cell + 2} fill="none" stroke={ui.ink} strokeWidth="2.5" pointerEvents="none" />
        )}
        <text x={gx} y={gy + gridW + 18} fontSize={fs - 1} fill={ui.ink2}>
          <tspan fill={ui.blue} fontWeight="800">■</tspan> random hit{'  '}
          <tspan fill={ui.accent} fontWeight="800">■</tspan> directed{'  '}
          <tspan fill={ui.ink2}>□</tspan> hole (click it)
        </text>
        {last && (
          <text x={gx} y={gy + gridW + 36} fontSize={fs - 1} fontFamily={MONO} fill={ui.ink}>
            {`last: ${last.kind} M=${last.M}, N=${last.N} → bin (${lastRow}, ${lastCol})`}
          </text>
        )}

        {/* coverage curve */}
        <line x1={plot.x0} x2={plot.x1} y1={plot.y1} y2={plot.y1} stroke={ui.ink2} />
        <line x1={plot.x0} x2={plot.x0} y1={plot.y0} y2={plot.y1} stroke={ui.ink2} />
        {[0, 64, 128, 192, 256].map((b) => (
          <g key={b}>
            <line x1={plot.x0} x2={plot.x1} y1={py(b)} y2={py(b)} stroke={ui.grid} />
            <text x={plot.x0 - 5} y={py(b) + 4} fontSize={fs - 2} textAnchor="end" fill={ui.ink2}>{b}</text>
          </g>
        ))}
        {[0, xMax / 2, xMax].map((t) => (
          <text key={t} x={px(t)} y={plot.y1 + 14} fontSize={fs - 2} textAnchor="middle" fill={ui.ink2}>{Math.round(t).toLocaleString('en-US')}</text>
        ))}
        <text x={(plot.x0 + plot.x1) / 2} y={plot.y1 + 30} fontSize={fs - 1} textAnchor="middle" fill={ui.ink}>tests run</text>
        <text x={plot.x0} y={plot.y0 - 10} fontSize={fs - 1} fill={ui.ink} fontWeight="700">bins hit (of 256)</text>
        <line x1={px(FILL)} x2={px(FILL)} y1={plot.y0} y2={plot.y1} stroke={ui.accent} strokeDasharray="4 3" />
        <text x={px(FILL) - 4} y={plot.y1 - 8} fontSize={fs - 2} textAnchor="end" fill={ui.link} fontWeight="700">{`all 256, on average: ${FILL.toLocaleString('en-US')}`}</text>
        <polyline points={expPts.join(' ')} fill="none" stroke={ui.ink2} strokeDasharray="5 4" strokeWidth="1.5" />
        <polyline points={histPts} fill="none" stroke={ui.blue} strokeWidth="2.5" />
        <circle cx={px(tests)} cy={py(binsHit)} r="4.5" fill={ui.blue} />
      </svg>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 12px' }}>
        <Readout label="Tests run" value={tests.toLocaleString('en-US')} />
        <Readout label="Bins hit" value={`${binsHit} / ${B} (${Math.round((100 * binsHit) / B)} %)`} tone={binsHit === B ? 'good' : undefined} />
        <Readout label="Holes left" value={B - binsHit} />
        <Readout label="Seed" value={seed} />
      </div>
      <p className="fk-panel__meta" style={{ margin: '0 12px 6px' }}>
        Dashed line: the average for random tests. Each shape is drawn from M, N in 1 to {SHAPE_MAX}. The same seed replays exactly the same tests.
      </p>
    </FigureFrame>
  );
}
