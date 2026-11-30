import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { FIELD, useWidth, pressKeys } from './cacheUi.js';
import { geometry, splitAddress, fieldOfBit, bitOf, flipBit, parseHexAddress, hex } from './cacheModel.js';

// The learner sets a cache's size, line size and ways with the arrows on the drawing, and clicks bits
// of a 32-bit address. The address bar re-splits into tag, index and offset, the formulas fill in, and a
// marker shows which set the address lands in.

const SIZES = [1, 2, 4, 8, 16, 32, 64].map((k) => k * 1024);
const LINES = [16, 32, 64, 128];
const WAYS = [1, 2, 4, 8, 16, Infinity];
const BITS = Array.from({ length: 32 }, (_, k) => 31 - k);

const kib = (b) => (b >= 1024 ? `${b / 1024} KiB` : `${b} B`);
const waysText = (g, w) => (g.fullyAssociative ? (w === Infinity ? 'fully assoc.' : `${g.ways} (full)`) : g.ways === 1 ? '1 (direct)' : `${g.ways}`);

function Spinner({ x, y, w, label, value, onStep, fs, r = 13 }) {
  const btn = (dx, d, sym) => (
    <g transform={`translate(${dx} 0)`} onClick={() => onStep(d)} style={{ cursor: 'pointer' }} aria-hidden="true">
      <circle r={r} fill="#fffaf0" stroke={ui.accent} strokeWidth="1.6" />
      <text y="5" textAnchor="middle" fontSize="16" fontWeight="800" fill={ui.accent}>{sym}</text>
    </g>
  );
  return (
    <g transform={`translate(${x} ${y})`}>
      <text y={-22} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink2}>{label}</text>
      <g
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuetext={value}
        className="fk-drag"
        onKeyDown={(e) => {
          const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
          if (d) {
            e.preventDefault();
            onStep(d);
          }
        }}
      >
        <rect x={-w / 2} y={-15} width={w} height={30} rx="15" fill={ui.paper} stroke={ui.ink} strokeWidth="1.4" />
        <text y={5} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ui.ink}>{value}</text>
        <rect x={-w / 2 - 3} y={-18} width={w + 6} height={36} rx="18" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
      </g>
      {btn(-w / 2 - r - 4, -1, '‹')}
      {btn(w / 2 + r + 4, 1, '›')}
    </g>
  );
}

