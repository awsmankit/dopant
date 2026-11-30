import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui, signal } from '../kit/theme.js';
import { FAMILIES, familyById, system, fmt, fmtBW, trim } from './memorySystemsModel.js';
import { useNarrow, pressKeys } from './useNarrow.js';

// Four ways to wire DRAM to a processor, drawn from above. The learner picks a family on the drawing
// and clicks memory sites to fit or remove devices; the wire count and bandwidth add up live, so HBM's
// thousands of slow wires and GDDR6X's few fast ones can be compared directly.

const full = (f) => Array.from({ length: f.sites }, () => true);
const wireWidth = (pins) => 1 + Math.log2(pins / 16) * 1.1; // drawn thickness grows with the wire count

function sites(f, g) {
  const { cx, cy, p, top, bot, left, right } = g;
  const out = [];
  if (f.id === 'ddr5') {
    const h = (bot - top) * 0.72;
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1;
      const j = i % 4;
      const xx = side < 0 ? left + 14 + j * 17 : right - 14 - j * 17;
      out.push({ x: xx - 5, y: cy - h / 2, w: 10, h, cx: xx, cy: cy + (j - 1.5) * h * 0.18 });
    }
  } else if (f.id === 'lpddr5x') {
    const s = 24;
    for (let i = 0; i < 8; i++) {
      const row = i < 4 ? -1 : 1;
      const j = i % 4;
      const xx = cx + (j - 1.5) * (s + 6);
      const yy = row < 0 ? cy - p / 2 - 14 - s / 2 : cy + p / 2 + 14 + s / 2;
      out.push({ x: xx - s / 2, y: yy - s / 2, w: s, h: s, cx: xx, cy: yy });
    }
  } else if (f.id === 'gddr6x') {
    const s = 26;
    const gap = 34;
    for (let j = 0; j < 4; j++) {
      const xx = cx + (j - 1.5) * (s + 10);
      out.push({ x: xx - s / 2, y: cy - p / 2 - gap - s, w: s, h: s, cx: xx, cy: cy - p / 2 - gap - s / 2 });
    }
    for (let j = 0; j < 4; j++) {
      const xx = cx + (j - 1.5) * (s + 10);
      out.push({ x: xx - s / 2, y: cy + p / 2 + gap, w: s, h: s, cx: xx, cy: cy + p / 2 + gap + s / 2 });
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        const xx = cx + side * (p / 2 + gap + s / 2);
        const yy = cy + (j - 0.5) * (s + 12);
        out.push({ x: xx - s / 2, y: yy - s / 2, w: s, h: s, cx: xx, cy: yy });
      }
    }
  } else {
    const w = g.stackW;
    const h = (p - 8) / 3;
    for (let i = 0; i < 5; i++) {
      const side = i < 3 ? -1 : 1;
      const j = i < 3 ? i : i - 3 + 0.5;
      const xx = cx + side * (p / 2 + 6 + w / 2);
      const yy = cy - p / 2 + h / 2 + j * (h + 4);
      out.push({ x: xx - w / 2, y: yy - h / 2, w, h, cx: xx, cy: yy });
    }
  }
  return out;
}

