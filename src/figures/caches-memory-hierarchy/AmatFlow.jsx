import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth, pressKeys } from './cacheUi.js';
import { amat, AMAT_EXAMPLE } from './cacheLessonsModel.js';

// Accesses flow from the CPU through L1 and L2 to DRAM; the width of each arrow is the share of accesses
// that get that far. The learner drags each level's miss rate on its arrow and clicks L2 to remove or
// add it. A bar underneath adds up the average memory access time, level by level.

const COL = { l1: ui.ok, l2: ui.blue, mem: ui.bad };
const pct = (v) => `${Math.round(v * 100)} %`;
const cyc = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? `${Math.round(v)}` : v.toFixed(v < 10 ? 2 : 1).replace(/0$/, ''));

export default function AmatFlow() {
  const [m1, setM1] = useState(AMAT_EXAMPLE.l1.miss);
  const [m2, setM2] = useState(AMAT_EXAMPLE.l2.miss);
  const [hasL2, setHasL2] = useState(true);
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;

  const { l1, l2, memory } = AMAT_EXAMPLE;
  const levels = hasL2 ? [{ hit: l1.hit, miss: m1 }, { hit: l2.hit, miss: m2 }] : [{ hit: l1.hit, miss: m1 }];
  const r = amat(levels, memory);
  const onlyL1 = amat([{ hit: l1.hit, miss: m1 }], memory).amat;
  const maxX = Math.max(20, Math.ceil(Math.max(onlyL1, r.amat) / 10) * 10);
  const ticks = Array.from({ length: maxX / (maxX <= 20 ? 5 : 10) + 1 }, (_, k) => k * (maxX <= 20 ? 5 : 10));
  const formula = hasL2
    ? `${l1.hit} + ${m1.toFixed(2)} × (${l2.hit} + ${m2.toFixed(2)} × ${memory}) = ${cyc(r.amat)} cycles`
    : `${l1.hit} + ${m1.toFixed(2)} × ${memory} = ${cyc(r.amat)} cycles`;

  const W = narrow ? 360 : 760;
  const fs = narrow ? 12 : 13;
  // boxes
  const B = narrow
    ? { cpu: { x: 16, y: 10, w: 120, h: 40 }, l1: { x: 16, y: 96, w: 120, h: 52 }, l2: { x: 16, y: 206, w: 120, h: 52 }, mem: { x: 16, y: 316, w: 120, h: 52 } }
    : { cpu: { x: 10, y: 50, w: 90, h: 60 }, l1: { x: 160, y: 40, w: 130, h: 80 }, l2: { x: 380, y: 40, w: 130, h: 80 }, mem: { x: 610, y: 40, w: 140, h: 80 } };
  const yBar = narrow ? 420 : 210;
  const H = yBar + (narrow ? 102 : 86);
  const bx = linear([0, maxX], [16, W - 16]);

  // flow arrows: thickness proportional to the fraction of accesses that reach the next level
  const thick = (f) => 3 + 26 * Math.sqrt(f);
  const flow = (a, b, f, color) => {
    const t = thick(f);
    return narrow ? (
      <rect x={a.x + a.w / 2 - t / 2} y={a.y + a.h} width={t} height={b.y - a.y - a.h} fill={color} opacity="0.35" />
    ) : (
      <rect x={a.x + a.w} y={a.y + a.h / 2 - t / 2} width={b.x - a.x - a.w} height={t} fill={color} opacity="0.35" />
    );
  };
  const next = hasL2 ? B.l2 : B.mem;

  // miss-rate tracks
  const track = (a, b, max) => {
    if (narrow) {
      const y = (a.y + a.h + b.y) / 2;
      return { x0: 176, x1: W - 24, y, s: linear([0, max], [176, W - 24]) };
    }
    const y = a.y + a.h + 34;
    const x0 = a.x + a.w - 30;
    const x1 = b.x + 30;
    return { x0, x1, y, s: linear([0, max], [x0, x1]) };
  };
  const t1 = track(B.l1, next, 0.2);
  const t2 = track(B.l2, B.mem, 1);
  const clamp = (v, max) => Math.max(0, Math.min(max, Math.round(v * 100) / 100));

  const box = (b, title, sub, color, extra) => (
    <g {...extra}>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="10" fill="#fffaf0" stroke={color} strokeWidth="2" />
      <text x={b.x + b.w / 2} y={b.y + b.h / 2 - (sub ? 3 : -5)} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ui.ink}>{title}</text>
      {sub && <text x={b.x + b.w / 2} y={b.y + b.h / 2 + 15} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{sub}</text>}
    </g>
  );
  const trackDraw = (t, value, max, label, setter, color) => (
    <g>
      <line x1={t.x0} x2={t.x1} y1={t.y} y2={t.y} stroke={ui.ink2} strokeWidth="2" strokeLinecap="round" />
      {[0, max].map((v) => (
        <text key={v} x={t.s(v)} y={t.y + 20} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{pct(v)}</text>
      ))}
      <text x={(t.x0 + t.x1) / 2} y={t.y - 14} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={color}>{label}: {pct(value)} miss</text>
      <DragHandle
        svgRef={svgRef}
        x={t.s(value)}
        y={t.y}
        axis="x"
        label={label}
        valueText={`${pct(value)} of accesses miss`}
        onDrag={(p) => setter(clamp(t.s.invert(p.x), max))}
        onStep={(d, big) => setter(clamp(value + d * (big ? 0.05 : 0.01), max))}
      />
    </g>
  );

  // the AMAT bar
  const segs = r.parts.map((p, i) => ({
    ...p,
    key: p.memory ? 'mem' : i === 0 ? 'l1' : 'l2',
    start: r.parts.slice(0, i).reduce((n, q) => n + q.share, 0),
  }));
  const desc = `Average memory access time ${formula}. L1 hit time ${l1.hit} cycles with ${pct(m1)} misses; ${hasL2 ? `L2 hit time ${l2.hit} cycles with a local miss rate of ${pct(m2)}, so ${(r.globalMiss * 100).toFixed(1)} % of all accesses reach DRAM;` : 'no L2;'} DRAM ${memory} cycles. With L1 alone the average would be ${cyc(onlyL1)} cycles.`;

  return (
    <FigureFrame
      title="Average memory access time"
      hint="Drag the orange dots to change each cache's miss rate. Click the L2 box to remove it or put it back."
      caption="Every access pays the L1 hit time; only the misses pay for the next level. A few per cent of misses to a 200-cycle DRAM can cost more than the L1 itself, and an L2 catches most of them."
      illustrative="the miss rates and the 200-cycle DRAM time are assumptions for the example; the 4-cycle L1 is the Skylake L1 data cache."
      description={desc}
      controls={
        <>
          <Readout label="AMAT" value={`${cyc(r.amat)} cycles`} tone={r.amat <= 7 ? 'good' : r.amat > 14 ? 'bad' : undefined} />
          <Readout label="Reach DRAM" value={`${(r.globalMiss * 100).toFixed(1)} %`} />
          <Button onClick={() => { setM1(AMAT_EXAMPLE.l1.miss); setM2(AMAT_EXAMPLE.l2.miss); setHasL2(true); }}>Reset</Button>
        </>
      }
    >
      <div ref={wrapRef} style={{ maxWidth: narrow ? 460 : 860, margin: '0 auto' }}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Accesses flowing through L1, L2 and DRAM" style={{ userSelect: 'none' }}>
          {flow(B.cpu, B.l1, 1, ui.ink2)}
          {flow(B.l1, next, m1, COL.l1)}
          {hasL2 && flow(B.l2, B.mem, m1 * m2, COL.l2)}
          {!hasL2 && narrow && <rect x={B.l1.x + B.l1.w / 2 - thick(m1) / 2} y={B.l2.y} width={thick(m1)} height={B.l2.h} fill={COL.l1} opacity="0.35" />}
          {!hasL2 && !narrow && <rect x={B.l2.x} y={B.l1.y + B.l1.h / 2 - thick(m1) / 2} width={B.l2.w} height={thick(m1)} fill={COL.l1} opacity="0.35" />}

          {box(B.cpu, 'CPU', null, ui.ink)}
          {box(B.l1, 'L1 cache', `hit: ${l1.hit} cycles`, COL.l1)}
          <g role="button" tabIndex={0} aria-pressed={hasL2} aria-label={hasL2 ? 'Remove the L2 cache' : 'Add the L2 cache'} style={{ cursor: 'pointer' }} onClick={() => setHasL2(!hasL2)} onKeyDown={pressKeys(() => setHasL2(!hasL2))}>
            {hasL2 ? (
              box(B.l2, 'L2 cache', `hit: ${l2.hit} cycles`, COL.l2)
            ) : (
              <g>
                <rect x={B.l2.x} y={B.l2.y} width={B.l2.w} height={B.l2.h} rx="10" fill="#fffaf0" stroke={ui.ink2} strokeDasharray="5 4" />
                <text x={B.l2.x + B.l2.w / 2} y={B.l2.y + B.l2.h / 2 + 5} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink2}>+ add L2</text>
              </g>
            )}
            {hasL2 && !narrow && <text x={B.l2.x + B.l2.w - 8} y={B.l2.y + 14} textAnchor="end" fontSize={fs - 3} fill={ui.ink2}>click to remove</text>}
          </g>
          {box(B.mem, 'DRAM', `${memory} cycles`, COL.mem)}

          {trackDraw(t1, m1, 0.2, 'L1', setM1, COL.l1)}
          {hasL2 && trackDraw(t2, m2, 1, 'L2', setM2, COL.l2)}

          {/* the bar */}
          <text x={16} y={yBar - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>AMAT = {formula}</text>
          {segs.map((s) => {
            const x = bx(s.start);
            const w = Math.max(0, bx(s.start + s.share) - x);
            return (
              <g key={s.key}>
                <rect x={x} y={yBar} width={w} height={26} fill={COL[s.key]} opacity="0.8" />
                {w > (narrow ? 30 : 40) && <text x={x + w / 2} y={yBar + 17} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill="#fff">{cyc(s.share)}</text>}
              </g>
            );
          })}
          {hasL2 && (
            <g>
              <line x1={bx(onlyL1)} x2={bx(onlyL1)} y1={yBar - 4} y2={yBar + 50} stroke={ui.ink} strokeWidth="2" strokeDasharray="4 3" />
              <text x={bx(onlyL1) + (onlyL1 > maxX * 0.75 ? -4 : 4)} y={yBar + 61} textAnchor={onlyL1 > maxX * 0.75 ? 'end' : 'start'} fontSize={fs - 2} fill={ui.ink}>without L2: {cyc(onlyL1)}</text>
            </g>
          )}
          <line x1={bx(0)} x2={bx(maxX)} y1={yBar + 30} y2={yBar + 30} stroke={ui.ink2} />
          {ticks.map((v) => (
            <text key={v} x={bx(v)} y={yBar + 44} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{v}</text>
          ))}
          <text x={W - 16} y={yBar + (narrow ? 98 : 80)} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>cycles per access, on average</text>
          <g fontSize={fs - 2}>
            {segs.map((sg, k) => (
              <g key={sg.key} transform={`translate(${16 + k * (narrow ? 74 : 96)} 0)`}>
                <rect y={yBar + 71} width={10} height={10} fill={COL[sg.key]} />
                <text x={14} y={yBar + 80} fill={ui.ink2}>{sg.key === 'mem' ? 'DRAM' : sg.key.toUpperCase()} {cyc(sg.share)}</text>
              </g>
            ))}
          </g>
        </svg>
      </div>
    </FigureFrame>
  );
}
