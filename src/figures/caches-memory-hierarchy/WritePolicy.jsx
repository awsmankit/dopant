import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useWidth, pressKeys } from './cacheUi.js';
import { POLICIES, initialWrite, writeStep } from './cacheLessonsModel.js';

// One CPU, a cache of one line, and main memory. The learner picks a write policy on the drawing, presses
// "store x" on the CPU as often as they like, then "read y", which needs the same cache line and pushes
// x's line out. The arrows light up for each memory read and write, and the memory counts them.

const KEYS = Object.keys(POLICIES);
const SHORT = { 'wt-nwa': ['Write-through', 'no-write-allocate'], 'wt-wa': ['Write-through', 'write-allocate'], 'wb-wa': ['Write-back', 'write-allocate'] };

function explain(last, p) {
  if (!last) return 'Press "store x" on the CPU a few times, then "read y".';
  if (last.action === 'evict') {
    return last.wroteBack
      ? 'Read y: its line needs the same place, so the dirty line holding x is written back to memory first (1 write), then y\'s line is read in.'
      : 'Read y: its line is read in from memory. The old line was not dirty, so nothing is written back.';
  }
  const parts = [];
  if (last.hit) parts.push('Store hit: x\'s line is already in the cache.');
  else if (last.fill) parts.push('Store miss: the line holding x is read from memory first (write-allocate).');
  else parts.push('Store miss: the cache is left alone (no-write-allocate).');
  if (p.through) parts.push('The store also goes to memory (1 write).');
  else parts.push('Only the cache is updated and its dirty bit set; memory is now out of date.');
  return parts.join(' ');
}