export default function AddressSplit() {
  const [si, setSi] = useState(5); // 32 KiB
  const [li, setLi] = useState(2); // 64 B
  const [wi, setWi] = useState(3); // 8-way
  const [addr, setAddr] = useState(0x12345678);
  const [text, setText] = useState('0x12345678');
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;

  const g = geometry({ capacity: SIZES[si], line: LINES[li], ways: WAYS[wi] });
  const s = splitAddress(addr, g);
  const setAddress = (v) => {
    setAddr(v >>> 0);
    setText(hex(v >>> 0, 8));
  };
  const step = (set, list, i) => (d) => set(Math.max(0, Math.min(list.length - 1, i + d)));

  const W = narrow ? 360 : 760;
  const fs = narrow ? 11.5 : 13;
  const pad = narrow ? 8 : 20;
  const cw = (W - 2 * pad) / 32;
  const bx = (bit) => pad + (31 - bit) * cw;
  const ySpin = 44;
  const yForm = narrow ? 92 : 88;
  const yHex = yForm + (narrow ? 44 : 40);
  const yBar = yHex + 10;
  const hBar = narrow ? 26 : 34;
  const yLab = yBar + hBar + 8;
  const ySets = yLab + (narrow ? 112 : 112);
  const H = ySets + 52;

  const spans = [
    ['tag', 31, g.offsetBits + g.indexBits, g.tagBits, hex(s.tag)],
    ['index', g.offsetBits + g.indexBits - 1, g.offsetBits, g.indexBits, `set ${s.index}`],
    ['offset', g.offsetBits - 1, 0, g.offsetBits, `byte ${s.offset}`],
  ];
  const spinX = narrow ? [62, 180, 298] : [150, 380, 610];
  const spinW = narrow ? 54 : 104;
  const fsBit = Math.min(14, cw * 0.8);

  const formula = `sets = ${kib(g.capacity)} ÷ (${g.line} B × ${g.ways}) = ${g.sets}`;
  const desc = `A ${kib(g.capacity)} cache with ${g.line}-byte lines and ${g.fullyAssociative ? 'full associativity' : `${g.ways} ways`} has ${g.sets} sets. Offset bits = log2(${g.line}) = ${g.offsetBits}, index bits = log2(${g.sets}) = ${g.indexBits}, tag bits = 32 − ${g.offsetBits} − ${g.indexBits} = ${g.tagBits}. Address ${hex(addr, 8)} splits into tag ${hex(s.tag)}, index ${s.index} and offset ${s.offset}, so it goes to set ${s.index}.`;

  return (
    <FigureFrame
      title="Split an address into tag, index and offset"
      hint="Press the arrows to change the cache, and click any bit of the address to flip it."
      caption="The offset picks a byte inside the line, the index picks the set, and the tag, the rest, is stored to say which block is there. Double the ways and the sets halve: one bit moves from the index to the tag."
      description={desc}
      controls={
        <>
          <label className="fk-seg">
            <span className="fk-seg__label">Address (hex)</span>
            <input
              className="fk-num"
              value={text}
              spellCheck={false}
              aria-invalid={parseHexAddress(text) === null}
              onChange={(e) => {
                setText(e.target.value);
                const v = parseHexAddress(e.target.value);
                if (v !== null) setAddr(v);
              }}
              style={{ fontFamily: 'var(--mono)', fontSize: '1rem', padding: '5px 8px', minHeight: 34, width: 140, borderRadius: 8, border: `1.5px solid ${parseHexAddress(text) === null ? ui.bad : '#dfc59a'}`, background: '#fffaf0' }}
            />
          </label>
          <div className="fk-seg">
            <span className="fk-seg__label">Move the address</span>
            <div className="fk-seg__row">
              <Button onClick={() => setAddress(addr + g.line)}>+ one line</Button>
              <Button onClick={() => setAddress(addr + g.line * g.sets)}>+ {kib(g.line * g.sets)}: same set</Button>
              <Button onClick={() => { setSi(5); setLi(2); setWi(3); setAddress(0x12345678); }}>Reset</Button>
            </div>
          </div>
        </>
      }
    >
      <div ref={wrapRef} style={{ maxWidth: narrow ? 460 : 860, margin: '0 auto' }}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Cache settings and the address split" style={{ userSelect: 'none' }}>
          <Spinner x={spinX[0]} y={ySpin} w={spinW} fs={fs} label="cache size" value={kib(g.capacity)} onStep={step(setSi, SIZES, si)} r={narrow ? 12 : 13} />
          <Spinner x={spinX[1]} y={ySpin} w={spinW} fs={fs} label="line size" value={`${g.line} B`} onStep={step(setLi, LINES, li)} r={narrow ? 12 : 13} />
          <Spinner x={spinX[2]} y={ySpin} w={spinW} fs={fs} label="ways" value={narrow ? (g.fullyAssociative ? "all" : `${g.ways}`) : waysText(g, WAYS[wi])} onStep={step(setWi, WAYS, wi)} r={narrow ? 12 : 13} />
          <text x={W / 2} y={yForm} textAnchor="middle" fontSize={fs + 1} fontWeight="700" fill={ui.ink}>{formula}</text>
          {g.fullyAssociative && (
            <text x={W / 2} y={yForm + 17} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>one set: a block may go in any line (fully associative)</text>
          )}

          {/* hex digits over each group of four bits */}
          {Array.from({ length: 8 }, (_, n) => (
            <text key={n} x={pad + (n * 4 + 2) * cw} y={yHex - 4} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink} fontFamily="var(--mono)">
              {(Math.floor(addr / 16 ** (7 - n)) & 15).toString(16).toUpperCase()}
            </text>
          ))}
          {BITS.map((bit) => {
            const f = FIELD[fieldOfBit(bit, g)];
            const b = bitOf(addr, bit);
            return (
              <g key={bit} role="button" tabIndex={0} aria-label={`Bit ${bit} (${f.name}) is ${b}. Press to flip.`} style={{ cursor: 'pointer' }} onClick={() => setAddress(flipBit(addr, bit))} onKeyDown={pressKeys(() => setAddress(flipBit(addr, bit)))}>
                <rect x={bx(bit) + 0.5} y={yBar} width={cw - 1} height={hBar} rx="2" fill={f.fill} />
                <text x={bx(bit) + cw / 2} y={yBar + hBar / 2 + fsBit * 0.36} textAnchor="middle" fontSize={fsBit} fontWeight={b ? 800 : 400} fill={b ? ui.ink : ui.ink2} fontFamily="var(--mono)">{b}</text>
              </g>
            );
          })}
          {Array.from({ length: 7 }, (_, n) => (
            <line key={n} x1={pad + (n + 1) * 4 * cw} x2={pad + (n + 1) * 4 * cw} y1={yBar - 3} y2={yBar + hBar + 3} stroke={ui.ink2} strokeOpacity="0.35" strokeDasharray="2 2" />
          ))}
          {spans.map(([key, hi, lo, n, val], k) => {
            if (n <= 0) return null;
            const xa = bx(hi);
            const xb = bx(lo) + cw;
            const xm = (xa + xb) / 2;
            // Fixed label columns, joined to their fields by leader lines, so short fields never collide.
            const lx = [W * 0.2, W * 0.53, W * 0.84][k];
            const ly = yLab + 34;
            return (
              <g key={key}>
                <rect x={xa} y={yBar} width={xb - xa} height={hBar} rx="3" fill="none" stroke={FIELD[key].color} strokeWidth="2.5" />
                <path d={`M${xa + 2},${yLab} v5 H${xb - 2} v-5 M${xm},${yLab + 5} L${lx},${ly - 16}`} fill="none" stroke={FIELD[key].color} strokeWidth="1.4" />
                <text x={lx} y={ly} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={FIELD[key].color}>{key} {n} bit{n === 1 ? '' : 's'}</text>
                <text x={lx} y={ly + 17} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink} fontFamily="var(--mono)">{val}</text>
                <text x={lx} y={ly + 33} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>
                  {key === 'offset' ? `log₂ ${g.line}` : key === 'index' ? `log₂ ${g.sets}` : `32 − ${g.offsetBits + g.indexBits}`}
                </text>
              </g>
            );
          })}
          {g.indexBits === 0 && (
            <text x={W * 0.53} y={yLab + 34} textAnchor="middle" fontSize={fs} fontWeight="700" fill={FIELD.index.color}>no index</text>
          )}

          {/* where it lands */}
          <text x={pad} y={ySets - 10} fontSize={fs} fontWeight="700" fill={ui.ink}>
            Lands in set {s.index} of {g.sets}
            <tspan fill={ui.ink2} fontWeight="400">{g.sets > 1 ? `, in any of its ${g.ways} way${g.ways > 1 ? 's' : ''}` : ''}</tspan>
          </text>
          {(() => {
            const bw = W - 2 * pad;
            const n = Math.min(g.sets, 64);
            const cell = bw / n;
            const at = g.sets <= 64 ? s.index : Math.floor((s.index / g.sets) * 64);
            return (
              <g>
                {Array.from({ length: n }, (_, k) => (
                  <rect key={k} x={pad + k * cell + 0.5} y={ySets} width={Math.max(1, cell - 1)} height={22} fill={k === at ? ui.accent : ui.paper} stroke={ui.ink2} strokeWidth="0.6" />
                ))}
                {g.sets > 64 && <text x={pad + bw} y={ySets + 38} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>each box is {g.sets / 64} sets</text>}
              </g>
            );
          })()}
        </svg>
      </div>
    </FigureFrame>
  );
}
