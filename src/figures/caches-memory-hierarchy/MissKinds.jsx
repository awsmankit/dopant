import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented, StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { KIND, useWidth, pressKeys } from './cacheUi.js';
import { createCache, access } from './cacheSim.js';

// The same access sequence runs through three caches of four 16-byte lines each: direct-mapped, 2-way
// and fully associative. The learner steps through it (or clicks an access) and sees every miss labelled
// compulsory, conflict or capacity, and the tallies of each cache.

const LINE = 16;
const CACHES = [
  { key: 'dm', name: 'Direct-mapped', sub: '4 sets × 1 way', sets: 4, ways: 1 },
  { key: '2w', name: '2-way', sub: '2 sets × 2 ways', sets: 2, ways: 2 },
  { key: 'fa', name: 'Fully associative', sub: '1 set × 4 ways', sets: 1, ways: 4 },
];
const SEQS = {
  conflict: [0x00, 0x04, 0x08, 0x0c, 0x40, 0x00, 0x44, 0x04, 0x80, 0x40, 0x00, 0xc0, 0x00, 0x40],
  capacity: [0x00, 0x10, 0x20, 0x30, 0x40, 0x00, 0x10, 0x20, 0x30, 0x40],
};
const h2 = (v) => `0x${v.toString(16).toUpperCase().padStart(2, '0')}`;

/** Run a sequence through one cache, keeping the cache after every access. */
function trace(c, seq) {
  let cache = createCache({ sets: c.sets, ways: c.ways, line: LINE });
  const states = [cache];
  const results = [];
  for (const a of seq) {
    const r = access(cache, a);
    cache = r.cache;
    states.push(cache);
    results.push(r.result);
  }
  return { states, results };
}

const tally = (rs) => {
  const t = { hit: 0, compulsory: 0, conflict: 0, capacity: 0 };
  rs.forEach((r) => t[r.kind]++);
  return t;
};

