import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { createCache, access, victimWay } from './cacheSim.js';
import { parseHexAddress } from './cacheModel.js';
import { FIELD, KIND as KINDS, useWidth } from './cacheUi.js';

// A working 4-way set-associative cache: 4 sets x 4 ways x 64 B lines, 16-bit addresses
// (tag = bits 15-8, index = bits 7-6, offset = bits 5-0). The learner edits the address by clicking
// its fields, watches the decoder pick a set and the four comparators check every way at once,
// then presses Look up to commit the access (LRU update, fill, eviction).

const G = { sets: 4, ways: 4, line: 64 };
const h2 = (v) => `0x${v.toString(16).toUpperCase().padStart(2, '0')}`;
const h4 = (v) => `0x${v.toString(16).toUpperCase().padStart(4, '0')}`;
const lineBase = (tag, set) => (tag * G.sets + set) * G.line;
const KIND = KINDS;

const PRESETS = {
  fit: { label: 'Four blocks, one set', seq: [0x0000, 0x0100, 0x0200, 0x0300, 0x0008, 0x0104, 0x0210, 0x030c] },
  thrash: { label: 'Five blocks, one set', seq: [0x0000, 0x0100, 0x0200, 0x0300, 0x0400, 0x0000, 0x0100] },
  walk: { label: 'Walk an array', seq: [0x1000, 0x1004, 0x1008, 0x1040, 0x1080, 0x10c0, 0x1100, 0x1000] },
};

const CW = 58; // array cell width
const RH = 26; // array row height

function layout(narrow) {
  if (!narrow) {
    return {
      W: 630, H: 392, narrow,
      addr: { x: 120, y: 18, h: 34, wTag: 180, wIdx: 70, wOff: 110 },
      tag: { x: 66, y: 112 },
      data: { x: 374, y: 112 },
      dec: { x: 314, w: 44 },
      cmpY: 252, andY: 280, orY: 322, resY: 362,
      mux: { y: 238 }, word: { y: 282 },
      next: { x: 470, y: 352, w: 144, h: 32 },
      tagBusX: 50, tagBusY: 236,
    };
  }
  return {
    W: 340, H: 712, narrow,
    addr: { x: 10, y: 22, h: 34, wTag: 150, wIdx: 66, wOff: 104 },
    tag: { x: 40, y: 116 },
    data: { x: 40, y: 484 },
    dec: { x: 284, w: 40 },
    cmpY: 256, andY: 284, orY: 326, resY: 366,
    mux: { y: 610 }, word: { y: 654 },
    next: { x: 200, y: 380, w: 134, h: 32 },
    tagBusX: 24, tagBusY: 240,
  };
}

