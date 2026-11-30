import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { SvgButton, Arrowheads } from './parts.jsx';
import { useNarrow } from './useNarrow.js';
import { snoopLookups, directoryInvalidations } from './multicoreModel.js';

// Aha: a snooping write disturbs every other cache, however few hold the line; a directory sends
// messages only to the caches on its list. The gap grows with the core count.

const G = 236; // grid size
const SIZES = [4, 16, 64];
const ONE = '#fffaf0';

function Grid({ x, y, n, sharers, mode, onToggle, homeY }) {
  const k = Math.round(Math.sqrt(n));
  const cell = G / k;
  const gap = n > 16 ? 3 : 5;
  const centre = (i) => [x + (i % k) * cell + cell / 2, y + Math.floor(i / k) * cell + cell / 2];
  const homeX = x + G / 2;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const cx = x + (i % k) * cell + gap / 2;
        const cy = y + Math.floor(i / k) * cell + gap / 2;
        const s = cell - gap;
        const writer = i === 0;
        const has = sharers.has(i);
        const checks = mode === 'snoop' && !writer;
        const fill = writer ? ui.accent : has ? '#f4d98b' : checks ? '#dce6f7' : ONE;
        const stroke = writer ? ui.accent : checks || (mode === 'dir' && has) ? ui.blue : ui.grid;
        const label = writer ? 'W' : has ? 'S' : n <= 16 ? String(i) : '';
        const toggle = () => !writer && onToggle(i);
        return (
          <g
            key={i}
            role={writer ? undefined : 'button'}
            tabIndex={writer ? undefined : 0}
            aria-pressed={writer ? undefined : has}
            aria-label={writer ? 'Core 0, the writer' : `Core ${i} ${has ? 'holds a copy' : 'has no copy'}`}
            onClick={toggle}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
              }
            }}
            style={{ cursor: writer ? 'default' : 'pointer' }}
            className={writer ? undefined : 'fk-drag'}
          >
            <rect x={cx} y={cy} width={s} height={s} rx={n > 16 ? 3 : 6} fill={fill} stroke={stroke} strokeWidth={checks || has ? 1.8 : 1} />
            {label && (
              <text x={cx + s / 2} y={cy + s / 2 + (n > 16 ? 4 : 5)} textAnchor="middle" fontSize={n > 16 ? 11 : 14} fontWeight={writer || has ? 800 : 500} fill={writer ? '#fff' : ui.ink}>
                {label}
              </text>
            )}
            <rect x={cx - 2} y={cy - 2} width={s + 4} height={s + 4} rx="6" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
          </g>
        );
      })}
      {mode === 'dir' && (
        <g pointerEvents="none">
          {/* writer to home */}
          <line x1={centre(0)[0]} y1={centre(0)[1]} x2={homeX - 50} y2={homeY - 3} stroke={ui.accent} strokeWidth="2.4" opacity="0.9" markerEnd="url(#sd-a)" />
          {[...sharers].map((i) => (
            <line key={i} x1={homeX} y1={homeY} x2={centre(i)[0]} y2={centre(i)[1] + cell / 2 - gap / 2 + 1} stroke={ui.blue} strokeWidth="1.8" opacity="0.85" markerEnd="url(#sd-b)" />
          ))}
        </g>
      )}
    </g>
  );
}

