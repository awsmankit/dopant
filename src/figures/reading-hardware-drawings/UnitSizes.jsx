import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useNarrow } from './useNarrow.js';
import { DATA_PREFIXES, fmtCount, PREFIXES, sizeLabel, toBytes } from './drawingsModel.js';

// Two sizes written in the usual shorthand, 24 MiB and 25 MB (the chapter's check question). Each
// letter of the unit is clickable: the prefix, the binary "i", and B for byte or b for bit. The bars
// compare the two in bytes on one linear scale.

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c]).join('');

// Two layouts: side by side when wide, stacked on a phone so the letters stay big enough to tap.
function layout(narrow) {
  const W = narrow ? 380 : 640;
  const rungW = narrow ? 41 : 62;
  const rungGap = narrow ? 4 : 8;
  const groupGap = narrow ? 12 : 22;
  const ladderX = (W - (8 * rungW + 7 * rungGap + groupGap)) / 2;
  const cardW = narrow ? 300 : 272;
  const cards = narrow
    ? [{ key: 'a', x: (W - cardW) / 2, y: 104 }, { key: 'b', x: (W - cardW) / 2, y: 200 }]
    : [{ key: 'a', x: 32, y: 112 }, { key: 'b', x: 336, y: 112 }];
  const barTop = narrow ? 318 : 232;
  return {
    W,
    H: barTop + 112,
    rungW,
    rungFs: narrow ? 17 : 20,
    expFs: narrow ? 11 : 13,
    rungX: (i) => ladderX + i * (rungW + rungGap) + (i >= 4 ? groupGap : 0),
    cardW,
    cards,
    barTop,
    barX: narrow ? 14 : 60,
    barW: narrow ? W - 28 : 640 - 90,
  };
}
const CARD_H = 84;

const DEFAULT_NOTE = 'Mi is binary, 2²⁰ = 1,048,576. M is decimal, 10⁶ = 1,000,000. Click any letter of either size.';