export default function DramFamilies() {
  const [fid, setFid] = useState('gddr6x');
  const [fitted, setFitted] = useState(() => Object.fromEntries(FAMILIES.map((f) => [f.id, full(f)])));
  const narrow = useNarrow();
  const f = familyById(fid);
  const on = fitted[fid];
  const n = on.filter(Boolean).length;
  const s = system(f, n);

  const W = narrow ? 420 : 720;
  const fs = narrow ? 15 : 12.5;
  const tabH = narrow ? 62 : 46;
  const tabW = (W - 16) / (narrow ? 2 : 4);
  const tabsH = narrow ? 2 * tabH + 6 : tabH;
  const top = tabsH + 22;
  const bh = narrow ? 290 : 280;
  const bot = top + bh;
  const left = 10;
  const right = W - 10;
  const cx = W / 2;
  const cy = top + bh / 2;
  const inPackage = f.where === 'package';
  const p = inPackage ? (narrow ? 132 : 150) : narrow ? 78 : 92;
  const stackW = inPackage ? (narrow ? 46 : 52) : 30;
  const geom = { cx, cy, p, top, bot, left, right, stackW };
  const S = sites(f, geom);
  const H = bot + (narrow ? 74 : 60);
  const pkg = p + 2 * (6 + stackW) + 24;

  const toggle = (i) => setFitted((m) => ({ ...m, [fid]: m[fid].map((v, k) => (k === i ? !v : v)) }));
  const setAll = (v) => setFitted((m) => ({ ...m, [fid]: m[fid].map(() => v) }));

  const formula = `${n} × ${fmt(f.pins)} wires × ${trim(f.gbps)} Gb/s ÷ 8 = ${fmtBW(s.totalGBs)}`;

  return (
    <FigureFrame
      title="Four ways to wire DRAM to a processor"
      kind="interactive"
      hint="Pick a memory family at the top, then click memory sites to fit or remove them and watch the wires and bandwidth add up."
      caption="Every family obeys the same rule: bandwidth = data wires × rate per wire ÷ 8. On a circuit board wires are costly, so DDR5, LPDDR5X and GDDR6X use few wires and push each one fast. HBM sits inside the package, where wires are short and cheap, so it uses thousands of slow ones and still wins."
      illustrative="positions and site counts are a sketch, not any one product's layout. Rates are each family's top quoted grade (Micron pages, 2026), except HBM2 at the A100's 2.43 Gb/s; DDR5 sites are channels with one DIMM each."
      description={`${f.name}: ${n} of ${f.sites} ${f.unit}s fitted, each with ${fmt(f.pins)} data wires at ${trim(f.gbps)} Gb/s, ${fmtBW(s.perDeviceGBs)} each. Total ${fmt(s.pins)} data wires and ${fmtBW(s.totalGBs)}. ${f.note}`}
      controls={
        <>
          <Readout label={`${f.unit[0].toUpperCase()}${f.unit.slice(1)}s fitted`} value={`${n} of ${f.sites}`} />
          <Readout label="Data wires" value={fmt(s.pins)} />
          <Readout label="Rate per wire" value={`${trim(f.gbps)} Gb/s`} />
          <Readout label="Bandwidth" value={fmtBW(s.totalGBs)} tone="good" />
          <div className="fk-seg__row">
            <Button onClick={() => setAll(true)}>Fit all</Button>
            <Button onClick={() => setAll(false)}>Remove all</Button>
          </div>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Top view of a processor with ${f.name} memory`} style={{ userSelect: 'none' }}>
        {/* family tabs */}
        <g role="radiogroup" aria-label="Memory family">
          {FAMILIES.map((ff, k) => {
            const col = narrow ? k % 2 : k;
            const row = narrow ? Math.floor(k / 2) : 0;
            const tx = 8 + col * tabW;
            const ty = 6 + row * (tabH + 6);
            const sel = ff.id === fid;
            return (
              <g
                key={ff.id}
                role="radio"
                aria-checked={sel}
                tabIndex={0}
                aria-label={`${ff.name}, ${ff.gbps.toFixed(2)} gigabits per second per wire`}
                className="fk-drag"
                style={{ cursor: 'pointer' }}
                onClick={() => setFid(ff.id)}
                onKeyDown={pressKeys(() => setFid(ff.id))}
              >
                <rect x={tx + 3} y={ty} width={tabW - 6} height={tabH} rx="10" fill={sel ? ui.accent : '#fffaf0'} stroke={sel ? ui.accent : '#dfc59a'} strokeWidth="1.6" />
                <rect x={tx} y={ty - 3} width={tabW} height={tabH + 6} rx="12" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
                <text x={tx + tabW / 2} y={ty + tabH / 2 - 3} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={sel ? '#fff' : ui.ink}>{ff.name}</text>
                <text x={tx + tabW / 2} y={ty + tabH / 2 + 13} textAnchor="middle" fontSize={fs - 1.5} fill={sel ? '#fff' : ui.ink2}>
                  {fmt(ff.pins)} wires × {trim(ff.gbps)} Gb/s
                </text>
              </g>
            );
          })}
        </g>

        {/* the board */}
        <rect x={left} y={top} width={right - left} height={bh} rx="10" fill="#e3ecd9" stroke="#9db38a" strokeWidth="1.5" />
        <text x={left + 10} y={top + 18} fontSize={fs - 1} fontWeight="700" fill="#4c6a3c">circuit board</text>
        {inPackage && (
          <g>
            <rect x={cx - pkg / 2} y={cy - p / 2 - 22} width={pkg} height={p + 44} rx="6" fill="#d8c7a6" stroke={ui.ink2} strokeWidth="1.2" />
            <rect x={cx - pkg / 2 + 6} y={cy - p / 2 - 10} width={pkg - 12} height={p + 20} rx="3" fill="#b9c3d2" stroke="#7b8799" />
            <text x={cx} y={cy - p / 2 - 27} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>package: silicon interposer inside</text>
          </g>
        )}

        {/* wires, under everything else */}
        {inPackage &&
          S.map((st, i) =>
            on[i]
              ? Array.from({ length: 9 }, (_, k) => {
                  const yy = st.y + 6 + (k * (st.h - 12)) / 8;
                  const x1 = st.cx < cx ? st.x + st.w : st.x;
                  const x2 = st.cx < cx ? cx - p / 2 : cx + p / 2;
                  return <line key={`b${i}-${k}`} x1={x1} x2={x2} y1={yy} y2={yy} stroke={signal.high} strokeWidth="1.6" />;
                })
              : null,
          )}
        {!inPackage && S.map((st, i) => (
          <line
            key={`w${i}`}
            x1={st.cx}
            y1={st.cy}
            x2={cx}
            y2={cy}
            stroke={on[i] ? signal.high : '#9a8b78'}
            strokeOpacity={on[i] ? 0.85 : 0.35}
            strokeWidth={on[i] ? wireWidth(f.pins) : 1}
            strokeDasharray={on[i] ? undefined : '3 4'}
          />
        ))}

        {/* processor */}
        <rect x={cx - p / 2} y={cy - p / 2} width={p} height={p} rx="6" fill="#3d4757" stroke={ui.ink} strokeWidth="1.5" />
        <text x={cx} y={cy + 5} textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">processor</text>

        {/* memory sites */}
        {S.map((st, i) => (
          <g
            key={`s${i}`}
            role="switch"
            aria-checked={on[i]}
            aria-label={`${f.name} ${f.unit} ${i + 1}, ${on[i] ? 'fitted' : 'empty'}`}
            tabIndex={0}
            className="fk-drag"
            style={{ cursor: 'pointer' }}
            onClick={() => toggle(i)}
            onKeyDown={pressKeys(() => toggle(i))}
          >
            <rect x={st.x - 6} y={st.y - 6} width={st.w + 12} height={st.h + 12} fill="transparent" />
            <rect
              x={st.x}
              y={st.y}
              width={st.w}
              height={st.h}
              rx="3"
              fill={on[i] ? (inPackage ? '#6c7b92' : '#2e1f14') : '#fffaf0'}
              stroke={on[i] ? ui.ink : '#9a8b78'}
              strokeWidth="1.4"
              strokeDasharray={on[i] ? undefined : '4 3'}
            />
            {inPackage && on[i] && [1, 2, 3].map((k) => <line key={k} x1={st.x + 3} x2={st.x + st.w - 3} y1={st.y + (k * st.h) / 4} y2={st.y + (k * st.h) / 4} stroke="#aab5c6" strokeWidth="1" />)}
            <rect x={st.x - 4} y={st.y - 4} width={st.w + 8} height={st.h + 8} rx="5" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
          </g>
        ))}

        {/* labels */}
        <text x={cx} y={bot - 12} textAnchor="middle" fontSize={fs} fill={ui.ink2}>
          {inPackage ? 'memory inside the package: wires a few millimetres long' : f.id === 'ddr5' ? 'memory in slots on the board: long wires' : 'memory soldered on the board: wires centimetres long'}
        </text>
        <text x={cx} y={bot + 24} textAnchor="middle" fontSize={fs + 1.5} fontWeight="800" fill={ui.ink}>{formula}</text>
        <text x={cx} y={bot + 44} textAnchor="middle" fontSize={fs - 0.5} fill={ui.ink2}>
          {narrow ? `${f.name}: ${fmtBW(s.perDeviceGBs)} per ${f.unit}` : `${f.note} ${fmtBW(s.perDeviceGBs)} per ${f.unit}.`}
        </text>
      </svg>
    </FigureFrame>
  );
}
