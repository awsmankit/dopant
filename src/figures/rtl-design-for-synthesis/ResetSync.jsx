import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { signal, ui } from '../kit/theme.js';
import { RESET, leaveSegs, resetDirect, resetSync } from './rtlModel.js';
import { RowLabel, Trace } from './waveParts.jsx';

// The external reset arst_n is released at a time the learner drags. Through the reset synchroniser,
// srst_n always rises cleanly on a clock edge. With the synchroniser taken out, flip-flop A (near the
// pin) and flip-flop B (far along the reset wire) can leave reset on different edges.

const END = 8.6;
const X0 = 62;
const PX = 31;
const x = (t) => X0 + t * PX;
const ROW = { clk: 94, arst: 124, r3: 158, r4: 192 };
const H = 16;

export default function ResetSync() {
  const svgRef = useRef(null);
  const [tr, setTr] = useState(2.6);
  const [withSync, setWithSync] = useState(true);
  const [res, setRes] = useState({ a: 1, b: 1 });
  const clamp = (v) => Math.max(1.2, Math.min(5.5, Math.round(v * 20) / 20));

  const sync = resetSync(tr, res.a);
  const direct = resetDirect(tr, res.a, res.b);
  const rowA = withSync ? sync.ff1 : direct.a;
  const rowB = withSync ? null : direct.b;
  const segA = leaveSegs(rowA, RESET.assertAt, END, res.a, RESET.resolve);
  const segB = withSync
    ? [
        { t0: 0, t1: RESET.assertAt, v: 'X' },
        { t0: RESET.assertAt, t1: sync.srstHigh, v: 0 },
        { t0: sync.srstHigh, t1: END, v: 1 },
      ]
    : leaveSegs(rowB, RESET.assertAt, END, res.b, RESET.resolve);
  const inWindow = rowA.meta || Boolean(rowB?.meta);

  const clkSegs = [];
  clkSegs.push({ t0: 0, t1: 0.5, v: 0 });
  for (let k = 1; k <= 8; k++) {
    clkSegs.push({ t0: k - 0.5, t1: k, v: 0 }, { t0: k, t1: Math.min(k + 0.5, END), v: 1 });
  }
  const arstSegs = [
    { t0: 0, t1: RESET.assertAt, v: 1 },
    { t0: RESET.assertAt, t1: tr, v: 0 },
    { t0: tr, t1: END, v: 1 },
  ];

  const metaBtn = (r, key, y) =>
    r.meta && (
      <g
        role="button"
        tabIndex={0}
        aria-label={`Metastable flip-flop settles to ${res[key]}. Click to make it settle to ${res[key] ? 0 : 1}.`}
        onClick={() => setRes((v) => ({ ...v, [key]: v[key] ? 0 : 1 }))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setRes((v) => ({ ...v, [key]: v[key] ? 0 : 1 }));
          }
        }}
        style={{ cursor: 'pointer' }}
      >
        <rect x={x(r.k) - 2} y={y - 4} width={RESET.resolve * PX + 4} height={H + 8} rx="3" fill="transparent" stroke={ui.accent} strokeWidth="1.5" strokeDasharray="3 2" />
        <text x={x(r.k + RESET.resolve) + 4} y={y - 2} fontSize="9.5" fontWeight="800" fill={ui.bad}>
          settles to {res[key]} (click)
        </text>
      </g>
    );

  const toggleSync = () => setWithSync((v) => !v);
  const verdict = withSync
    ? `srst_n rises at edge ${sync.srstHigh}, ${sync.ff1.meta ? 'after a metastable first flip-flop, but still cleanly' : 'cleanly'}.`
    : direct.split
      ? `A leaves reset at edge ${direct.a.high}, B at edge ${direct.b.high}: the design starts in a state that never existed.`
      : `A and B both leave reset at edge ${direct.a.high}, this time.`;

  return (
    <FigureFrame
      title="Reset asserts at once, releases on the clock"
      kind="interactive"
      hint="Drag the rising edge of arst_n toward a clock edge; click the synchroniser in the schematic to take it out."
      caption="arst_n clears everything at once. Through the synchroniser, the reset the domain sees rises only on a clock edge, at most one edge later than usual, never ragged. Without it, two flip-flops can leave reset on different edges."
      illustrative="the shaded recovery and removal window around each edge, the settling time and the 0.3-cycle wire delay to flip-flop B are made-up sizes chosen to be visible."
      description={`${withSync ? 'With the reset synchroniser.' : 'Without the synchroniser: flip-flop A near the pin, flip-flop B at the far end of the reset wire.'} arst_n falls at 0.4 cycles and rises at ${tr.toFixed(2)} cycles${inWindow ? '; a flip-flop sees the release inside the window around a clock edge' : ''}. ${verdict}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox="0 0 340 216" role="group" aria-label="Reset schematic and waveforms" style={{ maxWidth: 600, margin: '0 auto' }}>
        {/* schematic */}
        <text x={8} y={34} fontSize="11" fontWeight="800" fill={ui.ink} style={{ fontFamily: 'var(--mono, monospace)' }}>
          arst_n
        </text>
        <line x1={52} y1={30} x2={96} y2={30} stroke={ui.ink} strokeWidth="1.8" />
        <g role="button" tabIndex={0} aria-label={withSync ? 'Reset synchroniser, in. Click to take it out.' : 'Reset synchroniser, removed. Click to put it back.'} onClick={toggleSync} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSync(); } }} style={{ cursor: 'pointer' }}>
          <rect x={96} y={12} width={104} height={36} rx="6" fill={withSync ? '#fff3df' : 'transparent'} stroke={ui.accent} strokeWidth="2" strokeDasharray={withSync ? undefined : '4 3'} />
          {withSync ? (
            <>
              <rect x={104} y={20} width={22} height={20} rx="2" fill="#fff" stroke={ui.ink} />
              <rect x={136} y={20} width={22} height={20} rx="2" fill="#fff" stroke={ui.ink} />
              <text x={115} y={34} textAnchor="middle" fontSize="8.5" fontWeight="700" fill={ui.ink}>ff1</text>
              <text x={147} y={34} textAnchor="middle" fontSize="8.5" fontWeight="700" fill={ui.ink}>ff2</text>
              <text x={180} y={34} textAnchor="middle" fontSize="9" fontWeight="800" fill={ui.accent}>sync</text>
            </>
          ) : (
            <>
              <line x1={96} y1={30} x2={200} y2={30} stroke={ui.ink} strokeWidth="1.8" />
              <text x={148} y={44} textAnchor="middle" fontSize="9" fontWeight="800" fill={ui.accent}>removed: click</text>
            </>
          )}
        </g>
        <line x1={200} y1={30} x2={226} y2={30} stroke={ui.ink} strokeWidth="1.8" />
        {withSync ? (
          <text x={230} y={34} fontSize="10.5" fontWeight="700" fill={ui.ink}>
            srst_n → domain
          </text>
        ) : (
          <>
            <rect x={226} y={18} width={22} height={24} rx="2" fill="#fff" stroke={ui.ink} />
            <text x={237} y={34} textAnchor="middle" fontSize="10" fontWeight="800">A</text>
            <path d="M248,30 H262 C300,30 300,62 318,62" fill="none" stroke={ui.ink} strokeWidth="1.8" strokeDasharray="1 0" />
            <rect x={316} y={52} width={20} height={22} rx="2" fill="#fff" stroke={ui.ink} />
            <text x={326} y={67} textAnchor="middle" fontSize="10" fontWeight="800">B</text>
            <text x={296} y={40} textAnchor="middle" fontSize="9" fill={ui.ink2}>long wire</text>
          </>
        )}

        {/* windows around edges */}
        {Array.from({ length: 8 }, (_, i) => i + 1).map((k) => (
          <g key={k}>
            <rect x={x(k - RESET.recovery)} y={ROW.clk - 6} width={(RESET.recovery + RESET.removal) * PX} height={ROW.r4 + H + 4 - ROW.clk} fill={signal.unknown} opacity="0.09" />
            <text x={x(k)} y={ROW.clk - 10} textAnchor="middle" fontSize="9.5" fill={ui.ink2} className="fk-num">{k}</text>
          </g>
        ))}
        <text x={8} y={ROW.clk - 10} fontSize="9.5" fill={ui.ink2}>edge</text>
        <RowLabel x={4} y={ROW.clk + 12}>clk</RowLabel>
        <Trace segs={clkSegs} x={x} y={ROW.clk} h={H} width={1.6} />
        <RowLabel x={4} y={ROW.arst + 12}>arst_n</RowLabel>
        <Trace segs={arstSegs} x={x} y={ROW.arst} h={H} />
        {!withSync && (
          <g>
            <line x1={x(tr + RESET.skew)} y1={ROW.arst - 3} x2={x(tr + RESET.skew)} y2={ROW.arst + H + 3} stroke={ui.ink2} strokeDasharray="2 2" />
            <text x={x(tr + RESET.skew) + 3} y={ROW.arst + H + 10} fontSize="8.5" fill={ui.ink2}>at B</text>
          </g>
        )}
        <RowLabel x={4} y={ROW.r3 + 12}>{withSync ? 'ff1' : 'A'}</RowLabel>
        <Trace segs={segA} x={x} y={ROW.r3} h={H} />
        {metaBtn(rowA, 'a', ROW.r3)}
        <RowLabel x={4} y={ROW.r4 + 12} color={withSync ? ui.ok : ui.ink}>{withSync ? 'srst_n' : 'B'}</RowLabel>
        <Trace segs={segB} x={x} y={ROW.r4} h={H} />
        {!withSync && metaBtn(rowB, 'b', ROW.r4)}
        <DragHandle
          svgRef={svgRef}
          x={x(tr)}
          y={ROW.arst + H / 2}
          axis="x"
          label="Release time of arst_n"
          valueText={`${tr.toFixed(2)} clock cycles${inWindow ? ', a flip-flop sees it inside the window' : ''}`}
          onDrag={({ x: px }) => setTr(clamp((px - X0) / PX))}
          onStep={(d, big) => setTr((v) => clamp(v + d * (big ? 0.25 : 0.05)))}
        />
      </svg>
      <div className={`fk-panel ${withSync || !direct.split ? 'fk-panel--ok' : 'fk-panel--bad'}`} aria-live="polite">
        <p className="fk-panel__title">{withSync ? 'Through the reset synchroniser' : 'No synchroniser'}</p>
        <p>
          {inWindow ? 'A flip-flop saw the release inside the window around an edge, so it can go metastable. ' : ''}
          {verdict}
        </p>
      </div>
    </FigureFrame>
  );
}