export default function CacheSetAssociative() {
  const [cache, setCache] = useState(() => createCache(G));
  const [addr, setAddr] = useState(0x0000);
  const [text, setText] = useState('0x0000');
  const [result, setResult] = useState(null); // last committed access, while the address is unchanged
  const [history, setHistory] = useState([]);
  const [preset, setPreset] = useState('thrash');
  const [pos, setPos] = useState(0);
  const [wrapRef, width] = useWidth(860);
  const narrow = width < 520;
  const L = layout(narrow);

  const setAddress = (a) => {
    const v = ((a % 0x10000) + 0x10000) % 0x10000;
    setAddr(v);
    setText(h4(v));
    setResult(null);
  };
  const lookUp = (a = addr) => {
    const r = access(cache, a);
    setCache(r.cache);
    setResult(r.result);
    setAddr(a);
    setText(h4(a));
    setHistory((h) => [...h.slice(-13), r.result]);
  };
  const reset = () => {
    setCache(createCache(G));
    setResult(null);
    setHistory([]);
    setPos(0);
    setAddress(PRESETS[preset].seq[0]);
  };
  const choosePreset = (p) => {
    setPreset(p);
    setPos(0);
    setCache(createCache(G));
    setHistory([]);
    setAddress(PRESETS[p].seq[0]);
  };
  const seq = PRESETS[preset].seq;
  const runNext = () => {
    const a = seq[pos % seq.length];
    lookUp(a);
    setPos(pos + 1);
  };

  // What the hardware sees: the committed result, or a live preview of the edited address.
  const preview = result ?? access(cache, addr).result;
  const committed = !!result;
  const { tag, set, offset, word } = preview;
  const victim = committed ? preview.fillWay : preview.hit ? -1 : victimWay(cache, set);
  const hits = history.filter((r) => r.hit).length;

  // Address field editing.
  const fieldsDef = [
    { key: 'tag', w: L.addr.wTag, text: `tag ${h2(tag)}`, bits: '15–8', step: (d) => setAddress(addr + d * 256) },
    { key: 'index', w: L.addr.wIdx, text: `index ${set}`, bits: '7–6', step: (d) => setAddress(addr - set * 64 + (((set + d) % 4) + 4) % 4 * 64) },
    { key: 'offset', w: L.addr.wOff, text: `offset ${offset}`, bits: '5–0', step: (d) => setAddress(addr - offset + ((((offset >> 2) + d) % 16 + 16) % 16) * 4) },
  ];
  let fx = L.addr.x;
  const fieldPos = fieldsDef.map((f) => {
    const p = { ...f, x: fx };
    fx += f.w;
    return p;
  });
  const idxCx = fieldPos[1].x + fieldPos[1].w / 2;
  const decX = L.dec.x;
  const decW = L.dec.w;
  const arrH = RH * G.sets;
  const rowY = (s, base) => base + s * RH;
  const colCx = (w, base) => base + w * CW + CW / 2;

  const resultText = (() => {
    const k = KIND[preview.kind];
    if (preview.hit) return `${committed ? 'Hit' : 'Would hit'} in way ${preview.hitWay}: word ${word} of line ${h4(lineBase(tag, set))}.`;
    const ev = preview.evicted !== null ? `, evicting tag ${h2(preview.evicted)} (least recently used)` : ' (an empty way)';
    return `${committed ? 'Miss' : 'Would miss'} (${k.label}): fetch line ${h4(lineBase(tag, set))} from the next level into way ${victim}${ev}.`;
  })();

  const desc = `A 4-way set-associative cache with 4 sets of 64-byte lines. Address ${h4(addr)} splits into tag ${h2(tag)}, index ${set} and offset ${offset}. The index selects set ${set}; its four stored tags are ${cache.lines[set]
    .map((l, w) => `way ${w} ${l.valid ? h2(l.tag) : 'empty'}`)
    .join(', ')}. ${resultText} So far ${hits} hits and ${history.length - hits} misses.`;

  const tagCell = (s, w) => {
    const l = cache.lines[s][w];
    const x = L.tag.x + w * CW;
    const y = rowY(s, L.tag.y);
    const sel = s === set;
    const isHit = sel && preview.hitWay === w;
    const isFill = sel && committed && preview.fillWay === w;
    const isVictim = sel && !committed && victim === w;
    const fill = isHit ? '#d6eadb' : isFill ? '#f9dcc4' : sel ? '#fff3df' : ui.paper;
    const clickable = l.valid;
    const reuse = () => clickable && lookUp(lineBase(l.tag, s) + (addr % 64));
    return (
      <g
        key={`t${s}${w}`}
        style={{ cursor: clickable ? 'pointer' : 'default' }}
        onClick={reuse}
        role={clickable ? 'button' : undefined}
        tabIndex={clickable ? 0 : undefined}
        aria-label={clickable ? `Set ${s} way ${w}, tag ${h2(l.tag)}. Press to access this line again.` : undefined}
        onKeyDown={(e) => clickable && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), reuse())}
      >
        <rect x={x} y={y} width={CW} height={RH} fill={fill} stroke={ui.ink2} strokeWidth="0.8" />
        {isVictim && <rect x={x + 2} y={y + 2} width={CW - 4} height={RH - 4} fill="none" stroke={ui.accent} strokeWidth="1.6" strokeDasharray="4 3" rx="2" />}
        <rect x={x + 5} y={y + RH / 2 - 4} width="8" height="8" rx="1.5" fill={l.valid ? ui.ok : 'none'} stroke={l.valid ? ui.ok : ui.ink2} strokeWidth="1" />
        <text x={x + 34} y={y + RH / 2 + 4} textAnchor="middle" fontSize="11.5" fontFamily="var(--mono)" fontWeight={sel ? 700 : 500} fill={l.valid ? ui.ink : ui.ink2}>
          {l.valid ? h2(l.tag) : '—'}
        </text>
        {isFill && <text x={x + CW - 3} y={y + 8} textAnchor="end" fontSize="7.5" fontWeight="800" fill={ui.accent}>NEW</text>}
        {isVictim && <text x={x + CW - 3} y={y + 8} textAnchor="end" fontSize="7.5" fontWeight="800" fill={ui.accent}>{l.valid ? 'LRU' : 'FREE'}</text>}
      </g>
    );
  };

  const dataCell = (s, w) => {
    const l = cache.lines[s][w];
    const x = L.data.x + w * CW;
    const y = rowY(s, L.data.y);
    const sel = s === set;
    const isHit = sel && preview.hitWay === w;
    const isFill = sel && committed && preview.fillWay === w;
    const fill = isHit ? '#d6eadb' : isFill ? '#f9dcc4' : sel ? '#fff3df' : ui.paper;
    return (
      <g key={`d${s}${w}`}>
        <rect x={x} y={y} width={CW} height={RH} fill={fill} stroke={ui.ink2} strokeWidth="0.8" />
        <text x={x + CW / 2} y={y + 13} textAnchor="middle" fontSize="10" fontFamily="var(--mono)" fill={l.valid ? ui.ink : ui.ink2}>
          {l.valid ? h4(lineBase(l.tag, s)) : '—'}
        </text>
        {l.valid &&
          Array.from({ length: 16 }, (_, k) => (
            <rect
              key={k}
              x={x + 5 + k * 3}
              y={y + 17}
              width="2.4"
              height="5"
              fill={(isHit || isFill) && k === word ? ui.accent : ui.ink2}
              opacity={(isHit || isFill) && k === word ? 1 : 0.35}
            />
          ))}
      </g>
    );
  };

  // Gate geometry
  const cmpR = 12;
  const andW = 24;
  const andH = 20;
  const orX = L.tag.x;
  const orW = CW * 4;
  const hitBusY = L.andY + andH + 10;

  const muxTop = L.mux.y;
  const muxBot = muxTop + 24;
  const dCx = L.data.x + CW * 2;
  const wordTop = L.word.y;
  const wordBot = wordTop + 20;

  return (
    <FigureFrame
      title="A 4-way set-associative cache lookup"
      kind="interactive"
      hint="Click the tag, index or offset field of the address to change it, then press Look up. Or run a sequence: can five blocks share one set?"
      caption="The index picks one set; all four ways of that set are read and their tags compared at the same moment. A block may live in any way of its set, so four blocks with the same index fit, and a fifth evicts the least recently used one."
      description={desc}
      controls={
        <>
          <label className="fk-seg">
            <span className="fk-seg__label">Address (16-bit hex)</span>
            <span style={{ display: 'flex', gap: 6 }}>
              <input
                value={text}
                spellCheck={false}
                aria-invalid={parseHexAddress(text) === null || parseHexAddress(text) > 0xffff}
                onChange={(e) => {
                  setText(e.target.value);
                  const v = parseHexAddress(e.target.value);
                  if (v !== null && v <= 0xffff) {
                    setAddr(v);
                    setResult(null);
                  }
                }}
                onKeyDown={(e) => e.key === 'Enter' && lookUp()}
                style={{ fontFamily: 'var(--mono)', fontSize: '1rem', padding: '5px 8px', minHeight: 34, width: 100, borderRadius: 8, border: '1.5px solid #dfc59a', background: '#fffaf0' }}
              />
              <Button primary onClick={() => lookUp()}>Look up</Button>
            </span>
          </label>
          <Segmented label="Sequence" value={preset} onChange={choosePreset} options={Object.entries(PRESETS).map(([value, p]) => ({ value, label: p.label }))} />
          <div className="fk-seg">
            <span className="fk-seg__label">Step {Math.min(pos, seq.length)} / {seq.length}</span>
            <div className="fk-seg__row">
              <Button onClick={runNext} disabled={pos >= seq.length}>Next: {pos < seq.length ? h4(seq[pos]) : 'done'}</Button>
              <Button onClick={reset}>Reset</Button>
            </div>
          </div>
          <Readout label="Hits" value={hits} tone={hits ? 'good' : undefined} />
          <Readout label="Misses" value={history.length - hits} />
          <div className="fk-seg" style={{ flexBasis: '100%' }}>
            <span className="fk-seg__label">History (H hit, C compulsory, X conflict, P capacity)</span>
            <div className="fk-seg__row" aria-live="polite">
              {history.length === 0 && <span style={{ fontSize: '0.85rem', color: ui.ink2 }}>No accesses yet.</span>}
              {history.map((r, i) => (
                <span key={i} className="fk-num" style={{ fontSize: '0.8rem', padding: '2px 6px', borderRadius: 6, border: `1.5px solid ${KIND[r.kind].color}`, color: KIND[r.kind].color, background: '#fffaf0' }}>
                  {h4(r.addr)} {KIND[r.kind].letter}
                </span>
              ))}
            </div>
          </div>
        </>
      }
    >
      <div ref={wrapRef} style={{ maxWidth: narrow ? 440 : 860, margin: '0 auto', padding: '4px 0' }}>
        <svg className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} role="group" aria-label="Cache lookup schematic" style={{ userSelect: 'none', WebkitUserSelect: 'none' }}>
          <defs>
            <marker id="csa-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill={ui.ink2} />
            </marker>
          </defs>

          {/* Address bar */}
          {!narrow && (
            <>
              <text x={10} y={L.addr.y + 13} fontSize="11" fill={ui.ink2}>address</text>
              <text x={10} y={L.addr.y + 30} fontSize="15" fontWeight="800" fontFamily="var(--mono)" fill={ui.ink}>{h4(addr)}</text>
              <text x={10} y={L.addr.y + 46} fontSize="9" fill={ui.accent}>click a field: +1</text>
            </>
          )}
          {narrow && (
            <text x={10} y={14} fontSize="12" fill={ui.ink2}>
              address <tspan fontWeight="800" fontFamily="var(--mono)" fill={ui.ink}>{h4(addr)}</tspan>
            </text>
          )}
          {fieldPos.map((f) => (
            <g
              key={f.key}
              role="button"
              tabIndex={0}
              aria-label={`${f.text}. Press to increase; arrow keys change it.`}
              style={{ cursor: 'pointer' }}
              onClick={(e) => f.step(e.shiftKey ? -1 : 1)}
              onKeyDown={(e) => {
                const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, Enter: 1, ' ': 1 }[e.key];
                if (d) {
                  e.preventDefault();
                  f.step(d);
                }
              }}
            >
              <rect x={f.x} y={L.addr.y} width={f.w} height={L.addr.h} fill={FIELD[f.key].fill} stroke={FIELD[f.key].color} strokeWidth="2" rx="3" />
              <text x={f.x + f.w / 2} y={L.addr.y + 16} textAnchor="middle" fontSize="13" fontWeight="800" fill={FIELD[f.key].color}>{f.text}</text>
              <text x={f.x + f.w / 2} y={L.addr.y + 29} textAnchor="middle" fontSize="9" fill={ui.ink2}>bits {f.bits}</text>
            </g>
          ))}
          {!narrow && (
            <g role="button" tabIndex={0} aria-label="Look up this address" style={{ cursor: 'pointer' }} onClick={() => lookUp()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), lookUp())}>
              <rect x={500} y={L.addr.y} width={112} height={L.addr.h} rx="8" fill={ui.ink} />
              <text x={556} y={L.addr.y + 22} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.paper}>Look up ▸</text>
            </g>
          )}

          {/* Index wire to decoder */}
          <path d={`M${idxCx},${L.addr.y + L.addr.h} V${L.addr.y + L.addr.h + 12} H${decX + decW / 2} V${L.tag.y - 4}`} fill="none" stroke={FIELD.index.color} strokeWidth="2" markerEnd="url(#csa-arrow)" />
          <text x={decX + decW / 2 + 5} y={L.tag.y - 14} fontSize="9.5" fill={FIELD.index.color}>index</text>
          {/* Decoder */}
          <rect x={decX} y={L.tag.y} width={decW} height={arrH} fill={ui.paper} stroke={ui.ink} strokeWidth="1.4" rx="3" />
          <text x={decX + decW / 2} y={L.tag.y + arrH + 13} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>decoder</text>
          {Array.from({ length: G.sets }, (_, s) => (
            <g key={s}>
              <text x={decX + decW / 2} y={rowY(s, L.tag.y) + RH / 2 + 4} textAnchor="middle" fontSize="10" fontWeight={s === set ? 800 : 500} fill={s === set ? ui.accent : ui.ink2}>
                set {s}
              </text>
              <line x1={decX} x2={L.tag.x + CW * 4} y1={rowY(s, L.tag.y) + RH / 2} y2={rowY(s, L.tag.y) + RH / 2} stroke={s === set ? ui.accent : 'none'} strokeWidth="2" />
            </g>
          ))}
          {/* row select to the data array */}
          {!narrow ? (
            <line x1={decX + decW} x2={L.data.x} y1={rowY(set, L.tag.y) + RH / 2} y2={rowY(set, L.tag.y) + RH / 2} stroke={ui.accent} strokeWidth="2.5" markerEnd="url(#csa-arrow)" />
          ) : (
            <path d={`M${decX + decW / 2},${L.tag.y + arrH + 18} V${rowY(set, L.data.y) + RH / 2} H${L.data.x + CW * 4 + 2}`} fill="none" stroke={ui.accent} strokeWidth="2" markerEnd="url(#csa-arrow)" />
          )}

          {/* Tag array */}
          <text x={L.tag.x} y={L.tag.y - 22} fontSize="11.5" fontWeight="800" fill={ui.ink}>tag array <tspan fontWeight="500" fill={ui.ink2} fontSize="9.5">(valid, tag)</tspan></text>
          {Array.from({ length: G.ways }, (_, w) => (
            <text key={w} x={colCx(w, L.tag.x)} y={L.tag.y - 6} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>way {w}</text>
          ))}
          {Array.from({ length: G.sets }, (_, s) => Array.from({ length: G.ways }, (_, w) => tagCell(s, w)))}
          <rect x={L.tag.x} y={rowY(set, L.tag.y)} width={CW * 4} height={RH} fill="none" stroke={ui.accent} strokeWidth="2.2" pointerEvents="none" />

          {/* Data array */}
          <text x={L.data.x} y={L.data.y - 22} fontSize="11.5" fontWeight="800" fill={ui.ink}>data array <tspan fontWeight="500" fill={ui.ink2} fontSize="9.5">(64 B lines, 16 words)</tspan></text>
          {Array.from({ length: G.ways }, (_, w) => (
            <text key={w} x={colCx(w, L.data.x)} y={L.data.y - 6} textAnchor="middle" fontSize="9.5" fill={ui.ink2}>way {w}</text>
          ))}
          {Array.from({ length: G.sets }, (_, s) => Array.from({ length: G.ways }, (_, w) => dataCell(s, w)))}
          <rect x={L.data.x} y={rowY(set, L.data.y)} width={CW * 4} height={RH} fill="none" stroke={ui.accent} strokeWidth="2.2" pointerEvents="none" />

          {/* Tag bus from the address to the comparators */}
          <path d={`M${L.addr.x + 20},${L.addr.y + L.addr.h} V${L.addr.y + L.addr.h + 20} H${L.tagBusX} V${L.tagBusY} H${colCx(3, L.tag.x) - 10}`} fill="none" stroke={FIELD.tag.color} strokeWidth="3" />
          <text x={L.tagBusX + 4} y={L.tagBusY - 4} fontSize="9.5" fill={FIELD.tag.color}>tag {h2(tag)}</text>

          {/* Comparators and AND gates, one per way */}
          {preview.compares.map((c, w) => {
            const cx = colCx(w, L.tag.x);
            const on = c.hit;
            const col = on ? ui.ok : c.valid ? ui.ink2 : '#b9a48a';
            return (
              <g key={w}>
                <line x1={cx} x2={cx} y1={L.tag.y + arrH} y2={L.cmpY - cmpR} stroke={ui.ink2} strokeWidth="1.6" />
                <line x1={cx - 10} x2={cx - 8} y1={L.tagBusY} y2={L.cmpY - cmpR + 3} stroke={FIELD.tag.color} strokeWidth="1.6" />
                <circle cx={cx} cy={L.cmpY} r={cmpR} fill={on ? '#d6eadb' : c.valid && c.tagEqual ? '#fff3df' : ui.paper} stroke={col} strokeWidth="1.8" />
                <text x={cx} y={L.cmpY + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill={col}>{c.tagEqual ? '=' : '≠'}</text>
                <text x={cx + cmpR + 3} y={L.cmpY + 4} fontSize="8.5" fontFamily="var(--mono)" fill={ui.ink2}>{c.valid ? h2(c.storedTag) : 'empty'}</text>
                {/* AND with valid */}
                <line x1={cx} x2={cx} y1={L.cmpY + cmpR} y2={L.andY} stroke={col} strokeWidth="1.6" />
                <path d={`M${cx - andW / 2},${L.andY} H${cx + andW / 2} V${L.andY + andH * 0.45} A${andW / 2},${andH * 0.55} 0 0 1 ${cx - andW / 2},${L.andY + andH * 0.45} Z`} fill={on ? '#d6eadb' : ui.paper} stroke={col} strokeWidth="1.6" />
                <text x={cx} y={L.andY + 11} textAnchor="middle" fontSize="7.5" fontWeight="800" fill={col}>AND</text>
                <text x={cx - andW / 2 - 3} y={L.andY + 8} textAnchor="end" fontSize="8" fill={c.valid ? ui.ok : ui.ink2}>V={c.valid ? 1 : 0}</text>
                <line x1={cx} x2={cx} y1={L.andY + andH} y2={L.orY} stroke={on ? ui.ok : ui.ink2} strokeWidth={on ? 2.6 : 1.4} />
                <text x={cx + 3} y={L.orY - 4} fontSize="8.5" fill={on ? ui.ok : ui.ink2} fontWeight={on ? 800 : 500}>hit{w}</text>
              </g>
            );
          })}
          {/* OR of the hit signals */}
          <rect x={orX} y={L.orY} width={orW} height={20} rx="10" fill={preview.hit ? '#d6eadb' : '#fbe7e2'} stroke={preview.hit ? ui.ok : ui.bad} strokeWidth="1.8" />
          <text x={orX + orW / 2} y={L.orY + 14} textAnchor="middle" fontSize="10" fontWeight="800" fill={preview.hit ? ui.ok : ui.bad}>OR: did any way hit?</text>
          <text x={orX} y={L.resY} fontSize={narrow ? 15 : 17} fontWeight="800" fill={preview.hit ? ui.ok : ui.bad}>
            {preview.hit ? `HIT (way ${preview.hitWay})` : 'MISS'}
            {!committed && <tspan fontSize="10" fontWeight="600" fill={ui.ink2}>{' '}preview: press Look up</tspan>}
          </text>

          {/* Miss path to the next level */}
          <rect x={L.next.x} y={L.next.y} width={L.next.w} height={L.next.h} rx="6" fill={preview.hit ? ui.paper : '#fbe7e2'} stroke={preview.hit ? '#b9a48a' : ui.bad} strokeWidth="1.6" strokeDasharray={preview.hit ? '4 3' : undefined} />
          <text x={L.next.x + L.next.w / 2} y={L.next.y + 13} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={preview.hit ? ui.ink2 : ui.bad}>next level (L2)</text>
          <text x={L.next.x + L.next.w / 2} y={L.next.y + 26} textAnchor="middle" fontSize="9" fill={ui.ink2}>miss: fetch line, fill way {victim >= 0 ? victim : '–'}</text>
          {!preview.hit && (
            <>
              <path d={narrow ? `M${orX + orW},${L.orY + 10} H${L.next.x + 20} V${L.next.y}` : `M${orX + orW},${L.orY + 10} H${orX + orW + 40} V${L.next.y + 16} H${L.next.x}`} fill="none" stroke={ui.bad} strokeWidth="1.8" markerEnd="url(#csa-arrow)" />
              <path
                d={narrow ? `M${L.next.x + L.next.w - 20},${L.next.y + L.next.h} V${L.data.y - 28}` : `M${L.next.x + L.next.w},${L.next.y + 16} H${L.data.x + CW * 4 + 12} V${rowY(set, L.data.y) + RH / 2} H${L.data.x + CW * 4 + 2}`}
                fill="none"
                stroke={ui.bad}
                strokeWidth="1.6"
                strokeDasharray="5 3"
                markerEnd="url(#csa-arrow)"
              />
              {narrow ? (
                <text x={L.next.x + L.next.w - 24} y={L.data.y - 38} textAnchor="end" fontSize="9" fill={ui.bad}>refill</text>
              ) : (
                <text x={L.data.x + CW * 4 + 9} y={200} textAnchor="middle" fontSize="9" fill={ui.bad} transform={`rotate(90 ${L.data.x + CW * 4 + 9} 200)`} dy="-3">refill</text>
              )}
            </>
          )}

          {/* Way multiplexer (driven by the hit signals through an encoder) and word multiplexer (offset) */}
          {Array.from({ length: G.ways }, (_, w) => (
            <line key={w} x1={colCx(w, L.data.x)} x2={colCx(w, L.data.x)} y1={L.data.y + arrH} y2={muxTop} stroke={preview.hitWay === w ? ui.ok : ui.ink2} strokeWidth={preview.hitWay === w ? 2.6 : 1.2} />
          ))}
          <path d={`M${L.data.x},${muxTop} H${L.data.x + CW * 4} L${dCx + 40},${muxBot} H${dCx - 40} Z`} fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
          <text x={dCx} y={muxTop + 15} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={ui.ink}>4-to-1 way select</text>
          {/* encoder */}
          <rect x={L.data.x - (narrow ? 34 : 50)} y={muxTop} width={narrow ? 30 : 40} height={22} rx="3" fill={ui.paper} stroke={ui.ink} strokeWidth="1.3" />
          <text x={L.data.x - (narrow ? 19 : 30)} y={muxTop + 15} textAnchor="middle" fontSize="9" fill={ui.ink}>enc</text>
          <line x1={L.data.x - (narrow ? 4 : 10)} x2={L.data.x + 6} y1={muxTop + 11} y2={muxTop + 11} stroke={ui.ok} strokeWidth="1.6" markerEnd="url(#csa-arrow)" />
          {!narrow ? (
            <path d={`M${colCx(3, L.tag.x) + 12},${hitBusY} H${L.data.x - 30} V${muxTop + 22}`} fill="none" stroke={ui.ok} strokeWidth="2" markerEnd="url(#csa-arrow)" />
          ) : (
            <text x={L.data.x - 19} y={muxTop - 4} textAnchor="middle" fontSize="8.5" fill={ui.ok}>hit0–3</text>
          )}
          {!narrow && (
            <>
              {preview.compares.map((_, w) => (
                <line key={w} x1={colCx(w, L.tag.x)} x2={colCx(w, L.tag.x) + 6} y1={hitBusY - 2} y2={hitBusY} stroke={ui.ok} strokeWidth="1" />
              ))}
              <line x1={colCx(0, L.tag.x)} x2={colCx(3, L.tag.x) + 12} y1={hitBusY} y2={hitBusY} stroke={ui.ok} strokeWidth="2" />
              <text x={L.data.x - 34} y={hitBusY - 4} textAnchor="end" fontSize="8.5" fill={ui.ok}>hit0–3</text>
            </>
          )}
          <line x1={dCx} x2={dCx} y1={muxBot} y2={wordTop} stroke={preview.hit ? ui.ok : ui.ink2} strokeWidth={preview.hit ? 2.6 : 1.4} />
          <path d={`M${dCx - 44},${wordTop} H${dCx + 44} L${dCx + 26},${wordBot} H${dCx - 26} Z`} fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
          <text x={dCx} y={wordTop + 13} textAnchor="middle" fontSize="9" fontWeight="700" fill={ui.ink}>word select</text>
          <line x1={dCx + 80} x2={dCx + 42} y1={wordTop + 10} y2={wordTop + 10} stroke={FIELD.offset.color} strokeWidth="1.8" markerEnd="url(#csa-arrow)" />
          <text x={dCx + 82} y={wordTop + 6} fontSize="9" fill={FIELD.offset.color}>offset</text>
          <text x={dCx + 82} y={wordTop + 17} fontSize="9" fill={FIELD.offset.color}>→ word {word}</text>
          <line x1={dCx} x2={dCx} y1={wordBot} y2={wordBot + 14} stroke={preview.hit ? ui.ok : ui.ink2} strokeWidth="1.6" markerEnd="url(#csa-arrow)" />
          <text x={dCx} y={wordBot + 28} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={preview.hit ? ui.ok : ui.ink2}>
            {preview.hit ? `data out: bytes ${word * 4}–${word * 4 + 3} of ${h4(lineBase(tag, set))}` : 'data out: wait for refill'}
          </text>
        </svg>
        <p aria-live="polite" style={{ margin: '2px 12px 8px', fontSize: '0.92rem', fontWeight: 700, color: preview.hit ? ui.ok : ui.bad }}>
          {resultText}
        </p>
      </div>
    </FigureFrame>
  );
}