export default function WritePolicy() {
  const [policy, setPolicy] = useState('wb-wa');
  const [st, setSt] = useState(initialWrite);
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const p = POLICIES[policy];

  const act = (a) => setSt((s) => writeStep(s, policy, a));
  const choose = (k) => {
    setPolicy(k);
    setSt(initialWrite());
  };
  const hundred = () => {
    let s = initialWrite();
    for (let i = 0; i < 100; i++) s = writeStep(s, policy, 'store');
    setSt(writeStep(s, policy, 'evict'));
  };

  const W = narrow ? 360 : 760;
  const fs = narrow ? 12 : 13;
  const cardY = 8;
  const cards = KEYS.map((k, i) => (narrow ? { k, x: 10, y: cardY + i * 44, w: W - 20, h: 38 } : { k, x: 10 + i * 250, y: cardY, w: 240, h: 50 }));
  const top = narrow ? cardY + 3 * 44 + 26 : 104;
  const box = narrow
    ? { cpu: { x: 20, y: top, w: 250, h: 96 }, cache: { x: 20, y: top + 150, w: 250, h: 80 }, mem: { x: 20, y: top + 284, w: 250, h: 80 } }
    : { cpu: { x: 20, y: top, w: 180, h: 150 }, cache: { x: 290, y: top, w: 180, h: 150 }, mem: { x: 560, y: top, w: 180, h: 150 } };
  const H = narrow ? box.mem.y + box.mem.h + 12 : top + 150 + 20;

  const last = st.last;
  const on = {
    store: last?.action === 'store' && (p.allocate || last.hit),
    bypass: last?.action === 'store' && !p.allocate && !last.hit,
    write: (last?.action === 'store' && p.through && (p.allocate || last.hit)) || !!last?.wroteBack,
    fill: !!last?.fill,
  };

  // An arrow between two boxes: horizontal (wide) or vertical (narrow), at fraction f along the edge.
  const link = (a, b, f, reverse) => {
    if (!narrow) {
      const y = a.y + a.h * f;
      return reverse ? `M${b.x},${y} H${a.x + a.w}` : `M${a.x + a.w},${y} H${b.x}`;
    }
    const x = a.x + a.w * f;
    return reverse ? `M${x},${b.y} V${a.y + a.h}` : `M${x},${a.y + a.h} V${b.y}`;
  };
  const mid = (a, b, f) => (narrow ? { x: a.x + a.w * f + 8, y: (a.y + a.h + b.y) / 2 + 4, anchor: 'start' } : { x: (a.x + a.w + b.x) / 2, y: a.y + a.h * f - 8, anchor: 'middle' });
  const bypassPath = narrow
    ? `M${box.cpu.x + box.cpu.w},${box.cpu.y + 30} H${W - 24} V${box.mem.y + 30} H${box.mem.x + box.mem.w}`
    : `M${box.cpu.x + box.cpu.w / 2},${box.cpu.y} V${top - 18} H${box.mem.x + box.mem.w / 2} V${box.mem.y}`;
  const arrowStyle = (lit, col = ui.accent) => ({ stroke: lit ? col : '#c9b48f', strokeWidth: lit ? 3.5 : 1.6, markerEnd: `url(#wp-arr-${lit ? (col === ui.blue ? 'blue' : 'on') : 'off'})` });

  const btn = (label, x, y, w, onClick, aria) => (
    <g role="button" tabIndex={0} aria-label={aria} style={{ cursor: 'pointer' }} onClick={onClick} onKeyDown={pressKeys(onClick)}>
      <rect x={x} y={y} width={w} height={30} rx="8" fill={ui.ink} />
      <text x={x + w / 2} y={y + 20} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.paper}>{label}</text>
    </g>
  );
  const { cpu, cache, mem } = box;
  const lineName = st.line === 'A' ? "x's line" : st.line === 'B' ? "y's line" : 'empty';

  const desc = `${p.name}. After ${st.stores} stores to x${last?.action === 'evict' ? ' and one read of y that evicts x' : ''}: ${st.reads} memory reads and ${st.writes} memory writes. With 100 stores and then the read, write-through with no-write-allocate makes 1 read and 100 writes, write-through with write-allocate 2 reads and 100 writes, and write-back with write-allocate 2 reads and 1 write.`;

  return (
    <FigureFrame
      title="Write-through or write-back"
      hint="Pick a policy, press store x on the CPU several times, then read y. Compare the memory counts."
      caption="Write-through sends every store to memory. Write-back keeps stores in the cache, marks the line dirty, and writes it to memory once, when the line is pushed out: 100 stores become 1 write."
      illustrative="a cache with a single line, so y's line always pushes out x's."
      description={desc}
      controls={
        <>
          <Readout label="Stores done" value={st.stores} />
          <Readout label="Memory reads" value={st.reads} />
          <Readout label="Memory writes" value={st.writes} tone={st.writes >= 50 ? 'bad' : undefined} />
          <Button onClick={hundred}>100 stores, then read y</Button>
          <Button onClick={() => setSt(initialWrite())}>Reset</Button>
        </>
      }
    >
      <div ref={wrapRef} style={{ maxWidth: narrow ? 460 : 860, margin: '0 auto' }}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="CPU, one cache line and memory, with the traffic between them" style={{ userSelect: 'none' }}>
          <defs>
            {[['on', ui.accent], ['off', '#c9b48f'], ['blue', ui.blue]].map(([k, c]) => (
              <marker key={k} id={`wp-arr-${k}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill={c} />
              </marker>
            ))}
          </defs>
          <g role="radiogroup" aria-label="Write policy">
            {cards.map(({ k, x, y, w, h }) => {
              const sel = k === policy;
              return (
                <g key={k} role="radio" aria-checked={sel} tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => choose(k)} onKeyDown={pressKeys(() => choose(k))}>
                  <rect x={x} y={y} width={w} height={h} rx="8" fill={sel ? '#fde2cc' : '#fffaf0'} stroke={sel ? ui.accent : ui.ink2} strokeWidth={sel ? 2.5 : 1} />
                  {narrow ? (
                    <text x={x + 12} y={y + 24} fontSize={fs} fontWeight={sel ? 800 : 600} fill={ui.ink}>{SHORT[k][0]}, <tspan fill={ui.ink2}>{SHORT[k][1]}</tspan></text>
                  ) : (
                    <>
                      <text x={x + w / 2} y={y + 21} textAnchor="middle" fontSize={fs + 1} fontWeight={sel ? 800 : 600} fill={ui.ink}>{SHORT[k][0]}</text>
                      <text x={x + w / 2} y={y + 39} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{SHORT[k][1]}</text>
                    </>
                  )}
                </g>
              );
            })}
          </g>

          {/* arrows */}
          <path d={link(cpu, cache, 0.32)} fill="none" style={arrowStyle(on.store)} />
          <text {...mid(cpu, cache, 0.32)} textAnchor={mid(cpu, cache, 0.32).anchor} fontSize={fs - 1} fill={on.store ? ui.accent : ui.ink2} fontWeight={on.store ? 800 : 400}>store</text>
          <path d={link(cache, mem, 0.32)} fill="none" style={arrowStyle(on.write)} />
          <text {...mid(cache, mem, 0.32)} textAnchor={mid(cache, mem, 0.32).anchor} fontSize={fs - 1} fill={on.write ? ui.accent : ui.ink2} fontWeight={on.write ? 800 : 400}>write</text>
          <path d={link(cache, mem, 0.72, true)} fill="none" style={arrowStyle(on.fill, ui.blue)} />
          <text {...mid(cache, mem, 0.72)} y={mid(cache, mem, 0.72).y + (narrow ? 0 : 26)} textAnchor={mid(cache, mem, 0.72).anchor} fontSize={fs - 1} fill={on.fill ? ui.blue : ui.ink2} fontWeight={on.fill ? 800 : 400}>read line</text>
          {!p.allocate && (
            <>
              <path d={bypassPath} fill="none" style={arrowStyle(on.bypass)} />
              <text x={narrow ? W - 28 : (cpu.x + mem.x + mem.w) / 2} y={narrow ? (cpu.y + mem.y) / 2 + 60 : top - 24} textAnchor={narrow ? 'end' : 'middle'} fontSize={fs - 1} fill={on.bypass ? ui.accent : ui.ink2} fontWeight={on.bypass ? 800 : 400}>
                {narrow ? 'store miss' : 'store miss goes straight to memory'}
              </text>
            </>
          )}

          {/* CPU */}
          <rect x={cpu.x} y={cpu.y} width={cpu.w} height={cpu.h} rx="10" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
          <text x={cpu.x + 12} y={cpu.y + 22} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>CPU</text>
          {narrow ? (
            <>
              {btn('store x', cpu.x + 12, cpu.y + 40, 104, () => act('store'), 'Store to x')}
              {btn('read y', cpu.x + 130, cpu.y + 40, 104, () => act('evict'), 'Read y, which pushes out the line holding x')}
            </>
          ) : (
            <>
              {btn('store x', cpu.x + 16, cpu.y + 40, cpu.w - 32, () => act('store'), 'Store to x')}
              {btn('read y', cpu.x + 16, cpu.y + 82, cpu.w - 32, () => act('evict'), 'Read y, which pushes out the line holding x')}
              <text x={cpu.x + cpu.w / 2} y={cpu.y + 134} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>y needs the same line</text>
            </>
          )}

          {/* cache */}
          <rect x={cache.x} y={cache.y} width={cache.w} height={cache.h} rx="10" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
          <text x={cache.x + 12} y={cache.y + 22} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>Cache</text>
          {(() => {
            const lx = cache.x + 12;
            const ly = cache.y + (narrow ? 36 : 50);
            const lw = cache.w - 24;
            return (
              <g>
                <rect x={lx} y={ly} width={lw} height={32} rx="5" fill={st.line ? ui.paper : '#f4ead8'} stroke={ui.ink2} />
                <rect x={lx + 6} y={ly + 7} width={18} height={18} rx="3" fill={st.line ? ui.ok : 'none'} stroke={ui.ok} />
                <text x={lx + 15} y={ly + 20} textAnchor="middle" fontSize="11" fontWeight="800" fill={st.line ? '#fff' : ui.ok}>V</text>
                <rect x={lx + 30} y={ly + 7} width={18} height={18} rx="3" fill={st.dirty ? ui.accent : 'none'} stroke={ui.accent} />
                <text x={lx + 39} y={ly + 20} textAnchor="middle" fontSize="11" fontWeight="800" fill={st.dirty ? '#fff' : ui.accent}>D</text>
                <text x={lx + 58} y={ly + 21} fontSize={fs} fontWeight="700" fill={st.line ? ui.ink : ui.ink2}>{lineName}</text>
                {!narrow && (
                  <text x={cache.x + cache.w / 2} y={ly + 58} textAnchor="middle" fontSize={fs - 2} fill={st.dirty ? ui.accent : ui.ink2} fontWeight={st.dirty ? 700 : 400}>
                    {!st.line ? 'nothing cached yet' : st.dirty ? 'dirty: newer than memory' : p.through ? 'never dirty: memory kept up to date' : 'clean: same as memory'}
                  </text>
                )}
              </g>
            );
          })()}

          {/* memory */}
          <rect x={mem.x} y={mem.y} width={mem.w} height={mem.h} rx="10" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
          <text x={mem.x + 12} y={mem.y + 22} fontSize={fs + 1} fontWeight="800" fill={ui.ink}>Main memory</text>
          <text x={mem.x + 12} y={mem.y + (narrow ? 46 : 62)} fontSize={fs + 2} fontWeight="800" fill={ui.blue}>{st.reads} line read{st.reads === 1 ? '' : 's'}</text>
          <text x={mem.x + 12} y={mem.y + (narrow ? 68 : 90)} fontSize={fs + 2} fontWeight="800" fill={ui.accent}>{st.writes} write{st.writes === 1 ? '' : 's'}</text>
        </svg>
        <p aria-live="polite" style={{ margin: '4px 12px 0', fontSize: '0.92rem', fontWeight: 600, color: ui.ink }}>{explain(last, p)}</p>
      </div>
    </FigureFrame>
  );
}