export default function SnoopDirectory() {
  const [wrapRef, narrow] = useNarrow(600);
  const [n, setN] = useState(16);
  const [sharers, setSharers] = useState(() => new Set([5, 10]));
  const toggle = (i) =>
    setSharers((s) => {
      const t = new Set(s);
      if (t.has(i)) t.delete(i);
      else t.add(i);
      return t;
    });
  const pickSize = (m) => {
    setN(m);
    setSharers((s) => new Set([...s].filter((i) => i < m)));
  };
  const lookups = snoopLookups(n);
  const invs = directoryInvalidations(sharers.size);
  const list = [...sharers].sort((a, b) => a - b);
  const listText = list.length ? (list.length > 6 ? `${list.slice(0, 6).join(', ')} …` : list.join(', ')) : 'none';

  // Layout: side by side on a wide screen, stacked on a phone.
  const W = narrow ? 300 : 620;
  const panel = (i) => (narrow ? { x: 32, y: 96 + i * 376 } : { x: 32 + i * 310, y: 96 });
  const H = narrow ? 844 : 444;

  const counts = [
    { title: 'Snooping: broadcast', line: `${lookups} other caches check`, tone: ui.blue },
    { title: 'Directory: a list per line', line: `${invs} invalidation${invs === 1 ? '' : 's'} sent`, tone: ui.ok },
  ];

  return (
    <FigureFrame
      title="Who hears a write: everyone, or only the sharers"
      kind="interactive"
      hint="Click cores to give them a copy of the line (S), then switch between 4, 16 and 64 cores. Core W writes the line."
      caption={`For one write, snooping makes every other cache check its tags (${lookups} here), however few hold the line. The directory sends invalidations only to the ${invs} cache${invs === 1 ? '' : 's'} on its list. With 64 cores and 3 sharers that is 63 lookups against 3 invalidations.`}
      illustrative="Counts only the caches each scheme disturbs for one write. A directory also costs storage for the lists and an extra hop to the line's home, and real protocols also send acknowledgements."
      description={`${n} cores. Core 0 writes a line that ${list.length} other cores hold (${listText}). With snooping the request is broadcast and all ${lookups} other caches look it up. With a directory the request goes to the line's home, which sends ${invs} invalidations, only to the sharers.`}
      controls={
        <>
          <Button onClick={() => setSharers(new Set())}>Clear copies</Button>
          <Readout label="Snooping: caches that check" value={lookups} tone="bad" />
          <Readout label="Directory: invalidations" value={invs} tone="good" />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: narrow ? 420 : 720, margin: '0 auto' }} role="group" aria-label="Two grids of cores: snooping and directory">
          <Arrowheads prefix="sd" colors={{ a: ui.accent, b: ui.blue }} />
          <text x={16} y={24} fontSize="14" fontWeight="800" fill={ui.ink}>
            Cores on the chip:
          </text>
          {SIZES.map((m, i) => (
            <SvgButton
              key={m}
              x={150 + i * 50}
              y={8}
              w={44}
              h={26}
              fontSize={13}
              label={String(m)}
              ariaLabel={`${m} cores`}
              pressed={n === m}
              tone={n === m ? ui.ink : ONE}
              text={n === m ? '#fff' : ui.ink}
              onClick={() => pickSize(m)}
            />
          ))}
          {[0, 1].map((p) => {
            const { x, y } = panel(p);
            const c = counts[p];
            return (
              <g key={p}>
                <text x={x} y={y - 38} fontSize="14" fontWeight="800" fill={ui.ink}>
                  {c.title}
                </text>
                <text x={x} y={y - 16} fontSize="13" fontWeight="800" fill={c.tone}>
                  {c.line}
                </text>
                <Grid x={x} y={y} n={n} sharers={sharers} mode={p === 0 ? 'snoop' : 'dir'} onToggle={toggle} homeY={y + G + 30} />
                {p === 0 ? (
                  <g>
                    <rect x={x} y={y + G + 22} width={G} height={46} rx="8" fill="#dce6f7" stroke={ui.blue} />
                    <text x={x + G / 2} y={y + G + 41} textAnchor="middle" fontSize="12" fill={ui.ink}>
                      The request goes to every cache;
                    </text>
                    <text x={x + G / 2} y={y + G + 58} textAnchor="middle" fontSize="12" fill={ui.ink}>
                      each one looks for the line.
                    </text>
                  </g>
                ) : (
                  <g>
                    <rect x={x + G / 2 - 90} y={y + G + 30} width={180} height={50} rx="8" fill="#fffaf0" stroke={ui.ok} strokeWidth="2" />
                    <text x={x + G / 2} y={y + G + 50} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>
                      Home: directory entry
                    </text>
                    <text x={x + G / 2} y={y + G + 68} textAnchor="middle" fontSize="12" fill={ui.ink}>
                      sharers: {listText}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          <g fontSize="11.5" fill={ui.ink2} transform={`translate(16 ${H - (narrow ? 26 : 12)})`}>
            {narrow ? (
              <text>
                <tspan x="0">W = the writing core · S = holds a copy</tspan>
                <tspan x="0" dy="15">blue = disturbed by this write</tspan>
              </text>
            ) : (
              <text>W = the writing core · S = holds a copy · blue = disturbed by this write</text>
            )}
          </g>
        </svg>
      </div>
    </FigureFrame>
  );
}