export default function MissKinds() {
  const [preset, setPreset] = useState('conflict');
  const seq = SEQS[preset];
  const traces = useMemo(() => CACHES.map((c) => trace(c, seq)), [seq]);
  const stepper = useStepper(seq.length + 1, { intervalMs: 1100 });
  const k = Math.min(stepper.step, seq.length); // accesses done
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;

  const W = narrow ? 360 : 760;
  const fs = narrow ? 12 : 13;
  const perRow = narrow ? 7 : seq.length;
  const chipW = narrow ? 46 : Math.min(50, (W - 20) / seq.length - 4);
  const chipH = 30;
  const rows = Math.ceil(seq.length / perRow);
  const yCh = 28;
  const yPanels = yCh + rows * (chipH + 22) + 10;
  const panelW = narrow ? W - 20 : (W - 40) / 3;
  const panelH = narrow ? 150 : 256;
  const panelPos = (i) => (narrow ? { x: 10, y: yPanels + i * (panelH + 12) } : { x: 10 + i * (panelW + 10), y: yPanels });
  const H = narrow ? yPanels + 3 * (panelH + 12) : yPanels + panelH + 10;

  const choose = (p) => {
    setPreset(p);
    stepper.reset();
  };

  const cur = k > 0 ? seq[k - 1] : null;
  const caption =
    k === 0
      ? 'All three caches start empty. Press Next or click an access.'
      : `Access ${k}: ${h2(cur)} (block ${h2(cur & ~0xf)}). ${CACHES.map((c, i) => `${c.name}: ${KIND[traces[i].results[k - 1].kind].label}`).join('; ')}.`;
  const totals = traces.map((t) => tally(t.results));
  const desc = `${seq.length} accesses (${seq.map(h2).join(', ')}) through three 64-byte caches with 16-byte lines. Totals: ${CACHES.map((c, i) => `${c.name} ${totals[i].hit} hits, ${totals[i].compulsory} compulsory, ${totals[i].conflict} conflict and ${totals[i].capacity} capacity misses`).join('; ')}.`;

  return (
    <FigureFrame
      title="Three kinds of miss"
      kind="animation"
      hint="Press Next, or click an access in the row at the top, and watch each cache label its misses."
      caption="Every cache misses on the first use of a block (compulsory). The direct-mapped cache also misses when blocks fight over one set (conflict), even with free lines elsewhere. More ways remove conflict misses; only a bigger cache removes capacity misses."
      description={desc}
      controls={
        <>
          <Segmented
            label="Access pattern"
            value={preset}
            onChange={choose}
            options={[
              { value: 'conflict', label: 'Four blocks, one set' },
              { value: 'capacity', label: 'Five blocks, twice' },
            ]}
          />
          <div style={{ flexBasis: '100%' }}>
            <StepControls stepper={stepper} count={seq.length + 1} caption={caption} />
          </div>
        </>
      }
    >
      <div ref={wrapRef} style={{ maxWidth: narrow ? 460 : 860, margin: '0 auto' }}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="One access sequence through three caches" style={{ userSelect: 'none' }}>
          <text x={10} y={16} fontSize={fs} fontWeight="700" fill={ui.ink}>Addresses read, in order (16-byte lines)</text>
          {seq.map((a, i) => {
            const r = Math.floor(i / perRow);
            const c = i % perRow;
            const x = 10 + c * (chipW + 4);
            const y = yCh + r * (chipH + 22);
            const done = i < k;
            const now = i === k - 1;
            return (
              <g key={i} role="button" tabIndex={0} aria-label={`Access ${i + 1}, address ${h2(a)}`} style={{ cursor: 'pointer' }} onClick={() => stepper.setStep(i + 1)} onKeyDown={pressKeys(() => stepper.setStep(i + 1))}>
                <rect x={x} y={y} width={chipW} height={chipH} rx="6" fill={now ? '#fde2cc' : done ? ui.paper : '#fffaf0'} stroke={now ? ui.accent : ui.ink2} strokeWidth={now ? 2.5 : 1} />
                <text x={x + chipW / 2} y={y + 20} textAnchor="middle" fontSize={fs} fontWeight={now ? 800 : 600} fontFamily="var(--mono)" fill={done ? ui.ink : ui.ink2}>{h2(a)}</text>
                <text x={x + chipW / 2} y={y + chipH + 14} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2}>{i + 1}</text>
              </g>
            );
          })}

          {CACHES.map((c, ci) => {
            const { x, y } = panelPos(ci);
            const state = traces[ci].states[k];
            const res = k > 0 ? traces[ci].results[k - 1] : null;
            const done = traces[ci].results.slice(0, k);
            const t = tally(done);
            const cellW = narrow ? 64 : Math.min(54, (panelW - 60 - 4 * c.ways) / c.ways);
            const cellH = narrow ? 22 : 24;
            const gx = x + (narrow ? 12 : 54);
            const gy = y + (narrow ? 44 : 84);
            const setGap = c.sets === 1 ? 0 : 6;
            const lineAt = (s, w) => (narrow ? { lx: gx + (s * c.ways + w) * (cellW + 4) + s * setGap, ly: gy } : { lx: gx + w * (cellW + 4), ly: gy + s * (cellH + setGap) });
            const stripY = narrow ? gy + cellH + 34 : y + panelH - 48;
            return (
              <g key={c.key}>
                <rect x={x} y={y} width={panelW} height={panelH} rx="10" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1" />
                <text x={x + 12} y={y + 20} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>{c.name}</text>
                <text x={x + 12} y={y + 36} fontSize={fs - 2} fill={ui.ink2}>{c.sub}</text>
                {res && (
                  <g>
                    <rect x={narrow ? x + panelW - 132 : x + 12} y={narrow ? y + 8 : y + 46} width={narrow ? 122 : 134} height={26} rx="6" fill={KIND[res.kind].fill} stroke={KIND[res.kind].color} strokeWidth="1.5" />
                    <text x={narrow ? x + panelW - 71 : x + 79} y={narrow ? y + 26 : y + 64} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={KIND[res.kind].color}>{KIND[res.kind].label}</text>
                  </g>
                )}
                {/* the lines, grouped by set */}
                {Array.from({ length: c.sets }, (_, s) => (
                  <g key={s}>
                    {!narrow && <text x={gx - 8} y={gy + s * (cellH + setGap) + cellH / 2 + 4} textAnchor="end" fontSize={fs - 2} fill={res && res.set === s ? ui.accent : ui.ink2} fontWeight={res && res.set === s ? 800 : 400}>set {s}</text>}
                    {narrow && <text x={lineAt(s, 0).lx} y={gy - 4} fontSize={fs - 3} fill={res && res.set === s ? ui.accent : ui.ink2} fontWeight={res && res.set === s ? 800 : 400}>set {s}</text>}
                    {Array.from({ length: c.ways }, (_, w) => {
                      const l = state.lines[s][w];
                      const { lx, ly } = lineAt(s, w);
                      const touched = res && res.set === s && (res.hit ? res.hitWay === w : res.fillWay === w);
                      const block = l.valid ? (l.tag * c.sets + s) * LINE : null;
                      return (
                        <g key={w}>
                          <rect x={lx} y={ly} width={cellW} height={cellH} rx="4" fill={touched ? KIND[res.kind].fill : l.valid ? ui.paper : '#f4ead8'} stroke={touched ? KIND[res.kind].color : ui.ink2} strokeWidth={touched ? 2.2 : 0.8} />
                          <text x={lx + cellW / 2} y={ly + cellH / 2 + 4.5} textAnchor="middle" fontSize={fs - 1} fontFamily="var(--mono)" fontWeight={touched ? 800 : 500} fill={l.valid ? ui.ink : ui.ink2}>{l.valid ? h2(block) : 'empty'}</text>
                        </g>
                      );
                    })}
                  </g>
                ))}
                {/* letters so far */}
                {seq.map((_, i) => {
                  const r = traces[ci].results[i];
                  const sw = (panelW - 24) / seq.length;
                  const sx = x + 12 + i * sw;
                  return (
                    <g key={i}>
                      <rect x={sx + 1} y={stripY} width={sw - 2} height={20} rx="3" fill={i < k ? KIND[r.kind].fill : '#f4ead8'} stroke={i === k - 1 ? KIND[r.kind].color : 'none'} strokeWidth="1.5" />
                      {i < k && <text x={sx + sw / 2} y={stripY + 14} textAnchor="middle" fontSize={Math.min(fs - 2, sw * 0.7)} fontWeight="800" fill={KIND[r.kind].color}>{KIND[r.kind].letter}</text>}
                    </g>
                  );
                })}
                <text x={x + 12} y={stripY + 38} fontSize={fs - 1} fill={ui.ink}>
                  <tspan fontWeight="800" fill={ui.ok}>{t.hit} hits</tspan>
                  <tspan dx="8" fill={KIND.compulsory.color}>{t.compulsory} C</tspan>
                  <tspan dx="6" fill={KIND.conflict.color}>{t.conflict} X</tspan>
                  <tspan dx="6" fill={KIND.capacity.color}>{t.capacity} P</tspan>
                </text>
              </g>
            );
          })}
        </svg>
        <p style={{ margin: '4px 12px 0', fontSize: '0.85rem', color: ui.ink2 }}>
          H hit · C compulsory (first use) · X conflict (too many blocks for one set) · P capacity (too many blocks for the whole cache)
        </p>
      </div>
    </FigureFrame>
  );
}