function onKey(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

function Btn({ label, onClick, children }) {
  return (
    <g role="button" tabIndex={0} aria-label={label} onClick={onClick} onKeyDown={onKey(onClick)} style={{ cursor: 'pointer' }}>
      {children}
    </g>
  );
}

export default function UnitSizes() {
  const [boxRef, narrow] = useNarrow();
  const L = layout(narrow);
  const { W, H } = L;
  const [sizes, setSizes] = useState({
    a: { n: 24, prefix: 'M', binary: true, unit: 'B' },
    b: { n: 25, prefix: 'M', binary: false, unit: 'B' },
  });
  const [cur, setCur] = useState('a');
  const [note, setNote] = useState(DEFAULT_NOTE);

  const set = (k, patch, msg) => {
    setCur(k);
    setSizes((s) => ({ ...s, [k]: { ...s[k], ...patch } }));
    if (msg) setNote(msg);
  };

  const bytes = { a: toBytes(sizes.a), b: toBytes(sizes.b) };
  const max = Math.max(bytes.a, bytes.b);
  const r = bytes.a / bytes.b;
  const compare =
    r === 1
      ? 'A equals B'
      : r > 1
        ? r < 2 ? `A is ${((r - 1) * 100).toFixed(1)} % larger` : `A is ${fmtCount(Math.round(r * 10) / 10)}× B`
        : 1 / r < 2 ? `B is ${((1 / r - 1) * 100).toFixed(1)} % larger` : `B is ${fmtCount(Math.round((1 / r) * 10) / 10)}× A`;

  const rungClick = (p) => {
    if (DATA_PREFIXES.includes(p.sym)) {
      set(cur, { prefix: p.sym }, `${p.sym} is ${p.name}, 10${sup(p.exp)} (with an i, 2${sup(10 * (DATA_PREFIXES.indexOf(p.sym) + 1))}).`);
    } else {
      setNote(
        p.sym === 'm'
          ? 'm is milli, 10⁻³: 1 mV is a thousandth of a volt. M is mega, 10⁶: 1 MV is a million volts. Small and capital letters matter.'
          : `${p.sym} is ${p.name}, 10${sup(p.exp)}: for small quantities such as volts, amps, farads and seconds, never for bytes.`,
      );
    }
  };

  return (
    <FigureFrame
      title="One letter, a factor of a thousand"
      kind="interactive"
      hint="Click the letters of either size (M, i, B) or a rung of the prefix ladder, and watch the bars."
      caption="Every letter in a unit changes the number: M against m is a factor of a billion, b against B a factor of eight, and Mi against M about 5 %. Read each letter before you compare two figures."
      description={`Prefix ladder: ${PREFIXES.map((p) => `${p.sym} = 10^${p.exp}`).join(', ')}. A is ${sizeLabel(sizes.a)} = ${fmtCount(bytes.a)} bytes. B is ${sizeLabel(sizes.b)} = ${fmtCount(bytes.b)} bytes. ${compare}.`}
      controls={
        <>
          <Readout label={`A, ${sizeLabel(sizes.a)}`} value={`${fmtCount(bytes.a)} bytes`} />
          <Readout label={`B, ${sizeLabel(sizes.b)}`} value={`${fmtCount(bytes.b)} bytes`} />
          <Readout label="Compare" value={compare} />
        </>
      }
    >
      <div ref={boxRef}>
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Prefix ladder, two sizes with clickable letters, and bars comparing them in bytes">
        {/* prefix ladder */}
        <text x={L.rungX(0)} y={18} fontSize="12" fill={ui.ink2}>smaller than one</text>
        <text x={L.rungX(7) + L.rungW} y={18} textAnchor="end" fontSize="12" fill={ui.ink2}>bigger than one</text>
        {PREFIXES.map((p, i) => {
          const active = sizes[cur].prefix === p.sym;
          const data = DATA_PREFIXES.includes(p.sym);
          return (
            <Btn key={p.sym} label={`${p.name}, ${p.sym}, ten to the ${p.exp}`} onClick={() => rungClick(p)}>
              <rect x={L.rungX(i)} y={26} width={L.rungW} height={56} rx="7" fill={active ? ui.accent : data ? '#fff6e6' : ui.paper} stroke={active ? ui.accent : ui.ink2} strokeWidth="1.5" />
              <text x={L.rungX(i) + L.rungW / 2} y={52} textAnchor="middle" fontSize={L.rungFs} fontWeight="800" fill={active ? '#fff' : ui.ink}>{p.sym}</text>
              <text x={L.rungX(i) + L.rungW / 2} y={72} textAnchor="middle" fontSize={L.expFs} fill={active ? '#fff' : ui.ink2}>{`10${sup(p.exp)}`}</text>
            </Btn>
          );
        })}

        {/* the two sizes */}
        {L.cards.map(({ key, x, y }) => {
          const s = sizes[key];
          const on = cur === key;
          const tx = x + 92;
          return (
            <g key={key}>
              <Btn label={`Size ${key.toUpperCase()}, ${sizeLabel(s)}. Select it.`} onClick={() => setCur(key)}>
                <rect x={x} y={y} width={L.cardW} height={CARD_H} rx="10" fill={on ? '#fff1dc' : ui.paper} stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 2.5 : 1.3} />
                <text x={x + 14} y={y + 26} fontSize="14" fontWeight="800" fill={on ? ui.accent : ui.ink2}>{key.toUpperCase()}</text>
                <text x={tx - 12} y={y + 50} textAnchor="end" fontSize="28" fontWeight="800" fill={ui.ink}>{s.n}</text>
              </Btn>
              <Btn label={`Prefix ${s.prefix}. Click for the next prefix.`} onClick={() => set(key, { prefix: DATA_PREFIXES[(DATA_PREFIXES.indexOf(s.prefix) + 1) % 4] })}>
                <rect x={tx} y={y + 14} width="46" height="46" rx="7" fill="#fff" stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
                <text x={tx + 23} y={y + 47} textAnchor="middle" fontSize="26" fontWeight="800" fill={ui.ink}>{s.prefix}</text>
                <text x={tx + 23} y={y + 76} textAnchor="middle" fontSize="11" fill={ui.ink2}>prefix</text>
              </Btn>
              <Btn
                label={s.binary ? 'Binary i, on. Click to remove it.' : 'Binary i, off. Click to add it.'}
                onClick={() => set(key, { binary: !s.binary }, s.binary ? 'Without the i the prefix is decimal: 1 MB = 10⁶ bytes.' : 'With the i the prefix is binary: 1 MiB = 2²⁰ = 1,048,576 bytes.')}
              >
                <rect x={tx + 54} y={y + 14} width="46" height="46" rx="7" fill="#fff" stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
                <text x={tx + 77} y={y + 47} textAnchor="middle" fontSize="26" fontWeight="800" fill={ui.ink} opacity={s.binary ? 1 : 0.22}>i</text>
                <text x={tx + 77} y={y + 76} textAnchor="middle" fontSize="11" fill={ui.ink2}>binary</text>
              </Btn>
              <Btn
                label={`Unit ${s.unit === 'B' ? 'B, bytes' : 'b, bits'}. Click to switch.`}
                onClick={() => set(key, { unit: s.unit === 'B' ? 'b' : 'B' }, s.unit === 'B' ? 'Lower-case b is a bit, and 8 bits make a byte: 8 Mb is 1 MB.' : 'Upper-case B is a byte, 8 bits.')}
              >
                <rect x={tx + 108} y={y + 14} width="46" height="46" rx="7" fill="#fff" stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
                <text x={tx + 131} y={y + 47} textAnchor="middle" fontSize="26" fontWeight="800" fill={ui.ink}>{s.unit}</text>
                <text x={tx + 131} y={y + 76} textAnchor="middle" fontSize="11" fill={ui.ink2}>{s.unit === 'B' ? 'byte' : 'bit'}</text>
              </Btn>
            </g>
          );
        })}

        {/* bars, in bytes, one linear scale */}
        {['a', 'b'].map((k, i) => {
          const y = L.barTop + i * 52;
          const w = Math.max(1.5, (bytes[k] / max) * L.barW);
          return (
            <g key={k}>
              <text x={L.barX} y={y} fontSize="13.5" fill={ui.ink}>
                <tspan fontWeight="800">{k.toUpperCase()}</tspan>
                {` = ${sizeLabel(sizes[k])} = ${fmtCount(bytes[k])} bytes`}
              </text>
              <rect x={L.barX} y={y + 7} width={L.barW} height="22" rx="4" fill={ui.grid} opacity="0.5" />
              <rect x={L.barX} y={y + 7} width={w} height="22" rx="4" fill={k === 'a' ? ui.accent : ui.blue} style={{ transition: 'width 300ms' }} />
            </g>
          );
        })}
      </svg>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p>{note}</p>
      </div>
    </FigureFrame>
  );
}
